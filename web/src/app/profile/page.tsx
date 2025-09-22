'use client';
import { useEffect, useState } from 'react';
import { apiGet } from '@/lib/api';
import Link from 'next/link';

type Me = { 
  userId: number;
  email: string | null;
  name: string | null;
  avatar: string | null 
} | null;

type DuelSummary = {
  elo_rating: number;
  games: number;
  wins: number; losses: number; draws: number;
  best_streak: number;
  last_match_at: string | null;
  last_elo: number | null;
  rating_history: { match_id: number|null; rating_before: number; rating_after: number; delta: number; created_at: string }[];
};
type BotSummary = {
  points: number;
  bot_win_streak: number;
  games: number;
  wins: number; losses: number; draws: number;
  points_history?: { match_id: number|null; delta: number; reason: string; created_at: string }[];
};
type Summary = {
  user: { id: number; display_name: string|null; avatar_url: string|null; elo_rating: number };
  duel: DuelSummary;
  bot: BotSummary;
};
type PointsReason = 'bot_win'|'bot_win_bonus'|'bot_loss'|'bot_draw';
const reasonLabel = (r: PointsReason) => ({
  bot_win: 'Win',
  bot_win_bonus: 'Win (streak bonus)',
  bot_loss: 'Loss',
  bot_draw: 'Draw',
}[r] ?? r);
const reasonClass = (r: PointsReason) => (
  r === 'bot_win' || r === 'bot_win_bonus' ? 'text-emerald-500' :
  r === 'bot_loss' ? 'text-red-400' :
  'opacity-80'
);

