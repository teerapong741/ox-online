'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { apiGet, apiLogout, loginUrl } from '@/lib/api';
import ThemeToggle from './ThemeToggle';

type Me = {
  userId: number;
  email: string | null;
  name: string | null;
  avatar: string | null;
  role?: 'user' | 'admin';
} | null;

export default function TopNav() {
  const [me, setMe] = useState<Me>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiGet<Me>('/me')
      .then(setMe)
      .catch(() => setMe(null))
      .finally(() => setLoading(false));
  }, []);

  const onLogout = async () => {
    await apiLogout();
    location.href = '/';
  };

  return (
    <nav className="sticky top-0 z-20 backdrop-blur-xl border-b border-white/20 dark:border-white/10">
      <div className="mx-auto max-w-6xl px-4 py-3 flex items-center gap-6">
        <Link
          href="/"
          className="font-bold text-lg bg-gradient-to-r from-indigo-500 via-purple-500 to-cyan-400 bg-clip-text text-transparent hover:opacity-80 transition"
        >
          OX Online
        </Link>

        <div className="flex items-center gap-4 text-sm font-medium">
          <Link href="/leaderboard" className="nav-link">Leaderboard</Link>
          {me ? (
            <>
              <Link href="/play/bot" className="nav-link">Play Bot</Link>
              <Link href="/play/duel" className="nav-link">Duel</Link>
              {me.role === 'admin' && (
                <Link href="/admin/scores" className="nav-link text-pink-500 font-semibold">
                  Admin
                </Link>
              )}
            </>
          ) : (
            <>
              <a href={loginUrl('/play/bot')} className="nav-link">Play Bot</a>
              <a href={loginUrl('/play/duel')} className="nav-link">Duel</a>
            </>
          )}
          {me?.role === 'admin' && (
            <Link href="/admin/scores" className="nav-link text-pink-500 font-semibold">
              Admin
            </Link>
          )}
        </div>

        <div className="flex-1" />

        {loading ? (
          <span className="text-sm text-gray-500">…</span>
        ) : me ? (
          <div className="flex items-center gap-3">
            <Link
              href="/profile"
              className="px-3 py-1 rounded-md hover:bg-gray-100 dark:hover:bg-gray-800 transition"
            >
              {me.name || 'Profile'}
            </Link>
            <button
              onClick={onLogout}
              className="px-3 py-1 rounded-md bg-gradient-to-r from-cyan-500 to-blue-500 text-white hover:opacity-90 transition"
            >
              Logout
            </button>
            {me.avatar && (
              <img
                src={me.avatar}
                alt="avatar"
                className="w-9 h-9 rounded-full ring-2 ring-cyan-400/50 shadow-md"
              />
            )}
          </div>
        ) : (
          <a
            href={loginUrl()}
            className="px-3 py-1 rounded-md bg-gradient-to-r from-indigo-500 to-cyan-500 text-white hover:opacity-90 transition"
          >
            Login
          </a>
        )}

        <ThemeToggle />
      </div>
    </nav>
  );
}