-- ============================================================================
-- KKA Workflow Core Schema
-- Version: 1.0.0
-- Description: 프로젝트 라이프사이클 관리 시스템의 범용 코어 스키마
-- ============================================================================

-- ============================================================================
-- 1. EXTENSIONS
-- ============================================================================
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ============================================================================
-- 2. ORGANIZATIONS (조직)
-- ----------------------------------------------------------------------------
-- 목적: 시스템을 사용하는 회사(마케팅 대행사) 관리
-- 역할: 멀티테넌시 지원의 최상위 컨테이너
-- ============================================================================
CREATE TABLE organizations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL,
    slug TEXT NOT NULL UNIQUE,  -- URL-friendly identifier
    settings JSONB DEFAULT '{}',  -- 조직별 설정 (커스텀 확장 포인트)
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_organizations_slug ON organizations(slug);

-- ============================================================================
-- 3. USERS (사용자)
-- ----------------------------------------------------------------------------
-- 목적: 시스템 사용자 (담당자, 승인자) 관리
-- 역할: 프로젝트 담당, 문서 작성, 승인 권한 관리
-- 참고: Supabase Auth의 auth.users와 연동
-- ============================================================================
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    auth_id UUID UNIQUE,  -- Supabase Auth user id (auth.users.id)
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    email TEXT NOT NULL,
    name TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'member',
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    
    -- 역할 제약: 확장 가능하도록 기본 역할만 제한
    CONSTRAINT users_role_check CHECK (role IN ('admin', 'manager', 'member'))
);

CREATE INDEX idx_users_organization ON users(organization_id);
CREATE INDEX idx_users_auth_id ON users(auth_id);
CREATE INDEX idx_users_email ON users(email);
CREATE UNIQUE INDEX idx_users_org_email ON users(organization_id, email);

