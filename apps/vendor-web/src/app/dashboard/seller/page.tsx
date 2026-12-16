'use client';

import { Suspense } from 'react';
import { WorkspaceDashboard } from '@/components/dashboard/WorkspaceDashboard';
import { useWorkflowMessages } from '@/i18n/workflow-messages';

export default function SellerDashboardPage() {
  const vt = useWorkflowMessages();

  return (
    <Suspense
      fallback={
        <div className="container mx-auto px-4 py-16 text-center text-sm text-muted-foreground">
          {vt('mcd4a402b3798')}
        </div>
      }
    >
      <WorkspaceDashboard />
    </Suspense>
  );
}
