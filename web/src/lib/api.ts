export const API_BASE = process.env.NEXT_PUBLIC_API_BASE!;
const API_PREFIX = process.env.NEXT_PUBLIC_API_PREFIX ?? '/api';

async function handle<T>(res: Response): Promise<T> {
  if (!res.ok) {
    const msg = await res.text().catch(() => `${res.statusText}`);
    throw new Error(`${res.status} ${msg}`);
  }
  return res.json() as T;
}

function joinUrl(base: string, path: string) {
  if (/^https?:\/\//.test(path)) return path;
  const p = path.startsWith('/') ? path : `/${path}`;
  const prefix = API_PREFIX.endsWith('/') ? API_PREFIX.slice(0, -1) : API_PREFIX;
  const baseClean = base.endsWith('/') ? base.slice(0, -1) : base;
  return `${baseClean}${prefix}${p}`;
}

export async function apiGet<T>(path: string): Promise<T> {
  return handle<T>(
    await fetch(joinUrl(API_BASE, path), {
      credentials: 'include',
      cache: 'no-store',
    }),
  );
}

export async function apiPost<T>(path: string, body?: any): Promise<T> {
  return handle<T>(
    await fetch(joinUrl(API_BASE, path), {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: body ? JSON.stringify(body) : undefined,
    }),
  );
}

export function loginUrl(next?: string) {
  const u = new URL(joinUrl(API_BASE, '/auth/login'));
  if (next) u.searchParams.set('next', next);
  return u.toString();
}

export async function apiLogout(): Promise<void> {
  const res = await fetch(joinUrl(API_BASE, '/auth/logout'), {
    method: 'POST',
    credentials: 'include',
  });
  if (!res.ok) throw new Error('logout failed');
}