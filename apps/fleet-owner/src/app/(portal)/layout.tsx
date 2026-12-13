'use client';

import { Suspense } from 'react';
import { ProtectedRoute } from '@/routes/ProtectedRoute';
import { InitialSessionLoadingScreen } from '@/components/auth';
import { MainLayout } from '@/layouts/MainLayout';

export default function PortalLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<InitialSessionLoadingScreen />}>
      <ProtectedRoute>
        <MainLayout>{children}</MainLayout>
      </ProtectedRoute>
    </Suspense>
  );
}
