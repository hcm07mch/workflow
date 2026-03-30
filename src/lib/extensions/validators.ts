/**
 * Extensions - Custom Validators
 *
 * 회사별 검증 규칙을 추가할 수 있는 확장 포인트.
 * Core의 기본 검증 위에 추가 검증을 레이어링.
 *
 * 다단계 승인 단계 수/역할/계층은 Core의 approval_policies 테이블에서 관리.
 * Extension은 조건부 승인(금액 기반 등) 같은 회사 전용 비즈니스 로직만 담당.
 */

import type { ProjectStatus, DocumentType } from '@/lib/domain/types';

// ============================================================================
// CUSTOM APPROVAL CONDITION (조건부 승인)
// ============================================================================

export interface ApprovalConditionConfig {
  /** 이 조건에 해당하면 승인 필요 (false → 승인 스킵) */
  condition: (context: { totalAmount?: number; [key: string]: unknown }) => boolean;

  /** 조건 설명 (UI 표시용) */
  description: string;
}

/**
 * 문서 타입별 조건부 승인 규칙 (기본: 없음 = 항상 승인 필요)
 * 회사별로 override 가능
 *
 * 예시:
 *   estimate: { condition: (ctx) => (ctx.totalAmount ?? 0) >= 1_000_000, description: '100만원 이상' }
 */
export const defaultApprovalConditions: Partial<Record<DocumentType, ApprovalConditionConfig>> = {};

// ============================================================================
// CUSTOM STATUS TRANSITION RULES
// ============================================================================

export interface TransitionRuleConfig {
  /** 이 전이에 필요한 추가 조건 */
  condition?: (context: { projectId: string; [key: string]: unknown }) => Promise<boolean>;

  /** 전이 실패 시 메시지 */
  failMessage?: string;
}

/** 회사별 추가 전이 조건 (기본: 없음) */
export type CustomTransitionRules = Partial<
  Record<ProjectStatus, Partial<Record<ProjectStatus, TransitionRuleConfig>>>
>;

export const defaultTransitionRules: CustomTransitionRules = {};
