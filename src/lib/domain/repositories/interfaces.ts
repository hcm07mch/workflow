/**
 * Repository 인터페이스
 *
 * 서비스 레이어와 데이터 접근 레이어의 경계.
 * 실제 구현(Supabase)은 infrastructure 레이어에서 담당.
 *
 * 설계 원칙:
 * - Read/Write 메서드를 하나의 인터페이스에 두되, 논리적으로 구분
 * - 목록 조회는 filter + pagination을 지원
 * - 단건 조회 실패 시 null 반환 (예외 아님)
 * - 쓰기 작업은 생성/수정된 엔티티를 반환
 */

import type {
  Project,
  ProjectWithRelations,
  ProjectDocument,
  ProjectDocumentWithRelations,
  DocumentApproval,
  DocumentApprovalWithUsers,
  ApprovalPolicyWithSteps,
  ActivityLog,
  ActivityLogWithActor,
  Client,
  User,
  JsonObject,
  PaginationParams,
  PaginatedResult,
} from '../types';
import type {
  ProjectStatus,
  DocumentStatus,
  DocumentType,
  ApprovalAction,
  ProjectListFilter,
  DocumentListFilter,
  ActivityLogFilter,
} from '../types';

// ============================================================================
// CLIENT REPOSITORY
// ============================================================================

export interface IClientRepository {
  // -- Read ------------------------------------------------------------------
  findById(id: string): Promise<Client | null>;
  findByOrganizationId(organizationId: string): Promise<Client[]>;
  findActiveByOrganizationId(organizationId: string): Promise<Client[]>;

  // -- Write -----------------------------------------------------------------
  create(data: {
    organization_id: string;
    name: string;
    contact_name?: string | null;
    contact_email?: string | null;
    contact_phone?: string | null;
    address?: string | null;
    notes?: string | null;
    metadata?: JsonObject;
  }): Promise<Client>;
  update(id: string, data: Partial<{
    name: string;
    contact_name: string | null;
    contact_email: string | null;
    contact_phone: string | null;
    address: string | null;
    notes: string | null;
    metadata: JsonObject;
    is_active: boolean;
  }>): Promise<Client>;
}

// ============================================================================
// PROJECT REPOSITORY
// ============================================================================

export interface IProjectRepository {
  // -- Read (단건) -----------------------------------------------------------
  findById(id: string): Promise<Project | null>;
  findByIdWithRelations(id: string): Promise<ProjectWithRelations | null>;

  // -- Read (목록) -----------------------------------------------------------
  findByOrganizationId(
    organizationId: string,
    filter?: ProjectListFilter,
    pagination?: PaginationParams,
  ): Promise<PaginatedResult<Project>>;

  findByClientId(clientId: string): Promise<Project[]>;

  // -- Write -----------------------------------------------------------------
  create(data: {
    organization_id: string;
    client_id: string;
    title: string;
    description?: string | null;
    code?: string | null;
    status?: ProjectStatus;
    owner_id?: string | null;
    start_date?: string | null;
    end_date?: string | null;
    total_amount?: number | null;
    currency?: string;
    metadata?: JsonObject;
  }): Promise<Project>;

  update(id: string, data: Partial<{
    title: string;
    description: string | null;
    code: string | null;
    status: ProjectStatus;
    owner_id: string | null;
    start_date: string | null;
    end_date: string | null;
    total_amount: number | null;
    currency: string;
    metadata: JsonObject;
  }>): Promise<Project>;
}

// ============================================================================
// DOCUMENT REPOSITORY
// ============================================================================

export interface IDocumentRepository {
  // -- Read (단건) -----------------------------------------------------------
  findById(id: string): Promise<ProjectDocument | null>;
  findByIdWithRelations(id: string): Promise<ProjectDocumentWithRelations | null>;

  // -- Read (목록) -----------------------------------------------------------
  findByProjectId(
    projectId: string,
    filter?: Omit<DocumentListFilter, 'project_id'>,
  ): Promise<ProjectDocument[]>;

  findByOrganizationId(
    organizationId: string,
    filter?: DocumentListFilter,
    pagination?: PaginationParams,
  ): Promise<PaginatedResult<ProjectDocument>>;

