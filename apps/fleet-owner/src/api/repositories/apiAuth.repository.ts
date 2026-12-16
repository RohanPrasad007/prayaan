import { httpClient } from '../client/httpClient';
import { AuthSession, AuthUser } from '@/repositories/auth.repository';
import { localStore, STORAGE_KEYS } from '@/data';
import { ValidationError } from '@/repositories/errors';
import { getFleetAuthClient } from '../client/authClient';
import { fleetIdentityKey } from '../fleet-session-identity';
import { throttleSeconds } from '@vt/ui/lib/session-refresh';
import { loadFleetContext, saveFleetPreference } from '../fleet-context';
import {
  retireFleetRequests,
  clearFleetNavigationDrafts,
} from '../client/sessionBoundary';

export class ApiAuthRepository {
  private serverSessionVerified = false;
  private verifiedSession: AuthSession | null = null;
  private generation = 0;
  private assertCurrent(generation: number) {
    if (generation !== this.generation)
      throw new Error(
        'Fleet account changed while resolving identity. Retry with the current account.',
      );
  }
  /**
   * Dispatches email OTP via backend API:
   * POST /api/auth/fleet/email-otp/send-verification-otp
   */
  async sendVerificationOtp(
    email: string,
    type: string = 'sign-in',
  ): Promise<{ success: boolean; email: string }> {
    this.assertNoLogout();
    const generation = this.generation;
    const trimmed = (email || '').trim();
    if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      throw new ValidationError('Auth', 'Please enter a valid email address.', {
        email: 'Invalid email',
      });
    }

    if (type !== 'sign-in') {
      throw new ValidationError('Auth', 'Only sign-in codes are supported.', {
        type: 'Unsupported',
      });
    }
    const { data, error } =
      await getFleetAuthClient().emailOtp.sendVerificationOtp({
        email: trimmed,
        type: 'sign-in',
      });
    this.assertCurrent(generation);
    if (error || data?.success !== true) {
      throw Object.assign(
        new Error(
          error?.message || 'Verification code was not sent. Please try again.',
        ),
        { code: error?.code, status: error?.status },
      );
    }

