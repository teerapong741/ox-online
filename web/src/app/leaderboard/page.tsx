'use client';
import { useEffect, useMemo, useState } from 'react';
import { apiGet } from '@/lib/api';

type Resp<T> = { items: T[]; limit: number; offset: number; total?: number; hasMore?: boolean; };

export default function LeaderboardPage() {
  const [tab, setTab] = useState<'duel'|'bot'>('duel');
  const [order, setOrder] = useState<'elo'|'wins'|'streak'|'points'>('elo');
  const [rows, setRows] = useState<any[]>([]);
  const [offset, setOffset] = useState(0);
  const [hasMore, setHasMore] = useState(true);
  const [err, setErr] = useState<string|null>(null);
  const [loading, setLoading] = useState(false);
  const limit = 50;

  useEffect(() => {
    setOrder(tab === 'duel' ? 'elo' : 'points');
    setOffset(0);
  }, [tab]);

  const metricHint = useMemo(() => {
    if (tab === 'bot') return 'Points: ชนะบอท +1, แพ้ -1, ครบ 3 ชนะติด +1 (แมตช์ที่ 3 รวม +2)';
    if (order === 'elo') return 'Elo: จัดอันดับจาก Duel ระหว่างผู้เล่น';
    if (order === 'wins') return 'Wins (เฉพาะ Duel)';
    return 'Best streak (เฉพาะ Duel)';
  }, [tab, order]);

  const load = async (t = tab, o = order, off = offset) => {
    setErr(null); setLoading(true);
    try {
      const r = await apiGet<Resp<any>>(`/leaderboard?mode=${t}&order=${o}&limit=${limit}&offset=${off}`);
      setRows(r.items);
      setHasMore(typeof r.hasMore === 'boolean' ? r.hasMore : r.items.length === limit);
    } catch (e:any) {
      setErr(e.message); setRows([]); setHasMore(false);
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { load(); }, []);
  useEffect(() => { load(tab, order, offset); }, [tab, order, offset]);

  const fmt = (iso: string | null) => (iso ? new Date(iso).toLocaleString() : '-');

  return (
    <section className="mx-auto max-w-5xl space-y-4">
      <header className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="game-logo">
            <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M4 12h16M12 4v16" className="stroke-current" strokeWidth="1.5" fill="none"/>
              <rect x="4" y="4" width="16" height="16" rx="2" ry="2" fill="none" className="stroke-current" strokeWidth="1" />
            </svg>
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight">Leaderboard</h1>
          <span className="badge-neutral ml-2">{metricHint}</span>
        </div>

        <div className="flex items-center gap-2">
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

          <label className="flex items-center gap-2 text-sm">
            Sort by:
            <select
              value={order}
              onChange={(e)=>{ setOrder(e.target.value as any); setOffset(0); }}
              className="ui-field"
            >
              {tab === 'duel' ? (
                <>
                  <option value="elo">Elo</option>
                  <option value="wins">Wins</option>
                  <option value="streak">Best streak</option>
                </>
              ) : (
                <>
                  <option value="points">Points</option>
                  <option value="wins">Wins</option>
                </>
              )}
            </select>
          </label>
        </div>
      </header>

      <div className="relative rounded-2xl p-4 game-card" style={{ background:'linear-gradient(to bottom, hsl(var(--surface-1)), hsl(var(--surface-2)))' }}>
        <div aria-hidden className="pointer-events-none absolute inset-0 rounded-2xl"
            style={{ background:'radial-gradient(1200px 400px at 50% -10%, hsla(var(--color-primary),0.14), transparent 60%)' }} />

        <div className="mb-3 flex items-center gap-3 justify-end relative">
          <button onClick={()=>setOffset(Math.max(0, offset - limit))} disabled={offset===0 || loading} className="btn-ghost disabled:opacity-50">Prev</button>
          <button onClick={()=>hasMore && !loading && setOffset(offset + limit)} disabled={!hasMore || loading} className="btn-primary disabled:opacity-50">Next</button>
        </div>

        <div className="overflow-x-auto relative">
          <table className="min-w-full bg-[hsl(var(--surface-1))] text-[hsl(var(--color-fg))] rounded-xl overflow-hidden">
            <thead>
              {tab === 'duel' ? (
                <tr className="[&>th]:text-left [&>th]:px-3 [&>th]:py-2 border-b border-[hsl(var(--surface-3))]">
                  <th>#</th><th>Name</th><th>Elo</th><th>W</th><th>L</th><th>D</th><th>Best streak</th><th>Last match</th>
                </tr>
              ) : (
                <tr className="[&>th]:text-left [&>th]:px-3 [&>th]:py-2 border-b border-[hsl(var(--surface-3))]">
                  <th>#</th><th>Name</th><th>Points</th><th>W</th><th>L</th><th>D</th><th>Last match</th>
                </tr>
              )}
            </thead>
            <tbody>
              {loading && rows.length === 0 && Array.from({ length: 8 }).map((_, i) => (
                <tr key={`s-${i}`} className="[&>td]:px-3 [&>td]:py-2 border-b border-[hsl(var(--surface-3))]">
                  <td colSpan={8}><div className="h-4 w-full animate-pulse bg-[hsl(var(--surface-2))] rounded" /></td>
                </tr>
              ))}

              {!loading && rows.map((r: any, i: number) => (
                <tr key={r.id} className="[&>td]:px-3 [&>td]:py-2 border-b border-[hsl(var(--surface-3))] hover:bg-[hsl(var(--surface-2))]">
                  <td>{offset + i + 1}</td>
                  <td className="flex items-center gap-2">
                    {r.avatar_url && <img src={r.avatar_url} alt="avatar" className="w-6 h-6 rounded-full" />}
                    <a className="hover:underline" href={`/profile?user=${r.id}`}>{r.display_name ?? `user-${r.id}`}</a>
                  </td>

                  {tab === 'duel' ? (
                    <>
                      <td>{r.elo_rating}</td>
                      <td>{r.wins}</td>
                      <td>{r.losses}</td>
                      <td>{r.draws}</td>
                      <td>{r.best_streak}</td>
                      <td>{fmt(r.last_match_at)}</td>
                    </>
                  ) : (
                    <>
                      <td>{r.points ?? 0}</td>
                      <td>{r.wins}</td>
                      <td>{r.losses}</td>
                      <td>{r.draws}</td>
                      <td>{fmt(r.last_match_at)}</td>
                    </>
                  )}
                </tr>
              ))}

              {!loading && rows.length === 0 && (
                <tr><td colSpan={8} className="px-3 py-6 text-center text-sm opacity-70">ยังไม่มีข้อมูลในโหมดนี้</td></tr>
              )}
            </tbody>
          </table>
        </div>

        {err && <p className="mt-3 text-sm text-red-500 relative">{err}</p>}
      </div>
    </section>
  );
}