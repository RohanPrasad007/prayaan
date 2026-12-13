import { vtFetch, clearAuthToken, setAuthUser } from '@/lib/api-client';
import { authClient } from '@/lib/auth-client';
import {
  assertVendorSession,
  retireVendorRequests,
  vendorSessionGeneration,
} from '@/lib/session-boundary';
import {
  loadVendorContext,
  type VendorContext,
} from '@/features/auth/vendor-context';

export interface BusinessMembership {
  id: string; // Business UUID
  public_ref: string;
  name: string;
  kind: 'VENDOR' | 'FLEET_OWNER' | string;
  status: string;
  role: 'OWNER' | 'MEMBER' | string;
  capabilities: ('BUYER' | 'SELLER' | 'FLEET_OPERATOR')[];
}

export interface MeResponse {
  userId: string;
  email: string | null;
  phoneNumber: string | null;
  profile: {
    display_name: string;
    status: string;
    created_at: string;
  } | null;
  businesses: BusinessMembership[];
  vendorContext?: VendorContext;
}

let inFlightGetMe: {
  generation: number;
  preferredBusinessId?: string;
  promise: Promise<MeResponse | null>;
} | null = null;
let restoreBlocked = false;
let signingOut: Promise<void> | null = null;

function allowResolution(): void {
  if (restoreBlocked)
    throw Error(
      'Vendor sign-out is not confirmed. Retry sign-out before signing in or restoring private data.',
    );
}

export const authApiService = {
  async sendOtp(
    email: string,
  ): Promise<{ success: boolean; maskedContact: string }> {
    allowResolution();
    const cleanEmail = email.trim().toLowerCase();
    const { data, error } = await authClient.emailOtp.sendVerificationOtp({
      email: cleanEmail,
      type: 'sign-in',
    });
    if (error || data?.success !== true) {
      throw new Error(
        error?.message || 'Verification code was not sent. Please try again.',
      );
    }

    const [user, domain] = cleanEmail.split('@');
    const masked = `${user.slice(0, 2)}•••••@${domain || 'mail.com'}`;

    return {
      success: true,
      maskedContact: masked,
    };
  },

  async verifyOtp(
    email: string,
    otp: string,
  ): Promise<{ me: MeResponse; token?: string; user?: any }> {
    allowResolution();
    retireVendorRequests();
    const generation = vendorSessionGeneration();
    clearAuthToken();
    const cleanEmail = email.trim().toLowerCase();

    const { data, error } = await authClient.signIn.emailOtp({
      email: cleanEmail,
      otp: otp.trim(),
    });
    assertVendorSession(generation);
    if (error || !data?.user?.id) {
      throw new Error(error?.message || 'Sign-in did not establish a session.');
    }
    // Remove legacy browser bearer state before using the Better Auth cookie.
    clearAuthToken();
    // The server's /me response is authoritative. A successful OTP response
    // without an actor profile must not establish a local authenticated user.
    const meRes = await vtFetch<MeResponse>('/api/v1/me', {
      cache: 'no-store',
    });
    const me = meRes.data;
    if (me?.userId !== data.user.id || me.email?.toLowerCase() !== cleanEmail) {
      throw new Error(
        'Sign-in completed without an authenticated user profile.',
      );
    }
    const context = await loadVendorContext(me.userId);
    assertVendorSession(generation);
    me.vendorContext = context;
    setAuthUser(me);

    return { me, user: data.user };
  },

  async getMe(preferredBusinessId?: string): Promise<MeResponse | null> {
    allowResolution();
    const generation = vendorSessionGeneration();
    if (
      inFlightGetMe?.generation === generation &&
      inFlightGetMe.preferredBusinessId === preferredBusinessId
    )
      return inFlightGetMe.promise;
    let timedOut = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const assertResolution = () => {
      assertVendorSession(generation);
      if (timedOut)
        throw Error('Vendor identity check timed out. Retry Vendor context.');
    };
    const operation = (async () => {
      const session = await authClient.getSession({
        query: { disableCookieCache: true },
      });
      assertResolution();
      if (session.error) {
        throw Object.assign(
          new Error(session.error.message || 'Session check failed.'),
          { status: (session.error as { status?: number }).status },
        );
      }
      if (!session.data?.user?.id) return null;
      const current = session.data.session;
      if (
        !current?.id ||
        current.userId !== session.data.user.id ||
        !Number.isFinite(new Date(current.createdAt).getTime()) ||
        !Number.isFinite(new Date(current.expiresAt).getTime()) ||
        new Date(current.expiresAt).getTime() <= Date.now()
      )
        throw Error(
          'Vendor session metadata is invalid or expired. Sign in again.',
        );
      const res = await vtFetch<MeResponse>('/api/v1/me', {
        cache: 'no-store',
      });
      assertResolution();
      if (!res.data?.userId || res.data.userId !== session.data.user.id) {
        throw new Error('Session actor did not match the business profile.');
      }
      res.data.vendorContext = await loadVendorContext(
        res.data.userId,
        preferredBusinessId,
      );
      assertResolution();
      setAuthUser(res.data);
      return res.data;
    })();
    const deadline = new Promise<never>((_, reject) => {
      timer = setTimeout(() => {
        timedOut = true;
        reject(
          new Error('Vendor identity check timed out. Retry Vendor context.'),
        );
      }, 30_000);
    });
    const promise = Promise.race([operation, deadline]).finally(() => {
      clearTimeout(timer);
      if (inFlightGetMe?.promise === promise) inFlightGetMe = null;
    });
    inFlightGetMe = { generation, preferredBusinessId, promise };
    return promise;
  },

  async signOut(): Promise<void> {
    if (signingOut) return signingOut;
    restoreBlocked = true;
    retireVendorRequests();
    clearAuthToken();
    inFlightGetMe = null;
    signingOut = (async () => {
      const { error } = await authClient.signOut();
      if (error) throw Error(error.message);
      restoreBlocked = false;
    })().finally(() => {
      signingOut = null;
    });
    return signingOut;
  },
};
