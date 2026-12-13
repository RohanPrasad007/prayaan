'use client';
import {
  createSessionRefreshGate,
  throttleSeconds,
  SessionThrottleError,
} from '@vt/ui/lib/session-refresh';

import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useRef,
} from 'react';
import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import { authApiService, MeResponse } from '@/services/api/auth-api.service';
import {
  clearAuthToken,
  setActiveBusinessId,
  setAuthUser,
} from '@/lib/api-client';
import { vendorIdentityKey } from './vendor-identity';
import { VendorProfile } from '@/types/vendor';
import { safeVendorRedirect } from '@/lib/safe-redirect';
import { Button } from '@/components/ui/button';
import { completeConnectedOnboarding } from './connected-onboarding';
import {
  parseVendorContext,
  saveVendorPreference,
  type VendorContext,
} from './vendor-context';
import {
  bindValidatedVendorScope,
  retireVendorRequests,
  vendorSessionGeneration,
} from '@/lib/session-boundary';

export function buildVendorFromMe(me: MeResponse): VendorProfile {
  const context = parseVendorContext(me.vendorContext, me.userId);
  if (!['READY', 'ONBOARDING_REQUIRED'].includes(context.state))
    throw Error(
      'Resolve the authorized Vendor workspace before opening private work.',
    );
  const business = context.context;
  const metadata = business
    ? me.businesses.find((row) => row.id === business.businessId)
    : undefined;
  return {
    id: me.userId,
    businessName: business?.businessName ?? '',
    contactPerson: context.displayName ?? me.profile?.display_name ?? '',
    phone: me.phoneNumber ?? '',
    email: me.email ?? '',
    address: { line1: '', city: '', state: '', pincode: '' },
    gstin: undefined,
    pan: undefined,
    isVerified: false,
    role: 'vendor',
    subscriptionStatus: 'pending',
    listingPublicationEligible: false,
    manualPriceUpdatesRemainingToday: 0,
    business: business
      ? {
          id: business.businessId,
          public_ref: metadata?.public_ref ?? '',
          name: business.businessName,
          kind: 'VENDOR',
          status: 'ACTIVE',
          created_by: '',
          created_at: '',
          city: '',
          state: '',
          phone: me.phoneNumber ?? '',
        }
      : undefined,
    capabilities:
      business?.capabilities.map((capability) => ({
        business_id: business.businessId,
        capability,
        status: 'ACTIVE' as const,
      })) ?? [],
    businesses: me.businesses.filter((row) => row.kind === 'VENDOR'),
  };
}

export interface OnboardingData {
  phone: string;
  contactPerson: string;
  businessName: string;
  city: string;
  state: string;
  gstin?: string;
}

export type AuthStatus =
  | 'loading'
  | 'authenticated'
  | 'unauthenticated'
  | 'expired'
  | 'error'
  | 'onboarding'
  | 'blocked';

