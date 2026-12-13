'use client';

import { Suspense } from 'react';
import { WorkspaceDashboard } from '@/components/dashboard/WorkspaceDashboard';

export default function DashboardIndexPage() {
  return (
    <Suspense
      fallback={
        <div className="container mx-auto px-4 py-16 text-center font-mono text-xs text-[#526A5B]">
          Loading unified merchant dashboard...
        </div>
      }
    >
      <WorkspaceDashboard />
    </Suspense>
  );
}
