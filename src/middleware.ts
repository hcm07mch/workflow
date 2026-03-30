/**
 * Next.js Middleware
 *
 * 모든 요청에 대해 Supabase 세션을 갱신(refresh)한다.
 * - 만료된 토큰을 자동 갱신하여 쿠키에 반영
 * - 인증이 필요한 경로에 미인증 사용자 접근 차단
 *
 * 참고: 실제 비즈니스 인가(역할 검증 등)는 서비스 레이어에서 처리.
 * 미들웨어는 "로그인 여부"만 검사한다.
 */

import { NextResponse, type NextRequest } from 'next/server';
import { createServerClient } from '@supabase/ssr';

/** 인증 없이 접근 가능한 경로 */
const PUBLIC_PATHS = [
  '/login',
  '/auth/callback',
];

function isPublicPath(pathname: string): boolean {
  return PUBLIC_PATHS.some((p) => pathname.startsWith(p));
}

function isApiRoute(pathname: string): boolean {
  return pathname.startsWith('/api/');
}

export async function middleware(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet: { name: string; value: string; options?: Record<string, unknown> }[]) {
          // 요청 쿠키에 반영 (다운스트림 서버 컴포넌트용)
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          // 응답 쿠키에 반영 (브라우저 갱신용)
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  // 세션 갱신 (만료된 토큰 자동 refresh)
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const { pathname } = request.nextUrl;

  // 정적 파일, _next 요청 등은 무시
  if (
    pathname.startsWith('/_next') ||
    pathname.startsWith('/favicon') ||
    pathname.includes('.')
  ) {
    return supabaseResponse;
  }

  // 공개 경로는 인증 불필요
  if (isPublicPath(pathname)) {
    return supabaseResponse;
  }

  // 미인증 사용자 차단
  if (!user) {
    if (isApiRoute(pathname)) {
      return NextResponse.json(
        { error: { code: 'UNAUTHORIZED', message: '인증이 필요합니다.' } },
        { status: 401 },
      );
    }
    // UI 페이지 → 로그인으로 리다이렉트
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = '/login';
    redirectUrl.searchParams.set('redirectTo', pathname);
    return NextResponse.redirect(redirectUrl);
  }

  return supabaseResponse;
}

export const config = {
  matcher: [
    /*
     * _next/static, _next/image, favicon.ico 등 정적 파일 제외
     */
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};
