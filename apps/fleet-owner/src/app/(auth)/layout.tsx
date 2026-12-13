'use client';

import { useAuth } from '@/context/AuthContext';
import { InitialSessionLoadingScreen } from '@/components/auth';

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const {
    isInitializing,
    isSigningOut,
    signOutError,
    signOut,
    isSessionThrottled,
    sessionRetryAt = 0,
    error,
    resolveSession,
  } = useAuth();
  if (isInitializing || isSigningOut) return <InitialSessionLoadingScreen />;
  return (
    <>
      {isSessionThrottled && (
        <section
          aria-label="Fleet session verification"
          className="mx-auto max-w-xl space-y-2 p-4"
        >
          <p role="alert">{error}</p>
          <button
            type="button"
            className="underline"
            disabled={sessionRetryAt > Date.now()}
            onClick={() => {
              void resolveSession();
            }}
          >
            Retry Fleet identity
          </button>
        </section>
      )}
      {signOutError && (
        <div role="alert" className="mx-auto max-w-xl space-y-2 p-4">
          <p>{signOutError}</p>
          <button
            className="underline"
            onClick={() => {
              void signOut().catch(() => {});
            }}
          >
            Retry Fleet sign-out
          </button>
        </div>
      )}
      {children}
    </>
  );
}
