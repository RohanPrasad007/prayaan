import { BRAND_CONFIG } from '@/config/brand';
import React from 'react';
import { Navigate, Outlet, useLocation, Link } from '@/lib/navigation';
import { useAuth } from '@/context/AuthContext';
import { FleetSessionLoading } from '@/components/auth/FleetSessionLoading';
import { ROUTES } from './paths';
import { parseFleetContext } from '@/api/fleet-context';
import { Button } from '@/components';
import { useVtNamespace } from '@vt/i18n/react';
import { indianLocales } from '@vt/i18n';
import { LanguageSelector } from '@vt/ui/components/language-selector';

export interface ProtectedRouteProps {
  children?: React.ReactNode;
  requireBusiness?: boolean;
  readyDestination?: '/dashboard' | '/service-areas';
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
  readyDestination = '/dashboard',
}) => {
  const { t, language } = useVtNamespace('vtFleetAccess');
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
    signOutError,
  } = useAuth();
  const location = useLocation();
  const languageControls = (
    <div
      lang={indianLocales[language]}
      className="mb-4 w-full max-w-xl space-y-2 p-4"
    >
      <LanguageSelector />
      <p className="text-sm">{t('coverage')}</p>
    </div>
  );
  if (isInitializing || isSigningOut) return <FleetSessionLoading />;
  const retry = () => {
    void resolveSession();
  };
  const unavailable = (
    message:
      | 'unavailable'
      | 'throttled'
      | 'identityInvalid'
      | 'denied'
      | 'signOutFailed',
    code: string,
  ) => (
    <main
      lang={indianLocales[language]}
      className="mx-auto max-w-xl space-y-4 p-8"
    >
      {languageControls}
      <h1 className="text-xl font-bold">{t('unavailableTitle')}</h1>
      <p role="alert">
        {t(message)} <code>{code}</code>
      </p>
      <Button
        disabled={Boolean(signOutError) || sessionRetryAt > Date.now()}
        onClick={retry}
      >
        {t('retry')}
      </Button>
      <Button
        variant="secondary"
        onClick={() => {
          void signOut().catch(() => {});
        }}
      >
        {t('signOut')}
      </Button>
      <Link to={ROUTES.LOGIN}>{t('returnLogin')}</Link>
    </main>
  );
  if (isSessionThrottled)
    return session ? (
      <RetainedContent
        blocked={unavailable('throttled', 'FLEET_SESSION_THROTTLED')}
      >
        {children ?? <Outlet />}
      </RetainedContent>
    ) : (
      unavailable('throttled', 'FLEET_SESSION_THROTTLED')
    );
  if (error && canRetrySession)
    return signOutError
      ? unavailable('signOutFailed', 'FLEET_SIGN_OUT_UNCONFIRMED')
      : unavailable('unavailable', 'FLEET_SESSION_UNAVAILABLE');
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
  } catch {
    return unavailable('identityInvalid', 'FLEET_IDENTITY_INVALID');
  }
  if (identity.state === 'ACCESS_DENIED')
    return unavailable('denied', 'FLEET_ACCESS_DENIED');
  if (identity.state === 'AMBIGUOUS')
    return (
      <main
        lang={indianLocales[language]}
        className="mx-auto max-w-xl space-y-4 p-8"
      >
        {languageControls}
        <h1 className="text-xl font-bold">{t('chooseTitle')}</h1>
        <p>{t('chooseHelp', { brand: BRAND_CONFIG.name })}</p>
        {identity.choices.map((choice) => (
          <Button
            key={choice.businessId}
            onClick={() => {
              void resolveSession(choice.businessId);
            }}
          >
            {t('useBusiness', { business: choice.businessName })}
          </Button>
        ))}
        <Button
          variant="secondary"
          onClick={() => {
            void signOut().catch(() => {});
          }}
        >
          {t('signOut')}
        </Button>
      </main>
    );
  const ready = identity.state === 'READY';
  if (requireBusiness && !ready)
    return <Navigate to={ROUTES.ONBOARDING} replace />;
  if (!requireBusiness && ready)
    return <Navigate to={readyDestination} replace />;
  return <RetainedContent>{children ?? <Outlet />}</RetainedContent>;
};