-- ============================================================================
-- 4. CLIENTS (고객사)
-- ----------------------------------------------------------------------------
-- 목적: 프로젝트를 의뢰하는 고객사 관리
-- 역할: 프로젝트의 발주자, 문서의 최종 수신자
-- 관계: 1 Client → N Projects
-- ============================================================================
CREATE TABLE clients (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    contact_name TEXT,  -- 담당자 이름
    contact_email TEXT,  -- 담당자 이메일
    contact_phone TEXT,  -- 담당자 연락처
    address TEXT,
    notes TEXT,  -- 내부 메모
    metadata JSONB DEFAULT '{}',  -- 확장 필드 (커스텀 확장 포인트)
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_clients_organization ON clients(organization_id);
CREATE INDEX idx_clients_name ON clients(organization_id, name);
CREATE INDEX idx_clients_active ON clients(organization_id, is_active) WHERE is_active = TRUE;

-- ============================================================================
-- 5. PROJECTS (프로젝트) - 중심 엔티티
-- ----------------------------------------------------------------------------
-- 목적: 시스템의 중심. 모든 데이터가 여기에 귀속됨
-- 역할: 업무 흐름의 단위. 상태 기반으로 전체 라이프사이클 관리
-- 상태 흐름: draft → quoted → contracted → paid → running → completed
-- ============================================================================
CREATE TABLE projects (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    client_id UUID NOT NULL REFERENCES clients(id) ON DELETE RESTRICT,
    
    -- 기본 정보
    title TEXT NOT NULL,
    description TEXT,
    code TEXT,  -- 프로젝트 코드 (예: PRJ-2026-001)
    
    -- 상태 관리 (핵심)
    status TEXT NOT NULL DEFAULT 'draft',
    
    -- 담당자
    owner_id UUID REFERENCES users(id) ON DELETE SET NULL,
    
    -- 일정
    start_date DATE,
    end_date DATE,
    
    -- 금액 (커스텀 확장 가능)
    total_amount NUMERIC(15, 2),
    currency TEXT DEFAULT 'KRW',
    
    -- 확장 필드
    metadata JSONB DEFAULT '{}',
    
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    
    -- 상태 제약: 허용된 상태값만 가능
    CONSTRAINT projects_status_check CHECK (
        status IN (
            'draft',       -- 생성만 된 상태
            'quoted',      -- 견적 전달 완료
            'rejected',    -- 고객 거절
            'contracted',  -- 계약 완료
            'paid',        -- 입금 완료
            'running',     -- 작업 진행 중
            'paused',      -- 일시 중지
            'completed',   -- 작업 완료
            'refunded',    -- 환불 처리
            'cancelled'    -- 취소
        )
    )
);

CREATE INDEX idx_projects_organization ON projects(organization_id);
CREATE INDEX idx_projects_client ON projects(client_id);
CREATE INDEX idx_projects_status ON projects(organization_id, status);
CREATE INDEX idx_projects_owner ON projects(owner_id);
CREATE INDEX idx_projects_code ON projects(organization_id, code) WHERE code IS NOT NULL;
CREATE INDEX idx_projects_dates ON projects(organization_id, start_date, end_date);

-- ============================================================================
-- 6. PROJECT_DOCUMENTS (프로젝트 문서)
-- ----------------------------------------------------------------------------
-- 목적: 모든 문서(견적서/계약서/캠페인/보고서)의 공통 속성 관리
-- 역할: 문서 추상화 레이어. 타입에 관계없이 동일한 승인/발송 로직 적용
-- 핵심: 문서는 Project의 하위 구성요소 (독립 엔티티 아님)
-- ============================================================================
CREATE TABLE project_documents (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    project_id UUID NOT NULL REFERENCES projects(id) ON DELETE CASCADE,
    
    -- 문서 타입
    type TEXT NOT NULL,
    
    -- 문서 상태
    status TEXT NOT NULL DEFAULT 'draft',
    
    -- 버전 관리
    version INTEGER NOT NULL DEFAULT 1,
    
    -- 문서 제목
    title TEXT NOT NULL,
    
    -- 문서 내용 (타입별 상세 필드는 여기에 JSON으로 저장 - 커스텀 확장 포인트)
    content JSONB NOT NULL DEFAULT '{}',
    
    -- 발송 정보
    is_sent BOOLEAN NOT NULL DEFAULT FALSE,
    sent_at TIMESTAMPTZ,
    sent_by UUID REFERENCES users(id) ON DELETE SET NULL,
    sent_to TEXT,  -- 발송 대상 (이메일 등)
    
    -- 작성자
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
    
    -- 메타데이터
    metadata JSONB DEFAULT '{}',
    
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    
    -- 문서 타입 제약
    CONSTRAINT documents_type_check CHECK (
        type IN (
            'estimate',   -- 견적서
            'contract',   -- 계약서
            'campaign',   -- 캠페인 안내문 (사전 보고서)
            'report'      -- 보고서 (사후 보고서)
        )
    ),
    
    -- 문서 상태 제약
    CONSTRAINT documents_status_check CHECK (
        status IN (
            'draft',      -- 작성 중
            'in_review',  -- 검토 요청됨
            'approved',   -- 승인 완료 (발송 가능)
            'rejected',   -- 반려됨
            'sent'        -- 발송 완료
        )
    ),
    
    -- 발송된 문서는 반드시 approved 또는 sent 상태여야 함
    CONSTRAINT documents_sent_status_check CHECK (
        NOT is_sent OR status IN ('approved', 'sent')
    )
);

CREATE INDEX idx_documents_project ON project_documents(project_id);
CREATE INDEX idx_documents_type ON project_documents(project_id, type);
CREATE INDEX idx_documents_status ON project_documents(project_id, status);
CREATE INDEX idx_documents_created_by ON project_documents(created_by);
CREATE INDEX idx_documents_sent ON project_documents(project_id, is_sent) WHERE is_sent = TRUE;

-- ============================================================================
-- 7. DOCUMENT_APPROVALS (문서 승인 이력)
-- ----------------------------------------------------------------------------
-- 목적: 문서의 승인/반려 워크플로우 관리
-- 역할: 승인 이력 추적. INSERT만 허용 (수정 불가, audit trail)
-- 핵심: 승인되지 않은 문서의 외부 발송 차단
-- ============================================================================
CREATE TABLE document_approvals (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    document_id UUID NOT NULL REFERENCES project_documents(id) ON DELETE CASCADE,
    
    -- 승인 요청 정보
    requested_by UUID REFERENCES users(id) ON DELETE SET NULL,
    requested_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    
    -- 승인/반려 정보
    approver_id UUID REFERENCES users(id) ON DELETE SET NULL,
    action TEXT,  -- approve, reject, cancel
    actioned_at TIMESTAMPTZ,
    
    -- 승인 단계 (다단계 승인 지원 - 커스텀 확장 포인트)
    step INTEGER NOT NULL DEFAULT 1,
    
    -- 코멘트
    comment TEXT,
    
    -- 메타데이터 (추가 정보)
    metadata JSONB DEFAULT '{}',
    
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    
    -- 액션 제약
    CONSTRAINT approvals_action_check CHECK (
        action IS NULL OR action IN ('approve', 'reject', 'cancel')
    )
);

CREATE INDEX idx_approvals_document ON document_approvals(document_id);
CREATE INDEX idx_approvals_approver ON document_approvals(approver_id);
CREATE INDEX idx_approvals_requested ON document_approvals(requested_by);
CREATE INDEX idx_approvals_pending ON document_approvals(document_id, action) WHERE action IS NULL;
CREATE INDEX idx_approvals_action ON document_approvals(document_id, action, actioned_at);

-- ============================================================================
-- 8. ACTIVITY_LOGS (활동 이력)
-- ----------------------------------------------------------------------------
-- 목적: 시스템 내 모든 주요 행위 기록
-- 역할: 감사 추적, 이력 조회, 문제 원인 분석
-- 특징: Polymorphic 참조 (entity_type + entity_id)
-- ============================================================================
CREATE TABLE activity_logs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
    
    -- 대상 엔티티 (Polymorphic)
    entity_type TEXT NOT NULL,  -- project, document, client, approval 등
    entity_id UUID NOT NULL,
    
    -- 추가 컨텍스트 (선택적)
    project_id UUID REFERENCES projects(id) ON DELETE SET NULL,
    
    -- 행위 정보
    action TEXT NOT NULL,  -- created, updated, status_changed, approved, sent 등
    actor_id UUID REFERENCES users(id) ON DELETE SET NULL,
    
    -- 상세 정보
    description TEXT,
    
    -- 변경 전후 데이터 (선택적)
    old_data JSONB,
    new_data JSONB,
    
    -- 메타데이터 (IP, User Agent 등)
    metadata JSONB DEFAULT '{}',
    
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Partitioning 고려: 대량 로그 시 월별 파티션 권장
CREATE INDEX idx_logs_organization ON activity_logs(organization_id);
CREATE INDEX idx_logs_entity ON activity_logs(entity_type, entity_id);
CREATE INDEX idx_logs_project ON activity_logs(project_id) WHERE project_id IS NOT NULL;
CREATE INDEX idx_logs_actor ON activity_logs(actor_id);
CREATE INDEX idx_logs_action ON activity_logs(organization_id, action);
CREATE INDEX idx_logs_created ON activity_logs(organization_id, created_at DESC);

-- ============================================================================
-- 9. HELPER FUNCTIONS
-- ============================================================================

-- updated_at 자동 갱신 트리거 함수
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 각 테이블에 트리거 적용
CREATE TRIGGER trg_organizations_updated_at
    BEFORE UPDATE ON organizations
    FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER trg_users_updated_at
    BEFORE UPDATE ON users
    FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER trg_clients_updated_at
    BEFORE UPDATE ON clients
    FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER trg_projects_updated_at
    BEFORE UPDATE ON projects
    FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER trg_documents_updated_at
    BEFORE UPDATE ON project_documents
    FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- ============================================================================
-- 10. PROJECT STATUS TRANSITION VALIDATION
-- ----------------------------------------------------------------------------
-- 상태 전이 규칙을 강제하는 트리거
-- ============================================================================

CREATE OR REPLACE FUNCTION validate_project_status_transition()
RETURNS TRIGGER AS $$
DECLARE
    valid_transitions JSONB;
BEGIN
    -- 상태가 변경되지 않았으면 통과
    IF OLD.status = NEW.status THEN
        RETURN NEW;
    END IF;
    
    -- 허용된 상태 전이 정의
    valid_transitions := '{
        "draft": ["quoted", "cancelled"],
        "quoted": ["contracted", "rejected", "cancelled"],
        "rejected": ["draft", "cancelled"],
        "contracted": ["paid", "cancelled"],
        "paid": ["running", "refunded", "cancelled"],
        "running": ["paused", "completed", "cancelled"],
        "paused": ["running", "cancelled"],
        "completed": [],
        "refunded": [],
        "cancelled": []
    }'::JSONB;
    
    -- 전이 검증
    IF NOT (valid_transitions->OLD.status) ? NEW.status THEN
        RAISE EXCEPTION 'Invalid status transition: % -> %', OLD.status, NEW.status;
    END IF;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_projects_status_transition
    BEFORE UPDATE OF status ON projects
    FOR EACH ROW EXECUTE FUNCTION validate_project_status_transition();

