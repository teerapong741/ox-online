import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

const PROTECTED = [/^\/play(\/|$)/, /^\/profile(\/|$)/, /^\/admin(\/|$)/];

export function middleware(req: NextRequest) {
  const url = req.nextUrl;
  const path = url.pathname;
  const needAuth = PROTECTED.some((re) => re.test(path));
  const hasSession = req.cookies.has(process.env.NEXT_PUBLIC_SESSION_COOKIE_NAME!);

  if (needAuth && !hasSession) {
    const login = new URL('/auth/login', url);
    login.searchParams.set('next', path);
    return NextResponse.redirect(login);
  }
  return NextResponse.next();
}
export const config = { matcher: ['/((?!_next|api|favicon.ico).*)'] };