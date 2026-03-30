/**
 * Supabase Repository 구현 - Project
 */

import type { SupabaseClient } from '../client';
import type {
  Project,
  ProjectWithRelations,
  JsonObject,
  PaginationParams,
  PaginatedResult,
} from '@/lib/domain/types';
import type { ProjectStatus, ProjectListFilter } from '@/lib/domain/types';
import type { IProjectRepository } from '@/lib/domain/repositories/interfaces';

export class SupabaseProjectRepository implements IProjectRepository {
  constructor(private readonly db: SupabaseClient) {}

  // --------------------------------------------------------------------------
  // Read (단건)
  // --------------------------------------------------------------------------

  async findById(id: string): Promise<Project | null> {
    const { data, error } = await this.db
      .from('projects')
      .select('*')
      .eq('id', id)
      .single();

    if (error || !data) return null;
    return data as unknown as Project;
  }

  /**
   * 프로젝트 + client, owner, documents 조인 조회
   *
   * Supabase 쿼리:
   *   projects(*, clients(*), users!owner_id(*), project_documents(*))
   */
  async findByIdWithRelations(id: string): Promise<ProjectWithRelations | null> {
    const { data, error } = await this.db
      .from('projects')
      .select(`
        *,
        client:clients(*),
        owner:users!projects_owner_id_fkey(*),
        documents:project_documents(*)
      `)
      .eq('id', id)
      .single();

    if (error || !data) return null;
    return data as unknown as ProjectWithRelations;
  }

  // --------------------------------------------------------------------------
  // Read (목록)
  // --------------------------------------------------------------------------

  /**
   * 조직별 프로젝트 목록 (필터 + 페이지네이션)
   *
   * Supabase 쿼리 구성:
   *   .from('projects')
   *   .select('*', { count: 'exact' })
   *   .eq('organization_id', ...)
   *   + 동적 필터 체이닝
   */
  async findByOrganizationId(
    organizationId: string,
    filter?: ProjectListFilter,
    pagination?: PaginationParams,
  ): Promise<PaginatedResult<Project>> {
    const page = pagination?.page ?? 1;
    const limit = pagination?.limit ?? 20;
    const from = (page - 1) * limit;
    const to = from + limit - 1;

    let query = this.db
      .from('projects')
      .select('*', { count: 'exact' })
      .eq('organization_id', organizationId);

    // 동적 필터 적용
    if (filter?.status) {
      if (Array.isArray(filter.status)) {
        query = query.in('status', filter.status);
      } else {
        query = query.eq('status', filter.status);
      }
    }
    if (filter?.client_id) {
      query = query.eq('client_id', filter.client_id);
    }
    if (filter?.owner_id) {
      query = query.eq('owner_id', filter.owner_id);
    }
    if (filter?.search) {
      query = query.or(`title.ilike.%${filter.search}%,code.ilike.%${filter.search}%`);
    }
    if (filter?.start_date_from) {
      query = query.gte('start_date', filter.start_date_from);
    }
    if (filter?.start_date_to) {
      query = query.lte('start_date', filter.start_date_to);
    }

    const { data, error, count } = await query
      .order('created_at', { ascending: false })
      .range(from, to);

    if (error) throw new Error(`projects 조회 실패: ${error.message}`);

    const total = count ?? 0;
    return {
      data: (data ?? []) as unknown as Project[],
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit),
    };
  }

  async findByClientId(clientId: string): Promise<Project[]> {
    const { data, error } = await this.db
      .from('projects')
      .select('*')
      .eq('client_id', clientId)
      .order('created_at', { ascending: false });

    if (error) throw new Error(`client 프로젝트 조회 실패: ${error.message}`);
    return (data ?? []) as unknown as Project[];
  }

  // --------------------------------------------------------------------------
  // Write
  // --------------------------------------------------------------------------

  async create(data: {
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
  }): Promise<Project> {
    const { data: row, error } = await this.db
      .from('projects')
      .insert(data)
      .select()
      .single();

    if (error || !row) throw new Error(`project 생성 실패: ${error?.message}`);
    return row as unknown as Project;
  }

  async update(id: string, data: Partial<{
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
  }>): Promise<Project> {
    const { data: row, error } = await this.db
      .from('projects')
      .update(data)
      .eq('id', id)
      .select()
      .single();

    if (error || !row) throw new Error(`project 수정 실패: ${error?.message}`);
    return row as unknown as Project;
  }
}
