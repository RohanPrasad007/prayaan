'use client';

import { Suspense } from 'react';
import { ProtectedRoute } from '@/routes/ProtectedRoute';
import { FleetSessionLoading } from '@/components/auth/FleetSessionLoading';
import { MainLayout } from '@/layouts/MainLayout';

export default function PortalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense fallback={<FleetSessionLoading />}>
      <ProtectedRoute>
        <MainLayout>{children}</MainLayout>
      </ProtectedRoute>
    </Suspense>
  );
}
