'use client';

import { useAuth } from '@/context/AuthContext';
import { FleetAuthLanguage } from '@/components/auth/FleetAuthLanguage';
import { useVtNamespace } from '@vt/i18n/react';

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { t } = useVtNamespace('vtFleetAuth');
  const {
    isInitializing,
    isSigningOut,
    signOutError,
    signOut,
    isSessionThrottled,
    sessionRetryAt = 0,
    resolveSession,
  } = useAuth();
  return (
    <FleetAuthLanguage>
      {isInitializing || isSigningOut ? (
        <div
          role="status"
          aria-busy="true"
          className="flex min-h-[50vh] items-center justify-center p-6"
        >
          {t('initializing')}
        </div>
      ) : (
        <>
          {isSessionThrottled && (
            <section
              aria-label={t('sessionRegion')}
              className="mx-auto max-w-xl space-y-2 p-4"
            >
              <p role="alert">{t('sessionThrottled')}</p>
              <button
                type="button"
                className="underline"
                disabled={sessionRetryAt > Date.now()}
                onClick={() => {
                  void resolveSession();
                }}
              >
                {t('retryIdentity')}
              </button>
            </section>
          )}
          {signOutError && (
            <div role="alert" className="mx-auto max-w-xl space-y-2 p-4">
              <p>{t('signOutFailed')}</p>
              <button
                className="underline"
                onClick={() => {
                  void signOut().catch(() => {});
                }}
              >
                {t('retrySignOut')}
              </button>
            </div>
          )}
          {children}
        </>
      )}
    </FleetAuthLanguage>
  );
}
