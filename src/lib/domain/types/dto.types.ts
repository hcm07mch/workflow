/**
 * DTO (Data Transfer Object) 타입
 *
 * 생성/수정/상태전이 등 서비스 레이어 입력용.
 * 엔티티 타입과 분리하여서 API 경계를 명확하게 함.
 */

import type { JsonObject } from './base.types';
import type {
  ProjectStatus,
  DocumentStatus,
  DocumentType,
  ApprovalAction,
  UserRole,
} from './status.types';
import type { DocumentContentMap } from './entities.types';

// ============================================================================
// CLIENT DTO
// ============================================================================

export interface CreateClientInput {
  name: string;
  contact_name?: string;
  contact_email?: string;
  contact_phone?: string;
  address?: string;
  notes?: string;
  metadata?: JsonObject;
}

export interface UpdateClientInput {
  name?: string;
  contact_name?: string | null;
  contact_email?: string | null;
  contact_phone?: string | null;
  address?: string | null;
  notes?: string | null;
  metadata?: JsonObject;
  is_active?: boolean;
}

// ============================================================================
// PROJECT DTO
// ============================================================================

export interface CreateProjectInput {
  client_id: string;
  title: string;
  description?: string;
  code?: string;
  owner_id?: string;
  start_date?: string;
  end_date?: string;
  total_amount?: number;
  currency?: string;
  metadata?: JsonObject;
}

/** 기본 정보 수정 (상태 변경은 별도 DTO) */
export interface UpdateProjectInput {
  title?: string;
  description?: string | null;
  code?: string | null;
  owner_id?: string | null;
  start_date?: string | null;
  end_date?: string | null;
  total_amount?: number | null;
  currency?: string;
  metadata?: JsonObject;
}

/** 프로젝트 상태 전이 요청 */
export interface TransitionProjectInput {
  project_id: string;
  to_status: ProjectStatus;
  reason?: string;  // 변경 사유 (activity_log에 기록)
}

// ============================================================================
// PROJECT DOCUMENT DTO
// ============================================================================

/** 범용 문서 생성 */
export interface CreateDocumentInput {
  project_id: string;
  type: DocumentType;
  title: string;
  content?: JsonObject;
  metadata?: JsonObject;
}

/** 타입별 문서 생성 (타입 안전) */
export interface CreateTypedDocumentInput<T extends DocumentType> {
  project_id: string;
  type: T;
  title: string;
  content?: DocumentContentMap[T];
  metadata?: JsonObject;
}

/** 문서 내용 수정 */
export interface UpdateDocumentInput {
  title?: string;
  content?: JsonObject;
  metadata?: JsonObject;
}

/** 타입별 문서 수정 (타입 안전) */
export interface UpdateTypedDocumentInput<T extends DocumentType> {
  title?: string;
  content?: Partial<DocumentContentMap[T]>;
  metadata?: JsonObject;
}

/** 문서 발송 요청 */
export interface SendDocumentInput {
  document_id: string;
  sent_to: string;  // 발송 대상 (이메일 등)
}

// ============================================================================
// DOCUMENT APPROVAL DTO
// ============================================================================

/** 승인 요청 */
export interface RequestApprovalInput {
  document_id: string;
  comment?: string;
}

/** 승인/반려 처리 */
export interface ProcessApprovalInput {
  approval_id: string;
  comment?: string;
}

/** 승인 요청 취소 */
export interface CancelApprovalInput {
  approval_id: string;
  comment?: string;
}

// ============================================================================
// APPROVAL POLICY DTO
// ============================================================================

/** 승인 정책 생성 */
export interface CreateApprovalPolicyInput {
  document_type?: DocumentType;
  required_steps: number;
  description?: string;
  steps: {
    step: number;
    required_role: UserRole;
    label?: string;
    assigned_user_id?: string;
  }[];
}

/** 승인 정책 수정 */
export interface UpdateApprovalPolicyInput {
  required_steps?: number;
  description?: string;
  is_active?: boolean;
  steps?: {
    step: number;
    required_role: UserRole;
    label?: string;
    assigned_user_id?: string;
  }[];
}

// ============================================================================
// ACTIVITY LOG DTO
// ============================================================================

/** 이력 기록 (서비스 레이어 내부 사용) */
export interface CreateActivityLogInput {
  entity_type: string;
  entity_id: string;
  project_id?: string;
  action: string;
  actor_id?: string;
  description?: string;
  old_data?: JsonObject;
  new_data?: JsonObject;
  metadata?: JsonObject;
}

// ============================================================================
// USER DTO
// ============================================================================

export interface CreateUserInput {
  email: string;
  name: string;
  role?: UserRole;
}

export interface UpdateUserInput {
  name?: string;
  role?: UserRole;
  is_active?: boolean;
}

// ============================================================================
// ORGANIZATION DTO
// ============================================================================

export interface CreateOrganizationInput {
  name: string;
  slug: string;
  settings?: JsonObject;
}

export interface UpdateOrganizationInput {
  name?: string;
  settings?: JsonObject;
}

// ============================================================================
// QUERY / FILTER DTO
// ============================================================================

/** 프로젝트 목록 필터 */
export interface ProjectListFilter {
  status?: ProjectStatus | ProjectStatus[];
  client_id?: string;
  owner_id?: string;
  search?: string;  // title, code 검색
  start_date_from?: string;
  start_date_to?: string;
}

/** 문서 목록 필터 */
export interface DocumentListFilter {
  project_id?: string;
  type?: DocumentType | DocumentType[];
  status?: DocumentStatus | DocumentStatus[];
  is_sent?: boolean;
  created_by?: string;
}

/** 활동 이력 필터 */
export interface ActivityLogFilter {
  entity_type?: string;
  entity_id?: string;
  project_id?: string;
  actor_id?: string;
  action?: string;
  date_from?: string;
  date_to?: string;
}
