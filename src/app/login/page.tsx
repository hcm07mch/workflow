'use client';

/**
 * 로그인 페이지
 *
 * 지원 방식:
 * - Email Magic Link (기본)
 * - OAuth (Supabase에 provider 설정 시 자동 활성화)
 */

import { useRef, useState } from 'react';
import { createSupabaseBrowserClient } from '@/lib/infrastructure/supabase/browser';

function getSupabase() {
  return createSupabaseBrowserClient();
}

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // lazy init — 실제 함수 호출 시에만 클라이언트 생성
  const supabaseRef = useRef<ReturnType<typeof getSupabase> | null>(null);
  function getClient() {
    if (!supabaseRef.current) {
      supabaseRef.current = getSupabase();
    }
    return supabaseRef.current;
  }

  async function handleMagicLink(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const redirectTo = new URLSearchParams(window.location.search).get('redirectTo') ?? '/';

    const { error: authError } = await getClient().auth.signInWithOtp({
      email,
      options: {
        emailRedirectTo: `${window.location.origin}/auth/callback?redirectTo=${encodeURIComponent(redirectTo)}`,
      },
    });

    setLoading(false);

    if (authError) {
      setError(authError.message);
    } else {
      setSent(true);
    }
  }

  async function handleOAuth(provider: 'google' | 'kakao') {
    const redirectTo = new URLSearchParams(window.location.search).get('redirectTo') ?? '/';

    await getClient().auth.signInWithOAuth({
      provider,
      options: {
        redirectTo: `${window.location.origin}/auth/callback?redirectTo=${encodeURIComponent(redirectTo)}`,
      },
    });
  }

  return (
    <div className="login-container">
      <div className="login-card">
        {/* 헤더 */}
        <div className="text-center mb-6">
          <h1 className="text-xl font-semibold text-gray-900">KKA Workflow</h1>
          <p className="text-sm text-gray-500 mt-1">업무 관리 시스템에 로그인</p>
        </div>

        {sent ? (
          /* 메일 발송 완료 */
          <div className="text-center py-4">
            <div className="text-2xl mb-3">✉️</div>
            <p className="text-sm text-gray-700 font-medium mb-1">인증 메일을 발송했습니다</p>
            <p className="text-xs text-gray-500">
              <strong>{email}</strong> 메일함을 확인해 주세요.
            </p>
            <button
              type="button"
              className="mt-4 text-xs text-gray-400 hover:text-gray-600 underline"
              onClick={() => { setSent(false); setEmail(''); }}
            >
              다른 이메일로 로그인
            </button>
          </div>
        ) : (
          <>
            {/* Magic Link 폼 */}
            <form onSubmit={handleMagicLink} className="flex flex-col gap-3">
              <div>
                <label htmlFor="email" className="block text-xs font-medium text-gray-600 mb-1">
                  이메일
                </label>
                <input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@company.co.kr"
                  required
                  autoFocus
                  className="login-input"
                />
              </div>

              {error && (
                <p className="text-xs text-red-500">{error}</p>
              )}

              <button
                type="submit"
                disabled={loading || !email}
                className="login-button"
              >
                {loading ? '발송 중...' : '로그인 링크 받기'}
              </button>
            </form>

            {/* 구분선 */}
            <div className="login-divider">
              <span>또는</span>
            </div>

            {/* OAuth 버튼들 */}
            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => handleOAuth('google')}
                className="login-oauth-button"
              >
                Google로 계속
              </button>
              <button
                type="button"
                onClick={() => handleOAuth('kakao')}
                className="login-oauth-button"
              >
                카카오로 계속
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
