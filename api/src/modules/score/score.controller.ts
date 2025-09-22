import { Controller, Get, Query, Param, ParseIntPipe } from '@nestjs/common';
import { DbService } from 'src/database/db.service';

type Mode = 'duel' | 'bot' | 'all';

@Controller()
export class ScoreController {
  constructor(private readonly db: DbService) {}

  @Get('leaderboard')
  async leaderboard(
    @Query('limit') limitQ?: string,
    @Query('offset') offsetQ?: string,
    @Query('order') order?: 'elo'|'wins'|'streak'|'points',
    @Query('mode') mode: Mode = 'duel',
  ) {
    const limit  = Math.min(Math.max(parseInt(limitQ || '50', 10) || 50, 1), 200);
    const offset = Math.max(parseInt(offsetQ || '0', 10) || 0, 0);

    if (mode === 'bot') {
      const orderBy =
        order === 'wins'   ? `wins DESC, points DESC` :
        order === 'points' ? `points DESC, wins DESC` :
                            `points DESC, wins DESC`;

      const r = await this.db.query(
        `
        WITH agg AS (
          SELECT
            mp.user_id,
            COUNT(*) FILTER (WHERE m.status='finished' AND m.winner_user_id = mp.user_id)                                  AS wins,
            COUNT(*) FILTER (WHERE m.status='finished' AND m.winner_user_id IS NULL)                                       AS draws,
            COUNT(*) FILTER (WHERE m.status='finished' AND m.winner_user_id IS NOT NULL AND m.winner_user_id <> mp.user_id) AS losses
          FROM matches m
          JOIN match_participants mp ON mp.match_id = m.id
                                    AND mp.user_id IS NOT NULL
                                    AND mp.is_bot = false
          WHERE m.mode = 'bot'
          GROUP BY mp.user_id
        ),
        filtered AS (
          SELECT
            u.id, u.display_name, u.avatar_url,
            COALESCE(us.points, 0)       AS points,
            COALESCE(a.wins,   0)        AS wins,
            COALESCE(a.losses, 0)        AS losses,
            COALESCE(a.draws,  0)        AS draws,
            us.last_match_at
          FROM users u
          LEFT JOIN user_stats us ON us.user_id = u.id
          LEFT JOIN agg a        ON a.user_id  = u.id
          WHERE COALESCE((SELECT ranked_banned FROM user_flags WHERE user_id = u.id), false) = false
        )
        SELECT *, COUNT(*) OVER() AS total
        FROM filtered
        ORDER BY ${orderBy}, id ASC
        LIMIT $1 OFFSET $2
        `,
        [limit, offset],
      );

      const items = r.rows.map(({ total, ...row }) => row);
      const total = Number(r.rows[0]?.total || 0);
      return { items, limit, offset, total, hasMore: offset + items.length < total };
    }

    if (mode === 'duel') {
      const orderBy =
        order === 'wins'   ? `wins DESC, elo_rating DESC` :
        order === 'streak' ? `best_streak DESC, elo_rating DESC` :
                            `elo_rating DESC, wins DESC`;

      const r = await this.db.query(
        `
        WITH agg AS (
          SELECT
            mp.user_id,
            COUNT(*) FILTER (WHERE m.status='finished' AND m.winner_user_id = mp.user_id)                                  AS wins,
            COUNT(*) FILTER (WHERE m.status='finished' AND m.winner_user_id IS NULL)                                       AS draws,
            COUNT(*) FILTER (WHERE m.status='finished' AND m.winner_user_id IS NOT NULL AND m.winner_user_id <> mp.user_id) AS losses
          FROM matches m
          JOIN match_participants mp ON mp.match_id = m.id
                                    AND mp.user_id IS NOT NULL
          WHERE m.mode = 'duel'
          GROUP BY mp.user_id
        ),
        filtered AS (
          SELECT
            u.id, u.display_name, u.avatar_url, u.elo_rating,
            COALESCE(a.wins,   0) AS wins,
            COALESCE(a.losses, 0) AS losses,
            COALESCE(a.draws,  0) AS draws,
            us.best_streak, us.last_match_at
          FROM users u
          LEFT JOIN user_stats us ON us.user_id = u.id
          LEFT JOIN agg a        ON a.user_id  = u.id
          WHERE COALESCE((SELECT ranked_banned FROM user_flags WHERE user_id = u.id), false) = false
        )
        SELECT *, COUNT(*) OVER() AS total
        FROM filtered
        ORDER BY ${orderBy}, id ASC
        LIMIT $1 OFFSET $2
        `,
        [limit, offset],
      );

      const items = r.rows.map(({ total, ...row }) => row);
      const total = Number(r.rows[0]?.total || 0);
      return { items, limit, offset, total, hasMore: offset + items.length < total };
    }

    const orderByAll =
      order === 'wins'    ? `wins DESC, elo_rating DESC` : 
      order === 'streak'  ? `best_streak DESC, elo_rating DESC` :
      order === 'points'  ? `points DESC, elo_rating DESC` :
                            `elo_rating DESC, wins DESC`;

    const r = await this.db.query(
      `
      WITH filtered AS (
        SELECT
          u.id, u.display_name, u.avatar_url, u.elo_rating,
          us.games_played, us.wins, us.losses, us.draws, us.best_streak, us.last_match_at,
          us.points
        FROM users u
        LEFT JOIN user_stats us ON us.user_id = u.id
        WHERE COALESCE((SELECT ranked_banned FROM user_flags WHERE user_id = u.id), false) = false
      )
      SELECT *, COUNT(*) OVER() AS total
      FROM filtered
      ORDER BY ${orderByAll}, id ASC
      LIMIT $1 OFFSET $2
      `,
      [limit, offset],
    );
    const items = r.rows.map(({ total, ...row }) => row);
    const total = Number(r.rows[0]?.total || 0);
    return { items, limit, offset, total, hasMore: offset + items.length < total };
  }
}