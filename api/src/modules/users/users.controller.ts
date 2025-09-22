import { Controller, Get, Param, Query, NotFoundException } from '@nestjs/common';
import { DbService } from 'src/database/db.service';

type DuelAgg = { wins: number; losses: number; draws: number };
type BotAgg  = { wins: number; losses: number; draws: number };

@Controller('users')
export class UsersController {
  constructor(private readonly db: DbService) {}

  @Get(':id/summary')
  async getSummary(
    @Param('id') id: string,
    @Query('history') ratingHistory = '20',
    @Query('pointsHistory') pointsHistory = '20'
  ) {
    const userId = Number(id);
    const eloLimit    = Math.min(Math.max(parseInt(ratingHistory, 10) || 20, 1), 200);
    const pointsLimit = Math.min(Math.max(parseInt(pointsHistory, 10) || 20, 1), 200);

    const u = await this.db.query(`
        SELECT id, display_name, avatar_url, elo_rating
          FROM users
        WHERE id = $1
      `,
      [userId],
    );
    if (!u.rowCount) throw new NotFoundException('User not found');

    const duelAgg = await this.db.query<DuelAgg>(
      `
      SELECT
        COUNT(*) FILTER (WHERE m.status='finished' AND m.winner_user_id = $1)                                  AS wins,
        COUNT(*) FILTER (WHERE m.status='finished' AND m.winner_user_id IS NULL)                               AS draws,
        COUNT(*) FILTER (WHERE m.status='finished' AND m.winner_user_id IS NOT NULL AND m.winner_user_id <> $1) AS losses
      FROM matches m
      JOIN match_participants mp ON mp.match_id = m.id
      WHERE mp.user_id = $1
        AND m.mode = 'duel'
      `,
      [userId],
    );
    const dAgg = duelAgg.rows[0] ?? { wins: 0, losses: 0, draws: 0 };
    const dGames = Number(dAgg.wins) + Number(dAgg.losses) + Number(dAgg.draws);

    const botAgg = await this.db.query<BotAgg>(
      `
      SELECT
        COUNT(*) FILTER (WHERE m.status='finished' AND m.winner_user_id = $1)                                  AS wins,
        COUNT(*) FILTER (WHERE m.status='finished' AND m.winner_user_id IS NULL)                               AS draws,
        COUNT(*) FILTER (WHERE m.status='finished' AND m.winner_user_id IS NOT NULL AND m.winner_user_id <> $1) AS losses
      FROM matches m
      JOIN match_participants mp ON mp.match_id = m.id
      WHERE mp.user_id = $1
        AND m.mode = 'bot'
      `,
      [userId],
    );
    const bAgg = botAgg.rows[0] ?? { wins: 0, losses: 0, draws: 0 };
    const bGames = Number(bAgg.wins) + Number(bAgg.losses) + Number(bAgg.draws);

    const st = await this.db.query(`
        SELECT games_played, wins, losses, draws, best_streak, last_match_at, last_elo, points, bot_win_streak
          FROM user_stats
        WHERE user_id = $1`,
      [userId],
    );
    const stats = st.rows[0] ?? null;

    const eloHist = await this.db.query(`
        SELECT match_id, rating_before, rating_after, delta, created_at
          FROM rating_history
        WHERE user_id = $1
        ORDER BY created_at DESC
        LIMIT $2
      `,
      [userId, eloLimit],
    );

    const ptsHist = await this.db.query(`
        SELECT match_id, delta, reason, created_at
          FROM points_history
        WHERE user_id = $1
        ORDER BY created_at DESC
        LIMIT $2
      `,
      [userId, pointsLimit],
    );

    return {
      user: u.rows[0],
      duel: {
        elo_rating: u.rows[0].elo_rating,
        games: dGames,
        wins: dAgg.wins, losses: dAgg.losses, draws: dAgg.draws,
        best_streak: stats?.best_streak ?? 0,
        last_match_at: stats?.last_match_at ?? null,
        last_elo: stats?.last_elo ?? null,
        rating_history: eloHist.rows,
      },
      bot: {
        points: stats?.points ?? 0,
        bot_win_streak: stats?.bot_win_streak ?? 0,
        games: bGames,
        wins: bAgg.wins, losses: bAgg.losses, draws: bAgg.draws,
        points_history: ptsHist.rows,
      },
    };
  }
}