/**
 * 상태값 타입 정의
 * 
 * 설계 원칙:
 * - 데이터베이스: TEXT + CHECK constraint
 * - TypeScript: literal union types
 * - 상태 메타데이터: 별도 상수 객체로 관리
 * 
 * 변경 시 주의:
 * - 이 파일 수정 시 00001_core_schema.sql의 CHECK constraint도 함께 수정
 * - 00002_rls_policies.sql의 뷰(v_*)에도 반영 필요
 */

// ============================================================================
// PROJECT STATUS
// ============================================================================

/**
 * 프로젝트 상태
 * 
 * 상태 흐름:
 * draft → quoted → contracted → paid → running → completed
 *       ↘ rejected
 *                              ↘ refunded
 *                                    ↘ paused → running
 * 모든 상태 → cancelled (admin only)
 */
export const PROJECT_STATUSES = [
  'draft',       // 생성만 된 상태
  'quoted',      // 견적 전달 완료
  'rejected',    // 고객 거절
  'contracted',  // 계약 완료
  'paid',        // 입금 완료
  'running',     // 작업 진행 중
  'paused',      // 일시 중지
  'completed',   // 작업 완료
  'refunded',    // 환불 처리
  'cancelled',   // 취소
] as const;

export type ProjectStatus = typeof PROJECT_STATUSES[number];

/**
 * 프로젝트 상태 메타데이터 (UI 표시용)
 */
export const PROJECT_STATUS_META: Record<ProjectStatus, {
  label: string;
  description: string;
  sortOrder: number;
  color: string;  // Tailwind color
}> = {
  draft:      { label: '초안',      description: '작성 중인 프로젝트',  sortOrder: 1,  color: 'gray' },
  quoted:     { label: '견적완료',  description: '견적서 전달 완료',   sortOrder: 2,  color: 'blue' },
  rejected:   { label: '거절',      description: '고객이 거절함',      sortOrder: 3,  color: 'red' },
  contracted: { label: '계약완료',  description: '계약 체결됨',        sortOrder: 4,  color: 'indigo' },
  paid:       { label: '입금완료',  description: '입금 확인됨',        sortOrder: 5,  color: 'emerald' },
  running:    { label: '진행중',    description: '작업 진행 중',       sortOrder: 6,  color: 'yellow' },
  paused:     { label: '일시중지',  description: '작업 일시 중지',     sortOrder: 7,  color: 'orange' },
  completed:  { label: '완료',      description: '모든 작업 완료',     sortOrder: 8,  color: 'green' },
  refunded:   { label: '환불',      description: '환불 처리됨',        sortOrder: 9,  color: 'pink' },
  cancelled:  { label: '취소',      description: '프로젝트 취소',      sortOrder: 10, color: 'slate' },
};

/**
 * 허용된 프로젝트 상태 전이
 */
export const PROJECT_STATUS_TRANSITIONS: Record<ProjectStatus, ProjectStatus[]> = {
  draft:      ['quoted', 'cancelled'],
  quoted:     ['contracted', 'rejected', 'cancelled'],
  rejected:   ['draft', 'cancelled'],
  contracted: ['paid', 'cancelled'],
  paid:       ['running', 'refunded', 'cancelled'],
  running:    ['paused', 'completed', 'cancelled'],
  paused:     ['running', 'cancelled'],
  completed:  [],
  refunded:   [],
  cancelled:  [],
};

/**
 * 상태 전이에 필요한 최소 역할
 */
export const PROJECT_TRANSITION_REQUIRED_ROLE: Partial<Record<ProjectStatus, 'admin' | 'manager' | 'member'>> = {
  contracted: 'manager',
  paid:       'manager',
  refunded:   'admin',
  cancelled:  'admin',
};

// ============================================================================
// DOCUMENT STATUS
// ============================================================================

/**
 * 문서 상태
 * 
 * 상태 흐름:
 * draft → in_review → approved → sent
 *                   ↘ rejected → draft (수정 후 재요청)
 */
export const DOCUMENT_STATUSES = [
  'draft',      // 작성 중
  'in_review',  // 검토 요청됨
  'approved',   // 승인 완료 (발송 가능)
  'rejected',   // 반려됨
  'sent',       // 발송 완료
] as const;

export type DocumentStatus = typeof DOCUMENT_STATUSES[number];

/**
 * 문서 상태 메타데이터
 */
export const DOCUMENT_STATUS_META: Record<DocumentStatus, {
  label: string;
  description: string;
  sortOrder: number;
  color: string;
}> = {
  draft:     { label: '작성중', description: '작성 중인 문서',      sortOrder: 1, color: 'gray' },
  in_review: { label: '검토중', description: '승인 검토 요청됨',    sortOrder: 2, color: 'yellow' },
  approved:  { label: '승인됨', description: '승인 완료, 발송 가능', sortOrder: 3, color: 'green' },
  rejected:  { label: '반려됨', description: '승인 반려됨',         sortOrder: 4, color: 'red' },
  sent:      { label: '발송됨', description: '외부 발송 완료',       sortOrder: 5, color: 'blue' },
};