  // -- Read (집계) -----------------------------------------------------------
  countByProjectIdAndType(projectId: string, type: DocumentType): Promise<number>;

  // -- Write -----------------------------------------------------------------
  create(data: {
    project_id: string;
    type: DocumentType;
    title: string;
    status?: DocumentStatus;
    version?: number;
    content?: JsonObject;
    created_by?: string | null;
    metadata?: JsonObject;
  }): Promise<ProjectDocument>;

  update(id: string, data: Partial<{
    title: string;
    status: DocumentStatus;
    version: number;
    content: JsonObject;
    is_sent: boolean;
    sent_at: string | null;
    sent_by: string | null;
    sent_to: string | null;
    metadata: JsonObject;
  }>): Promise<ProjectDocument>;
}

// ============================================================================
// APPROVAL REPOSITORY
// ============================================================================

export interface IApprovalRepository {
  // -- Read (단건) -----------------------------------------------------------
  findById(id: string): Promise<DocumentApproval | null>;
  findPendingByDocumentId(documentId: string): Promise<DocumentApproval | null>;

  // -- Read (목록) -----------------------------------------------------------
  findByDocumentId(documentId: string): Promise<DocumentApproval[]>;
  findByDocumentIdWithUsers(documentId: string): Promise<DocumentApprovalWithUsers[]>;

  // -- Write -----------------------------------------------------------------
  create(data: {
    document_id: string;
    requested_by?: string | null;
    requested_at?: string;
    step?: number;
    comment?: string | null;
    metadata?: JsonObject;
  }): Promise<DocumentApproval>;

  update(id: string, data: Partial<{
    approver_id: string | null;
    action: ApprovalAction | null;
    actioned_at: string | null;
    comment: string | null;
  }>): Promise<DocumentApproval>;
}

// ============================================================================
// APPROVAL POLICY REPOSITORY
// ============================================================================

export interface IApprovalPolicyRepository {
  // -- Read ------------------------------------------------------------------
  /** 조직 + 문서 타입 전용 정책 조회 (document_type = null이면 조직 기본 정책) */
  findByOrgAndType(
    organizationId: string,
    documentType: string | null,
  ): Promise<ApprovalPolicyWithSteps | null>;

  findByIdWithSteps(id: string): Promise<ApprovalPolicyWithSteps | null>;

  findByOrganizationId(organizationId: string): Promise<ApprovalPolicyWithSteps[]>;

  // -- Write -----------------------------------------------------------------
  create(data: {
    organization_id: string;
    document_type?: string | null;
    required_steps: number;
    description?: string | null;
    is_active?: boolean;
    steps: { step: number; required_role: string; label?: string | null; assigned_user_id?: string | null }[];
  }): Promise<ApprovalPolicyWithSteps>;

  update(id: string, data: Partial<{
    required_steps: number;
    description: string | null;
    is_active: boolean;
  }>): Promise<ApprovalPolicyWithSteps>;

  delete(id: string): Promise<void>;
}

// ============================================================================
// ACTIVITY LOG REPOSITORY
// ============================================================================

export interface IActivityLogRepository {
  // -- Read ------------------------------------------------------------------
  findByEntity(
    entityType: string,
    entityId: string,
    pagination?: PaginationParams,
  ): Promise<ActivityLog[]>;

  findByProjectId(
    projectId: string,
    pagination?: PaginationParams,
  ): Promise<ActivityLog[]>;

  findByOrganizationId(
    organizationId: string,
    filter?: ActivityLogFilter,
    pagination?: PaginationParams,
  ): Promise<PaginatedResult<ActivityLogWithActor>>;

  // -- Write (INSERT only - 이력은 수정/삭제 불가) ---------------------------
  create(data: {
    organization_id: string;
    entity_type: string;
    entity_id: string;
    project_id?: string | null;
    action: string;
    actor_id?: string | null;
    description?: string | null;
    old_data?: JsonObject | null;
    new_data?: JsonObject | null;
    metadata?: JsonObject;
  }): Promise<ActivityLog>;
}

// ============================================================================
// USER REPOSITORY
// ============================================================================

export interface IUserRepository {
  findById(id: string): Promise<User | null>;
  findByAuthId(authId: string): Promise<User | null>;
  findByOrganizationId(organizationId: string): Promise<User[]>;
}
