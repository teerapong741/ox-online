'use client';
import { useEffect, useState } from 'react';
import { API_BASE, apiGet, apiPost } from '@/lib/api';

type Me = { userId: number; email: string|null; name: string|null; avatar: string|null } | null;

export default function AdminScoresPage() {
  const [me, setMe] = useState<Me>(null);
  const [uBan, setUBan] = useState('');
  const [uUnban, setUUnban] = useState('');
  const [adjUser, setAdjUser] = useState('');
  const [adjDelta, setAdjDelta] = useState(0);
  const [adjReason, setAdjReason] = useState('');
  const [msg, setMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const csvUrl = `${API_BASE}/admin/export/leaderboard.csv`;

  useEffect(() => {
    apiGet<Me>('/me').then(setMe).catch(() => setMe(null));
  }, []);

  const ban = async () => {
    setMsg(null);
    await apiPost('/admin/ranked/ban', { userId: Number(uBan), reason: 'manual ban' })
      .then(() => setMsg({ type: 'success', text: 'User banned' }))
      .catch(e => setMsg({ type: 'error', text: e.message }));
  };

  const unban = async () => {
    setMsg(null);
    await apiPost('/admin/ranked/unban', { userId: Number(uUnban) })
      .then(() => setMsg({ type: 'success', text: 'User unbanned' }))
      .catch(e => setMsg({ type: 'error', text: e.message }));
  };

  const adjust = async () => {
    setMsg(null);
    await apiPost('/admin/score/adjust', { userId: Number(adjUser), delta: Number(adjDelta), reason: adjReason })
      .then(() => setMsg({ type: 'success', text: 'Elo adjusted' }))
      .catch(e => setMsg({ type: 'error', text: e.message }));
  };

  return (
    <section className="space-y-6">
      <h1 className="text-2xl font-bold bg-gradient-to-r from-indigo-400 via-purple-400 to-cyan-400 bg-clip-text text-transparent">
        Admin – Scores
      </h1>
      <p className="text-sm text-gray-600 dark:text-gray-400">
        * สิทธิ์จริงตรวจสอบฝั่งเซิร์ฟเวอร์ (RBAC) – ถ้าไม่ใช่ admin จะถูกปฏิเสธ
      </p>

      <div className="grid sm:grid-cols-2 gap-6">
        <div className="p-4 rounded-lg border border-white/20 dark:border-white/10 bg-white/70 dark:bg-gray-900/50 backdrop-blur space-y-3">
          <h2 className="font-semibold">Ban from ranked</h2>
          <div className="flex items-center gap-2">
            <input
              value={uBan}
              onChange={e=>setUBan(e.target.value)}
              placeholder="User ID"
              className="border px-2 py-1 rounded w-32 bg-transparent dark:border-gray-700"
            />
            <button
              onClick={ban}
              className="px-3 py-1 rounded-md bg-gradient-to-r from-red-500 to-pink-500 text-white hover:opacity-90"
            >
              Ban
            </button>
          </div>
        </div>

        <div className="p-4 rounded-lg border border-white/20 dark:border-white/10 bg-white/70 dark:bg-gray-900/50 backdrop-blur space-y-3">
          <h2 className="font-semibold">Unban</h2>
          <div className="flex items-center gap-2">
            <input
              value={uUnban}
              onChange={e=>setUUnban(e.target.value)}
              placeholder="User ID"
              className="border px-2 py-1 rounded w-32 bg-transparent dark:border-gray-700"
            />
            <button
              onClick={unban}
              className="px-3 py-1 rounded-md bg-gradient-to-r from-emerald-500 to-teal-500 text-white hover:opacity-90"
            >
              Unban
            </button>
          </div>
        </div>

        <div className="p-4 rounded-lg border border-white/20 dark:border-white/10 bg-white/70 dark:bg-gray-900/50 backdrop-blur space-y-3 sm:col-span-2">
          <h2 className="font-semibold">Adjust Elo</h2>
          <div className="flex flex-wrap items-center gap-2">
            <input
              value={adjUser}
              onChange={e=>setAdjUser(e.target.value)}
              placeholder="User ID"
              className="border px-2 py-1 rounded w-32 bg-transparent dark:border-gray-700"
            />
            <input
              type="number"
              value={adjDelta}
              onChange={e=>setAdjDelta(Number(e.target.value))}
              placeholder="Δ"
              className="border px-2 py-1 rounded w-32 bg-transparent dark:border-gray-700"
            />
            <input
              value={adjReason}
              onChange={e=>setAdjReason(e.target.value)}
              placeholder="Reason"
              className="border px-2 py-1 rounded flex-1 bg-transparent dark:border-gray-700"
            />
            <button
              onClick={adjust}
              className="px-3 py-1 rounded-md bg-gradient-to-r from-indigo-500 to-cyan-500 text-white hover:opacity-90"
            >
              Apply
            </button>
          </div>
        </div>
      </div>

      <div className="p-4 rounded-lg border border-white/20 dark:border-white/10 bg-white/70 dark:bg-gray-900/50 backdrop-blur">
        <h2 className="font-semibold mb-2">Export Leaderboard</h2>
        <a
          href={csvUrl}
          className="px-3 py-1 rounded-md bg-gradient-to-r from-purple-500 to-pink-500 text-white hover:opacity-90 inline-block"
        >
          Download CSV
        </a>
      </div>

      {msg && (
        <div
          className={`px-3 py-2 rounded-md text-sm ${
            msg.type === 'success'
              ? 'bg-emerald-100 dark:bg-emerald-900/30 text-emerald-700 dark:text-emerald-300'
              : 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-300'
          }`}
        >
          {msg.text}
        </div>
      )}
    </section>
  );
}