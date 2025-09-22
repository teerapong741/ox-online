import { Injectable, BadRequestException } from '@nestjs/common';
import type { PoolClient } from 'pg';
import { DbService } from 'src/database/db.service';
import { Side } from 'src/types/board.type';
import { expectedScore } from './score.util';

@Injectable()
export class ScoringService {
  constructor(private readonly db: DbService) {}

  async finalizeMatch(trx: PoolClient, matchId: number) {
    const K = Number(process.env.ELO_K_FACTOR ?? 32);

    const m = await trx.query<{
      status: string; winner_user_id: number | null; mode: 'duel' | 'bot'; winner_is_bot: boolean;
    }>(`
        SELECT status, winner_user_id, mode, winner_is_bot FROM matches 
        WHERE id = $1
      `,
      [matchId]
    );
    if (!m.rowCount) throw new BadRequestException('Match not found');
    const { status, winner_user_id, mode, winner_is_bot } = m.rows[0];
    if (status !== 'finished') return;

    const parts = await trx.query<{ user_id: number | null; side: Side; is_bot: boolean }>(`
        SELECT user_id, side, is_bot FROM match_participants 
        WHERE match_id = $1 
        ORDER BY side
      `,
      [matchId],
    );
    if (parts.rowCount !== 2) throw new BadRequestException('Participants not ready');
    const X = parts.rows.find(r => r.side === 'X')!;
    const O = parts.rows.find(r => r.side === 'O')!;

    const now = new Date();
    const isDraw = !winner_user_id && !winner_is_bot;

    const incStats = async (uid: number | null, result: 'win'|'loss'|'draw') => {
      if (!uid) return;
      const newCs =
        result === 'win'
          ? `CASE WHEN current_streak >= 0 THEN current_streak + 1 ELSE 1 END`
          : result === 'loss'
          ? `CASE WHEN current_streak <= 0 THEN current_streak - 1 ELSE -1 END`
          : `0`;

      await trx.query(
        `UPDATE user_stats
            SET games_played = games_played + 1,
                current_streak = ${newCs},
                best_streak = GREATEST(best_streak, ABS(${newCs})),
                last_match_at = $2
          WHERE user_id = $1`,
        [uid, now],
      );
    };

    if (mode === 'bot') {
      const humanUserId = parts.rows.find(r => !r.is_bot)?.user_id || null;
      if (humanUserId) {
        let baseDelta = 0;
        let reason = 'bot_draw';
        
        if (!isDraw) {
          if (winner_user_id === humanUserId) { 
            baseDelta = +1; reason = 'bot_win'; 
          }
          else { 
            baseDelta = -1; reason = 'bot_loss'; 
          }
        }

        const st = await trx.query<{ bot_win_streak: number }>(
          `SELECT bot_win_streak FROM user_stats WHERE user_id = $1 FOR UPDATE`,
          [humanUserId],
        );
        const prevStreak = st.rows[0]?.bot_win_streak ?? 0;

        let nextStreak = prevStreak;
        let delta = baseDelta;

        if (winner_user_id === humanUserId) {
          nextStreak = prevStreak + 1;
          if (nextStreak >= 3) {
            delta = baseDelta + 1;
            reason = 'bot_win_bonus';
            nextStreak = 0;
          }
        } else {
          nextStreak = 0;
        }

        await trx.query(
          `UPDATE user_stats
              SET points = points + $2,
                  bot_win_streak = $3,
                  last_match_at = COALESCE(last_match_at, now())
            WHERE user_id = $1`,
          [humanUserId, delta, nextStreak],
        );

        await trx.query(`
          INSERT INTO 
              points_history (user_id, match_id, delta, reason)
          VALUES ($1, $2, $3, $4)
          ON CONFLICT (user_id, match_id) DO NOTHING`,
          [humanUserId, matchId, delta, reason],
        );
      }

      return;
    }

    if (isDraw) {
      await incStats(X.user_id, 'draw');
      await incStats(O.user_id, 'draw');
    } else {
      await incStats(winner_user_id!, 'win');
      const loser = (X.user_id === winner_user_id ? O.user_id : X.user_id) || null;
      await incStats(loser!, 'loss');
    }

    if (!X.user_id || !O.user_id) return;

    const U = await trx.query<{ id: number; elo_rating: number }>(`
        SELECT id, elo_rating FROM users 
        WHERE id IN ($1, $2) 
        ORDER BY id
      `,
      [X.user_id, O.user_id],
    );
    if (U.rowCount !== 2) throw new BadRequestException('Users not found');
    const rX = U.rows.find(u => u.id === X.user_id)!.elo_rating;
    const rO = U.rows.find(u => u.id === O.user_id)!.elo_rating;

    const eX = expectedScore(rX, rO);
    const eO = expectedScore(rO, rX);

    const sX = isDraw ? 0.5 : (winner_user_id === X.user_id ? 1 : 0);
    const sO = isDraw ? 0.5 : (winner_user_id === O.user_id ? 1 : 0);

    const newX = Math.round(rX + K * (sX - eX));
    const newO = Math.round(rO + K * (sO - eO));
    const dX = newX - rX;
    const dO = newO - rO;

    await trx.query(`UPDATE users SET elo_rating = $2 WHERE id = $1`, [X.user_id, newX]);
    await trx.query(`UPDATE users SET elo_rating = $2 WHERE id = $1`, [O.user_id, newO]);

    await trx.query(`
        INSERT INTO rating_history (user_id, match_id, rating_before, rating_after, delta)
        VALUES ($1, $2, $3, $4, $5) ON CONFLICT (user_id, match_id) DO NOTHING
      `,
      [X.user_id, matchId, rX, newX, dX],
    );
    await trx.query(`
        INSERT INTO rating_history (user_id, match_id, rating_before, rating_after, delta)
        VALUES ($1, $2, $3, $4, $5) ON CONFLICT (user_id, match_id) DO NOTHING
      `,
      [O.user_id, matchId, rO, newO, dO],
    );

    await trx.query(`
        UPDATE user_stats 
        SET last_elo      = $2,
            last_match_at = $3 
        WHERE user_id = $1
      `,
      [X.user_id, newX, now],
    );
    await trx.query(`
        UPDATE user_stats 
        SET last_elo      = $2, 
            last_match_at = $3 
        WHERE user_id = $1
      `,
      [O.user_id, newO, now],
    );
  }
}