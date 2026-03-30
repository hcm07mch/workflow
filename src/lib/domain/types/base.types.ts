/**
 * 공통 기반 타입
 *
 * 모든 도메인 엔티티가 공유하는 기본 필드 정의.
 * Supabase row 구조와 1:1 매칭 + 서비스 레이어에서 재사용.
 */

// ============================================================================
// BASE TYPES
// ============================================================================

/** 모든 엔티티의 공통 필드 */
export interface BaseEntity {
  id: string;
  created_at: string;  // ISO 8601
  updated_at: string;  // ISO 8601
}

/** created_at만 가지는 엔티티 (activity_logs, document_approvals 등) */
export interface BaseImmutableEntity {
  id: string;
  created_at: string;
}

/** organization 소속 엔티티 */
export interface OrgScopedEntity extends BaseEntity {
  organization_id: string;
}

// ============================================================================
// UTILITY TYPES
// ============================================================================

/** JSON 확장 필드 (metadata, content, settings 등) */
export type JsonValue =
  | string
  | number
  | boolean
  | null
  | JsonValue[]
  | { [key: string]: JsonValue };

export type JsonObject = Record<string, JsonValue>;

/** Supabase 응답에서 관계 데이터를 포함할 때 사용 */
export type WithRelation<T, K extends string, R> = T & { [P in K]: R };

/** 생성 시 서버에서 자동 설정되는 필드 제외 */
export type CreateInput<T> = Omit<T, 'id' | 'created_at' | 'updated_at'>;

/** 수정 시 변경 불가능한 필드 제외, 나머지는 선택적 */
export type UpdateInput<T, ImmutableKeys extends keyof T = never> = Partial<
  Omit<T, 'id' | 'created_at' | 'updated_at' | ImmutableKeys>
>;

// ============================================================================
// PAGINATION
// ============================================================================

export interface PaginationParams {
  page?: number;
  limit?: number;
}

export interface PaginatedResult<T> {
  data: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

// ============================================================================
// SERVICE RESULT
// ============================================================================

export interface ServiceResult<T> {
  success: boolean;
  data?: T;
  error?: {
    code: string;
    message: string;
  };
}
