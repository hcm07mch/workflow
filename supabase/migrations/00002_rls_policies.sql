-- ============================================================================
-- KKA Workflow RLS Policies
-- Version: 1.0.0
-- Description: Row Level Security 정책 및 상태값 설계 정리
-- ============================================================================

-- ============================================================================
-- PART 1: 상태값 설계 정리
-- ============================================================================
-- 
-- ┌─────────────────────────────────────────────────────────────────────────┐
-- │ 설계 원칙                                                               │
-- ├─────────────────────────────────────────────────────────────────────────┤
-- │ 1. TEXT + CHECK constraint 사용 (ENUM 피함)                            │
-- │ 2. 마이그레이션 비용 최소화                                             │
-- │ 3. 상태 정의는 한 곳에서 관리 (이 파일 + Types)                         │
-- │ 4. 향후 확장 시 CHECK constraint만 수정                                 │
-- └─────────────────────────────────────────────────────────────────────────┘
--
-- ┌─────────────────────────────────────────────────────────────────────────┐
-- │ 상태값 요약                                                             │
-- ├─────────────────────────────────────────────────────────────────────────┤
-- │ projects.status         : 프로젝트 라이프사이클 (Core, 변경 가능성 중간)│
-- │ project_documents.status: 문서 승인 상태 (Core, 변경 가능성 낮음)       │
-- │ project_documents.type  : 문서 종류 (Core, 변경 가능성 중간)            │
-- │ document_approvals.action: 승인 액션 (Core, 변경 가능성 매우 낮음)      │
-- │ users.role              : 사용자 역할 (Custom 가능성 높음)              │
-- └─────────────────────────────────────────────────────────────────────────┘
--
-- 향후 확장 시나리오:
-- - 회사별 추가 상태가 필요하면 organizations.settings에 커스텀 상태 정의
-- - 상태 테이블 분리가 필요해지면 그때 마이그레이션 (현재는 과도한 정규화)


-- ============================================================================
-- PART 2: RLS 활성화
-- ============================================================================

ALTER TABLE organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE clients ENABLE ROW LEVEL SECURITY;
ALTER TABLE projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE project_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE document_approvals ENABLE ROW LEVEL SECURITY;
ALTER TABLE activity_logs ENABLE ROW LEVEL SECURITY;


-- ============================================================================
-- PART 3: HELPER FUNCTIONS
-- ============================================================================

-- 현재 사용자의 organization_id 가져오기
CREATE OR REPLACE FUNCTION get_current_user_organization_id()
RETURNS UUID AS $$
DECLARE
    org_id UUID;
BEGIN
    SELECT organization_id INTO org_id
    FROM users
    WHERE auth_id = auth.uid();
    
    RETURN org_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE;

-- 현재 사용자의 role 가져오기
CREATE OR REPLACE FUNCTION get_current_user_role()
RETURNS TEXT AS $$
DECLARE
    user_role TEXT;
BEGIN
    SELECT role INTO user_role
    FROM users
    WHERE auth_id = auth.uid();
    
    RETURN user_role;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE;

-- 현재 사용자의 user_id 가져오기
CREATE OR REPLACE FUNCTION get_current_user_id()
RETURNS UUID AS $$
DECLARE
    user_id UUID;
BEGIN
    SELECT id INTO user_id
    FROM users
    WHERE auth_id = auth.uid();
    
    RETURN user_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE;

-- 사용자가 특정 조직에 속하는지 확인
CREATE OR REPLACE FUNCTION is_member_of_organization(org_id UUID)
RETURNS BOOLEAN AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM users
        WHERE auth_id = auth.uid()
        AND organization_id = org_id
        AND is_active = TRUE
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE;


-- ============================================================================
-- PART 4: ORGANIZATIONS 정책
-- ============================================================================

-- 조직 조회: 자신이 속한 조직만
CREATE POLICY "organizations_select_own"
    ON organizations FOR SELECT
    USING (is_member_of_organization(id));

-- 조직 수정: admin만
CREATE POLICY "organizations_update_admin"
    ON organizations FOR UPDATE
    USING (
        is_member_of_organization(id)
        AND get_current_user_role() = 'admin'
    );

-- 조직 생성: 인증된 사용자 (회원가입 시)
-- 참고: 실제로는 서버 사이드에서 처리 권장
CREATE POLICY "organizations_insert_authenticated"
    ON organizations FOR INSERT
    WITH CHECK (auth.uid() IS NOT NULL);


