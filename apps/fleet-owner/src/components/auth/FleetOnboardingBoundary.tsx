'use client';
import { createContext, useCallback, useContext, useState } from 'react';
import { useAuth } from '@/context/AuthContext';
import { ProtectedRoute } from '@/routes/ProtectedRoute';

const noop = (_businessId: string) => {};
const Completion = createContext<(businessId: string) => void>(noop);
export const useOnboardingCompletion = () => useContext(Completion);

/** In-memory navigation intent only; it never authorizes or stores a business. */
export function FleetOnboardingBoundary({
  children,
}: {
  children: React.ReactNode;
}) {
  const { session } = useAuth();
  const actorId = session?.userId;
  const [created, setCreated] = useState<{
    actorId: string;
    businessId: string;
  }>();
  const reportCreated = useCallback(
    (businessId: string) => {
      if (actorId && typeof businessId === 'string' && businessId)
        setCreated({ actorId, businessId });
    },
    [actorId],
  );
  const matchesCreated =
    created &&
    created.actorId === actorId &&
    session?.fleetContext?.state === 'READY' &&
    session.fleetContext.context?.businessId === created.businessId;
  return (
    <Completion.Provider value={reportCreated}>
      <ProtectedRoute
        requireBusiness={false}
        readyDestination={matchesCreated ? '/service-areas' : '/dashboard'}
      >
        {children}
      </ProtectedRoute>
    </Completion.Provider>
  );
}
