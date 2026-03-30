/**
 * 도메인 엔티티 타입
 *
 * Supabase 테이블 row와 1:1 대응.
 * 서비스 레이어와 프론트엔드 양쪽에서 공용.
 */

import type { BaseEntity, BaseImmutableEntity, OrgScopedEntity, JsonObject } from './base.types';
import type {
  ProjectStatus,
  DocumentStatus,
  DocumentType,
  ApprovalAction,
  UserRole,
} from './status.types';

// ============================================================================
// ORGANIZATION
// ============================================================================

export interface Organization extends BaseEntity {
  name: string;
  slug: string;
  settings: JsonObject;
}

// ============================================================================
// USER
// ============================================================================

export interface User extends OrgScopedEntity {
  auth_id: string | null;
  email: string;
  name: string;
  role: UserRole;
  is_active: boolean;
}

// ============================================================================
// CLIENT
// ============================================================================

export interface Client extends OrgScopedEntity {
  name: string;
  contact_name: string | null;
  contact_email: string | null;
  contact_phone: string | null;
  address: string | null;
  notes: string | null;
  metadata: JsonObject;
  is_active: boolean;
}

// ============================================================================
// PROJECT (중심 엔티티)
// ============================================================================

export interface Project extends OrgScopedEntity {
  client_id: string;
  title: string;
  description: string | null;
  code: string | null;
  status: ProjectStatus;
  owner_id: string | null;
  start_date: string | null;  // YYYY-MM-DD
  end_date: string | null;    // YYYY-MM-DD
  total_amount: number | null;
  currency: string;
  metadata: JsonObject;
}

/** Project + 연관 데이터 조회 시 */
export interface ProjectWithRelations extends Project {
  client: Client;
  owner: User | null;
  documents: ProjectDocument[];
}

// ============================================================================
// PROJECT DOCUMENT
// ============================================================================

export interface ProjectDocument extends BaseEntity {
  project_id: string;
  type: DocumentType;
  status: DocumentStatus;
  version: number;
  title: string;
  content: JsonObject;
  is_sent: boolean;
  sent_at: string | null;
  sent_by: string | null;
  sent_to: string | null;
  created_by: string | null;
  metadata: JsonObject;
}

/** Document + 연관 데이터 조회 시 */
export interface ProjectDocumentWithRelations extends ProjectDocument {
  project: Project;
  creator: User | null;
  sender: User | null;
  approvals: DocumentApproval[];
  latest_approval: DocumentApproval | null;
}

// ============================================================================
// DOCUMENT APPROVAL
// ============================================================================

/**
 * 승인 이력은 immutable (INSERT only).
 * updated_at 없음.
 */
export interface DocumentApproval extends BaseImmutableEntity {
  document_id: string;
  requested_by: string | null;
  requested_at: string;
  approver_id: string | null;
  action: ApprovalAction | null;  // null = 대기 중
  actioned_at: string | null;
  step: number;
  comment: string | null;
  metadata: JsonObject;
}

/** Approval + 사용자 정보 */
export interface DocumentApprovalWithUsers extends DocumentApproval {
  requester: User | null;
  approver: User | null;
}

// ============================================================================
// APPROVAL POLICY (다단계 승인 정책)
// ============================================================================

/** 조직별·문서타입별 승인 단계 정책 */
export interface ApprovalPolicy extends BaseEntity {
  organization_id: string;
  document_type: DocumentType | null; // null = 조직 기본 정책
  required_steps: number;
  description: string | null;
  is_active: boolean;
}

/** 정책 + 단계별 설정 포함 */
export interface ApprovalPolicyWithSteps extends ApprovalPolicy {
  steps: ApprovalPolicyStep[];
}

/** 승인 정책의 개별 단계 설정 */
export interface ApprovalPolicyStep {
  id: string;
  policy_id: string;
  step: number;
  required_role: UserRole;
  label: string | null;          // UI 표시명 (예: '팀장 승인', '대표 승인')
  assigned_user_id: string | null; // 특정 사용자 지정 (null = 역할 기반)
  created_at: string;
}

// ============================================================================
// ACTIVITY LOG
// ============================================================================

/**
 * 활동 이력은 immutable (INSERT only).
 * updated_at 없음.
 */
export interface ActivityLog extends BaseImmutableEntity {
  organization_id: string;
  entity_type: string;
  entity_id: string;
  project_id: string | null;
  action: string;
  actor_id: string | null;
  description: string | null;
  old_data: JsonObject | null;
  new_data: JsonObject | null;
  metadata: JsonObject;
}

/** ActivityLog + actor 정보 */
export interface ActivityLogWithActor extends ActivityLog {
  actor: User | null;
}

// ============================================================================
// 문서 content 타입별 정의 (커스텀 확장 포인트)
// ============================================================================

/**
 * 문서 타입별 content JSON의 기본 구조.
 * 실제 필드는 회사별로 확장.
 * 코어에서는 빈 인터페이스로 두고, 커스텀 레이어에서 extend.
 */

/** 견적서 content */
export interface EstimateContent {
  items?: Array<{
    name: string;
    quantity: number;
    unit_price: number;
    amount: number;
    description?: string;
  }>;
  subtotal?: number;
  tax?: number;
  total?: number;
  notes?: string;
  valid_until?: string;  // YYYY-MM-DD
  [key: string]: unknown;
}

/** 계약서 content */
export interface ContractContent {
  terms?: string;
  special_conditions?: string;
  contract_date?: string;
  effective_date?: string;
  expiry_date?: string;
  [key: string]: unknown;
}

/** 캠페인 안내문 content */
export interface CampaignContent {
  platform?: string;
  objective?: string;
  budget?: number;
  schedule_start?: string;
  schedule_end?: string;
  target_audience?: string;
  [key: string]: unknown;
}

/** 보고서 content */
export interface ReportContent {
  period_start?: string;
  period_end?: string;
  summary?: string;
  metrics?: Record<string, number>;
  [key: string]: unknown;
}

/**
 * 문서 타입 → content 타입 매핑
 */
export interface DocumentContentMap {
  estimate: EstimateContent;
  contract: ContractContent;
  campaign: CampaignContent;
  report: ReportContent;
}

/**
 * 타입 안전한 문서 (제네릭)
 *
 * @example
 * const estimate: TypedProjectDocument<'estimate'> = ...;
 * estimate.content.items  // OK - EstimateContent 타입
 */
export interface TypedProjectDocument<T extends DocumentType> extends Omit<ProjectDocument, 'type' | 'content'> {
  type: T;
  content: DocumentContentMap[T];
}
