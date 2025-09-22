'use client';
import { useEffect, useState } from 'react';
import { apiGet, loginUrl } from '@/lib/api';

type Me = { userId: number } | null;

export default function Page() {
  const [me, setMe] = useState<Me>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiGet<Me>('/me')
      .then(setMe)
      .catch(() => setMe(null))
      .finally(() => setLoading(false));
  }, []);

  return (
    <section className="space-y-6">
      <h1 className="text-3xl font-bold">ยินดีต้อนรับสู่ OX Online</h1>
      <p>เลือกเล่นกับบอท (Easy/Medium/Hard) หรือชวนเพื่อนแข่งแบบ Duel (Realtime + Elo).</p>

      {loading ? (
        <div>Loading...</div>
      ) : me ? (
        <div className="flex gap-3">
          <a href="/play/bot" className="glass px-4 py-2 rounded bg-black">Play Bot</a>
          <a href="/play/duel" className="glass px-4 py-2 rounded border">Duel</a>
          <a href="/leaderboard" className="glass px-4 py-2 rounded border">Leaderboard</a>
        </div>
      ) : (
        <div className="flex gap-3">
          <a
            href={loginUrl('/play/bot')}
            className="glass px-4 py-2 rounded-md bg-gradient-to-r from-indigo-500 to-cyan-500 text-white hover:opacity-90 transition"
          >
            Play Bot
          </a>
          <a
            href={loginUrl('/play/duel')}
            className="glass px-4 py-2 rounded-md bg-gradient-to-r from-indigo-500 to-cyan-500 text-white hover:opacity-90 transition"
          >
            Duel
          </a>
          <a href="/leaderboard" className="glass px-4 py-2 rounded border">Leaderboard</a>
        </div>
      )}
    </section>
  );
}