/**
 * Service Factory
 *
 * 서비스 인스턴스 생성을 중앙화.
 * Repository 구현체 주입 + 컨텍스트(org, user) 바인딩.
 *
 * API Route에서:
 *   const { projectService, documentService, approvalService } = createServices(supabase, ctx);
 */

import type { SupabaseClient } from '@/lib/infrastructure/supabase';
import {
  SupabaseClientRepository,
  SupabaseProjectRepository,
  SupabaseDocumentRepository,
  SupabaseApprovalRepository,
  SupabaseApprovalPolicyRepository,
  SupabaseActivityLogRepository,
} from '@/lib/infrastructure/supabase';
import { ActivityLogService } from '@/lib/domain/services';
import { ProjectService } from '@/lib/domain/services';
import { DocumentService } from '@/lib/domain/services';
import { ApprovalService } from '@/lib/domain/services';

interface ServiceContext {
  organizationId: string;
}

// NOTE: @supabase/ssr v0.5.x 와 supabase-js v2.100+ 사이 제네릭 파라미터 수 불일치로
// SSR 클라이언트를 직접 대입할 수 없음. 런타임 API는 동일하므로 `any` 사용.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function createServices(db: any, ctx: ServiceContext) {
  // Repositories
  const clientRepo = new SupabaseClientRepository(db);
  const projectRepo = new SupabaseProjectRepository(db);
  const documentRepo = new SupabaseDocumentRepository(db);
  const approvalRepo = new SupabaseApprovalRepository(db);
  const approvalPolicyRepo = new SupabaseApprovalPolicyRepository(db);
  const activityLogRepo = new SupabaseActivityLogRepository(db);

  // Core Services
  const activityLog = new ActivityLogService(activityLogRepo, ctx.organizationId);
  const projectService = new ProjectService(projectRepo, clientRepo, activityLog);
  const documentService = new DocumentService(documentRepo, projectRepo, activityLog);
  const approvalService = new ApprovalService(approvalRepo, documentRepo, approvalPolicyRepo, documentService, activityLog);

  return {
    // Repositories (직접 접근이 필요한 경우)
    clientRepo,
    projectRepo,
    documentRepo,
    approvalRepo,
    approvalPolicyRepo,

    // Services
    activityLog,
    projectService,
    documentService,
    approvalService,
  };
}
