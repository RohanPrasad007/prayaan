import type { IAuthRepository } from '@/src/repositories/interfaces/IAuthRepository';
import type { Result } from '@/src/models/common';
import type { OTPChallenge, DriverSession } from '@/src/models/auth';
import type {
  DriverProfile,
  DriverDutyStatus,
  KYCStatus,
} from '@/src/models/driver';
import { createSuccess, createError } from '@/src/models/common';
import { ApiError, mobileApi } from './apiClient';
import {
  isCredentialStorageAvailable,
  SECURE_STORAGE_UPDATE_MESSAGE,
} from './credentialStorage';
import { Platform } from 'react-native';
import { PushNotificationService } from '../pushNotificationService';

const uuid = (value: unknown): value is string =>
  typeof value === 'string' &&
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    value,
  );
interface DriverContext {
  app: 'driver';
  userId: string;
  state: string;
  context: { driverId: string; driverName: string; fleetName: string } | null;
}

export class ApiAuthRepository implements IAuthRepository {
  private lastIdentifier: string = '';
  private activationCode: string | null = null;
  private operation = 0;

  private async context(): Promise<
    DriverContext & { context: NonNullable<DriverContext['context']> }
  > {
    const result = await mobileApi.get<DriverContext>(
      '/api/v1/app-context/driver',
    );
    if (
      !result ||
      result.app !== 'driver' ||
      typeof result.userId !== 'string' ||
      !result.userId
    )
      throw new ApiError(
        409,
        'DRIVER_IDENTITY_INVALID',
        'Driver identity could not be verified. Sign in again.',
      );
    if (result.state !== 'READY') {
      const message =
        result.state === 'INVITATION_REQUIRED'
          ? 'This account has no enrolled Driver. Ask your Fleet operator for a current invitation and activation code.'
          : result.state === 'SUSPENDED'
            ? 'Your Driver or employing Fleet is suspended. Contact your Fleet operator.'
            : result.state === 'SESSION_BINDING_REQUIRED'
              ? 'This Driver session is no longer bound. Sign in again; a newer Driver login may have replaced it.'
              : 'Driver enrollment could not be verified. Retry or contact your Fleet operator.';
      throw new ApiError(409, `DRIVER_${result.state}`, message);
    }
    if (
      !result.context ||
      !uuid(result.context.driverId) ||
      !result.context.driverName?.trim() ||
      !result.context.fleetName?.trim()
    )
      throw new ApiError(
        409,
        'DRIVER_IDENTITY_INVALID',
        'The enrolled Driver identity is incomplete. Contact your Fleet operator.',
      );
    return result as DriverContext & {
      context: NonNullable<DriverContext['context']>;
    };
  }

  setActivationCode(code: string | null): void {
    this.activationCode = code?.trim().toUpperCase() || null;
  }

  getActivationCode(): string | null {
    return this.activationCode;
  }