    localStore.set<string>(STORAGE_KEYS.AUTH_PHONE, trimmed);
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        window.localStorage.setItem('fleet_login_email', trimmed);
      } catch {
        // Storage can be unavailable in private browsing.
      }
    }

    return {
      success: true,
      email: trimmed,
    };
  }

  /**
   * Dispatches verification code in API mode.
   * Strictly enforces email verification in API mode without silent phone fallbacks.
   */
  async sendCode(
    identifier: string,
  ): Promise<{ success: boolean; phone?: string; email?: string }> {
    const trimmed = (identifier || '').trim();

    if (trimmed.includes('@')) {
      const res = await this.sendVerificationOtp(trimmed);
      return { success: res.success, email: res.email };
    }

    throw new ValidationError(
      'Auth',
      'A valid email address is required for API mode authentication. Phone sign-in is not supported by the backend auth API.',
      { email: 'Invalid identifier' },
    );
  }

  /**
   * Verifies OTP via backend API:
   * POST /api/auth/fleet/sign-in/email-otp followed by GET /api/v1/me
   * Strictly requires email; never silently falls back to legacy phone endpoints.
   */
  async verifyOtp(
    otp: string,
    email?: string,
  ): Promise<{ success: boolean; session: AuthSession }> {
    this.assertNoLogout();
    const generation = ++this.generation;
    retireFleetRequests();
    this.serverSessionVerified = false;
    if (otp.length !== 6 || !/^\d{6}$/.test(otp)) {
      throw new ValidationError(
        'Auth',
        'OTP must be exactly 6 numeric digits.',
        {
          otp: 'Invalid OTP format',
        },
      );
    }

    const targetEmail = (email || this.getSavedEmail() || '').trim();

    if (!targetEmail || !targetEmail.includes('@')) {
      throw new ValidationError(
        'Auth',
        'A valid email address is required for API OTP verification.',
        { email: 'Email required' },
      );
    }

    const { data, error } = await getFleetAuthClient().signIn.emailOtp({
      email: targetEmail,
      otp,
    });
    this.assertCurrent(generation);
    if (error || !data?.user?.id) {
      throw Object.assign(
        new Error(error?.message || 'Sign-in did not establish a session.'),
        { code: error?.code, status: error?.status },
      );
    }
    // A successful OTP response alone is insufficient: require a usable server
    // session and actor before persisting any client-side authenticated state.
    const me = await this.getCurrentUser();
    this.assertCurrent(generation);
    if (
      me?.userId !== data.user.id ||
      me.email?.toLowerCase() !== targetEmail.toLowerCase()
    ) {
      throw new Error(
        'Sign-in completed without an authenticated user profile.',
      );
    }

    this.assertCurrent(generation);
    const fleetContext = await loadFleetContext(me.userId);
    this.assertCurrent(generation);
    const now = new Date();
    const resolvedUser: AuthUser = me;

    const session: AuthSession = {
      phone: resolvedUser.phoneNumber || '',
      email: resolvedUser.email || targetEmail,
      userId: resolvedUser.userId,
      token: 'session-cookie',
      active: true,
      signedInAt: now.toISOString(),
      user: resolvedUser,
      fleetContext,
    };
    this.persistApiSession(session);

    return { success: true, session };
  }

  /**
   * Fetches authenticated user info via GET /api/v1/me
   */
  async getCurrentUser(): Promise<AuthUser> {
    return httpClient.get<AuthUser>('/api/v1/me');
  }

  async resolveServerSession(
    preferredBusinessId?: string,
    options?: { background?: boolean },
  ): Promise<{
    isValid: boolean;
    isExpired: boolean;
    session: AuthSession | null;
    error?: string;
  }> {
    this.assertNoLogout();
    const generation = ++this.generation;
    const previous = this.verifiedSession;
    const hadSession = Boolean(localStore.get(STORAGE_KEYS.AUTH_SESSION, null));
    if (!options?.background) {
      retireFleetRequests();
      this.serverSessionVerified = false;
    }
    try {
      const { data, error } = await getFleetAuthClient().getSession({
        query: { disableCookieCache: true },
      });
      this.assertCurrent(generation);
      if (error) {
        throw Object.assign(new Error(error.message), { status: error.status });
      }
      const expiresAt = data?.session?.expiresAt;
      const expired =
        expiresAt !== undefined &&
        (!Number.isFinite(new Date(expiresAt).getTime()) ||
          new Date(expiresAt).getTime() <= Date.now());
      if (!data?.user?.id || expired) {
        this.clearUnauthenticatedSession();
        return { isValid: false, isExpired: hadSession, session: null };
      }
      const me = await this.getCurrentUser();
      this.assertCurrent(generation);
      if (me?.userId !== data.user.id) {
        this.clearLocalSession();
        return {
          isValid: false,
          isExpired: false,
          session: null,
          error: 'Session actor mismatch',
        };
      }
      this.assertCurrent(generation);
      const fleetContext = await loadFleetContext(
        me.userId,
        preferredBusinessId,
      );
      this.assertCurrent(generation);
      const now = new Date();
      const session: AuthSession = {
        phone: me.phoneNumber || '',
        email: me.email || data.user.email || '',
        userId: me.userId,
        token: 'session-cookie',
        active: true,
        signedInAt: now.toISOString(),
        expiresAt: data.session?.expiresAt
          ? new Date(data.session.expiresAt).toISOString()
          : undefined,
        user: me,
        fleetContext,
      };
      if (
        options?.background &&
        fleetIdentityKey(previous) !== fleetIdentityKey(session)
      ) {
        retireFleetRequests();
        clearFleetNavigationDrafts();
      }
      this.persistApiSession(session);
      return { isValid: true, isExpired: false, session };
    } catch (error) {
      // Never let a failed old check clear a newer login/logout/workspace.
      if (generation === this.generation) {
        if (throttleSeconds(error) !== null) {
          this.serverSessionVerified = false;
          retireFleetRequests();
        } else this.clearUnauthenticatedSession();
      }
      throw error;
    }
  }

  /** A pending OTP is a login hint, never authenticated state. */
  private clearUnauthenticatedSession(): void {
    let pendingEmail: string | null = null;
    let navigationEmail: string | null = null;
    const validEmail = (value: unknown): value is string =>
      typeof value === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
    try {
      const saved = this.getSavedEmail();
      if (validEmail(saved)) pendingEmail = saved.trim();
      const draft = JSON.parse(
        sessionStorage.getItem('fleet-navigation:/verify-otp') || 'null',
      );
      if (validEmail(draft?.email)) navigationEmail = draft.email.trim();
    } catch {
      // Optional storage must not prevent private-session cleanup.
    }
    this.clearLocalSession();
    const email = navigationEmail || pendingEmail;
    if (!email) return;
    localStore.set(STORAGE_KEYS.AUTH_PHONE, email);
    try {
      localStorage.setItem('fleet_login_email', email);
      if (navigationEmail)
        sessionStorage.setItem(
          'fleet-navigation:/verify-otp',
          JSON.stringify({ email: navigationEmail }),
        );
    } catch {
      // The mounted OTP page also retains its pending email in memory.
    }
  }

  private persistApiSession(session: AuthSession): void {
    const previous =
      this.verifiedSession ??
      localStore.get<AuthSession | null>(STORAGE_KEYS.AUTH_SESSION, null);
    if (previous && fleetIdentityKey(previous) !== fleetIdentityKey(session)) {
      if (previous.userId && previous.userId !== session.userId)
        saveFleetPreference(previous.userId, null);
      clearFleetNavigationDrafts();
      for (const key of Object.values(STORAGE_KEYS))
        if (key !== STORAGE_KEYS.APP_CONFIG) localStore.remove(key);
    }
    this.clearLocalSession(true);
    this.verifiedSession = session;
    this.serverSessionVerified = true;
    localStore.set<AuthSession>(STORAGE_KEYS.AUTH_SESSION, session);
    const context = session.fleetContext;
    if (session.userId)
      saveFleetPreference(
        session.userId,
        context?.state === 'READY' ? context.context!.businessId : null,
      );
    // Legacy selected-ID keys remain hints for older adapters, never authority.
    if (typeof window !== 'undefined' && context?.state === 'READY')
      try {
        localStorage.setItem(
          'fleet_owner_business_id',
          context.context!.businessId,
        );
        localStorage.setItem(
          'prayaan_active_business_id',
          context.context!.businessId,
        );
      } catch {
        /* Verified in-memory context still works without persistence. */
      }
  }

  /**
   * Gets stored email address.
   */
  getSavedEmail(): string | null {
    if (typeof window !== 'undefined' && window.localStorage) {
      const e = window.localStorage.getItem('fleet_login_email');
      if (e) return e;
    }
    const val = localStore.get<string | null>(STORAGE_KEYS.AUTH_PHONE, null);
    if (val && val.includes('@')) return val;
    return null;
  }

  /**
   * Gets stored phone number.
   */
  getSavedPhone(): string | null {
    if (typeof window !== 'undefined' && window.localStorage) {
      const p = window.localStorage.getItem('fleet_login_phone');
      if (p) return p;
    }
    const val = localStore.get<string | null>(STORAGE_KEYS.AUTH_PHONE, null);
    if (val && !val.includes('@')) return val;
    return null;
  }

  validateSession(raw: unknown): raw is AuthSession {
    if (!raw || typeof raw !== 'object') return false;
    const s = raw as Record<string, unknown>;
    if (typeof s.token !== 'string' || !s.token.trim()) return false;
    if (s.active !== true) return false;
    const hasPhone = typeof s.phone === 'string' && s.phone.trim().length > 0;
    const hasEmail =
      typeof s.email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s.email);
    if (!hasPhone && !hasEmail) return false;
    return true;
  }

  isSessionExpired(s: AuthSession): boolean {
    if (s.expiresAt) {
      const exp = new Date(s.expiresAt).getTime();
      if (!isNaN(exp)) return Date.now() > exp;
    }
    return false;
  }

  resolveSession(): {
    isValid: boolean;
    isExpired: boolean;
    session: AuthSession | null;
    error?: string;
  } {
    if (process.env.NODE_ENV !== 'test') {
      const session = this.serverSessionVerified ? this.verifiedSession : null;
      if (session && this.isSessionExpired(session)) {
        this.clearLocalSession();
        return { isValid: false, isExpired: true, session: null };
      }
      return { isValid: Boolean(session), isExpired: false, session };
    }
    let raw = localStore.get<unknown>(STORAGE_KEYS.AUTH_SESSION, null);
    if (!raw && typeof window !== 'undefined' && window.localStorage) {
      try {
        const item = window.localStorage.getItem('fleet_owner_session');
        if (item) {
          const parsed = JSON.parse(item);
          if (parsed && parsed.authenticated) {
            raw = {
              phone: parsed.phone || '',
              email: parsed.email,
              userId: parsed.userId,
              token: parsed.token || `token-${parsed.phone || parsed.email}`,
              active: true,
              signedInAt: parsed.verifiedAt || new Date().toISOString(),
              user: parsed.user,
            };
          }
        }

        if (!raw) {
          const swToken =
            window.localStorage.getItem('prayaan_auth_token') ||
            window.localStorage.getItem('fleet_auth_token');
          const swUserRaw = window.localStorage.getItem('prayaan_auth_user');
          if (swToken && swToken.trim() !== '') {
            let parsedUser: any = null;
            try {
              if (swUserRaw) parsedUser = JSON.parse(swUserRaw);
            } catch {
              // ignore
            }
            raw = {
              phone: parsedUser?.phoneNumber || '',
              email: parsedUser?.email || '',
              userId: parsedUser?.userId || parsedUser?.id || 'usr-auth',
              token: swToken.trim(),
              active: true,
              signedInAt: new Date().toISOString(),
              user: parsedUser,
            };
          }
        }
      } catch {
        this.clearLocalSession();
        return {
          isValid: false,
          isExpired: false,
          session: null,
          error: 'Corrupted session',
        };
      }
    }

    // In API mode outside test runner, reject synthetic demo tokens
    const isTest = process.env.NODE_ENV === 'test';
    if (!isTest && raw) {
      const token = (raw as any)?.token;
      if (
        typeof token === 'string' &&
        (token.startsWith('token-') || token.startsWith('demo-token-'))
      ) {
        this.clearLocalSession();
        return {
          isValid: false,
          isExpired: false,
          session: null,
          error: 'Local mock session not valid in API mode',
        };
      }
    }

    if (!raw) return { isValid: false, isExpired: false, session: null };
    if (!this.validateSession(raw)) {
      this.clearLocalSession();
      return {
        isValid: false,
        isExpired: false,
        session: null,
        error: 'Invalid session',
      };
    }

    const session = raw as AuthSession;
    if (this.isSessionExpired(session)) {
      this.clearLocalSession();
      return {
        isValid: false,
        isExpired: true,
        session: null,
        error: 'Session expired',
      };
    }

    return { isValid: true, isExpired: false, session };
  }

  isAuthenticated(): boolean {
    const res = this.resolveSession();
    return res.isValid && Boolean(res.session?.active);
  }

  private signOutPromise: Promise<void> | null = null;
  private assertNoLogout(): void {
    if (this.signOutPromise)
      throw new Error(
        'Fleet sign-out is still in progress. Wait before signing in or restoring a session.',
      );
  }

  /**
   * Clears in-memory and local storage session tokens.
   */
  clearLocalSession(preserveGeneration = false): void {
    if (!preserveGeneration) {
      this.generation++;
      retireFleetRequests();
      clearFleetNavigationDrafts();
      const actor =
        this.verifiedSession?.userId ??
        localStore.get<AuthSession | null>(STORAGE_KEYS.AUTH_SESSION, null)
          ?.userId;
      if (actor) saveFleetPreference(actor, null);
    }
    this.verifiedSession = null;
    this.serverSessionVerified = false;
    localStore.remove(STORAGE_KEYS.AUTH_SESSION);
    if (!preserveGeneration) {
      for (const key of Object.values(STORAGE_KEYS))
        if (key !== STORAGE_KEYS.APP_CONFIG) localStore.remove(key);
    }
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        window.localStorage.removeItem('fleet_owner_session');
        window.localStorage.removeItem('fleet_auth_token');
        window.localStorage.removeItem('prayaan_auth_token');
        window.localStorage.removeItem('prayaan_auth_user');
        window.localStorage.removeItem('fleet_login_email');
        window.localStorage.removeItem('fleet_login_phone');
        window.localStorage.removeItem('fleet_owner_business_id');
        window.localStorage.removeItem('prayaan_active_business_id');
      } catch {
        // sandbox safety
      }
    }
  }

  /**
   * Signs out the current fleet owner.
   * Revokes only the Fleet cookie session. Private local state is cleared before
   * the network request; failure is reported and never restores the private UI.
   * Prevents duplicate in-flight requests while one is already pending.
   */
  async signOut(): Promise<void> {
    if (this.signOutPromise) {
      return this.signOutPromise;
    }

    this.clearLocalSession();
    this.signOutPromise = (async () => {
      try {
        const { error } = await getFleetAuthClient().signOut();
        if (error) throw new Error(error.message);
      } finally {
        this.signOutPromise = null;
      }
    })();

    return this.signOutPromise;
  }
}

export const apiAuthRepository = new ApiAuthRepository();
