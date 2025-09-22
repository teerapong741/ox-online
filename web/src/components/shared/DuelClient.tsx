'use client';
import { useEffect, useRef, useState } from 'react';
import { io, Socket } from 'socket.io-client';

export default function DuelClient({ matchId }: { matchId: number }) {
  const [state, setState] = useState<any>(null);
  const sockRef = useRef<Socket | null>(null);

  useEffect(() => {
    const api = process.env.NEXT_PUBLIC_API_BASE!;
    const socket = io(`${api.replace(/^http/, 'ws')}/duel`, {
      withCredentials: true,
      transports: ['websocket'],
    });
    sockRef.current = socket;

    socket.on('connect', () => {
      socket.emit('duel:join', { matchId });
    });
    socket.on('duel:state', (snap) => setState(snap));
    socket.on('duel:error', (e) => console.warn('duel:error', e));
    socket.on('duel:ended', () => console.log('match ended'));

    return () => { socket.disconnect(); };
  }, [matchId]);

  const play = (idx: number) => {
    const rid = 
      (globalThis.crypto as any)?.randomUUID?.() || 
      `${Date.now()}-${idx}-${Math.random().toString(36).slice(2,8)}`;
    
    sockRef.current?.emit('duel:move', { matchId, cellIndex: idx, reqId: rid });
  };

  return (
    <div>
      <pre>{JSON.stringify(state, null, 2)}</pre>
      <div className="grid grid-cols-3 gap-2">
        {Array.from({ length: 9 }).map((_, i) => (
          <button key={i} onClick={() => play(i)} className="border p-6">
            {state?.match?.board_state?.[i] ?? '_'}
          </button>
        ))}
      </div>
    </div>
  );
}