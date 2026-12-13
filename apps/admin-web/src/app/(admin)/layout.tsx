import { Suspense } from 'react';
import { PlatformShell } from '@/components/platform-shell';
export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense fallback={<p role="status">Loading Admin workspace…</p>}>
      <PlatformShell>{children}</PlatformShell>
    </Suspense>
  );
}