/**
 * 허용된 문서 상태 전이
 */
export const DOCUMENT_STATUS_TRANSITIONS: Record<DocumentStatus, DocumentStatus[]> = {
  draft:     ['in_review'],
  in_review: ['approved', 'rejected'],
  approved:  ['sent'],
  rejected:  ['draft'],  // 수정 후 재요청
  sent:      [],         // 최종 상태
};

// ============================================================================
// DOCUMENT TYPE
// ============================================================================

/**
 * 문서 타입
 */
export const DOCUMENT_TYPES = [
  'estimate',  // 견적서
  'contract',  // 계약서
  'campaign',  // 캠페인 안내문 (사전 보고서)
  'report',    // 보고서 (사후 보고서)
] as const;

export type DocumentType = typeof DOCUMENT_TYPES[number];

/**
 * 문서 타입 메타데이터
 */
export const DOCUMENT_TYPE_META: Record<DocumentType, {
  label: string;
  description: string;
  sortOrder: number;
  /** 이 문서를 생성할 수 있는 프로젝트 상태 */
  allowedProjectStatuses: ProjectStatus[];
}> = {
  estimate: { 
    label: '견적서',   
    description: '프로젝트 견적 문서', 
    sortOrder: 1,
    allowedProjectStatuses: ['draft'],
  },
  contract: { 
    label: '계약서',   
    description: '계약 관련 문서', 
    sortOrder: 2,
    allowedProjectStatuses: ['quoted'],
  },
  campaign: { 
    label: '캠페인',   
    description: '캠페인 사전 안내문', 
    sortOrder: 3,
    allowedProjectStatuses: ['paid', 'running'],
  },
  report: { 
    label: '보고서',   
    description: '결과 보고서', 
    sortOrder: 4,
    allowedProjectStatuses: ['running'],
  },
};

// ============================================================================
// APPROVAL ACTION
// ============================================================================

/**
 * 승인 액션
 */
export const APPROVAL_ACTIONS = [
  'approve',  // 승인
  'reject',   // 반려
  'cancel',   // 승인 요청 취소
] as const;

export type ApprovalAction = typeof APPROVAL_ACTIONS[number];

/**
 * 승인 액션 메타데이터
 */
export const APPROVAL_ACTION_META: Record<ApprovalAction, {
  label: string;
  description: string;
  sortOrder: number;
}> = {
  approve: { label: '승인', description: '문서 승인',       sortOrder: 1 },
  reject:  { label: '반려', description: '문서 반려',       sortOrder: 2 },
  cancel:  { label: '취소', description: '승인 요청 취소',  sortOrder: 3 },
};

// ============================================================================
// USER ROLE
// ============================================================================

/**
 * 사용자 역할
 * 
 * 참고: 회사별로 확장 가능성 높음
 * 현재는 기본 역할만 정의
 */
export const USER_ROLES = [
  'admin',    // 관리자 (최고 권한)
  'manager',  // 매니저 (승인 권한)
  'member',   // 일반 사용자
] as const;

export type UserRole = typeof USER_ROLES[number];

/**
 * 사용자 역할 메타데이터
 */
export const USER_ROLE_META: Record<UserRole, {
  label: string;
  description: string;
  level: number;  // 권한 레벨 (높을수록 상위)
}> = {
  admin:   { label: '관리자', description: '최고 권한, 모든 기능 접근 가능', level: 100 },
  manager: { label: '매니저', description: '승인 권한, 팀 관리 가능',        level: 50 },
  member:  { label: '멤버',   description: '일반 사용자',                   level: 10 },
};

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

/**
 * 상태 전이 가능 여부 확인
 */
export function canTransitionProjectStatus(
  currentStatus: ProjectStatus,
  targetStatus: ProjectStatus
): boolean {
  return PROJECT_STATUS_TRANSITIONS[currentStatus].includes(targetStatus);
}

/**
 * 상태 전이에 필요한 역할 확인
 */
export function getRequiredRoleForTransition(targetStatus: ProjectStatus): 'admin' | 'manager' | 'member' {
  return PROJECT_TRANSITION_REQUIRED_ROLE[targetStatus] ?? 'member';
}

/**
 * 문서 상태 전이 가능 여부 확인
 */
export function canTransitionDocumentStatus(
  currentStatus: DocumentStatus,
  targetStatus: DocumentStatus
): boolean {
  return DOCUMENT_STATUS_TRANSITIONS[currentStatus].includes(targetStatus);
}

/**
 * 문서 발송 가능 여부 확인
 */
export function canSendDocument(status: DocumentStatus): boolean {
  return status === 'approved';
}

/**
 * 특정 프로젝트 상태에서 생성 가능한 문서 타입
 */
export function getAllowedDocumentTypes(projectStatus: ProjectStatus): DocumentType[] {
  return DOCUMENT_TYPES.filter(
    type => DOCUMENT_TYPE_META[type].allowedProjectStatuses.includes(projectStatus)
  );
}
