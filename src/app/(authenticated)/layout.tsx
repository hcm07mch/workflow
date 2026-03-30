'use client';

import { UserNav } from '@/components/ui';

/**
 * 인증된 화면 공통 레이아웃 (TopBar 포함)
 *
 * /login은 이 레이아웃 바깥이므로 TopBar가 표시되지 않음.
 */
export default function AuthenticatedLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <header className="top-bar">
        <a href="/" className="top-bar-brand">KKA Workflow</a>
        <UserNav />
      </header>
      <main>{children}</main>
    </>
  );
}
