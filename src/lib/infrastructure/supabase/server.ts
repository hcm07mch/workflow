/**
 * Supabase SSR 클라이언트
 *
 * Next.js App Router의 Server Component / Route Handler에서 사용.
 * 쿠키 기반 세션을 자동으로 읽고 갱신한다.
 */

import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import type { Database } from './database.types';

/**
 * Server Component / Route Handler용 Supabase 클라이언트
 * 요청마다 새로 생성해야 함 (cookies()가 요청 스코프).
 */
export async function createSupabaseServerClient() {
  const cookieStore = await cookies();

  return createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet: { name: string; value: string; options?: Record<string, unknown> }[]) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options),
            );
          } catch {
            // Server Component에서는 쿠키 설정이 불가능 (읽기 전용).
            // Route Handler / Server Action에서만 정상 동작.
          }
        },
      },
    },
  );
}
