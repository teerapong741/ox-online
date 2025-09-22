'use client';
import { useEffect, useState } from 'react';

export function Me() {
  const [me, setMe] = useState<any>(null);
  const [err, setErr] = useState<string | null>(null);

  async function getMe() {
    try {
      const api = process.env.NEXT_PUBLIC_API_BASE!;

      const response = await fetch(`${api}/me`, { credentials: 'include' });
      if (!response.ok) {
        throw new Error('Not logged in');
      }

      setMe(response.json());
    } catch (error: any) {
      setErr(error?.message ?? 'Not logged in');
    }
  }

  useEffect(() => {
    getMe();
  }, []);

  if (err) return <p>{err}</p>;
  if (!me) return <p>loading...</p>;

  return (
    <div className="mt-4">
      <p>Hi, {me.name ?? me.email ?? me.userId}</p>
      {me.avatar && <img src={me.avatar} alt="avatar" width={48} height={48} />}
    </div>
  );
}