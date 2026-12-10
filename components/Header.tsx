'use client';

import Link from 'next/link';
import { useSyncExternalStore } from 'react';
import Image from 'next/image';

const subscribeToStorage = (callback: () => void) => {
  window.addEventListener('storage', callback);
  window.addEventListener('local-storage-change', callback);

  return () => {
    window.removeEventListener('storage', callback);
    window.removeEventListener('local-storage-change', callback);
  };
};

const getLoginSnapshot = () => {
  return !!localStorage.getItem('forza_auth_token');
};

const getLoginServerSnapshot = () => false;

export default function Header() {
  const isLoggedIn = useSyncExternalStore(
    subscribeToStorage,
    getLoginSnapshot,
    getLoginServerSnapshot
  );

  const handleLoginToggle = (status: boolean) => {
    if (status) {
      localStorage.setItem('forza_auth_token', 'mock_token_12345');
    } else {
      localStorage.removeItem('forza_auth_token');
    }

    window.dispatchEvent(new Event('local-storage-change'));
  };

  return (
    <header className="flex justify-between items-center px-5 py-2 border-b border-zinc-800/80 bg-zinc-950/90 sticky top-0 backdrop-blur-md z-50">
      <div className="flex items-center gap-6">
        <Link
          href="/"
          className="flex items-center gap-2 hover:opacity-90 transition"
        >
          <Image
            src="/Logo.webp"
            alt="Forza Tuning Lab"
            width={270}
            height={50}
            priority
            className="w-auto h-10 object-contain"
          />
        </Link>

        {isLoggedIn && (
          <nav className="hidden md:flex items-center gap-5 text-xs font-semibold text-zinc-400">
            <Link href="/" className="hover:text-white transition">
              대시보드
            </Link>
            <Link href="/showcase" className="hover:text-white transition">
              쇼케이스
            </Link>
            <Link href="/garage" className="hover:text-white transition">
              가라지 ⭐
            </Link>
            <Link href="/tune" className="hover:text-white transition">
              튜닝 위저드
            </Link>
            <Link href="/telemetry" className="hover:text-white transition">
              텔레메트리
            </Link>
          </nav>
        )}
      </div>

      <div>
        {isLoggedIn ? (
          <button
            onClick={() => handleLoginToggle(false)}
            className="text-xs bg-zinc-900 hover:bg-zinc-800 text-zinc-400 hover:text-white px-4 py-2 rounded-xl border border-zinc-800 transition shadow-sm"
          >
            로그아웃
          </button>
        ) : (
          <button
            onClick={() => handleLoginToggle(true)}
            className="px-4 py-2 bg-orange-500 hover:bg-orange-400 text-white rounded-xl transition text-xs font-bold shadow-lg shadow-orange-500/20"
          >
            로그인하기 (테스트)
          </button>
        )}
      </div>
    </header>
  );
}