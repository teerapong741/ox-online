import { CanActivate, ExecutionContext, Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { AuthService } from './auth.service';
import { DbService } from 'src/database/db.service';

@Injectable()
export class AdminGuard implements CanActivate {
  constructor(private readonly auth: AuthService, private readonly db: DbService) {}

  async canActivate(ctx: ExecutionContext) {
    const req = ctx.switchToHttp().getRequest<Request>();
    const cookieName = process.env.SESSION_COOKIE_NAME!;
    const sid = (req.signedCookies ?? {})[cookieName] || (req.cookies ?? {})[cookieName];
    if (!sid) return false;
    const session = await this.auth.getSession(sid);
    if (!session?.userId) return false;

    const u = await this.db.query(`SELECT role FROM users WHERE id=$1`, [session.userId]);
    return u.rows[0]?.role === 'admin';
  }
}