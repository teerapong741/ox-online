'use client';
import { useEffect, useState } from 'react';
import { apiGet, apiPost } from '@/lib/api';

type Participant = { side: 'X'|'O'; user_id: number|null; is_bot: boolean; bot_difficulty?: 'easy'|'medium'|'hard' };
type MatchSnapshot = {
  match: { id: number; status: 'pending'|'playing'|'finished'|'aborted'; board_state: string; turn_user_id: number|null; winner_user_id: number|null; winner_is_bot: boolean };
  participants: Participant[];
};

export default function PlayBotPage() {
  const [difficulty, setDifficulty] = useState<'easy' | 'medium' | 'hard'>('easy');
  const [humanSide, setHumanSide] = useState<'X' | 'O'>('X');
  const [snap, setSnap] = useState<MatchSnapshot | null>(null);
  const [err, setErr] = useState<string| null>(null);
  const [busy, setBusy] = useState(false);

  const start = async () => {
    setErr(null);
    setBusy(true);
    try {
      const r = await apiPost<{ matchId: number }>('/matches/bot', { difficulty, humanSide });
      const s = await apiGet<MatchSnapshot>(`/matches/${r.matchId}`);
      setSnap(s);
    } catch (e:any) {
      setErr(e.message ?? 'failed to start');
    } finally {
      setBusy(false);
    }
  };

  const clickCell = async (idx: number) => {
    if (!snap || busy) return;
    try {
      setBusy(true);
      await apiPost(`/matches/${snap.match.id}/move`, { cellIndex: idx });
      const s = await apiGet<MatchSnapshot>(`/matches/${snap.match.id}`);
      setSnap(s);
      setErr(null);
    } catch (e:any) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };

  useEffect(() => { setErr(null); }, [difficulty, humanSide]);

  const cell = (i: number) => snap?.match.board_state?.[i] ?? '_';
  const ended = snap?.match.status === 'finished';

  const human = snap?.participants.find(p => !p.is_bot)?.user_id ?? null;
  const bot   = snap?.participants.find(p =>  p.is_bot)?.bot_difficulty ?? difficulty;
  const myTurn = !!snap && snap.match.status === 'playing' && snap.match.turn_user_id === human;
  const botTurn = !!snap && snap.match.status === 'playing' && snap.match.turn_user_id === null;

  const youSide = snap?.participants.find(p => p.user_id === human)?.side ?? humanSide;
  const botSide = youSide === 'X' ? 'O' : 'X';

  return (
    <section className="mx-auto max-w-5xl">
      <header className="mb-6 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="game-logo">
            <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M4 4h16v16H4z" fill="none"/>
              <path d="M7 7h10v10H7zM4 12h16M12 4v16" className="stroke-current" strokeWidth="1.5" fill="none"/>
            </svg>
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight">Play Bot</h1>
          {snap ? (
            <span className="badge-neutral ml-2">{youSide} vs {botSide} • Bot: {bot}</span>
          ) : null}
        </div>

        {!snap && (
          <div className="flex items-center gap-3">
            <label className="flex items-center gap-2">
              <span className="text-sm opacity-70">Difficulty</span>
              <select
                value={difficulty}
                onChange={(e)=>setDifficulty(e.target.value as any)}
                className="ui-field"
              >
                <option>easy</option>
                <option>medium</option>
                <option>hard</option>
              </select>
            </label>
            <label className="flex items-center gap-2">
              <span className="text-sm opacity-70">You play as</span>
              <select
                value={humanSide}
                onChange={(e)=>setHumanSide(e.target.value as any)}
                className="ui-field"
              >
                <option>X</option>
                <option>O</option>
              </select>
            </label>
            <button onClick={start} disabled={busy} className="btn-primary">
              {busy ? 'Starting…' : 'Start'}
            </button>
          </div>
        )}
      </header>

      <div
        className="relative rounded-2xl p-6 game-card"
        style={{
          background:
            'linear-gradient(to bottom, hsl(var(--surface-1)), hsl(var(--surface-2)))'
        }}
      >
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 rounded-2xl"
          style={{
            background:
              'radial-gradient(1200px 400px at 50% -10%, hsla(var(--color-primary),0.18), transparent 60%)'
          }}
        />

        {!snap && (
          <div className="py-24 text-center">
            <p className="text-sm opacity-70 mb-4">เลือกความยากและฝั่งก่อนเริ่ม</p>
            <button onClick={start} disabled={busy} className="btn-primary text-base px-6 py-3">
              {busy ? 'Starting…' : 'Start Game'}
            </button>
          </div>
        )}

        {snap && (
          <div className="grid md:grid-cols-[1fr_auto] gap-8 items-start">
            <div className="flex flex-col items-center">
              <div className="mb-3">
                {ended ? (
                  <span className="badge-win">
                    {snap.match.winner_user_id === human
                      ? 'You win! + GG'
                      : snap.match.winner_is_bot
                        ? 'Bot wins!'
                        : snap.match.winner_user_id === null
                          ? 'Draw'
                          : 'You lose'}
                  </span>
                ) : myTurn ? (
                  <span className="badge-turn">ถึงตาคุณเดิน ({youSide})</span>
                ) : botTurn ? (
                  <span className="badge-neutral">Bot กำลังคิด… ({botSide})</span>
                ) : (
                  <span className="badge-neutral">กำลังเล่น…</span>
                )}
              </div>

              <div className="board">
                {Array.from({ length: 9 }).map((_, i) => {
                  const mark = cell(i);
                  return (
                    <button
                      key={i}
                      aria-label={`cell ${i}`}
                      disabled={ended || mark !== '_' || busy || botTurn}
                      onClick={() => clickCell(i)}
                      className="board-cell"
                    >
                      {mark !== '_' ? (
                        <span className={`mark ${mark === 'X' ? 'mark-x' : 'mark-o'}`}>{mark}</span>
                      ) : null}
                    </button>
                  );
                })}
              </div>

              <div className="mt-5 flex items-center gap-3">
                {ended ? (
                  <button onClick={() => setSnap(null)} className="btn-primary">Play again</button>
                ) : (
                  <button onClick={async () => {
                    setSnap(null);
                    await start();
                  }} className="btn-ghost">Restart</button>
                )}
                {busy && <span className="text-sm opacity-70">Processing…</span>}
              </div>

              {err && <p className="mt-3 text-sm text-red-500">{err}</p>}
            </div>

            <aside className="w-full md:w-[260px] space-y-3">
              <div className="panel">
                <div className="panel-title">Match</div>
                <div className="panel-row">
                  <span className="opacity-70">Status</span>
                  <span>{snap.match.status}</span>
                </div>
                <div className="panel-row">
                  <span className="opacity-70">You</span>
                  <span className="font-semibold">{youSide}</span>
                </div>
                <div className="panel-row">
                  <span className="opacity-70">Bot</span>
                  <span className="font-semibold">{botSide} • {bot}</span>
                </div>
              </div>

              <div className="panel">
                <div className="panel-title">How to play</div>
                <p className="text-sm opacity-80">คลิกช่องว่างเพื่อวาง {youSide}. ชนะเมื่อเรียง 3 ตัวตรง.</p>
              </div>
            </aside>
          </div>
        )}
      </div>
    </section>
  );
}