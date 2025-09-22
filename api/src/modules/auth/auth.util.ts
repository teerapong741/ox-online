import { UnauthorizedException } from "@nestjs/common";
import { AuthService } from "./auth.service";
import type { Request } from "express";

export function requireUserId(req: Request, auth: AuthService): Promise<number> {
  const name = process.env.SESSION_COOKIE_NAME!;
  const sid = (req.signedCookies ?? {})[name] || (req.cookies ?? {})[name];
  if (!sid) throw new UnauthorizedException('No session');
  return auth.getSession(sid).then(s => {
    if (!s?.userId) throw new UnauthorizedException('Invalid session');
    return s.userId as number;
  });
}