  /**
   * Submits activation challenge (if activation code is present) and requests Email OTP via Better Auth
   */
  async requestOTP(identifier: string): Promise<Result<OTPChallenge>> {
    const operation = ++this.operation;
    if (!isCredentialStorageAvailable()) {
      return createError<OTPChallenge>(
        'DRIVER_BUILD_UPDATE_REQUIRED',
        SECURE_STORAGE_UPDATE_MESSAGE,
        false,
      );
    }
    try {
      this.lastIdentifier = identifier.trim().toLowerCase();

      // Clear any prior session cookie before requesting a new OTP challenge
      await mobileApi.clearCookie();
      if (operation !== this.operation)
        throw new ApiError(
          409,
          'DRIVER_SESSION_CHANGED',
          'Sign-in attempt changed. Request a new code.',
        );
      const generation = mobileApi.getSessionGeneration();

      // If an activation code was provided, execute challenge first
      if (this.activationCode) {
        const cleanCode = this.activationCode
          .replace(/[^0-9A-Fa-f]/g, '')
          .slice(0, 32)
          .toUpperCase();
        if (cleanCode.length !== 32) {
          return createError<OTPChallenge>(
            'VALIDATION_ERROR',
            'Fleet activation code must be exactly 32 hexadecimal characters.',
            false,
          );
        }

        try {
          await mobileApi.post('/api/v1/driver/activation-challenge', {
            email: this.lastIdentifier,
            code: cleanCode,
          });
          mobileApi.assertSessionGeneration(generation);
        } catch (challengeErr: any) {
          return createError<OTPChallenge>(
            challengeErr.code || 'ERR_ACTIVATION_CHALLENGE',
            challengeErr.message ||
              'Invalid or expired activation code. Please check with your fleet owner.',
            false,
          );
        }
      }

      // Send OTP via Better Auth
      await mobileApi.post('/api/auth/driver/email-otp/send-verification-otp', {
        email: this.lastIdentifier,
        type: 'sign-in',
      });
      mobileApi.assertSessionGeneration(generation);

      const maskedEmail = this.lastIdentifier.replace(
        /^(.{1,2})(.*)(@.*)$/,
        '$1***$3',
      );

      const challenge: OTPChallenge = {
        challengeId: `chl-${Date.now()}`,
        maskedEmail,
        expiresAt: new Date(Date.now() + 5 * 60 * 1000).toISOString(),
        resendAvailableAt: new Date(Date.now() + 30 * 1000).toISOString(),
        attemptsRemaining: 3,
      };

      return createSuccess(challenge);
    } catch (err: any) {
      return createError<OTPChallenge>(
        err.code || 'ERR_OTP_REQUEST',
        err.message || 'Unable to send verification code. Please try again.',
        false,
      );
    }
  }

  /**
   * Verifies OTP, consumes activation code if pending, and binds active driver session
   */
  async verifyOTP(
    challengeId: string,
    identifier: string,
    otp: string,
  ): Promise<Result<DriverSession>> {
    const operation = ++this.operation;
    if (!isCredentialStorageAvailable()) {
      return createError<DriverSession>(
        'DRIVER_BUILD_UPDATE_REQUIRED',
        SECURE_STORAGE_UPDATE_MESSAGE,
        false,
      );
    }
    try {
      const email = this.lastIdentifier || identifier.trim().toLowerCase();
      if (email !== identifier.trim().toLowerCase())
        throw new ApiError(
          409,
          'OTP_CONTEXT_CHANGED',
          'Request a code for this email again.',
        );
      await mobileApi.clearCookie();
      if (operation !== this.operation)
        throw new ApiError(
          409,
          'DRIVER_SESSION_CHANGED',
          'Sign-in attempt changed. Request a new code.',
        );
      const generation = mobileApi.getSessionGeneration();

      // 1. Sign in with Better Auth email OTP
      await mobileApi.post<unknown>('/api/auth/driver/sign-in/email-otp', {
        email,
        otp: otp.trim(),
      });
      mobileApi.assertSessionGeneration(generation);

      // 2. If activation code was pending, complete activation
      const isFirstTimeActivation = Boolean(this.activationCode);
      if (this.activationCode) {
        const cleanCode = this.activationCode
          .replace(/[^0-9A-Fa-f]/g, '')
          .slice(0, 32)
          .toUpperCase();
        await mobileApi.post('/api/v1/driver/activate', {
          code: cleanCode.length === 32 ? cleanCode : this.activationCode,
        });
        mobileApi.assertSessionGeneration(generation);
        this.activationCode = null;
      }

      // 3. Bind driver session to current session cookie
      const sessionBinding = await mobileApi.post<{
        driverId: string;
        kycStatus?: string;
      }>('/api/v1/driver/session', {});
      mobileApi.assertSessionGeneration(generation);
      if (!uuid(sessionBinding?.driverId))
        throw new ApiError(
          409,
          'DRIVER_IDENTITY_INVALID',
          'The server did not return an enrolled Driver ID. Retry sign-in or contact your Fleet operator.',
        );

      // 4. Automatically set duty status to ON DUTY upon initial activation
      if (isFirstTimeActivation) {
        try {
          await mobileApi.put('/api/v1/driver/duty-status', {
            dutyStatus: 'on_duty',
          });
        } catch {
          // Non-blocking transition
        }
      }

      mobileApi.assertSessionGeneration(generation);
      const restored = await this.getCurrentSession();
      mobileApi.assertSessionGeneration(generation);
      if (!restored.success) return restored;
      if (!restored.data || restored.data.driverId !== sessionBinding.driverId)
        throw new ApiError(
          409,
          'DRIVER_IDENTITY_INVALID',
          'Driver enrollment changed during sign-in. Retry with your invitation.',
        );
      return createSuccess(restored.data);
    } catch (err: any) {
      return createError<DriverSession>(
        err.code || 'ERR_INVALID_OTP',
        err.message ||
          'Verification failed. Please check the code and try again.',
        true,
      );
    }
  }

