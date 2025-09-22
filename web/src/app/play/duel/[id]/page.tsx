'use client';
import { useEffect, useRef, useState } from 'react';
import { useParams } from 'next/navigation';
import { io, Socket } from 'socket.io-client';
import { API_BASE, apiGet, apiPost } from '@/lib/api';

type Participant = { side: 'X'|'O'; user_id: number|null; is_bot: boolean; bot_difficulty?: 'easy'|'medium'|'hard' };
type MatchSnapshot = {
  match: { id: number; status: 'pending'|'playing'|'finished'|'aborted'; board_state: string; turn_user_id: number|null; winner_user_id: number|null };
  participants: Participant[];
};
export type Me = { userId: number; email?: string | null; name?: string | null } | null;

export default function DuelMatchPage() {
  const params = useParams<{ id: string }>();
  const matchId = Number(params.id);

  const [snap, setSnap] = useState<MatchSnapshot | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [me, setMe] = useState<Me>(null);

  const sockRef = useRef<Socket | null>(null);
  const initialized = useRef(false);

  useEffect(() => {
    if (initialized.current) return;
    initialized.current = true;

    let active = true;

    (async () => {
      try {
        const m = await apiGet<Me>('/me');
        if (active) setMe(m);
      } catch {}

      try {
        await apiPost(`/matches/${matchId}/join`, {});
      } catch {}

      try {
        const initial = await apiGet<MatchSnapshot>(`/matches/${matchId}`);
        if (active) { setSnap(initial); setErr(null); }
      } catch (e: any) {
        if (active) setErr(e?.message || 'failed to load match');
      }

      if (!active) return;

      const socket = io(`${API_BASE}/duel`, { withCredentials: true, transports: ['websocket'] });
      sockRef.current = socket;

      socket.on('connect', () => socket.emit('duel:join', { matchId }));

      socket.on('duel:state', (s: MatchSnapshot) => {
        if (!active) return;
        setSnap(s);
        setErr(null);
      });

      socket.on('duel:joined', async () => {
        const fresh = await apiGet<MatchSnapshot>(`/matches/${matchId}`);
        if (active) { setSnap(fresh); setErr(null); }
      });

      socket.on('duel:error', (e: any) => {
        if (active) setErr(e?.message || 'error');
      });
    })();

    return () => {
      sockRef.current?.disconnect();
      sockRef.current = null;
    };
  }, [matchId]);

  const board    = snap?.match.board_state ?? '_________';
  const ended    = snap?.match.status === 'finished';
  const playersN = snap?.participants?.length ?? 0;
  const waiting  = !!snap && (snap.match.status === 'pending' || playersN < 2);

  const myId     = me?.userId ?? null;
  const mySide   = snap?.participants.find(p => p.user_id === myId)?.side ?? null;
  const isMyTurn = !!snap && snap.match.status === 'playing' && myId != null && snap.match.turn_user_id === myId;
  const turnSide = snap?.participants.find(p => p.user_id === snap?.match.turn_user_id)?.side ?? null;

  const sideX = snap?.participants.find(p => p.side === 'X');
  const sideO = snap?.participants.find(p => p.side === 'O');
  const isSpectator = !!snap && !snap.participants.some(p => p.user_id === myId);

  const play = (idx: number) => {
    const reqId = (crypto as any)?.randomUUID?.() || `${Date.now()}-${idx}-${Math.random().toString(36).slice(2,8)}`;
    sockRef.current?.emit('duel:move', { matchId, cellIndex: idx, reqId });
  };

  const copyLink = async () => {
    const link = typeof window !== 'undefined'
      ? window.location.href
      : `${process.env.NEXT_PUBLIC_WEB_BASE ?? ''}/play/duel/${matchId}`;
    try {
      await navigator.clipboard.writeText(link);
      setErr(null);
    } catch {
      setErr('Copy failed');
    }
  };

  return (
    <section className="mx-auto max-w-5xl">
      <header className="mb-6 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="game-logo">
            <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M4 12h16M12 4v16" className="stroke-current" strokeWidth="1.5" fill="none"/>
              <rect x="4" y="4" width="16" height="16" rx="2" ry="2" fill="none" className="stroke-current" strokeWidth="1" />
            </svg>
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight">Duel</h1>
          {snap && (
            <span className="badge-neutral ml-2">
              Room #{matchId}{isSpectator ? ' • Spectating' : ''}
            </span>
          )}
        </div>

        <div className="flex items-center gap-3">
          <button className="btn-ghost" onClick={copyLink}>Copy Link</button>
        </div>
      </header>

      <div
        className="relative rounded-2xl p-6 game-card"
        style={{
          background: 'linear-gradient(to bottom, hsl(var(--surface-1)), hsl(var(--surface-2)))'
        }}
      >
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 rounded-2xl"
          style={{
            background: 'radial-gradient(1200px 400px at 50% -10%, hsla(var(--color-primary),0.18), transparent 60%)'
          }}
        />

        {!snap && !err && (
          <div className="py-24 text-center">
            <p className="text-sm opacity-70">Loading…</p>
          </div>
        )}

        {snap && (
          <div className="grid md:grid-cols-[1fr_auto] gap-8 items-start">
            <div className="flex flex-col items-center">
              <div className="mb-3">
                {ended ? (
                  <span className="badge-win">
                    {snap.match.winner_user_id === myId
                      ? `You win!`
                      : snap.match.winner_user_id === null
                      ? 'Draw'
                      : 'You lose'}
                  </span>
                ) : waiting ? (
                  <span className="badge-neutral">
                    รอผู้เล่นคนอื่นเข้าร่วม… ส่งลิงก์นี้ให้เพื่อนได้เลย
                  </span>
                ) : (
                  <span className="badge-turn">
                    {isMyTurn ? `ถึงตาคุณเดิน ${mySide ? `(${mySide})` : ''}` : `รอคู่แข่งเดิน${turnSide ? ` (Turn: ${turnSide})` : ''}`}
                  </span>
                )}
              </div>

              <div className="board">
                {Array.from({ length: 9 }).map((_, i) => {
                  const mark = board[i];
                  const disabled =
                    ended ||
                    waiting ||
                    mark !== '_' ||
                    !isMyTurn ||
                    isSpectator;
                  return (
                    <button
                      key={i}
                      aria-label={`cell ${i}`}
                      disabled={disabled}
                      onClick={() => play(i)}
                      className="board-cell"
                    >
                      {mark !== '_' ? (
                        <span className={`mark ${mark === 'X' ? 'mark-x' : 'mark-o'}`}>{mark}</span>
                      ) : null}
                    </button>
                  );
                })}
              </div>

              {err && <p className="mt-3 text-sm text-red-500">{err}</p>}
            </div>

            <aside className="w-full md:w-[280px] space-y-3">
              <div className="panel">
                <div className="panel-title">Match</div>
                <div className="panel-row">
                  <span className="opacity-70">Status</span>
                  <span className="font-medium">{snap.match.status}</span>
                </div>
                <div className="panel-row">
                  <span className="opacity-70">Turn</span>
                  <span className="font-medium">
                    {ended ? '-' : (turnSide ?? (isMyTurn ? mySide ?? '-' : '-'))}
                  </span>
                </div>
                <div className="panel-row">
                  <span className="opacity-70">Players</span>
                  <span className="font-medium">{playersN}</span>
                </div>
              </div>

              <div className="panel">
                <div className="panel-title">Players</div>
                <div className="panel-row">
                  <span className="opacity-70">X</span>
                  <span className="font-medium">{sideX?.is_bot ? 'bot' : (sideX?.user_id ?? '-')}</span>
                </div>
                <div className="panel-row">
                  <span className="opacity-70">O</span>
                  <span className="font-medium">{sideO?.is_bot ? 'bot' : (sideO?.user_id ?? '-')}</span>
                </div>
                {!isSpectator && mySide && (
                  <div className="mt-2 text-xs opacity-80">คุณคือ <b>{mySide}</b></div>
                )}
                {isSpectator && (
                  <div className="mt-2 text-xs opacity-80">คุณกำลังดูอยู่ (กดเล่นไม่ได้)</div>
                )}
              </div>

              <div className="panel">
                <div className="panel-title">Share</div>
                <button className="btn-primary w-full" onClick={copyLink}>Copy room link</button>
                <p className="text-xs opacity-70 mt-2">ส่งลิงก์นี้ให้เพื่อนเพื่อเข้าร่วม</p>
              </div>
            </aside>
          </div>
        )}
      </div>
    </section>
  );
}