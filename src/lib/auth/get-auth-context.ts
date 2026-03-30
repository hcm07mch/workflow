/**
 * API Route 인증 헬퍼
 *
 * Route Handler에서 인증된 사용자 정보 + 서비스 인스턴스를 한 번에 획득.
 *
 * 사용법:
 *   const auth = await getAuthContext();
 *   if (!auth.success) return auth.response;
 *   const { user, dbUser, services } = auth;
 */

import { NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/infrastructure/supabase/server';
import { createServices } from '@/lib/service-factory';
import type { User } from '@/lib/domain/types';
import type { UserRole } from '@/lib/domain/types';

// ============================================================================
// TYPES
// ============================================================================

export interface AuthContext {
  success: true;
  /** Supabase Auth user (auth.users) */
  authUser: { id: string; email: string };
  /** 앱 DB user (public.users) */
  dbUser: User;
  /** 현재 사용자 역할 */
  role: UserRole;
  /** 조직 ID */
  organizationId: string;
  /** 바로 사용 가능한 서비스 인스턴스 */
  services: ReturnType<typeof createServices>;
}

export interface AuthError {
  success: false;
  response: NextResponse;
}

export type AuthResult = AuthContext | AuthError;

// ============================================================================
// MAIN FUNCTION
// ============================================================================

/**
 * 인증 컨텍스트 추출
 *
 * 1. Supabase 세션에서 auth user 획득
 * 2. public.users 테이블에서 앱 user 조회
 * 3. 서비스 인스턴스 생성 (organizationId 바인딩)
 */
export async function getAuthContext(): Promise<AuthResult> {
  const supabase = await createSupabaseServerClient();

  // 1) Auth user 확인
  const {
    data: { user: authUser },
  } = await supabase.auth.getUser();

  if (!authUser || !authUser.email) {
    return {
      success: false,
      response: NextResponse.json(
        { error: { code: 'UNAUTHORIZED', message: '인증이 필요합니다.' } },
        { status: 401 },
      ),
    };
  }

  // 2) 앱 DB user 조회 (auth_id로 매핑)
  // NOTE: @supabase/ssr v0.5.x 타입 추론 이슈로 결과가 never로 해석됨 → 타입 단언 사용
  const { data: dbUser, error: userError } = await supabase
    .from('users')
    .select('*')
    .eq('auth_id', authUser.id)
    .eq('is_active', true)
    .single() as { data: User | null; error: unknown };

  if (userError || !dbUser) {
    return {
      success: false,
      response: NextResponse.json(
        {
          error: {
            code: 'USER_NOT_FOUND',
            message: '활성 사용자 계정을 찾을 수 없습니다.',
          },
        },
        { status: 403 },
      ),
    };
  }

  // 3) 서비스 인스턴스 생성
  const services = createServices(supabase, {
    organizationId: dbUser.organization_id,
  });

  return {
    success: true,
    authUser: { id: authUser.id, email: authUser.email },
    dbUser: dbUser as User,
    role: dbUser.role as UserRole,
    organizationId: dbUser.organization_id,
    services,
  };
}

// ============================================================================
// ROLE CHECK HELPERS
// ============================================================================

const ROLE_LEVELS: Record<UserRole, number> = {
  admin: 100,
  manager: 50,
  member: 10,
};

/**
 * 최소 역할 검증.
 * 실패 시 403 Response 반환, 성공 시 null.
 */
export function requireRole(
  currentRole: UserRole,
  minimumRole: UserRole,
): NextResponse | null {
  if (ROLE_LEVELS[currentRole] < ROLE_LEVELS[minimumRole]) {
    return NextResponse.json(
      {
        error: {
          code: 'FORBIDDEN',
          message: `이 작업은 ${minimumRole} 이상 권한이 필요합니다.`,
        },
      },
      { status: 403 },
    );
  }
  return null;
}
