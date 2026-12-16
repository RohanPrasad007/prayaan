import { Suspense } from 'react';
import { PlatformShell } from '@/components/platform-shell';
import { WorkspaceLoading } from '@/components/workspace-loading';
export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense fallback={<WorkspaceLoading />}>
      <PlatformShell>{children}</PlatformShell>
    </Suspense>
  );
}
