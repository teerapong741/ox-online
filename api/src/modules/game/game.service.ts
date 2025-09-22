import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from "@nestjs/common";
import { DbService } from "src/database/db.service";
import { applyMove, checkWinner, fromState, isFull, other, toState } from "./board.util";
import { BotService } from "../bot/bot.service";
import { PoolClient } from "pg";
import { Difficulty } from "src/types/difficulty.type";
import { Side, Board } from "src/types/board.type";
import { ScoringService } from "../score/scoring.service";

@Injectable()
export class GameService {
  constructor(
    private readonly db: DbService,
    private readonly bot: BotService,
    private readonly scoring: ScoringService,
  ) {}

  async createMatchDuel(createdBy: number) {
    const r = await this.db.query<{ id: number }>(
      `
        INSERT INTO matches (mode, status, created_by, board_state)
        VALUES ('duel', 'pending', $1, '_________')
        RETURNING id
      `,
      [createdBy],
    )

    return { matchId: r.rows[0].id };
  }

  async createMatchBot(createdBy: number, difficulty: Difficulty = 'easy', humanSide: Side = 'X') {
    return this.db.withTransaction(async (trx) => {
      const r = await trx.query<{ id: number }>(`
        INSERT INTO matches (mode, status, created_by, board_state)
        VALUES ('bot', 'pending', $1, '_________')
        RETURNING id`,
        [createdBy],
      );
      const matchId = r.rows[0].id;

      await trx.query(`
        INSERT INTO match_participants (match_id, user_id, side, is_bot)
        VALUES ($1, $2, $3, false)`,
        [matchId, createdBy, humanSide],
      );

      const botSide = other(humanSide);
      await trx.query(`
        INSERT INTO match_participants (match_id, user_id, side, is_bot, bot_difficulty)
        VALUES ($1, NULL, $2, true, $3)`,
        [matchId, botSide, difficulty],
      );

      if (humanSide === 'X') {
        await trx.query(`
          UPDATE matches SET status='playing', started_at=now(),
                turn_user_id=$2 WHERE id=$1`,
          [matchId, createdBy],
        );
      } else {
        await trx.query(`
          UPDATE matches SET status='playing', started_at=now(),
                turn_user_id=NULL WHERE id=$1`,
          [matchId],
        );
        await this.botPlayTurn(trx, matchId, 'X');
      }

      return { matchId };
    });
  }

  async joinMatch(matchId: number, userId: number, reqSide?: Side) {
    return this.db.withTransaction(async (trx) => {
      const m = await trx.query(`SELECT id, status FROM matches WHERE id = $1 FOR UPDATE`, [matchId]);
      if (!m.rowCount) throw new NotFoundException('Match not found');
      const status = m.rows[0].status as string;
      if (status !== 'pending' && status !== 'playing') {
        throw new BadRequestException('Cannot join a finished/aborted match');
      }

      const existed = await trx.query<{ side: Side }>(
        `SELECT side FROM match_participants WHERE match_id = $1 AND user_id = $2`,
        [matchId, userId],
      );
      if (existed.rowCount) {
        return { side: existed.rows[0].side };
      }

      const p0 = await trx.query<{ side: Side }>(
        `SELECT side FROM match_participants WHERE match_id = $1`,
        [matchId],
      );
      const taken = new Set(p0.rows.map(r => r.side));
      const prefer = reqSide ?? (taken.has('X') ? 'O' : 'X');
      const tryOrder: Side[] = prefer === 'X' ? ['X', 'O'] : ['O', 'X'];

      let mySide: Side | null = null;
      for (const side of tryOrder) {
        const ins = await trx.query(
          `INSERT INTO match_participants (match_id, user_id, side, is_bot)
          VALUES ($1, $2, $3, false)
          ON CONFLICT DO NOTHING
          RETURNING side`,
          [matchId, userId, side],
        );
        if (ins.rowCount) { mySide = ins.rows[0].side as Side; break; }
      }

      if (!mySide) {
        const me = await trx.query<{ side: Side }>(
          `SELECT side FROM match_participants WHERE match_id = $1 AND user_id = $2`,
          [matchId, userId],
        );
        if (!me.rowCount) throw new BadRequestException('No available side');
        mySide = me.rows[0].side;
      }

      const pp = await trx.query<{ side: Side; user_id: number | null; is_bot: boolean }>(
        `SELECT side, user_id, is_bot FROM match_participants WHERE match_id = $1`,
        [matchId],
      );
      const sides = new Set(pp.rows.map(r => r.side));
      if (sides.has('X') && sides.has('O')) {
        const x = pp.rows.find(r => r.side === 'X')!;
        await trx.query(
          `UPDATE matches
              SET status='playing',
                  started_at = COALESCE(started_at, now()),
                  turn_user_id = $2
            WHERE id = $1`,
          [matchId, x.is_bot ? null : x.user_id],
        );
      }

      return { side: mySide };
    });
  }