interface AuthContextType {
  user: VendorProfile | null;
  session: unknown | null;
  status: AuthStatus;
  verificationPaused?: boolean;
  intendedDestination: string;
  sendOtp: (
    contact: string,
  ) => Promise<{ success: boolean; maskedContact: string; demoOtp?: string }>;
  verifyOtp: (
    contact: string,
    code: string,
  ) => Promise<{
    session?: unknown | null;
    vendor?: VendorProfile;
    me?: MeResponse;
  }>;
  signOut: () => Promise<void>;
  refreshSession: (preferredBusinessId?: string) => Promise<void>;
  completeOnboarding: (data: OnboardingData) => Promise<void>;
  showPermissionPrimer: boolean;
  setShowPermissionPrimer: (show: boolean) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const privatePaths = [
  '/orders',
  '/dashboard',
  '/cart',
  '/checkout',
  '/negotiations',
  '/rfqs',
  '/issues',
  '/notifications',
  '/profile',
  '/subscription',
  '/listings',
  '/operations',
];
function clearVendorPrivateState(userId?: string): void {
  if (typeof window === 'undefined') return;
  try {
    for (const key of Object.keys(localStorage)) {
      if (
        key === 'vt_vendor_workspace_preference_v1' ||
        key === 'vt_active_workspace' ||
        key === 'prayaan_active_workspace' ||
        (userId &&
          (key.startsWith(
            `vt_negotiated_cart_items:${encodeURIComponent(userId)}:`,
          ) ||
            key.startsWith(
              `prayaan_negotiated_cart_items:${encodeURIComponent(userId)}:`,
            ) ||
            key.startsWith(`vt:vendor:mode:${encodeURIComponent(userId)}:`)))
      )
        localStorage.removeItem(key);
    }
    if (userId) saveVendorPreference(userId, null);
  } catch {
    /* Private views also unmount; storage is optional. */
  }
}
export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter(),
    pathname = usePathname(),
    searchParams = useSearchParams();
  const [user, setUser] = useState<VendorProfile | null>(null);
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [context, setContext] = useState<VendorContext | null>(null);
  const [error, setError] = useState(''),
    [signOutError, setSignOutError] = useState('');
  const [resolving, setResolving] = useState(true),
    [signingOut, setSigningOut] = useState(false);
  const [authorityEpoch, setAuthorityEpoch] = useState(0);
  const authorization = useRef<string | null>(null);
  const validated = useRef(false);
  const [showPermissionPrimer, setShowPermissionPrimer] = useState(false);
  const generation = useRef(0),
    currentUser = useRef<VendorProfile | null>(null);
  const refreshGate = useRef(createSessionRefreshGate());
  const [retryAt, setRetryAt] = useState(0);
  const [verificationPaused, setVerificationPaused] = useState(false);
  useEffect(() => {
    if (!retryAt) return;
    const timer = setTimeout(
      () => setRetryAt(0),
      Math.max(0, retryAt - Date.now()),
    );
    return () => clearTimeout(timer);
  }, [retryAt]);
  const changingAuth = useRef(false),
    refreshInFlight = useRef<number | null>(null),
    logoutRequested = useRef(false);
  const requested = searchParams.get('redirect');
  const intendedDestination = safeVendorRedirect(requested);

  const clearLocal = useCallback(() => {
    setVerificationPaused(false);
    clearVendorPrivateState(currentUser.current?.id);
    if (authorization.current !== null) setAuthorityEpoch((value) => value + 1);
    authorization.current = null;
    validated.current = false;
    retireVendorRequests();
    clearAuthToken();
    currentUser.current = null;
    setUser(null);
    setContext(null);
    setShowPermissionPrimer(false);
  }, []);
  const accept = useCallback((me: MeResponse) => {
    setVerificationPaused(false);
    const projection = parseVendorContext(me.vendorContext, me.userId);
    const previous = currentUser.current;
    const nextAuthorization = vendorIdentityKey(me, projection);
    if (
      authorization.current !== null &&
      authorization.current !== nextAuthorization
    ) {
      clearVendorPrivateState(previous?.id);
      retireVendorRequests();
      clearAuthToken();
      setAuthorityEpoch((value) => value + 1);
    }
    authorization.current = nextAuthorization;
    validated.current = true;
    setContext(projection);
    setError('');
    if (
      projection.state !== 'READY' &&
      projection.state !== 'ONBOARDING_REQUIRED'
    ) {
      currentUser.current = null;
      setUser(null);
      setStatus('blocked');
      return;
    }
    const vendor = buildVendorFromMe(me);
    if (projection.context) {
      bindValidatedVendorScope(me.userId, projection.context.businessId);
      setActiveBusinessId(projection.context.businessId);
      saveVendorPreference(me.userId, projection.context.businessId);
    }
    currentUser.current = vendor;
    setAuthUser(me);
    setUser(vendor);
    setStatus(projection.state === 'READY' ? 'authenticated' : 'onboarding');
  }, []);

