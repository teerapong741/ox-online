'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { apiPost } from '@/lib/api';

export default function DuelLobbyPage() {
  const [joinId, setJoinId] = useState('');
  const [loadingCreate, setLoadingCreate] = useState(false);
  const [loadingJoin, setLoadingJoin] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const router = useRouter();

  const create = async () => {
    setErr(null);
    setLoadingCreate(true);
    try {
      const r = await apiPost<{ matchId: number }>('/matches');
      router.push(`/play/duel/${r.matchId}`);
    } catch (e: any) {
      setErr(e?.message || 'สร้างห้องไม่สำเร็จ');
    } finally {
      setLoadingCreate(false);
    }
  };

  const join = async () => {
    const code = (joinId || '').trim();
    if (!/^\d+$/.test(code)) {
      setErr('กรุณากรอก Match ID เป็นตัวเลข');
      return;
    }
    setErr(null);
    setLoadingJoin(true);
    try {
      router.push(`/play/duel/${code}`);
    } finally {
      setLoadingJoin(false);
    }
  };

  const paste = async () => {
    try {
      const text = await navigator.clipboard.readText();
      setJoinId(text.trim());
      setErr(null);
    } catch {
      setErr('ไม่สามารถอ่านคลิปบอร์ดได้');
    }
  };

  const onKeyJoin = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') join();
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
          <span className="badge-neutral ml-2">สร้างห้อง หรือ เข้าร่วมห้องด้วยรหัส</span>
        </div>
      </header>

      <div
        className="relative rounded-2xl p-6 game-card"
        style={{ background: 'linear-gradient(to bottom, hsl(var(--surface-1)), hsl(var(--surface-2)))' }}
      >
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 rounded-2xl"
          style={{
            background: 'radial-gradient(1200px 400px at 50% -10%, hsla(var(--color-primary),0.18), transparent 60%)'
          }}
        />

        <div className="grid md:grid-cols-2 gap-6 relative">
          <div className="panel">
            <div className="panel-title">สร้างห้องใหม่</div>
            <p className="text-sm opacity-80 mb-4">กดเพื่อสร้างห้องแล้วส่งลิงก์ให้เพื่อน</p>
            <button onClick={create} disabled={loadingCreate} className="btn-primary">
              {loadingCreate ? 'Creating…' : 'Create match'}
            </button>
          </div>

          <div className="panel">
            <div className="panel-title">เข้าร่วมด้วย Match ID</div>
            <div className="flex items-center gap-2">
              <input
                value={joinId}
                onChange={(e) => { setJoinId(e.target.value); setErr(null); }}
                onKeyDown={onKeyJoin}
                placeholder="เช่น 12345"
                className="ui-field flex-1"
                inputMode="numeric"
              />
              <button onClick={paste} className="btn-ghost">Paste</button>
              <button onClick={join} disabled={loadingJoin} className="btn-primary">
                {loadingJoin ? 'Joining…' : 'Join'}
              </button>
            </div>
            <p className="text-xs opacity-70 mt-2">
              ได้รหัสจากเพื่อน? วางแล้วกด Join ได้เลย
            </p>
          </div>
        </div>

        {err && <p className="mt-4 text-sm text-red-500">{err}</p>}
      </div>
    </section>
  );
}