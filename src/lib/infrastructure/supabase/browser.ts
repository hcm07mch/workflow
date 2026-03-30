/**
 * 브라우저용 Supabase 클라이언트 (싱글톤)
 *
 * Client Component에서 Auth 호출(로그인, 로그아웃 등)에 사용.
 * SSR 클라이언트(server.ts)와 분리 — 브라우저에서만 import.
 */

import { createBrowserClient } from '@supabase/ssr';
import type { Database } from './database.types';

export function createSupabaseBrowserClient() {
  return createBrowserClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
  );
}
