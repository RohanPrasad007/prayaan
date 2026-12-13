'use client';

import { Suspense } from 'react';
import { ProtectedRoute } from '@/routes/ProtectedRoute';
import { InitialSessionLoadingScreen } from '@/components/auth';

export default function OnboardingLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<InitialSessionLoadingScreen />}>
      <ProtectedRoute requireBusiness={false}>{children}</ProtectedRoute>
    </Suspense>
  );
}
