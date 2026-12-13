import { BRAND_CONFIG } from '@/config/brand';
import React from 'react';
import { Navigate, Outlet, useLocation, Link } from '@/lib/navigation';
import { useAuth } from '@/context/AuthContext';
import { InitialSessionLoadingScreen } from '@/components/auth/InitialSessionLoadingScreen';
import { ROUTES } from './paths';
import { parseFleetContext } from '@/api/fleet-context';
import { Button } from '@/components';

export interface ProtectedRouteProps {
  children?: React.ReactNode;
  requireBusiness?: boolean;
}
function RetainedContent({
  blocked,
  children,
}: {
  blocked?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <>
      {blocked}
      <div
        hidden={Boolean(blocked)}
        inert={Boolean(blocked)}
        className={blocked ? 'hidden' : 'contents'}
      >
        {children}
      </div>
    </>
  );
}
export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({
  children,
  requireBusiness = true,
}) => {
  const {
    isInitializing,
    isSigningOut,
    isAuthenticated,
    isExpired,
    session,
    error,
    canRetrySession,
    isSessionThrottled,
    sessionRetryAt = 0,
    resolveSession,
    signOut,
  } = useAuth();
  const location = useLocation();
  if (isInitializing || isSigningOut) return <InitialSessionLoadingScreen />;
  const retry = () => {
    void resolveSession();
  };
  const unavailable = (message: string) => (
    <main className="mx-auto max-w-xl space-y-4 p-8">
      <h1 className="text-xl font-bold">Fleet workspace unavailable</h1>
      <p role="alert">{message}</p>
      <Button disabled={sessionRetryAt > Date.now()} onClick={retry}>
        Retry Fleet identity
      </Button>
      <Button
        variant="secondary"
        onClick={() => {
          void signOut().catch(() => {});
        }}
      >
        Sign out
      </Button>
      <Link to={ROUTES.LOGIN}>Return to Fleet sign-in</Link>
    </main>
  );
  if (isSessionThrottled)
    return session ? (
      <RetainedContent
        blocked={unavailable(
          error ||
            'Session verification is temporarily unavailable. Retry after the cooldown.',
        )}
      >
        {children ?? <Outlet />}
      </RetainedContent>
    ) : (
      unavailable(
        error ||
          'Session verification is temporarily unavailable. Retry after the cooldown.',
      )
    );
  if (error && canRetrySession) return unavailable(error);
  if (!isAuthenticated) {
    const params = new URLSearchParams();
    if (location.pathname !== ROUTES.LOGIN)
      params.set('redirect', location.pathname + location.search);
    if (isExpired) params.set('expired', '1');
    return (
      <Navigate
        to={`${ROUTES.LOGIN}${params.size ? `?${params}` : ''}`}
        replace
      />
    );
  }
  let identity;
  try {
    if (!session?.userId || session.user?.userId !== session.userId)
      throw new Error(
        'The Fleet account identity is incomplete. Retry the current session.',
      );
    identity = parseFleetContext(session.fleetContext, session.userId);
  } catch (error) {
    return unavailable(
      error instanceof Error
        ? error.message
        : 'Fleet identity could not be verified.',
    );
  }
  if (identity.state === 'ACCESS_DENIED')
    return unavailable(
      'This account has no active Fleet membership with FLEET_OPERATOR permission. Ask your Fleet owner to restore access; no new business has been created.',
    );
  if (identity.state === 'AMBIGUOUS')
    return (
      <main className="mx-auto max-w-xl space-y-4 p-8">
        <h1 className="text-xl font-bold">Choose your Fleet workspace</h1>
        <p>
          More than one Fleet business is authorized. Make a one-time choice for
          this account; {BRAND_CONFIG.name} will validate it with the server.
        </p>
        {identity.choices.map((choice) => (
          <Button
            key={choice.businessId}
            onClick={() => {
              void resolveSession(choice.businessId);
            }}
          >
            Use {choice.businessName}
          </Button>
        ))}
        <Button
          variant="secondary"
          onClick={() => {
            void signOut().catch(() => {});
          }}
        >
          Sign out
        </Button>
      </main>
    );
  const ready = identity.state === 'READY';
  if (requireBusiness && !ready)
    return <Navigate to={ROUTES.ONBOARDING} replace />;
  if (!requireBusiness && ready)
    return <Navigate to={ROUTES.DASHBOARD} replace />;
  return <RetainedContent>{children ?? <Outlet />}</RetainedContent>;
};
