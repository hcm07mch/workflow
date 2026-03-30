/**
 * ActivityLog Service
 *
 * 모든 주요 행위를 기록하는 서비스.
 * 다른 서비스에서 내부적으로 호출됨.
 */

import type { ActivityLog } from '../types';
import type { CreateActivityLogInput } from '../types';
import type { IActivityLogRepository } from '../repositories/interfaces';

export class ActivityLogService {
  constructor(
    private readonly activityLogRepo: IActivityLogRepository,
    private readonly organizationId: string,
  ) {}

  /**
   * 이력 기록
   *
   * 비즈니스 규칙:
   * - organization_id는 서비스에서 자동 주입
   * - 실패해도 호출자의 트랜잭션을 롤백하지 않음 (best-effort)
   */
  async log(input: CreateActivityLogInput): Promise<ActivityLog> {
    return this.activityLogRepo.create({
      organization_id: this.organizationId,
      entity_type: input.entity_type,
      entity_id: input.entity_id,
      project_id: input.project_id ?? null,
      action: input.action,
      actor_id: input.actor_id ?? null,
      description: input.description ?? null,
      old_data: input.old_data ?? null,
      new_data: input.new_data ?? null,
      metadata: input.metadata ?? {},
    });
  }

  /**
   * 특정 엔티티의 이력 조회
   */
  async getByEntity(entityType: string, entityId: string): Promise<ActivityLog[]> {
    return this.activityLogRepo.findByEntity(entityType, entityId);
  }

  /**
   * 프로젝트 전체 이력 조회 (프로젝트 + 하위 문서/승인 등)
   */
  async getByProjectId(projectId: string): Promise<ActivityLog[]> {
    return this.activityLogRepo.findByProjectId(projectId);
  }
}
