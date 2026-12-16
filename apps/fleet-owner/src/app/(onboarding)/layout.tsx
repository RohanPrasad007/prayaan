'use client';

import { Suspense } from 'react';
import { FleetOnboardingBoundary } from '@/components/auth/FleetOnboardingBoundary';
import { FleetSessionLoading } from '@/components/auth/FleetSessionLoading';

export default function OnboardingLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense fallback={<FleetSessionLoading />}>
      <FleetOnboardingBoundary>{children}</FleetOnboardingBoundary>
    </Suspense>
  );
}