-- ============================================================================
-- PART 5: USERS 정책
-- ============================================================================

-- 사용자 조회: 같은 조직원만
CREATE POLICY "users_select_same_org"
    ON users FOR SELECT
    USING (organization_id = get_current_user_organization_id());

-- 사용자 생성: admin만
CREATE POLICY "users_insert_admin"
    ON users FOR INSERT
    WITH CHECK (
        organization_id = get_current_user_organization_id()
        AND get_current_user_role() = 'admin'
    );

-- 사용자 수정: 본인 또는 admin
CREATE POLICY "users_update_self_or_admin"
    ON users FOR UPDATE
    USING (
        organization_id = get_current_user_organization_id()
        AND (
            auth_id = auth.uid()
            OR get_current_user_role() = 'admin'
        )
    );

-- 사용자 삭제: admin만
CREATE POLICY "users_delete_admin"
    ON users FOR DELETE
    USING (
        organization_id = get_current_user_organization_id()
        AND get_current_user_role() = 'admin'
    );


-- ============================================================================
-- PART 6: CLIENTS 정책
-- ============================================================================

-- 고객사 조회: 같은 조직만
CREATE POLICY "clients_select_same_org"
    ON clients FOR SELECT
    USING (organization_id = get_current_user_organization_id());

-- 고객사 생성: 같은 조직 (member 이상)
CREATE POLICY "clients_insert_same_org"
    ON clients FOR INSERT
    WITH CHECK (organization_id = get_current_user_organization_id());

-- 고객사 수정: 같은 조직 (member 이상)
CREATE POLICY "clients_update_same_org"
    ON clients FOR UPDATE
    USING (organization_id = get_current_user_organization_id());

-- 고객사 삭제: admin/manager만
CREATE POLICY "clients_delete_manager"
    ON clients FOR DELETE
    USING (
        organization_id = get_current_user_organization_id()
        AND get_current_user_role() IN ('admin', 'manager')
    );


-- ============================================================================
-- PART 7: PROJECTS 정책
-- ============================================================================

-- 프로젝트 조회: 같은 조직만
CREATE POLICY "projects_select_same_org"
    ON projects FOR SELECT
    USING (organization_id = get_current_user_organization_id());

-- 프로젝트 생성: 같은 조직 (member 이상)
CREATE POLICY "projects_insert_same_org"
    ON projects FOR INSERT
    WITH CHECK (organization_id = get_current_user_organization_id());

-- 프로젝트 수정: 담당자 또는 manager/admin
CREATE POLICY "projects_update_owner_or_manager"
    ON projects FOR UPDATE
    USING (
        organization_id = get_current_user_organization_id()
        AND (
            owner_id = get_current_user_id()
            OR get_current_user_role() IN ('admin', 'manager')
        )
    );

-- 프로젝트 삭제: admin만 (draft 상태만)
CREATE POLICY "projects_delete_admin_draft"
    ON projects FOR DELETE
    USING (
        organization_id = get_current_user_organization_id()
        AND get_current_user_role() = 'admin'
        AND status = 'draft'
    );


-- ============================================================================
-- PART 8: PROJECT_DOCUMENTS 정책
-- ============================================================================

-- 문서 조회: 프로젝트 조회 권한 있으면 가능
CREATE POLICY "documents_select_via_project"
    ON project_documents FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM projects
            WHERE projects.id = project_documents.project_id
            AND projects.organization_id = get_current_user_organization_id()
        )
    );

-- 문서 생성: 프로젝트 조회 권한 있으면 가능
CREATE POLICY "documents_insert_via_project"
    ON project_documents FOR INSERT
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM projects
            WHERE projects.id = project_documents.project_id
            AND projects.organization_id = get_current_user_organization_id()
        )
    );

-- 문서 수정: 작성자 또는 manager/admin
-- 단, sent 상태 문서는 수정 불가
CREATE POLICY "documents_update_owner_or_manager"
    ON project_documents FOR UPDATE
    USING (
        EXISTS (
            SELECT 1 FROM projects
            WHERE projects.id = project_documents.project_id
            AND projects.organization_id = get_current_user_organization_id()
        )
        AND status != 'sent'
        AND (
            created_by = get_current_user_id()
            OR get_current_user_role() IN ('admin', 'manager')
        )
    );

