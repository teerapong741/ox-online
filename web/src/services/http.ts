export async function http<T>(path: string, init: RequestInit = {}): Promise<T> {
  const base = typeof window === 'undefined' ? process.env.NEXT_PUBLIC_API_BASE : process.env.NEXT_PUBLIC_API_BASE;
  const res = await fetch(`${base}${path}`, {
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...(init.headers || {}) },
    ...init,
  });
  if (!res.ok) {
    const txt = await res.text();
    throw new Error(txt || res.statusText);
  }
  return (await res.json()) as T;
}