  const resolveSession = useCallback(
    async (preferredBusinessId?: string, background = false) => {
      if (
        changingAuth.current ||
        (refreshInFlight.current !== null && !preferredBusinessId) ||
        logoutRequested.current
      )
        return;
      if (!refreshGate.current.begin(background)) return;
      const attempt = ++generation.current;
      refreshInFlight.current = attempt;
      if (!background || !validated.current) {
        retireVendorRequests();
        setResolving(true);
      }
      setError('');
      try {
        const me = await authApiService.getMe(preferredBusinessId);
        if (attempt !== generation.current) return;
        if (me) accept(me);
        else {
          if (!validated.current || authorization.current !== null)
            clearLocal();
          validated.current = true;
          setStatus('unauthenticated');
        }
      } catch (reason) {
        if (attempt !== generation.current) return;
        const throttled = throttleSeconds(reason);
        if (throttled !== null) {
          setRetryAt(refreshGate.current.throttle(reason));
          // Revoke resolved scope and obsolete requests, retain mounted drafts.
          validated.current = false;
          setVerificationPaused(true);
          retireVendorRequests();
          setStatus('error');
          setError(new SessionThrottleError(throttled).message);
          return;
        }
        clearLocal();
        setStatus(
          (reason as { status?: number })?.status === 401 ? 'expired' : 'error',
        );
        setError(
          reason instanceof Error
            ? reason.message
            : 'Vendor context could not be confirmed. Retry resolution.',
        );
      } finally {
        if (refreshInFlight.current === attempt) refreshInFlight.current = null;
        if (attempt === generation.current) setResolving(false);
      }
    },
    [accept, clearLocal],
  );
  const refreshSession = useCallback(
    (preferredBusinessId?: string) => resolveSession(preferredBusinessId),
    [resolveSession],
  );
  const retireResolution = useCallback(() => {
    generation.current++;
    refreshInFlight.current = null;
    retireVendorRequests();
  }, []);
  useEffect(() => {
    void refreshSession();
    const focus = () => {
      if (!logoutRequested.current && document.visibilityState === 'visible')
        void resolveSession(undefined, true);
    };
    window.addEventListener('focus', focus);
    document.addEventListener('visibilitychange', focus);
    return () => {
      retireResolution();
      window.removeEventListener('focus', focus);
      document.removeEventListener('visibilitychange', focus);
    };
  }, [refreshSession, resolveSession, retireResolution]);

  useEffect(() => {
    const lost = (event: Event) => {
      if (
        logoutRequested.current ||
        (event as CustomEvent<number>).detail !== vendorSessionGeneration()
      )
        return;
      retireResolution();
      clearLocal();
      setError('');
      setStatus('expired');
      setResolving(false);
    };
    window.addEventListener('vt:vendor:session-lost', lost);
    return () => window.removeEventListener('vt:vendor:session-lost', lost);
  }, [clearLocal, retireResolution]);

  useEffect(() => {
    if (
      resolving ||
      error ||
      signOutError ||
      context?.state === 'AMBIGUOUS' ||
      context?.state === 'ACCESS_DENIED'
    )
      return;
    if (
      status === 'onboarding' &&
      !['/onboarding', '/login', '/register'].includes(pathname)
    ) {
      router.replace('/onboarding');
      return;
    }
    if (
      (status === 'expired' || status === 'unauthenticated') &&
      privatePaths.some(
        (path) => pathname === path || pathname.startsWith(`${path}/`),
      )
    )
      router.replace(
        `/login?${status === 'expired' ? 'reason=expired&' : ''}redirect=${encodeURIComponent(pathname)}`,
      );
  }, [status, pathname, router, context, resolving, error, signOutError]);

