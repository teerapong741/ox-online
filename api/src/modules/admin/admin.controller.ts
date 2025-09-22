// src/admin/admin.controller.ts
import { Body, Controller, Get, Post, Query, Res, UseGuards } from '@nestjs/common';
import type { Response } from 'express';
import { AdminGuard } from '../auth/admin.guard';
import { DbService } from 'src/database/db.service';

@UseGuards(AdminGuard)
@Controller('admin')
export class AdminController {
  constructor(private readonly db: DbService) {}

  @Post('ranked/ban')
  async ban(@Body() b: { userId: number; reason?: string }) {
    await this.db.query(`
        INSERT INTO user_flags (user_id, ranked_banned, reason)
        VALUES ($1, true, $2)
        ON CONFLICT (user_id) DO UPDATE SET ranked_banned=true, reason=COALESCE($2, user_flags.reason)
      `,
      [b.userId, b.reason ?? null],
    );
    return { ok: true };
  }
  
  @Post('ranked/unban')
  async unban(@Body() b: { userId: number }) {
    await this.db.query(`
        INSERT INTO user_flags (user_id, ranked_banned)
        VALUES ($1, false)
        ON CONFLICT (user_id) DO UPDATE SET ranked_banned=false
      `,
      [b.userId],
    );
    return { ok: true };
  }

  @Post('score/adjust')
  async adjust(@Body() b: { userId: number; delta: number; reason: string; appliedBy?: number }) {
    const r = await this.db.withTransaction(async (trx) => {
      const u = await trx.query<{ elo_rating: number }>(`SELECT elo_rating FROM users WHERE id=$1 FOR UPDATE`, [b.userId]);
      if (!u.rowCount) throw new Error('user not found');
      const before = u.rows[0].elo_rating;
      const after = before + b.delta;

      await trx.query(`UPDATE users SET elo_rating=$2 WHERE id=$1`, [b.userId, after]);
      await trx.query(`
          INSERT INTO rating_history (user_id, match_id, rating_before, rating_after, delta)
          VALUES ($1, NULL, $2, $3, $4)
        `,
        [b.userId, before, after, b.delta],
      );
      await trx.query(
        `UPDATE user_stats SET last_elo=$2, last_match_at=COALESCE(last_match_at, now()) WHERE user_id=$1`,
        [b.userId, after],
      );
      await trx.query(`
          INSERT INTO score_adjustments (user_id, delta, reason, applied_by)
          VALUES ($1, $2, $3, $4)
        `,
        [b.userId, b.delta, b.reason, b.appliedBy ?? null],
      );
      return { before, after };
    });
    return { ok: true, ...r };
  }

  @Get('export/leaderboard.csv')
  async exportCsv(@Res() res: Response, @Query('limit') limitQ?: string) {
    const limit = Math.min(Math.max(parseInt(limitQ || '100', 10) || 100, 1), 10000);
    const rows = await this.db.query(`
        SELECT u.id, COALESCE(u.display_name, 'user-'||u.id) AS name, u.elo_rating,
              us.games_played, us.wins, us.losses, us.draws, us.best_streak
        FROM users u
        LEFT JOIN user_stats us ON us.user_id = u.id
        WHERE COALESCE((SELECT ranked_banned FROM user_flags WHERE user_id = u.id), false) = false
        ORDER BY u.elo_rating DESC
        LIMIT $1
      `,
      [limit],
    );
    const header = 'id,name,elo,games,wins,losses,draws,best_streak\n';
    const body = rows.rows
      .map(r => [r.id, `"${String(r.name).replace(/"/g,'""')}"`, r.elo_rating, r.games_played, r.wins, r.losses, r.draws, r.best_streak].join(','))
      .join('\n');

    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="leaderboard.csv"`);
    res.send(header + body + '\n');
  }
}