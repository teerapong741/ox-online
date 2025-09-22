import { Controller, Get, Query, Res, Req, Post, HttpException, HttpStatus } from '@nestjs/common';
import type { Response, Request } from 'express';
import { AuthService } from './auth.service';

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Get('login')
  async login(@Res() res: Response) {
    const url = await this.auth.buildLoginRedirectURL();
    return res.redirect(url);
  }

  @Get('google/callback')
  async callback(@Query('code') code: string, @Query('state') state: string, @Res() res: Response) {
    if (!code || !state) {
      throw new HttpException('Missing code/state', HttpStatus.BAD_REQUEST);
    }
    const sid = await this.auth.handleOAuthCallback({ code, state });

    const cookieName = process.env.SESSION_COOKIE_NAME!;
    const isProd = process.env.NODE_ENV === 'production';

    res.cookie(cookieName, sid, {
      httpOnly: true,
      signed: true,
      sameSite: 'lax',
      secure: isProd,
      path: '/',
      maxAge: Number(process.env.SESSION_TTL_SECONDS ?? 604800) * 1000,
    });

    const back = process.env.WEB_BASE_URL || 'http://localhost:3000';
    return res.redirect(back);
  }

  @Post('logout')
  async logout(@Req() req: Request, @Res() res: Response) {
    const cookieName = process.env.SESSION_COOKIE_NAME!;
    const sid = (req.signedCookies ?? {})[cookieName] || (req.cookies ?? {})[cookieName];
    if (sid) await this.auth.deleteSession(sid);

    res.clearCookie(cookieName, { path: '/' });
    return res.status(204).send();
  }
}