  async getCurrentSession(): Promise<Result<DriverSession | null>> {
    const generation = mobileApi.getSessionGeneration();
    try {
      await mobileApi.init();
      mobileApi.assertSessionGeneration(generation);
      const cookie = mobileApi.getCookie();
      const token = mobileApi.getToken();
      if (Platform.OS !== 'web' && !cookie && !token) {
        await mobileApi.clearCookie();
        return createSuccess(null);
      }

      const auth = await mobileApi.get<{
        session: {
          id: string;
          userId: string;
          createdAt: string;
          expiresAt: string;
        };
        user: { id: string };
      } | null>('/api/auth/driver/get-session');
      mobileApi.assertSessionGeneration(generation);
      if (!auth) {
        await mobileApi.clearCookie();
        return createSuccess(null);
      }
      const identity = await this.context();
      mobileApi.assertSessionGeneration(generation);
      if (
        !auth.session?.id ||
        auth.session.userId !== identity.userId ||
        auth.user?.id !== identity.userId ||
        !Number.isFinite(Date.parse(auth.session.createdAt)) ||
        !Number.isFinite(Date.parse(auth.session.expiresAt)) ||
        Date.parse(auth.session.expiresAt) <= Date.now()
      )
        throw new ApiError(
          409,
          'DRIVER_IDENTITY_INVALID',
          'Authenticated session and Driver enrollment do not match. Sign in again.',
        );

      const session: DriverSession = {
        sessionToken: auth.session.id,
        userId: identity.userId,
        driverId: identity.context.driverId,
        expiresAt: auth.session.expiresAt,
        issuedAt: auth.session.createdAt,
        isSimulated: false,
      };

      await mobileApi.acceptDriverIdentity(session.driverId);
      mobileApi.assertSessionGeneration(generation);

      return createSuccess(session);
    } catch (err: unknown) {
      if (generation !== mobileApi.getSessionGeneration())
        return createError(
          'DRIVER_SESSION_CHANGED',
          'Driver account changed. Retry sign-in.',
          true,
        );
      if (
        err instanceof ApiError &&
        (err.status === 401 || err.status === 403)
      ) {
        await mobileApi.clearCookie();
        return createSuccess(null);
      }
      await mobileApi.invalidateDriverIdentity(generation);
      return createError(
        err instanceof ApiError ? err.code : 'ERR_SESSION_UNAVAILABLE',
        err instanceof Error
          ? err.message
          : 'Could not check your session. Please retry.',
        !(err instanceof ApiError && err.code.startsWith('DRIVER_')),
      );
    }
  }

