-- ============================================================================
-- KKA Workflow Migration: Multi-Step Approval
-- Version: 1.0.1
-- Description: 다단계 승인 메커니즘 Core 지원
-- ============================================================================

-- ============================================================================
-- 1. APPROVAL_POLICIES (승인 정책)
-- ----------------------------------------------------------------------------
-- 목적: 조직별·문서타입별 필요 승인 단계 수 관리
-- 역할: 문서 발송 전 몇 단계의 승인을 거쳐야 하는지 정의
-- 핵심: 모든 단계가 승인 완료되어야 문서가 approved로 전이
-- ============================================================================
CREATE TABLE approval_policies (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    
    -- 대상 문서 타입 (null = 모든 타입에 기본 정책)
    document_type TEXT,
    
    -- 승인 단계 수 (기본: 1)
    required_steps INTEGER NOT NULL DEFAULT 1,
    
    -- 설명 (관리용)
    description TEXT,
    
    -- 활성 여부
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    
    -- 문서 타입 제약 (null 허용 = 전체 기본값)
    CONSTRAINT ap_document_type_check CHECK (
        document_type IS NULL OR document_type IN ('estimate', 'contract', 'campaign', 'report')
    ),
    
    -- 단계 수 제약 (1~10)
    CONSTRAINT ap_steps_check CHECK (required_steps BETWEEN 1 AND 10),
    
    -- 조직 + 문서타입 유니크 (한 조직에서 타입당 하나의 정책)
    CONSTRAINT ap_org_type_unique UNIQUE (organization_id, document_type)
);

CREATE INDEX idx_ap_organization ON approval_policies(organization_id);
CREATE INDEX idx_ap_active ON approval_policies(organization_id, is_active) WHERE is_active = TRUE;

-- ============================================================================
-- 2. APPROVAL_POLICY_STEPS (승인 단계별 설정)
-- ----------------------------------------------------------------------------
-- 목적: 각 단계별 승인 가능 역할(계층) 정의
-- 역할: "1단계는 manager, 2단계는 admin"과 같은 단계별 설정
-- ============================================================================
CREATE TABLE approval_policy_steps (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    policy_id UUID NOT NULL REFERENCES approval_policies(id) ON DELETE CASCADE,
    
    -- 단계 번호 (1부터 시작)
    step INTEGER NOT NULL,
    
    -- 이 단계를 승인할 수 있는 최소 역할
    required_role TEXT NOT NULL DEFAULT 'manager',
    
    -- 단계 이름 (UI 표시용, 예: '팀장 승인', '대표 승인')
    label TEXT,
    
    -- 특정 사용자 지정 (null = 역할 기반)
    assigned_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    
    -- 역할 제약
    CONSTRAINT aps_role_check CHECK (required_role IN ('admin', 'manager', 'member')),
    
    -- 단계 범위 제약
    CONSTRAINT aps_step_check CHECK (step BETWEEN 1 AND 10),
    
    -- 정책 + 단계 유니크
    CONSTRAINT aps_policy_step_unique UNIQUE (policy_id, step)
);

CREATE INDEX idx_aps_policy ON approval_policy_steps(policy_id);

-- ============================================================================
-- 3. 기본 정책 삽입 헬퍼
-- ----------------------------------------------------------------------------
-- 사용법: SELECT create_default_approval_policy('org-uuid');
-- ============================================================================
CREATE OR REPLACE FUNCTION create_default_approval_policy(org_id UUID)
RETURNS VOID AS $$
DECLARE
  policy_id UUID;
BEGIN
  -- 조직 전체 기본 정책 (1단계, manager 승인)
  INSERT INTO approval_policies (organization_id, document_type, required_steps, description)
  VALUES (org_id, NULL, 1, '기본 승인 정책')
  ON CONFLICT (organization_id, document_type) DO NOTHING
  RETURNING id INTO policy_id;
  
  IF policy_id IS NOT NULL THEN
    INSERT INTO approval_policy_steps (policy_id, step, required_role, label)
    VALUES (policy_id, 1, 'manager', '매니저 승인');
  END IF;
END;
$$ LANGUAGE plpgsql;

-- ============================================================================
-- 4. updated_at 트리거 연결
-- ============================================================================
CREATE TRIGGER set_approval_policies_updated_at
    BEFORE UPDATE ON approval_policies
    FOR EACH ROW
    EXECUTE FUNCTION update_updated_at();

-- ============================================================================
-- 5. RLS 정책
-- ============================================================================
ALTER TABLE approval_policies ENABLE ROW LEVEL SECURITY;
ALTER TABLE approval_policy_steps ENABLE ROW LEVEL SECURITY;

-- approval_policies: 같은 조직만 접근
CREATE POLICY "approval_policies_select" ON approval_policies
    FOR SELECT USING (organization_id = get_current_user_organization_id());

CREATE POLICY "approval_policies_insert" ON approval_policies
    FOR INSERT WITH CHECK (
        organization_id = get_current_user_organization_id()
        AND get_current_user_role() = 'admin'
    );

CREATE POLICY "approval_policies_update" ON approval_policies
    FOR UPDATE USING (
        organization_id = get_current_user_organization_id()
        AND get_current_user_role() = 'admin'
    );

-- approval_policy_steps: 정책 소속 조직만 접근
CREATE POLICY "approval_policy_steps_select" ON approval_policy_steps
    FOR SELECT USING (
        EXISTS (
            SELECT 1 FROM approval_policies ap
            WHERE ap.id = approval_policy_steps.policy_id
            AND ap.organization_id = get_current_user_organization_id()
        )
    );

CREATE POLICY "approval_policy_steps_insert" ON approval_policy_steps
    FOR INSERT WITH CHECK (
        EXISTS (
            SELECT 1 FROM approval_policies ap
            WHERE ap.id = approval_policy_steps.policy_id
            AND ap.organization_id = get_current_user_organization_id()
        )
        AND get_current_user_role() = 'admin'
    );

CREATE POLICY "approval_policy_steps_update" ON approval_policy_steps
    FOR UPDATE USING (
        EXISTS (
            SELECT 1 FROM approval_policies ap
            WHERE ap.id = approval_policy_steps.policy_id
            AND ap.organization_id = get_current_user_organization_id()
        )
        AND get_current_user_role() = 'admin'
    );
