'use client';

/**
 * UserNav — 상단 사용자 정보 + 로그아웃 버튼
 *
 * 인증된 화면의 TopBar에 배치.
 */

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createSupabaseBrowserClient } from '@/lib/infrastructure/supabase/browser';

interface UserInfo {
  email: string;
  name: string;
}

export function UserNav() {
  const [user, setUser] = useState<UserInfo | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);
  const router = useRouter();

  useEffect(() => {
    const supabase = createSupabaseBrowserClient();
    supabase.auth.getUser().then(({ data: { user: authUser } }) => {
      if (authUser) {
        setUser({
          email: authUser.email ?? '',
          name: authUser.user_metadata?.full_name ?? authUser.email?.split('@')[0] ?? '',
        });
      }
    });
  }, []);

  async function handleLogout() {
    setLoggingOut(true);
    await fetch('/api/auth/logout', { method: 'POST' });
    router.push('/login');
    router.refresh();
  }

  if (!user) return null;

  return (
    <div className="flex items-center gap-3 text-sm">
      <span className="text-gray-500">{user.name}</span>
      <button
        type="button"
        onClick={handleLogout}
        disabled={loggingOut}
        className="text-xs text-gray-400 hover:text-gray-600 transition-colors"
      >
        {loggingOut ? '로그아웃 중...' : '로그아웃'}
      </button>
    </div>
  );
}
