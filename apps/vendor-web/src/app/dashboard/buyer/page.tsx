'use client';

import { Suspense } from 'react';
import { WorkspaceDashboard } from '@/components/dashboard/WorkspaceDashboard';
import { useWorkflowMessages } from '@/i18n/workflow-messages';

export default function BuyerDashboardPage() {
  const vt = useWorkflowMessages();

  return (
    <Suspense
      fallback={
        <div className="container mx-auto px-4 py-16 text-center text-sm text-muted-foreground">
          {vt('md4d43d19123e')}
        </div>
      }
    >
      <WorkspaceDashboard />
    </Suspense>
  );
}
