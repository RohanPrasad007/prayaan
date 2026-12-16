import {
  authRepository,
  AuthRepository,
  AuthSession,
  AuthUser,
} from '@/repositories';
import { ServiceResult } from './types';
import { apiAuthRepository } from '@/api/repositories/apiAuth.repository';
import { authDiagnostic } from '@/lib/auth-diagnostic';

/**
 * Authentication & Session Management Service (PRD 0.16)
 *
 * Responsibilities:
 * - Dispatches email OTP verification codes via backend API.
 * - Validates email and authorization credentials.
 * - Manages active authenticated fleet owner sessions.
 * - Cleans session tokens and credentials on sign out.
 */
export class AuthService {
  constructor(private repo: AuthRepository = authRepository) {}

  /**
   * Initiates OTP verification code request for email or mobile phone.
   *
   * Input: Email address (e.g. "user@example.com") or 10-digit Indian mobile number.
   * Output: Standard ServiceResult containing formatted email or phone on success.
   */
  async sendVerificationCode(
    identifier: string,
  ): Promise<ServiceResult<{ phone?: string; email?: string }>> {
    const now = new Date().toISOString();
    try {
      const trimmed = (identifier || '').trim();
      if (!trimmed) {
        return {
          success: false,
          error: 'Email address or mobile number is required.',
          fieldErrors: { identifier: 'Required' },
          timestamp: now,
        };
      }

      // Email address authentication path
      if (trimmed.includes('@')) {
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
          return {
            success: false,
            error: 'Please enter a valid email address.',
            fieldErrors: { email: 'Invalid format' },
            timestamp: now,
          };
        }

        const res = await this.repo.sendCode(trimmed);
        return {
          success: true,
          data: { email: res.email || trimmed },
          timestamp: now,
        };
      }

      // Phone number authentication path (local mode)
      const cleanDigits = trimmed.replace(/\D/g, '');
      if (cleanDigits.length < 10) {
        return {
          success: false,
          error: 'Please enter a valid 10-digit mobile number.',
          fieldErrors: { phone: 'Invalid length' },
          timestamp: now,
        };
      }
      if (!/^[6-9]/.test(cleanDigits)) {
        return {
          success: false,
          error: 'Mobile number must start with 6, 7, 8, or 9.',
          fieldErrors: { phone: 'Invalid start digit' },
          timestamp: now,
        };
      }

      const res = await this.repo.sendCode(trimmed);
      return {
        success: true,
        data: { phone: res.phone || trimmed },
        timestamp: now,
      };
    } catch (err: any) {
      return {
        success: false,
        error: err.message || 'Failed to dispatch verification code.',
        code: authDiagnostic(err),
        timestamp: now,
      };
    }
  }

  /**
   * Sends email verification OTP directly.
   */
  async sendEmailOtp(email: string): Promise<ServiceResult<{ email: string }>> {
    const res = await this.sendVerificationCode(email);
    if (res.success && res.data) {
      return {
        success: true,
        data: { email: res.data.email || email },
        timestamp: res.timestamp,
      };
    }
    return {
      success: false,
      error: res.error || 'Failed to dispatch email verification code.',
      fieldErrors: res.fieldErrors,
      timestamp: res.timestamp,
    };
  }

  /**
   * Verifies the 6-digit OTP and establishes an authenticated session.
   *
   * Input: 6-digit numeric OTP string, and optional email identifier.
   * Output: ServiceResult containing active AuthSession.
   */
  async verifyOtp(
    otp: string,
    email?: string,
  ): Promise<ServiceResult<AuthSession>> {
    const now = new Date().toISOString();
    try {
      if (!otp || otp.length !== 6 || !/^\d{6}$/.test(otp)) {
        return {
          success: false,
          error: 'Please enter a complete 6-digit verification code.',
          fieldErrors: { otp: 'Must be 6 digits' },
          timestamp: now,
        };
      }

      const res = await this.repo.verifyOtp(otp, email);
      return {
        success: true,
        data: res.session,
        timestamp: now,
      };
    } catch (err: any) {
      return {
        success: false,
        error: err.message || 'Invalid or expired verification code.',
        code: authDiagnostic(err),
        timestamp: now,
      };
    }
  }

  /**
   * Verifies email OTP directly.
   */
  async verifyEmailOtp(
    email: string,
    otp: string,
  ): Promise<ServiceResult<AuthSession>> {
    return this.verifyOtp(otp, email);
  }

  /**
   * Resolves the current session on application initialization. Connected mode
   * validates the Better Auth session and API actor before accepting a snapshot.
   */
  async resolveSession(
    preferredBusinessId?: string,
    options?: { background?: boolean },
  ): Promise<
    ServiceResult<AuthSession | null> & {
      isExpired?: boolean;
      retryable?: boolean;
      status?: number;
      retryAfterSeconds?: number;
    }
  > {
    const now = new Date().toISOString();
    try {
      const res =
        process.env.NODE_ENV !== 'test' || preferredBusinessId !== undefined
          ? await apiAuthRepository.resolveServerSession(
              preferredBusinessId,
              options,
            )
          : this.repo.resolveSession();
      if (!res.isValid) {
        return {
          success: false,
          data: null,
          isExpired: res.isExpired,
          retryable: false,
          error: res.error || 'No active session found.',
          timestamp: now,
        };
      }
      return {
        success: true,
        data: res.session,
        isExpired: false,
        message: 'Existing session resolved successfully.',
        timestamp: now,
      };
    } catch (err: any) {
      return {
        success: false,
        data: null,
        isExpired: false,
        error: err?.message || 'Failed to resolve session.',
        ...(err?.status === 429
          ? { status: 429, retryAfterSeconds: err.retryAfterSeconds ?? 30 }
          : {}),
        retryable: true,
        timestamp: now,
      };
    }
  }

  /**
   * Fetches authenticated user info via GET /api/v1/me.
   */
  async getCurrentUser(): Promise<ServiceResult<AuthUser | null>> {
    const now = new Date().toISOString();
    try {
      const user = await this.repo.getCurrentUser();
      return {
        success: true,
        data: user || null,
        timestamp: now,
      };
    } catch (err: any) {
      return {
        success: false,
        error: err?.message || 'Failed to fetch current user profile.',
        timestamp: now,
      };
    }
  }

  /**
   * Checks whether a session has expired (PRD 1.6).
   */
  isSessionExpired(session: AuthSession): boolean {
    return this.repo.isSessionExpired(session);
  }

  /**
   * Validates whether a given session object has required fields and active state.
   */
  validateSession(raw: unknown): boolean {
    return this.repo.validateSession(raw);
  }

  /**
   * Returns whether an active authenticated session exists.
   */
  isAuthenticated(): boolean {
    return this.repo.isAuthenticated();
  }

  /**
   * Gets the stored phone number from the ongoing sign-in session.
   */
  getSavedPhone(): string | null {
    return this.repo.getSavedPhone();
  }

  /**
   * Gets the stored email address from the ongoing sign-in session.
   */
  getSavedEmail(): string | null {
    return this.repo.getSavedEmail ? this.repo.getSavedEmail() : null;
  }

  /**
   * Signs out the current fleet owner and revokes active session.
   */
  signOut(): Promise<void> {
    return this.repo.signOut();
  }
}

export const authService = new AuthService();
