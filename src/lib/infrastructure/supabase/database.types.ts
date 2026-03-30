/**
 * Supabase Database Types (자동 생성 대체용 스텁)
 *
 * 실제 프로젝트에서는 `supabase gen types typescript` 로 자동 생성.
 * 지금은 구현에 필요한 최소 구조만 정의.
 *
 * 주의: Insert/Update는 자기 참조 Omit 대신 명시적으로 작성.
 *       (자기 참조는 supabase-js v2 타입 추론에서 never로 해석될 수 있음)
 */

export interface Database {
  public: {
    Tables: {
      organizations: {
        Row: {
          id: string;
          name: string;
          slug: string;
          settings: Record<string, unknown>;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          name: string;
          slug: string;
          settings?: Record<string, unknown>;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          slug?: string;
          settings?: Record<string, unknown>;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      users: {
        Row: {
          id: string;
          auth_id: string | null;
          organization_id: string;
          email: string;
          name: string;
          role: string;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          auth_id?: string | null;
          organization_id: string;
          email: string;
          name: string;
          role: string;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          auth_id?: string | null;
          organization_id?: string;
          email?: string;
          name?: string;
          role?: string;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      clients: {
        Row: {
          id: string;
          organization_id: string;
          name: string;
          contact_name: string | null;
          contact_email: string | null;
          contact_phone: string | null;
          address: string | null;
          notes: string | null;
          metadata: Record<string, unknown>;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          organization_id: string;
          name: string;
          contact_name?: string | null;
          contact_email?: string | null;
          contact_phone?: string | null;
          address?: string | null;
          notes?: string | null;
          metadata?: Record<string, unknown>;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          organization_id?: string;
          name?: string;
          contact_name?: string | null;
          contact_email?: string | null;
          contact_phone?: string | null;
          address?: string | null;
          notes?: string | null;
          metadata?: Record<string, unknown>;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      projects: {
        Row: {
          id: string;
          organization_id: string;
          client_id: string;
          title: string;
          description: string | null;
          code: string | null;
          status: string;
          owner_id: string | null;
          start_date: string | null;
          end_date: string | null;
          total_amount: number | null;
          currency: string;
          metadata: Record<string, unknown>;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          organization_id: string;
          client_id: string;
          title: string;
          description?: string | null;
          code?: string | null;
          status?: string;
          owner_id?: string | null;
          start_date?: string | null;
          end_date?: string | null;
          total_amount?: number | null;
          currency?: string;
          metadata?: Record<string, unknown>;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          organization_id?: string;
          client_id?: string;
          title?: string;
          description?: string | null;
          code?: string | null;
          status?: string;
          owner_id?: string | null;
          start_date?: string | null;
          end_date?: string | null;
          total_amount?: number | null;
          currency?: string;
          metadata?: Record<string, unknown>;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      project_documents: {
        Row: {
          id: string;
          project_id: string;
          type: string;
          status: string;
          version: number;
          title: string;
          content: Record<string, unknown>;
          is_sent: boolean;
          sent_at: string | null;
          sent_by: string | null;
          sent_to: string | null;
          created_by: string | null;
          metadata: Record<string, unknown>;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          project_id: string;
          type: string;
          status?: string;
          version?: number;
          title: string;
          content?: Record<string, unknown>;
          is_sent?: boolean;
          sent_at?: string | null;
          sent_by?: string | null;
          sent_to?: string | null;
          created_by?: string | null;
          metadata?: Record<string, unknown>;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          project_id?: string;
          type?: string;
          status?: string;
          version?: number;
          title?: string;
          content?: Record<string, unknown>;
          is_sent?: boolean;
          sent_at?: string | null;
          sent_by?: string | null;
          sent_to?: string | null;
          created_by?: string | null;
          metadata?: Record<string, unknown>;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      document_approvals: {
        Row: {
          id: string;
          document_id: string;
          requested_by: string | null;
          requested_at: string;
          approver_id: string | null;
          action: string | null;
          actioned_at: string | null;
          step: number;
          comment: string | null;
          metadata: Record<string, unknown>;
          created_at: string;
        };
        Insert: {
          id?: string;
          document_id: string;
          requested_by?: string | null;
          requested_at?: string;
          approver_id?: string | null;
          action?: string | null;
          actioned_at?: string | null;
          step?: number;
          comment?: string | null;
          metadata?: Record<string, unknown>;
          created_at?: string;
        };
        Update: {
          id?: string;
          document_id?: string;
          requested_by?: string | null;
          requested_at?: string;
          approver_id?: string | null;
          action?: string | null;
          actioned_at?: string | null;
          step?: number;
          comment?: string | null;
          metadata?: Record<string, unknown>;
          created_at?: string;
        };
        Relationships: [];
      };
      activity_logs: {
        Row: {
          id: string;
          organization_id: string;
          entity_type: string;
          entity_id: string;
          project_id: string | null;
          action: string;
          actor_id: string | null;
          description: string | null;
          old_data: Record<string, unknown> | null;
          new_data: Record<string, unknown> | null;
          metadata: Record<string, unknown>;
          created_at: string;
        };
        Insert: {
          id?: string;
          organization_id: string;
          entity_type: string;
          entity_id: string;
          project_id?: string | null;
          action: string;
          actor_id?: string | null;
          description?: string | null;
          old_data?: Record<string, unknown> | null;
          new_data?: Record<string, unknown> | null;
          metadata?: Record<string, unknown>;
          created_at?: string;
        };
        Update: {
          id?: string;
          organization_id?: string;
          entity_type?: string;
          entity_id?: string;
          project_id?: string | null;
          action?: string;
          actor_id?: string | null;
          description?: string | null;
          old_data?: Record<string, unknown> | null;
          new_data?: Record<string, unknown> | null;
          metadata?: Record<string, unknown>;
          created_at?: string;
        };
        Relationships: [];
      };
      approval_policies: {
        Row: {
          id: string;
          organization_id: string;
          document_type: string | null;
          required_steps: number;
          description: string | null;
          is_active: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          organization_id: string;
          document_type?: string | null;
          required_steps: number;
          description?: string | null;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: {
          id?: string;
          organization_id?: string;
          document_type?: string | null;
          required_steps?: number;
          description?: string | null;
          is_active?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Relationships: [];
      };
      approval_policy_steps: {
        Row: {
          id: string;
          policy_id: string;
          step: number;
          required_role: string;
          label: string | null;
          assigned_user_id: string | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          policy_id: string;
          step: number;
          required_role: string;
          label?: string | null;
          assigned_user_id?: string | null;
          created_at?: string;
        };
        Update: {
          id?: string;
          policy_id?: string;
          step?: number;
          required_role?: string;
          label?: string | null;
          assigned_user_id?: string | null;
          created_at?: string;
        };
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
  };
}
