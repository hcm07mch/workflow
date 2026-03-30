/**
 * Extensions - Custom Hooks Interface
 *
 * 회사별 커스텀 로직을 주입할 수 있는 확장 포인트.
 * Core 서비스의 동작을 변경하지 않고 전/후 로직을 추가.
 *
 * 사용 예:
 * - 특정 금액 이상 프로젝트는 자동으로 2단계 승인
 * - 계약 완료 시 Slack 알림 발송
 * - 견적서 생성 시 자동 가격 계산
 */

import type { Project, ProjectDocument, DocumentApproval, ProjectStatus, DocumentType } from '@/lib/domain/types';

// ============================================================================
// PROJECT HOOKS
// ============================================================================

export interface ProjectHooks {
  /** 상태 전이 전 실행 (검증/차단 가능) */
  beforeTransition?: (project: Project, toStatus: ProjectStatus) => Promise<void>;

  /** 상태 전이 후 실행 (알림/연동 등) */
  afterTransition?: (project: Project, fromStatus: ProjectStatus) => Promise<void>;

  /** 프로젝트 생성 후 실행 */
  afterCreate?: (project: Project) => Promise<void>;
}

// ============================================================================
// DOCUMENT HOOKS
// ============================================================================

export interface DocumentHooks {
  /** 문서 생성 전 기본값 주입 */
  beforeCreate?: (projectId: string, type: DocumentType, content: Record<string, unknown>) => Promise<Record<string, unknown>>;

  /** 문서 발송 후 실행 (이메일 발송, 외부 시스템 연동 등) */
  afterSend?: (document: ProjectDocument) => Promise<void>;

  /** 승인 완료 후 실행 */
  afterApprove?: (document: ProjectDocument, approval: DocumentApproval) => Promise<void>;
}

// ============================================================================
// DEFAULT (NO-OP) HOOKS
// ============================================================================

export const defaultProjectHooks: ProjectHooks = {};
export const defaultDocumentHooks: DocumentHooks = {};