  async getAuthenticatedDriver(): Promise<Result<DriverProfile | null>> {
    const generation = mobileApi.getSessionGeneration();
    try {
      const identity = await this.context();
      mobileApi.assertSessionGeneration(generation);
      const dash = await mobileApi.get<any>('/api/v1/driver/dashboard');
      mobileApi.assertSessionGeneration(generation);
      if (
        !dash?.driver ||
        !uuid(dash.driver.id) ||
        dash.driver.id !== identity.context.driverId ||
        dash.driver.status !== 'ACTIVE'
      )
        throw new ApiError(
          409,
          'DRIVER_IDENTITY_INVALID',
          'Dashboard does not match your active enrolled Driver. Retry or contact your Fleet operator.',
        );

      const d = dash.driver;
      const kycRaw = String(d.kycStatus || d.kyc_status || '').toUpperCase();
      const manualReviewReady =
        kycRaw === 'APPROVED' && d.manualReviewReady === true;
      // Only explicit Admin entity approval unlocks the Driver route guards.
      // Legacy DEMO and reviewed SUBMITTED records still await Admin approval.
      const kycStatus: KYCStatus =
        kycRaw === 'APPROVED'
          ? 'approved'
          : kycRaw === 'SUBMITTED'
            ? 'submitted'
            : kycRaw === 'REJECTED'
              ? 'rejected'
              : 'pending';

      const rawDuty = String(
        dash.dutyStatus || d.dutyStatus || d.duty_status || 'off_duty',
      ).toLowerCase();
      const dutyStatus: DriverDutyStatus =
        rawDuty === 'on_trip'
          ? 'on_trip'
          : rawDuty === 'on_duty' || rawDuty === 'active'
            ? 'active'
            : rawDuty === 'break'
              ? 'break'
              : 'off_duty';

      const vehicle = dash.displayVehicle || dash.standingVehicle;

      const profile: DriverProfile = {
        driverId: d.id,
        publicRef: d.publicRef || d.public_ref,
        ownerBusinessId: d.ownerBusinessId || d.owner_business_id,
        fullName: identity.context.driverName,
        registeredPhone: d.phoneE164 || d.phone_e164 || d.phoneNumber || '',
        email: d.email || undefined,
        profilePhotoUrl: d.profilePhotoUrl || d.profile_photo_url || undefined,
        dutyStatus,
        kycStatus,
        kycDemo: kycRaw === 'DEMO',
        manualReviewReady,
        assignedVehicle: vehicle
          ? {
              vehicleId: vehicle.id || vehicle.vehicleId || 'veh-current',
              plateNumber:
                vehicle.registrationNumber || vehicle.registration_number || '',
              model: vehicle.model || 'Commercial Vehicle',
              payloadCapacityKg:
                vehicle.payloadCapacityKg ||
                vehicle.payload_capacity_kg ||
                40000,
              bodyType: vehicle.bodyType || vehicle.body_type || 'Trailer',
              fleetHub: vehicle.fleetHub || vehicle.fleet_hub || 'Terminal',
            }
          : undefined,
        fleetOwnerName: identity.context.fleetName,
        createdAt: d.createdAt || d.created_at || new Date().toISOString(),
        updatedAt: d.updatedAt || d.updated_at || new Date().toISOString(),
      };

      return createSuccess(profile);
    } catch (err: any) {
      if (generation !== mobileApi.getSessionGeneration())
        return createError(
          'DRIVER_SESSION_CHANGED',
          'Driver account changed. Reopen your profile.',
          true,
        );
      await mobileApi.invalidateDriverIdentity(generation);
      return createError<DriverProfile | null>(
        err.code || 'ERR_DRIVER_NOT_FOUND',
        err.message || 'Driver profile could not be retrieved.',
        !(err instanceof ApiError && err.code.startsWith('DRIVER_')),
      );
    }
  }

  async signOut(): Promise<Result<void>> {
    ++this.operation;
    this.lastIdentifier = '';
    this.activationCode = null;
    const generation = mobileApi.getSessionGeneration();
    try {
      await mobileApi.init();
      mobileApi.assertSessionGeneration(generation);
      await PushNotificationService.unregisterDevice();
      mobileApi.assertSessionGeneration(generation);
      const remote = mobileApi
        .post('/api/auth/driver/sign-out', {})
        .catch(() => {});
      await mobileApi.clearCookie();
      await remote;
    } catch {
      // A delayed logout must never erase a replacement account's credentials.
      if (generation === mobileApi.getSessionGeneration())
        await mobileApi.clearCookie();
    }
    return createSuccess(undefined);
  }
}