-- 문서 삭제: admin만, draft 상태만
CREATE POLICY "documents_delete_admin_draft"
    ON project_documents FOR DELETE
    USING (
        EXISTS (
            SELECT 1 FROM projects
            WHERE projects.id = project_documents.project_id
            AND projects.organization_id = get_current_user_organization_id()
        )
        AND get_current_user_role() = 'admin'
        AND status = 'draft'
    );


-- ============================================================================
-- PART 9: DOCUMENT_APPROVALS 정책
-- ============================================================================

-- 승인 이력 조회: 문서 조회 권한 있으면 가능
CREATE POLICY "approvals_select_via_document"
    ON document_approvals FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM project_documents pd
            JOIN projects p ON p.id = pd.project_id
            WHERE pd.id = document_approvals.document_id
            AND p.organization_id = get_current_user_organization_id()
        )
    );

-- 승인 요청 생성: 문서 작성 권한 있으면 가능
CREATE POLICY "approvals_insert_via_document"
    ON document_approvals FOR INSERT
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM project_documents pd
            JOIN projects p ON p.id = pd.project_id
            WHERE pd.id = document_approvals.document_id
            AND p.organization_id = get_current_user_organization_id()
        )
    );

-- 승인 처리(UPDATE): manager/admin만
-- 참고: 승인 이력은 INSERT only가 원칙이나, action 기록을 위해 UPDATE 허용
CREATE POLICY "approvals_update_manager"
    ON document_approvals FOR UPDATE
    USING (
        EXISTS (
            SELECT 1 FROM project_documents pd
            JOIN projects p ON p.id = pd.project_id
            WHERE pd.id = document_approvals.document_id
            AND p.organization_id = get_current_user_organization_id()
        )
        AND get_current_user_role() IN ('admin', 'manager')
    );


-- ============================================================================
-- PART 10: ACTIVITY_LOGS 정책
-- ============================================================================

-- 이력 조회: 같은 조직만
CREATE POLICY "logs_select_same_org"
    ON activity_logs FOR SELECT
    USING (organization_id = get_current_user_organization_id());

-- 이력 생성: 같은 조직 (시스템에서 자동 생성)
CREATE POLICY "logs_insert_same_org"
    ON activity_logs FOR INSERT
    WITH CHECK (organization_id = get_current_user_organization_id());

-- 이력 수정/삭제: 불가 (감사 추적 보존)
-- UPDATE, DELETE 정책 없음 → 기본적으로 거부됨


-- ============================================================================
-- PART 11: 상태 전이 권한 검증 함수
-- ============================================================================

-- 프로젝트 상태 전이 권한 검증
-- 특정 상태 전이는 특정 역할만 가능하도록 설정
CREATE OR REPLACE FUNCTION check_project_status_transition_permission(
    p_project_id UUID,
    p_new_status TEXT
)
RETURNS BOOLEAN AS $$
DECLARE
    current_status TEXT;
    user_role TEXT;
BEGIN
    SELECT status INTO current_status FROM projects WHERE id = p_project_id;
    user_role := get_current_user_role();
    
    -- 환불(refunded), 취소(cancelled): admin만
    IF p_new_status IN ('refunded', 'cancelled') THEN
        RETURN user_role = 'admin';
    END IF;
    
    -- 계약(contracted), 입금확인(paid): manager 이상
    IF p_new_status IN ('contracted', 'paid') THEN
        RETURN user_role IN ('admin', 'manager');
    END IF;
    
    -- 그 외: member 이상 가능
    RETURN TRUE;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE;


-- ============================================================================
-- PART 12: 문서 발송 권한 검증 함수
-- ============================================================================

-- 문서 발송 전 최종 검증
CREATE OR REPLACE FUNCTION validate_document_can_send(p_document_id UUID)
RETURNS TABLE (
    can_send BOOLEAN,
    reason TEXT
) AS $$
DECLARE
    doc_status TEXT;
    doc_type TEXT;
    has_approval BOOLEAN;
