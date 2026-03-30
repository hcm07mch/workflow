/**
 * Supabase Client 설정
 *
 * 서버 사이드(App Router)와 클라이언트 사이드에서 각각 사용.
 */

import { createClient } from '@supabase/supabase-js';
import type { Database } from './database.types';

// ---------------------------------------------------------------------------
// 환경 변수
// ---------------------------------------------------------------------------

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

// ---------------------------------------------------------------------------
// 클라이언트 (브라우저 + 서버 컴포넌트에서 RLS 적용)
// ---------------------------------------------------------------------------

export function createSupabaseClient() {
  return createClient<Database>(supabaseUrl, supabaseAnonKey);
}

// ---------------------------------------------------------------------------
// 서비스 클라이언트 (서버 전용, RLS 우회 - 서비스 레이어 내부 사용)
// ---------------------------------------------------------------------------

export function createSupabaseServiceClient() {
  if (!supabaseServiceKey) {
    throw new Error('SUPABASE_SERVICE_ROLE_KEY is not set');
  }
  return createClient<Database>(supabaseUrl, supabaseServiceKey, {
    auth: { persistSession: false },
  });
}

export type SupabaseClient = ReturnType<typeof createSupabaseClient>;
export type SupabaseServiceClient = ReturnType<typeof createSupabaseServiceClient>;