  async getMatch(matchId: number) {
    const m = await this.db.query(`
      SELECT id, mode, status, board_state, turn_user_id, winner_user_id, winner_is_bot, created_at, started_at, ended_at
      FROM matches WHERE id = $1`,
      [matchId],
    );
    if (!m.rowCount) throw new NotFoundException('Match not found');

    const parts = await this.db.query(`
      SELECT side, user_id, is_bot, bot_difficulty
        FROM match_participants WHERE match_id = $1 ORDER BY side`,
      [matchId],
    );
    return { match: m.rows[0], participants: parts.rows };
  }

  async makeMove(matchId: number, userId: number, cellIndex: number) {
    return this.db.withTransaction(async (trx) => {
      const m = await trx.query<{
        id: number; status: string; board_state: string; turn_user_id: number | null;
      }>(`
        SELECT id, status, board_state, turn_user_id
        FROM matches
        WHERE id = $1
        FOR UPDATE`,
        [matchId],
      );
      if (!m.rowCount) throw new NotFoundException('Match not found');

      const { status, board_state, turn_user_id } = m.rows[0];
      if (status === 'finished' || status === 'aborted') throw new BadRequestException('Match already ended');
      if (turn_user_id === null) throw new BadRequestException('Bot is thinking...');

      const p = await trx.query<{ side: Side }>(
        `SELECT side FROM match_participants WHERE match_id = $1 AND user_id = $2`,
        [matchId, userId],
      );
      if (!p.rowCount) throw new ForbiddenException('You are not a participant of this match');
      const mySide = p.rows[0].side;

      if (turn_user_id !== userId) throw new BadRequestException('Not your turn');

      const board = fromState(board_state);
      const { board: nextBoard, winner, draw } = applyMove(board, mySide, cellIndex);

      const mv = await trx.query<{ max: number }>(
        `SELECT COALESCE(MAX(move_no), 0) AS max FROM match_moves WHERE match_id = $1`,
        [matchId],
      );
      const nextMoveNo = Number(mv.rows[0].max) + 1;

      await trx.query(`
        INSERT INTO match_moves (match_id, move_no, cell_index, side, made_by)
        VALUES ($1, $2, $3, $4, $5)`,
        [matchId, nextMoveNo, cellIndex, mySide, userId],
      );

      if (winner) {
        await trx.query(
          `UPDATE matches
              SET board_state   = $2,
                  status        = 'finished',
                  winner_user_id= $3,
                  ended_at      = now(),
                  turn_user_id  = NULL
            WHERE id = $1`,
          [matchId, toState(nextBoard), userId],
        );
        await this.scoring.finalizeMatch(trx, matchId);
      } else if (draw) {
        await trx.query(
          `UPDATE matches
              SET board_state   = $2,
                  status        = 'finished',
                  winner_user_id= NULL,
                  ended_at      = now(),
                  turn_user_id  = NULL
            WHERE id = $1`,
          [matchId, toState(nextBoard)],
        );
        await this.scoring.finalizeMatch(trx, matchId);
      } else {
        const opp = await trx.query<{ user_id: number; is_bot: boolean; side: Side; bot_difficulty: Difficulty | null }>(`
          SELECT user_id, is_bot, side, bot_difficulty
          FROM match_participants
          WHERE match_id = $1 AND side = $2`,
          [matchId, other(mySide)],
        );
        const opponent = opp.rows[0];
        if (!opponent) throw new BadRequestException('Opponent not ready');

        if (opponent.is_bot) {
          await trx.query(`
              UPDATE matches 
              SET board_state=$2, 
                  turn_user_id=NULL, 
                  status=CASE WHEN status='pending' THEN 'playing' ELSE status END
              WHERE id=$1
            `,
            [matchId, toState(nextBoard)],
          );
          await this.botPlayTurn(trx, matchId, opponent.side, opponent.bot_difficulty ?? 'easy');
        } else {
          await trx.query(`
              UPDATE matches 
              SET board_state=$2, 
                  turn_user_id=$3, 
                  status=CASE WHEN status='pending' THEN 'playing' ELSE status END
              WHERE id=$1
            `,
            [matchId, toState(nextBoard), opponent.user_id],
          );
        }
      }

      const cur = await trx.query(`
        SELECT id, status, board_state, turn_user_id, winner_user_id, started_at, ended_at
        FROM matches WHERE id = $1`,
        [matchId],
      );
      return cur.rows[0];
    });
  }