BEGIN
    SELECT status, type INTO doc_status, doc_type
    FROM project_documents WHERE id = p_document_id;
    
    -- 상태 검증
    IF doc_status IS NULL THEN
        RETURN QUERY SELECT FALSE, '문서를 찾을 수 없습니다.';
        RETURN;
    END IF;
    
    IF doc_status NOT IN ('approved') THEN
        RETURN QUERY SELECT FALSE, '승인되지 않은 문서는 발송할 수 없습니다. 현재 상태: ' || doc_status;
        RETURN;
    END IF;
    
    -- 승인 이력 검증
    SELECT EXISTS (
        SELECT 1 FROM document_approvals
        WHERE document_id = p_document_id
        AND action = 'approve'
    ) INTO has_approval;
    
    IF NOT has_approval THEN
        RETURN QUERY SELECT FALSE, '승인 이력이 없습니다.';
        RETURN;
    END IF;
    
    RETURN QUERY SELECT TRUE, NULL::TEXT;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER STABLE;


-- ============================================================================
-- PART 13: 상태값 상수 뷰 (Optional - 프론트엔드 참조용)
-- ============================================================================

-- 프로젝트 상태 조회용 뷰
CREATE OR REPLACE VIEW v_project_statuses AS
SELECT * FROM (VALUES
    ('draft',      1,  '초안',        '작성 중인 프로젝트'),
    ('quoted',     2,  '견적완료',    '견적서 전달 완료'),
    ('rejected',   3,  '거절',        '고객이 거절함'),
    ('contracted', 4,  '계약완료',    '계약 체결됨'),
    ('paid',       5,  '입금완료',    '입금 확인됨'),
    ('running',    6,  '진행중',      '작업 진행 중'),
    ('paused',     7,  '일시중지',    '작업 일시 중지'),
    ('completed',  8,  '완료',        '모든 작업 완료'),
    ('refunded',   9,  '환불',        '환불 처리됨'),
    ('cancelled', 10,  '취소',        '프로젝트 취소')
) AS t(status, sort_order, label_ko, description);

-- 문서 상태 조회용 뷰
CREATE OR REPLACE VIEW v_document_statuses AS
SELECT * FROM (VALUES
    ('draft',     1, '작성중',   '작성 중인 문서'),
    ('in_review', 2, '검토중',   '승인 검토 요청됨'),
    ('approved',  3, '승인됨',   '승인 완료, 발송 가능'),
    ('rejected',  4, '반려됨',   '승인 반려됨'),
    ('sent',      5, '발송됨',   '외부 발송 완료')
) AS t(status, sort_order, label_ko, description);

-- 문서 타입 조회용 뷰
CREATE OR REPLACE VIEW v_document_types AS
SELECT * FROM (VALUES
    ('estimate', 1, '견적서',   '프로젝트 견적 문서'),
    ('contract', 2, '계약서',   '계약 관련 문서'),
    ('campaign', 3, '캠페인',   '캠페인 사전 안내문'),
    ('report',   4, '보고서',   '결과 보고서')
) AS t(type, sort_order, label_ko, description);

-- 승인 액션 조회용 뷰
CREATE OR REPLACE VIEW v_approval_actions AS
SELECT * FROM (VALUES
    ('approve', 1, '승인',   '문서 승인'),
    ('reject',  2, '반려',   '문서 반려'),
    ('cancel',  3, '취소',   '승인 요청 취소')
) AS t(action, sort_order, label_ko, description);


-- ============================================================================
-- PART 14: 코멘트
-- ============================================================================

COMMENT ON FUNCTION get_current_user_organization_id IS '현재 인증된 사용자의 조직 ID 반환';
COMMENT ON FUNCTION get_current_user_role IS '현재 인증된 사용자의 역할 반환';
COMMENT ON FUNCTION is_member_of_organization IS '사용자가 특정 조직의 활성 멤버인지 확인';
COMMENT ON FUNCTION check_project_status_transition_permission IS '프로젝트 상태 전이에 대한 역할 기반 권한 검증';
COMMENT ON FUNCTION validate_document_can_send IS '문서 발송 가능 여부와 이유 반환';

COMMENT ON VIEW v_project_statuses IS '프로젝트 상태 상수 - 프론트엔드 참조용';
COMMENT ON VIEW v_document_statuses IS '문서 상태 상수 - 프론트엔드 참조용';
COMMENT ON VIEW v_document_types IS '문서 타입 상수 - 프론트엔드 참조용';
COMMENT ON VIEW v_approval_actions IS '승인 액션 상수 - 프론트엔드 참조용';