-- ============================================================================
-- 11. DOCUMENT SEND VALIDATION
-- ----------------------------------------------------------------------------
-- 승인되지 않은 문서 발송 차단
-- ============================================================================

CREATE OR REPLACE FUNCTION validate_document_send()
RETURNS TRIGGER AS $$
BEGIN
    -- is_sent가 TRUE로 변경될 때만 검증
    IF NEW.is_sent = TRUE AND (OLD.is_sent = FALSE OR OLD.is_sent IS NULL) THEN
        -- approved 상태인지 확인
        IF NEW.status NOT IN ('approved', 'sent') THEN
            RAISE EXCEPTION '승인되지 않은 문서는 발송할 수 없습니다. 현재 상태: %', NEW.status;
        END IF;
        
        -- 발송 정보 자동 설정
        IF NEW.sent_at IS NULL THEN
            NEW.sent_at = NOW();
        END IF;
        
        -- 상태를 sent로 변경
        NEW.status = 'sent';
    END IF;
    
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_documents_send_validation
    BEFORE UPDATE OF is_sent ON project_documents
    FOR EACH ROW EXECUTE FUNCTION validate_document_send();

-- ============================================================================
-- 12. COMMENTS (Optional - 향후 확장)
-- ============================================================================

COMMENT ON TABLE organizations IS '시스템을 사용하는 회사(마케팅 대행사) - 멀티테넌시 지원';
COMMENT ON TABLE users IS '시스템 사용자 - Supabase Auth와 연동';
COMMENT ON TABLE clients IS '프로젝트를 의뢰하는 고객사';
COMMENT ON TABLE projects IS '중심 엔티티 - 모든 데이터가 여기에 귀속됨';
COMMENT ON TABLE project_documents IS '프로젝트에 귀속되는 문서 (견적서/계약서/캠페인/보고서)';
COMMENT ON TABLE document_approvals IS '문서 승인/반려 이력 - INSERT only, 감사 추적용';
COMMENT ON TABLE activity_logs IS '모든 주요 행위 기록 - Polymorphic 참조';

COMMENT ON COLUMN projects.status IS '프로젝트 상태: draft→quoted→contracted→paid→running→completed';
COMMENT ON COLUMN project_documents.status IS '문서 상태: draft→in_review→approved→sent';
COMMENT ON COLUMN project_documents.content IS '문서 타입별 상세 필드 (커스텀 확장 포인트)';
COMMENT ON COLUMN document_approvals.step IS '다단계 승인 시 승인 단계 번호';
