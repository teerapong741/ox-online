import { Controller, Get, Req, UnauthorizedException } from '@nestjs/common';
import type { Request } from 'express';
import { AuthService } from './auth.service';
import { DbService } from 'src/database/db.service';

@Controller()
export class MeController {
  constructor(
    private readonly auth: AuthService,
    private readonly db: DbService,
  ) {}

  @Get('me')
  async me(@Req() req: Request) {
    const cookieName = process.env.SESSION_COOKIE_NAME!;
    const sid = (req.signedCookies ?? {})[cookieName] || (req.cookies ?? {})[cookieName];
    if (!sid) throw new UnauthorizedException('No session');

    const sess = await this.auth.getSession(sid);
    if (!sess) throw new UnauthorizedException('Session expired');

    const roleRes = await this.db.query(`SELECT role FROM users WHERE id=$1`, [sess.userId]);
    const role = roleRes.rows[0]?.role ?? 'user';

    return {
      userId: sess.userId,
      email: sess.email ?? null,
      name: sess.name ?? null,
      avatar: sess.avatar ?? null,
      role
    };
  }
}