  private async botPlayTurn(trx: PoolClient, matchId: number, botSide: Side, difficulty: Difficulty = 'easy') {
    const m = await trx.query<{ board_state: string; status: string }>(`
        SELECT board_state, status FROM matches 
        WHERE id=$1
      `,
      [matchId],
    );
    if (!m.rowCount) throw new NotFoundException('Match not found');
    const { board_state, status } = m.rows[0];
    if (status === 'finished' || status === 'aborted') return;

    const move = this.bot.pickMove(board_state, botSide, difficulty);

    const board = fromState(board_state);
    const { board: nextBoard, winner, draw } = (() => {
      const next = board.slice() as Board;
      if (next[move] !== '_') throw new BadRequestException('Bot chosen occupied cell');
      next[move] = botSide;
      const { winner } = checkWinner(next);
      if (winner) return { board: next, winner, draw: false };
      return { board: next, winner: null, draw: isFull(next) };
    })();

    const mv = await trx.query<{ max: number }>(`
        SELECT COALESCE(MAX(move_no), 0) AS max FROM match_moves 
        WHERE match_id=$1
      `,
      [matchId],
    );
    const nextMoveNo = Number(mv.rows[0].max) + 1;

    await trx.query(`
        INSERT INTO match_moves (match_id, move_no, cell_index, side, made_by)
        VALUES ($1, $2, $3, $4, NULL)
      `,
      [matchId, nextMoveNo, move, botSide],
    );

    if (winner) {
      if (winner === botSide) {
        await trx.query(`
            UPDATE matches
            SET board_state   = $2,
                status        = 'finished',
                winner_user_id= NULL,
                winner_is_bot = true,
                ended_at      = now(),
                turn_user_id  = NULL
            WHERE id=$1
          `,
          [matchId, toState(nextBoard)],
        );
      } else {
        const human = await trx.query<{ user_id: number }>(
          `SELECT user_id FROM match_participants WHERE match_id=$1 AND side=$2`,
          [matchId, other(botSide)],
        );
        const humanId = human.rows[0]?.user_id ?? null;

        await trx.query(`
            UPDATE matches
            SET board_state   = $2,
                status        = 'finished',
                winner_user_id= $3,
                winner_is_bot = false,
                ended_at      = now(),
                turn_user_id  = NULL
            WHERE id=$1
          `,
          [matchId, toState(nextBoard), humanId],
        );
      }

      await this.scoring.finalizeMatch(trx, matchId);
      return;
    }
    if (draw) {
      await trx.query(`
          UPDATE matches
          SET board_state   = $2,
              status        = 'finished',
              winner_user_id= NULL,
              ended_at      = now(),
              turn_user_id  = NULL
          WHERE id=$1
        `,
        [matchId, toState(nextBoard)],
      );
      await this.scoring.finalizeMatch(trx, matchId);
      return;
    }

    const human = await trx.query<{ user_id: number }>(`
        SELECT user_id FROM match_participants 
        WHERE match_id=$1 AND side=$2
      `,
      [matchId, other(botSide)],
    );
    const humanId = human.rows[0]?.user_id;
    if (!humanId) throw new BadRequestException('Human opponent missing');
    await trx.query(`
        UPDATE matches 
        SET board_state = $2,
            turn_user_id= $3 
        WHERE id=$1
      `,
      [matchId, toState(nextBoard), humanId],
    );
  }
}