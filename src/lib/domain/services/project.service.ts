/**
 * Project Service
 *
 * 프로젝트 생성 및 상태 전이를 담당하는 서비스.
 * 모든 상태 변경은 이력으로 기록됨.
 */

import type {
  Project,
  ProjectStatus,
  ServiceResult,
} from '../types';
import type {
  CreateProjectInput,
  UpdateProjectInput,
  TransitionProjectInput,
} from '../types';
import {
  canTransitionProjectStatus,
  getRequiredRoleForTransition,
  PROJECT_STATUS_META,
} from '../types';
import type { IProjectRepository, IClientRepository } from '../repositories/interfaces';
import type { ActivityLogService } from './activity-log.service';

interface ProjectServiceContext {
  userId: string;
  userRole: 'admin' | 'manager' | 'member';
  organizationId: string;
}

export class ProjectService {
  constructor(
    private readonly projectRepo: IProjectRepository,
    private readonly clientRepo: IClientRepository,
    private readonly activityLog: ActivityLogService,
  ) {}

  // --------------------------------------------------------------------------
  // createProject
  // --------------------------------------------------------------------------
  /**
   * 프로젝트 생성
   *
   * 비즈니스 규칙:
   * 1. client_id가 유효한지 검증
   * 2. 초기 상태는 반드시 'draft'
   * 3. 생성 이력을 activity_logs에 기록
   */
  async createProject(
    input: CreateProjectInput,
    ctx: ProjectServiceContext,
  ): Promise<ServiceResult<Project>> {
    // [규칙 1] 클라이언트 존재 검증
    const client = await this.clientRepo.findById(input.client_id);
    if (!client) {
      return {
        success: false,
        error: { code: 'CLIENT_NOT_FOUND', message: '고객사를 찾을 수 없습니다.' },
      };
    }

    // [규칙 2] 초기 상태는 반드시 draft
    const project = await this.projectRepo.create({
      organization_id: ctx.organizationId,
      client_id: input.client_id,
      title: input.title,
      description: input.description ?? null,
      code: input.code ?? null,
      status: 'draft',
      owner_id: input.owner_id ?? ctx.userId,
      start_date: input.start_date ?? null,
      end_date: input.end_date ?? null,
      total_amount: input.total_amount ?? null,
      currency: input.currency ?? 'KRW',
      metadata: input.metadata ?? {},
    });

    // [규칙 3] 생성 이력 기록
    await this.activityLog.log({
      entity_type: 'project',
      entity_id: project.id,
      project_id: project.id,
      action: 'created',
      actor_id: ctx.userId,
      description: `프로젝트 "${project.title}" 생성`,
      new_data: { status: project.status, title: project.title },
    });

    return { success: true, data: project };
  }

  // --------------------------------------------------------------------------
  // updateProject
  // --------------------------------------------------------------------------
  /**
   * 프로젝트 기본 정보 수정 (상태 변경 제외)
   *
   * 비즈니스 규칙:
   * 1. 프로젝트가 존재하는지 검증
   * 2. 완료/취소 상태에서는 수정 불가
   * 3. 수정 이력을 activity_logs에 기록
   */
  async updateProject(
    projectId: string,
    input: UpdateProjectInput,
    ctx: ProjectServiceContext,
  ): Promise<ServiceResult<Project>> {
    // [규칙 1] 프로젝트 존재 검증
    const existing = await this.projectRepo.findById(projectId);
    if (!existing) {
      return {
        success: false,
        error: { code: 'PROJECT_NOT_FOUND', message: '프로젝트를 찾을 수 없습니다.' },
      };
    }

    // [규칙 2] 완료/취소 상태에서는 수정 불가
    if (['completed', 'cancelled', 'refunded'].includes(existing.status)) {
      return {
        success: false,
        error: {
          code: 'PROJECT_NOT_EDITABLE',
          message: `${PROJECT_STATUS_META[existing.status].label} 상태의 프로젝트는 수정할 수 없습니다.`,
        },
      };
    }

    const updated = await this.projectRepo.update(projectId, input);

    // [규칙 3] 수정 이력 기록
    await this.activityLog.log({
      entity_type: 'project',
      entity_id: projectId,
      project_id: projectId,
      action: 'updated',
      actor_id: ctx.userId,
      description: `프로젝트 정보 수정`,
      old_data: { title: existing.title },
      new_data: { title: updated.title },
    });

    return { success: true, data: updated };
  }

  // --------------------------------------------------------------------------
  // transitionStatus
  // --------------------------------------------------------------------------
  /**
   * 프로젝트 상태 전이
   *
   * 비즈니스 규칙:
   * 1. 프로젝트가 존재하는지 검증
   * 2. 허용된 상태 전이인지 검증 (상태 기계)
   * 3. 전이에 필요한 역할 권한 검증
   * 4. 상태 변경 이력을 activity_logs에 기록
   */
  async transitionStatus(
    input: TransitionProjectInput,
    ctx: ProjectServiceContext,
  ): Promise<ServiceResult<Project>> {
    // [규칙 1] 프로젝트 존재 검증
    const project = await this.projectRepo.findById(input.project_id);
    if (!project) {
      return {
        success: false,
        error: { code: 'PROJECT_NOT_FOUND', message: '프로젝트를 찾을 수 없습니다.' },
      };
    }

    const fromStatus = project.status;
    const toStatus = input.to_status;

    // [규칙 2] 상태 전이 허용 여부 검증
    if (!canTransitionProjectStatus(fromStatus, toStatus)) {
      return {
        success: false,
        error: {
          code: 'INVALID_TRANSITION',
          message: `${PROJECT_STATUS_META[fromStatus].label} → ${PROJECT_STATUS_META[toStatus].label} 전이는 허용되지 않습니다.`,
        },
      };
    }

    // [규칙 3] 역할 권한 검증
    const requiredRole = getRequiredRoleForTransition(toStatus);
    const roleLevel: Record<string, number> = { admin: 100, manager: 50, member: 10 };
    if ((roleLevel[ctx.userRole] ?? 0) < (roleLevel[requiredRole] ?? 0)) {
      return {
        success: false,
        error: {
          code: 'INSUFFICIENT_PERMISSION',
          message: `이 상태 변경에는 ${requiredRole} 이상의 권한이 필요합니다.`,
        },
      };
    }

    // 상태 변경 실행
    const updated = await this.projectRepo.update(input.project_id, { status: toStatus });

    // [규칙 4] 상태 변경 이력 기록
    await this.activityLog.log({
      entity_type: 'project',
      entity_id: input.project_id,
      project_id: input.project_id,
      action: 'status_changed',
      actor_id: ctx.userId,
      description: `상태 변경: ${PROJECT_STATUS_META[fromStatus].label} → ${PROJECT_STATUS_META[toStatus].label}`,
      old_data: { status: fromStatus },
      new_data: { status: toStatus },
      metadata: input.reason ? { reason: input.reason } : undefined,
    });

    return { success: true, data: updated };
  }
}
