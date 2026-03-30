'use client';

/**
 * 프로젝트 상세 화면
 *
 * 구성:
 * - ProjectHeader: 기본 정보, 현재 상태, 상태 전이 버튼
 * - DocumentTable: 문서 목록, 승인 상태, 문서별 액션 버튼
 * - ActivityTimeline: 활동 이력 (최신순)
 */

import { ProjectHeader, DocumentTable, ActivityTimeline } from './components';
import {
  MOCK_PROJECT,
  MOCK_ACTIVITY_LOGS,
  MOCK_CURRENT_USER,
  MOCK_APPROVAL_PROGRESS,
} from './mock-data';
import type { ProjectStatus, DocumentType } from '@/lib/domain/types';

export default function ProjectDetailPage() {
  const project = MOCK_PROJECT;
  const logs = MOCK_ACTIVITY_LOGS;
  const currentUser = MOCK_CURRENT_USER;

  // ── Handlers (TODO: API 연결) ──────────────────────────

  function handleTransition(toStatus: ProjectStatus) {
    alert(`상태 변경: ${project.status} → ${toStatus}`);
  }

  function handleCreateDocument(type: DocumentType) {
    alert(`문서 작성: ${type}`);
  }

  function handleRequestApproval(documentId: string) {
    alert(`승인 요청: ${documentId}`);
  }

  function handleApprove(documentId: string) {
    alert(`승인 처리: ${documentId}`);
  }

  function handleReject(documentId: string) {
    const reason = prompt('반려 사유를 입력해 주세요.');
    if (reason) {
      alert(`반려 처리: ${documentId}, 사유: ${reason}`);
    }
  }

  function handleSend(documentId: string) {
    if (confirm('선택한 문서를 고객에게 발송하시겠습니까?')) {
      alert(`발송 처리: ${documentId}`);
    }
  }

  // ── Render ─────────────────────────────────────────────

  return (
    <div className="page-container">
      {/* 네비게이션 */}
      <nav className="mb-4">
        <ol className="flex items-center text-xs text-gray-400 gap-1.5">
          <li><a href="/projects" className="hover:text-gray-600">프로젝트</a></li>
          <li>/</li>
          <li className="text-gray-600">{project.title}</li>
        </ol>
      </nav>

      {/* 프로젝트 기본 정보 + 상태 */}
      <ProjectHeader
        project={project}
        currentUserRole={currentUser.role}
        onTransition={handleTransition}
      />

      {/* 문서 목록 */}
      <DocumentTable
        documents={project.documents}
        projectStatus={project.status}
        currentUserRole={currentUser.role}
        currentUserId={currentUser.id}
        approvalProgress={MOCK_APPROVAL_PROGRESS}
        onCreateDocument={handleCreateDocument}
        onRequestApproval={handleRequestApproval}
        onApprove={handleApprove}
        onReject={handleReject}
        onSend={handleSend}
      />

      {/* 활동 이력 */}
      <ActivityTimeline logs={logs} />
    </div>
  );
}
