/**
 * Supabase Repository 구현 - DocumentApproval
 */

import type { SupabaseClient } from '../client';
import type {
  DocumentApproval,
  DocumentApprovalWithUsers,
  JsonObject,
} from '@/lib/domain/types';
import type { ApprovalAction } from '@/lib/domain/types';
import type { IApprovalRepository } from '@/lib/domain/repositories/interfaces';

export class SupabaseApprovalRepository implements IApprovalRepository {
  constructor(private readonly db: SupabaseClient) {}

  // --------------------------------------------------------------------------
  // Read (단건)
  // --------------------------------------------------------------------------

  async findById(id: string): Promise<DocumentApproval | null> {
    const { data, error } = await this.db
      .from('document_approvals')
      .select('*')
      .eq('id', id)
      .single();

    if (error || !data) return null;
    return data as unknown as DocumentApproval;
  }

  /**
   * 특정 문서에 대기 중인(action = null) 승인 요청 조회
   *
   * Supabase 쿼리:
   *   document_approvals WHERE document_id = ... AND action IS NULL
   */
  async findPendingByDocumentId(documentId: string): Promise<DocumentApproval | null> {
    const { data, error } = await this.db
      .from('document_approvals')
      .select('*')
      .eq('document_id', documentId)
      .is('action', null)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error) throw new Error(`pending approval 조회 실패: ${error.message}`);
    return (data as unknown as DocumentApproval) ?? null;
  }

  // --------------------------------------------------------------------------
  // Read (목록)
  // --------------------------------------------------------------------------

  async findByDocumentId(documentId: string): Promise<DocumentApproval[]> {
    const { data, error } = await this.db
      .from('document_approvals')
      .select('*')
      .eq('document_id', documentId)
      .order('created_at', { ascending: true });

    if (error) throw new Error(`approvals 조회 실패: ${error.message}`);
    return (data ?? []) as unknown as DocumentApproval[];
  }

  /**
   * 승인 이력 + 요청자/승인자 정보 조인 조회
   *
   * Supabase 쿼리:
   *   document_approvals(*, users!requested_by(*), users!approver_id(*))
   */
  async findByDocumentIdWithUsers(documentId: string): Promise<DocumentApprovalWithUsers[]> {
    const { data, error } = await this.db
      .from('document_approvals')
      .select(`
        *,
        requester:users!document_approvals_requested_by_fkey(*),
        approver:users!document_approvals_approver_id_fkey(*)
      `)
      .eq('document_id', documentId)
      .order('created_at', { ascending: true });

    if (error) throw new Error(`approvals with users 조회 실패: ${error.message}`);
    return (data ?? []) as unknown as DocumentApprovalWithUsers[];
  }

  // --------------------------------------------------------------------------
  // Write
  // --------------------------------------------------------------------------

  async create(data: {
    document_id: string;
    requested_by?: string | null;
    requested_at?: string;
    step?: number;
    comment?: string | null;
    metadata?: JsonObject;
  }): Promise<DocumentApproval> {
    const { data: row, error } = await this.db
      .from('document_approvals')
      .insert(data)
      .select()
      .single();

    if (error || !row) throw new Error(`approval 생성 실패: ${error?.message}`);
    return row as unknown as DocumentApproval;
  }

  async update(id: string, data: Partial<{
    approver_id: string | null;
    action: ApprovalAction | null;
    actioned_at: string | null;
    comment: string | null;
  }>): Promise<DocumentApproval> {
    const { data: row, error } = await this.db
      .from('document_approvals')
      .update(data)
      .eq('id', id)
      .select()
      .single();

    if (error || !row) throw new Error(`approval 수정 실패: ${error?.message}`);
    return row as unknown as DocumentApproval;
  }
}