export default function ProfilePage() {
  const [me, setMe] = useState<Me>(null);
  const [sum, setSum] = useState<Summary | null>(null);
  const [tab, setTab] = useState<'duel' | 'bot'>('duel');
  const [err, setErr] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  
  useEffect(() => {
    (async () => {
      try {
        const m = await apiGet<Me>('/me');
        if (!m?.userId) { setErr('not logged in'); setLoading(false); return; }
        setMe(m);
        const s = await apiGet<Summary>(`/users/${m.userId}/summary?history=20&pointsHistory=20`);
        setSum(s);
      } catch {
        setErr('not logged in');
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  if (err) return <p className="text-red-500">{err}</p>;

  if (loading || !me || !sum) {
    return (
      <section className="mx-auto max-w-5xl space-y-4">
        <div className="h-8 w-48 animate-pulse bg-[hsl(var(--surface-2))] rounded" />
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-full animate-pulse bg-[hsl(var(--surface-2))]" />
          <div className="space-y-2">
            <div className="h-4 w-56 animate-pulse bg-[hsl(var(--surface-2))] rounded" />
            <div className="h-3 w-40 animate-pulse bg-[hsl(var(--surface-2))] rounded" />
          </div>
        </div>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="panel">
              <div className="h-3 w-16 mb-2 animate-pulse bg-[hsl(var(--surface-2))] rounded" />
              <div className="h-6 w-20 animate-pulse bg-[hsl(var(--surface-2))] rounded" />
            </div>
          ))}
        </div>
      </section>
    );
  }

  const { user: u, duel: d, bot: b } = sum;
  const fmt = (iso: string | null) => (iso ? new Date(iso).toLocaleString() : '-');

  return (
    <section className="mx-auto max-w-5xl space-y-5 relative rounded-2xl p-4"
      style={{ 
        background:'linear-gradient(to bottom, hsl(var(--surface-1)), hsl(var(--surface-2)))',
        minHeight: '100vh'
      }}
    >
      <header className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          {u.avatar_url ? (
            <img
              src={u.avatar_url}
              alt="avatar"
              className="w-14 h-14 rounded-full ring-2 ring-[hsla(var(--color-primary),.35)]"
            />
          ) : (
            <div className="w-14 h-14 rounded-full grid place-items-center bg-[hsl(var(--surface-2))] border border-[hsl(var(--surface-3))]">
              <span className="text-sm opacity-70">No avatar</span>
            </div>
          )}
          <div>
            <h1 className="text-2xl font-extrabold tracking-tight">
              {u.display_name ?? me.email ?? `user-${u.id}`}
            </h1>
            <div className="mt-1 flex flex-wrap items-center gap-2">
              <span className="badge-neutral">Elo: <b>{u.elo_rating}</b></span>
              <span className="badge-neutral">Points (Bot): <b>{b.points}</b></span>
              {d.last_match_at && <span className="badge-neutral">Last match: {fmt(d.last_match_at)}</span>}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <Link href="/play/duel" className="btn-primary">Play Duel</Link>
          <Link href="/play/bot" className="btn-ghost">Play Bot</Link>
        </div>
      </header>

      <div className="inline-flex rounded-xl overflow-hidden border border-[hsl(var(--surface-3))]">
        <button
          className={`px-3 py-1.5 ${tab==='duel' ? 'bg-[hsl(var(--surface-2))]' : 'bg-[hsl(var(--surface-1))]'}`}
          onClick={() => setTab('duel')}
        >Duel</button>
        <button
          className={`px-3 py-1.5 ${tab==='bot' ? 'bg-[hsl(var(--surface-2))]' : 'bg-[hsl(var(--surface-1))]'}`}
          onClick={() => setTab('bot')}
        >Bot</button>
      </div>

      {tab === 'duel' ? (
        <SummaryCard>
          <div className="grid grid-cols-2 md:grid-cols-6 gap-3 relative">
            <Stat label="Games" value={d.games} />
            <Stat label="Wins" value={d.wins} />
            <Stat label="Losses" value={d.losses} />
            <Stat label="Draws" value={d.draws} />
            <Stat label="Best streak" value={d.best_streak} />
            <Stat label="Last Elo" value={d.last_elo ?? u.elo_rating} />
          </div>
        </SummaryCard>
      ) : (
        <SummaryCard>
          <div className="grid grid-cols-2 md:grid-cols-6 gap-3 relative">
            <Stat label="Games" value={b.games} />
            <Stat label="Wins" value={b.wins} />
            <Stat label="Losses" value={b.losses} />
            <Stat label="Draws" value={b.draws} />
            <Stat label="Points" value={b.points} />
            <Stat label="Bot Streak" value={b.bot_win_streak} />
          </div>
        </SummaryCard>
      )}

      {tab === 'duel' ? (
        <Card title="Recent Elo Changes" action={<Link href="/leaderboard" className="text-sm underline opacity-80 hover:opacity-100">View Leaderboard</Link>}>
          {(d.rating_history?.length ?? 0) === 0 ? (
            <p className="panel text-sm opacity-80">ยังไม่มีประวัติการเปลี่ยน Elo — ลองเล่นสักเกมก่อนนะ</p>
          ) : (
            <div className="table-scroll">
              <table className="table-sticky min-w-full text-[hsl(var(--color-fg))]">
                <thead>
                  <tr className="[&>th]:text-left [&>th]:px-3 [&>th]:py-2 border-b border-[hsl(var(--surface-3))]">
                    <th>Date</th><th>Match</th><th>Before</th><th>After</th><th>Δ</th>
                  </tr>
                </thead>
                <tbody>
                  {d.rating_history.map((h, i) => (
                    <tr key={i} className="[&>td]:px-3 [&>td]:py-2 border-b border-[hsl(var(--surface-3))] hover:bg-[hsl(var(--surface-2))]">
                      <td>{fmt(h.created_at)}</td>
                      <td>{h.match_id ?? 'adjustment'}</td>
                      <td>{h.rating_before}</td>
                      <td>{h.rating_after}</td>
                      <td className={h.delta >= 0 ? 'text-emerald-500' : 'text-red-400'}>
                        {h.delta >= 0 ? `+${h.delta}` : h.delta}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      ) : (
        <Card title="Recent Points Changes">
          {(b.points_history?.length ?? 0) === 0 ? (
            <p className="panel text-sm opacity-80">ยังไม่มีประวัติคะแนนโหมดบอท</p>
          ) : (
            <div className="table-scroll">
              <table className="table-sticky min-w-full text-[hsl(var(--color-fg))]">
                <thead>
                  <tr className="[&>th]:text-left [&>th]:px-3 [&>th]:py-2 border-b border-[hsl(var(--surface-3))]">
                    <th>Date</th><th>Match</th><th>Δ</th><th>Reason</th>
                  </tr>
                </thead>
                <tbody>
                  {b.points_history!.map((h, i) => (
                    <tr key={i} className="[&>td]:px-3 [&>td]:py-2 border-b border-[hsl(var(--surface-3))] hover:bg-[hsl(var(--surface-2))]">
                      <td>{fmt(h.created_at)}</td>
                      <td>{h.match_id ?? '-'}</td>
                      <td className={h.delta >= 0 ? 'text-emerald-500' : 'text-red-400'}>
                        {h.delta >= 0 ? `+${h.delta}` : h.delta}
                      </td>
                      <td className={`text-xs ${reasonClass(h.reason as PointsReason)}`}>
                        {reasonLabel(h.reason as PointsReason)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      )}
    </section>
  );
}

function SummaryCard({ children }: { children: React.ReactNode }) {
  return (
    <div
      className="relative rounded-2xl p-4 game-card"
      style={{ background:'linear-gradient(to bottom, hsl(var(--surface-1)), hsl(var(--surface-2)))' }}
    >
      <div aria-hidden className="pointer-events-none absolute inset-0 rounded-2xl"
            style={{ background:'radial-gradient(1200px 400px at 50% -10%, hsla(var(--color-primary),0.12), transparent 60%)' }} />
      {children}
    </div>
  );
}
function Card({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div
      className="relative rounded-2xl p-4 game-card"
      style={{ background:'linear-gradient(to bottom, hsl(var(--surface-1)), hsl(var(--surface-2)))' }}
    >
      <div className="flex items-center justify-between mb-2">
        <h2 className="font-semibold">{title}</h2>
        {action}
      </div>
      {children}
    </div>
  );
}
function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="panel">
      <div className="text-xs opacity-70">{label}</div>
      <div className="text-xl font-bold">{value}</div>
    </div>
  );
}