/**
 * Auth Callback Route
 * GET /auth/callback  — Supabase OAuth/Magic Link 콜백 처리
 *
 * 1. 인증 코드 → 세션 교환
 * 2. public.users 테이블에 미등록 시 자동 생성 (첫 로그인)
 */

import { NextRequest, NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/infrastructure/supabase/server';

export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get('code');
  const redirectTo = searchParams.get('redirectTo') ?? '/';

  if (code) {
    const supabase = await createSupabaseServerClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);

    if (!error) {
      // 첫 로그인 시 users 테이블에 자동 등록
      await ensureUserExists(supabase);

      return NextResponse.redirect(`${origin}${redirectTo}`);
    }
  }

  // 코드 교환 실패 시 로그인 페이지로 리다이렉트
  return NextResponse.redirect(`${origin}/login?error=auth_callback_failed`);
}

/**
 * auth.users → public.users 동기화
 *
 * 이미 존재하면 무시, 미등록이면 member 역할로 생성.
 * organization_id가 없는 경우 — 첫 번째 조직에 자동 배정.
 * (실무에서는 초대 플로우로 대체 가능)
 */
async function ensureUserExists(supabase: Awaited<ReturnType<typeof createSupabaseServerClient>>) {
  const { data: { user: authUser } } = await supabase.auth.getUser();
  if (!authUser) return;

  // NOTE: @supabase/ssr v0.5.x 의 타입 추론이 supabase-js v2.100+ 와 호환되지 않아
  // 쿼리 결과가 never로 해석됨. 실제 런타임에는 정상 동작하므로 타입 단언 사용.
  // supabase gen types 또는 @supabase/ssr 업그레이드 시 제거 가능.

  // 이미 등록된 사용자인지 확인
  const { data: existing } = await supabase
    .from('users')
    .select('id')
    .eq('auth_id', authUser.id)
    .maybeSingle() as { data: { id: string } | null };

  if (existing) return;

  // 조직 조회 (첫 번째 조직에 배정)
  const { data: org } = await supabase
    .from('organizations')
    .select('id')
    .limit(1)
    .single() as { data: { id: string } | null };

  if (!org) return; // 조직이 없으면 등록 불가

  await (supabase.from('users') as any).insert({
    auth_id: authUser.id,
    email: authUser.email!,
    name: authUser.user_metadata?.full_name ?? authUser.email!.split('@')[0],
    organization_id: org.id,
    role: 'member',
  });
}