  const handleVerifyOtp = async (contact: string, code: string) => {
    if (changingAuth.current || signOutError)
      throw Error('Finish or retry Vendor sign-out before signing in.');
    changingAuth.current = true;
    refreshGate.current.reset();
    setRetryAt(0);
    logoutRequested.current = false;
    const attempt = ++generation.current;
    clearVendorPrivateState(currentUser.current?.id);
    clearLocal();
    setStatus('loading');
    setResolving(true);
    try {
      const result = await authApiService.verifyOtp(contact, code);
      if (attempt !== generation.current)
        throw Error(
          'Vendor sign-in was replaced. Retry from the current account.',
        );
      accept(result.me);
      if (result.me.vendorContext?.state === 'READY')
        setShowPermissionPrimer(true);
      return {
        session: null,
        vendor: currentUser.current ?? undefined,
        me: result.me,
      };
    } catch (reason) {
      if (attempt === generation.current) {
        clearLocal();
        setStatus('unauthenticated');
      }
      throw reason;
    } finally {
      changingAuth.current = false;
      if (attempt === generation.current) setResolving(false);
    }
  };
  const handleCompleteOnboarding = async (data: OnboardingData) => {
    if (
      changingAuth.current ||
      !currentUser.current ||
      !['READY', 'ONBOARDING_REQUIRED'].includes(context?.state ?? '')
    )
      throw Error('Resolve your Vendor account before onboarding.');
    changingAuth.current = true;
    const attempt = ++generation.current;
    retireVendorRequests();
    setResolving(true);
    try {
      const { businessId, me } = await completeConnectedOnboarding(data);
      if (attempt !== generation.current)
        throw Error('Vendor account changed during onboarding.');
      if (
        me.vendorContext?.state !== 'READY' ||
        me.vendorContext.context?.businessId !== businessId
      )
        throw Error(
          'The new Vendor workspace could not be confirmed. Reload before retrying.',
        );
      accept(me);
      router.push('/profile?setup=gates');
    } finally {
      changingAuth.current = false;
      if (attempt === generation.current) setResolving(false);
    }
  };
  const handleSignOut = async () => {
    if (changingAuth.current) return;
    changingAuth.current = true;
    logoutRequested.current = true;
    const attempt = ++generation.current;
    clearVendorPrivateState(currentUser.current?.id);
    clearLocal();
    setStatus('unauthenticated');
    setResolving(false);
    setSigningOut(true);
    setSignOutError('');
    try {
      await authApiService.signOut();
      if (attempt !== generation.current) return;
      setError('');
      router.push('/');
    } catch (reason) {
      if (attempt === generation.current)
        setSignOutError(
          'Vendor sign-out could not be confirmed. Private local data is cleared; retry to revoke the server session.',
        );
      throw reason;
    } finally {
      changingAuth.current = false;
      if (attempt === generation.current) setSigningOut(false);
    }
  };
  const needsOnboardingRoute =
    status === 'onboarding' &&
    !['/onboarding', '/login', '/register'].includes(pathname);
  const blocked =
    context?.state === 'AMBIGUOUS' ||
    context?.state === 'ACCESS_DENIED' ||
    Boolean(error || signOutError || signingOut);
  const protectedView =
    ['/login', '/register', '/onboarding'].includes(pathname) ||
    privatePaths.some(
      (path) => pathname === path || pathname.startsWith(`${path}/`),
    );
  const privacyHidden =
    verificationPaused ||
    resolving ||
    needsOnboardingRoute ||
    (blocked && protectedView);
  return (
    <AuthContext.Provider
      value={{
        user,
        session: null,
        status,
        verificationPaused,
        intendedDestination,
        sendOtp: (contact) => authApiService.sendOtp(contact),
        verifyOtp: handleVerifyOtp,
        signOut: handleSignOut,
        refreshSession,
        completeOnboarding: handleCompleteOnboarding,
        showPermissionPrimer,
        setShowPermissionPrimer,
      }}
    >
      {(resolving || blocked || needsOnboardingRoute) && (
        <section
          aria-label="Vendor account resolution"
          className="mx-auto max-w-xl space-y-4 p-6"
        >
          <h1>Vendor account</h1>
          {resolving || needsOnboardingRoute ? (
            <p role="status">Resolving your authorized Vendor workspace...</p>
          ) : signingOut ? (
            <p role="status">Signing out of Vendor...</p>
          ) : signOutError ? (
            <>
              <p role="alert">{signOutError}</p>
              <Button
                type="button"
                onClick={() => void handleSignOut().catch(() => undefined)}
              >
                Retry Vendor sign-out
              </Button>
            </>
          ) : error ? (
            <>
              <p role="alert">{error}</p>
              <Button
                type="button"
                disabled={retryAt > Date.now()}
                onClick={() => void refreshSession()}
              >
                Retry Vendor context
              </Button>
              <Button
                type="button"
                onClick={() => void handleSignOut().catch(() => undefined)}
              >
                Sign out of Vendor
              </Button>
            </>
          ) : context?.state === 'AMBIGUOUS' ? (
            <>
              <p>
                Choose one authorized Vendor business. This is a Vendor
                workspace choice, not a portal switch.
              </p>
              {context.choices.map((choice) => (
                <Button
                  type="button"
                  key={choice.businessId}
                  onClick={() => void refreshSession(choice.businessId)}
                >
                  {choice.businessName}
                </Button>
              ))}
            </>
          ) : (
            <>
              <p role="alert">
                Your Vendor membership is unavailable or suspended. Contact the
                business owner; this is not a new-business onboarding state.
              </p>
              <Button type="button" onClick={() => void refreshSession()}>
                Retry Vendor context
              </Button>
              <Button
                type="button"
                onClick={() => void handleSignOut().catch(() => undefined)}
              >
                Sign out of Vendor
              </Button>
            </>
          )}
        </section>
      )}
      <div
        key={authorityEpoch}
        hidden={privacyHidden}
        className={privacyHidden ? 'hidden' : 'contents'}
        inert={privacyHidden ? true : undefined}
      >
        {children}
      </div>
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextType {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
