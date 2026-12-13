import { create } from 'zustand';
import type {
  DriverSession,
  DriverProfile,
  KYCCase,
  AppError,
  KYCStatus,
  DriverDutyStatus,
} from '@/src/models';
import { authRepository, driverRepository } from '@/src/repositories';
import { PushNotificationService } from '../services/pushNotificationService';

export type ResolutionStatus =
  | 'idle'
  | 'resolving'
  | 'authenticated_approved'
  | 'authenticated_kyc_pending'
  | 'signed_out'
  | 'suspended'
  | 'error';

export interface ResolutionOutcome {
  status: ResolutionStatus;
  targetRoute?: string;
  driver?: DriverProfile;
  kycCase?: KYCCase;
  error?: AppError;
}

interface AuthState {
  session: DriverSession | null;
  driver: DriverProfile | null;
  kycCase: KYCCase | null;
  resolutionStatus: ResolutionStatus;
  resolvedTargetRoute: string | null;
  error: AppError | null;

  resolveSession: (options?: {
    background?: boolean;
  }) => Promise<ResolutionOutcome>;
  setAuthenticatedSession: (
    session: DriverSession,
    driver: DriverProfile,
    kycCase?: KYCCase,
  ) => void;
  uploadKYCDocument: (
    docType: 'front' | 'back' | 'driving_license',
    uri: string,
  ) => Promise<boolean>;
  submitKYC: (consentVersion: string, assetIds: string[]) => Promise<boolean>;
  updateKYCState: (
    targetStatus: KYCStatus,
    reason?: string,
  ) => Promise<boolean>;
  updateDutyStatus: (status: DriverDutyStatus) => Promise<boolean>;
  signOut: () => Promise<void>;
  clearCorruptSession: () => Promise<void>;
  beginSignIn: () => void;
}

// Ignore restoration responses belonging to a signed-out or replaced account.
let authGeneration = 0;
let sessionResolution: Promise<ResolutionOutcome> | null = null;

export const useAuthStore = create<AuthState>((set, get) => ({
  session: null,
  driver: null,
  kycCase: null,
  resolutionStatus: 'idle',
  resolvedTargetRoute: null,
  error: null,

  resolveSession: (options = {}) => {
    if (sessionResolution) return sessionResolution;
    const generation = authGeneration;
    const currentOutcome = (): ResolutionOutcome => ({
      status: get().resolutionStatus,
      targetRoute: get().resolvedTargetRoute || undefined,
      driver: get().driver || undefined,
    });
    const resolve = async (): Promise<ResolutionOutcome> => {
      if (
        !options.background ||
        !get().driver ||
        !['authenticated_approved', 'authenticated_kyc_pending'].includes(
          get().resolutionStatus,
        )
      )
        set({ resolutionStatus: 'resolving', error: null });
      else set({ error: null });

      try {
        // 1. Inspect persisted session
        const sessionRes = await authRepository.getCurrentSession();
        if (generation !== authGeneration) return currentOutcome();
        if (!sessionRes.success) throw sessionRes.error;
        if (!sessionRes.data) {
          driverRepository.clearLocalSession?.();
          set({
            session: null,
            driver: null,
            kycCase: null,
            resolutionStatus: 'signed_out',
            resolvedTargetRoute: '/(auth)/sign-in',
          });
          return { status: 'signed_out', targetRoute: '/(auth)/sign-in' };
        }

        const session = sessionRes.data;

        // 2. Validate session expiration
        const expiryDate = new Date(session.expiresAt).getTime();
        if (isNaN(expiryDate) || expiryDate <= Date.now()) {
          driverRepository.clearLocalSession?.();
          await authRepository.signOut();
          if (generation !== authGeneration) return currentOutcome();
          set({
            session: null,
            driver: null,
            kycCase: null,
            resolutionStatus: 'signed_out',
            resolvedTargetRoute: '/(auth)/sign-in',
          });
          return { status: 'signed_out', targetRoute: '/(auth)/sign-in' };
        }

        // 3. Query authenticated driver profile
        const driverRes = await authRepository.getAuthenticatedDriver();
        if (generation !== authGeneration) return currentOutcome();
        if (!driverRes.success) throw driverRes.error;
        if (!driverRes.data) {
          driverRepository.clearLocalSession?.();
          // Corrupted session token with no corresponding driver record
          await authRepository.signOut();
          if (generation !== authGeneration) return currentOutcome();
          set({
            session: null,
            driver: null,
            kycCase: null,
            resolutionStatus: 'signed_out',
            resolvedTargetRoute: '/(auth)/sign-in',
          });
          return { status: 'signed_out', targetRoute: '/(auth)/sign-in' };
        }

        const driver = driverRes.data;
        if (driver.driverId !== session.driverId) {
          throw new Error(
            'Your account changed while restoring the session. Please retry.',
          );
        }

        // 4. Check duty status for fleet account suspension
        if (
          driver.dutyStatus === 'suspended' ||
          driver.dutyStatus === 'blocked'
        ) {
          driverRepository.clearLocalSession?.();
          set({
            session,
            driver,
            kycCase: null,
            resolutionStatus: 'suspended',
            resolvedTargetRoute: null,
          });
          return { status: 'suspended', driver };
        }

        // 5. Query KYC status
        const kycRes = await driverRepository.getKYCStatus();
        if (generation !== authGeneration) return currentOutcome();
        if (!kycRes.success) throw kycRes.error;
        const kycCase = kycRes.data;

        if (driver.kycStatus === 'approved') {
          PushNotificationService.registerDevice().catch(() => {});
          set({
            session,
            driver,
            kycCase,
            resolutionStatus: 'authenticated_approved',
            resolvedTargetRoute: '/(app)/(tabs)',
          });
          return {
            status: 'authenticated_approved',
            targetRoute: '/(app)/(tabs)',
            driver,
            kycCase: kycCase || undefined,
          };
        } else {
          // Pending or rejected KYC -> route to D24 KYC screen
          set({
            session,
            driver,
            kycCase,
            resolutionStatus: 'authenticated_kyc_pending',
            resolvedTargetRoute: '/(app)/kyc',
          });
          return {
            status: 'authenticated_kyc_pending',
            targetRoute: '/(app)/kyc',
            driver,
            kycCase: kycCase || undefined,
          };
        }
      } catch (err) {
        if (generation !== authGeneration) return currentOutcome();
        driverRepository.clearLocalSession?.();
        const known =
          err &&
          typeof err === 'object' &&
          'message' in err &&
          typeof err.message === 'string'
            ? (err as AppError)
            : null;
        const error: AppError = {
          code: known?.code || 'ERR_SESSION_RESOLUTION_FAILED',
          message: known ? known.message : 'Failed to resolve driver session.',
          retryable: known?.retryable ?? true,
          timestamp: new Date().toISOString(),
        };
        set({
          resolutionStatus:
            error.code === 'DRIVER_SUSPENDED' ? 'suspended' : 'error',
          session: null,
          driver: null,
          kycCase: null,
          error,
          resolvedTargetRoute: null,
        });
        return {
          status: error.code === 'DRIVER_SUSPENDED' ? 'suspended' : 'error',
          error,
        };
      }
    };
    const pending = resolve();
    sessionResolution = pending;
    void pending.finally(() => {
      if (sessionResolution === pending) sessionResolution = null;
    });
    return pending;
  },

  setAuthenticatedSession: (session, driver, kycCase) => {
    authGeneration++;
    sessionResolution = null;
    const isApproved = driver.kycStatus === 'approved';
    if (isApproved) {
      PushNotificationService.registerDevice().catch(() => {});
    }
    set({
      session,
      driver,
      kycCase: kycCase || null,
      resolutionStatus: isApproved
        ? 'authenticated_approved'
        : 'authenticated_kyc_pending',
      resolvedTargetRoute: isApproved ? '/(app)/(tabs)' : '/(app)/kyc',
      error: null,
    });
  },

  uploadKYCDocument: async (
    docType: 'front' | 'back' | 'driving_license',
    uri: string,
  ) => {
    const generation = authGeneration;
    const res = await driverRepository.uploadKYCDocument(docType, uri);
    if (generation !== authGeneration) return false;
    if (res.success && res.data) {
      set({ kycCase: res.data, error: null });
      return true;
    }
    set({ error: res.success ? null : res.error });
    return false;
  },

  submitKYC: async (consentVersion: string, assetIds: string[]) => {
    const generation = authGeneration;
    if (driverRepository.submitKYC) {
      const res = await driverRepository.submitKYC(consentVersion, assetIds);
      if (generation !== authGeneration) return false;
      if (res.success && res.data) {
        set((state) => ({
          kycCase: res.data,
          error: null,
          driver: state.driver
            ? { ...state.driver, kycStatus: res.data.status }
            : null,
          resolutionStatus:
            res.data.status === 'approved'
              ? 'authenticated_approved'
              : 'authenticated_kyc_pending',
        }));
        return true;
      }
      set({ error: res.success ? null : res.error });
      return false;
    }
    set({
      error: {
        code: 'ERR_KYC_SUBMIT',
        message: 'Could not submit KYC documents.',
        retryable: true,
        timestamp: new Date().toISOString(),
      },
    });
    return false;
  },

  updateKYCState: async (targetStatus: KYCStatus, reason?: string) => {
    const generation = authGeneration;
    const res = await driverRepository.simulateKYCState(targetStatus, reason);
    if (generation !== authGeneration) return false;
    if (res.success && res.data) {
      const isApproved = res.data.status === 'approved';
      set((state) => ({
        kycCase: res.data,
        driver: state.driver
          ? { ...state.driver, kycStatus: res.data.status }
          : null,
        resolutionStatus: isApproved
          ? 'authenticated_approved'
          : 'authenticated_kyc_pending',
        resolvedTargetRoute: isApproved ? '/(app)/(tabs)' : '/(app)/kyc',
        error: null,
      }));
      return true;
    } else {
      set({ error: res.success ? null : res.error });
      return false;
    }
  },

  updateDutyStatus: async (status: DriverDutyStatus) => {
    const generation = authGeneration;
    const res = await driverRepository.updateDutyStatus(status);
    if (generation !== authGeneration) return false;
    if (res.success) {
      const now = new Date().toISOString();
      set((state) => ({
        driver: state.driver
          ? {
              ...state.driver,
              dutyStatus: status,
              dutyStatusUpdatedAt: now,
              updatedAt: now,
            }
          : null,
        error: null,
      }));
      return true;
    } else {
      set({ error: res.error });
      return false;
    }
  },

  signOut: async () => {
    authGeneration++;
    sessionResolution = null;
    driverRepository.clearLocalSession?.();
    set({
      session: null,
      driver: null,
      kycCase: null,
      resolutionStatus: 'signed_out',
      resolvedTargetRoute: '/(auth)/sign-in',
      error: null,
    });
    await authRepository.signOut();
  },

  clearCorruptSession: async () => {
    authGeneration++;
    sessionResolution = null;
    driverRepository.clearLocalSession?.();
    set({
      session: null,
      driver: null,
      kycCase: null,
      resolutionStatus: 'signed_out',
      resolvedTargetRoute: '/(auth)/sign-in',
      error: null,
    });
    await authRepository.signOut();
  },
  beginSignIn: () => {
    authGeneration++;
    sessionResolution = null;
    driverRepository.clearLocalSession?.();
    set({
      session: null,
      driver: null,
      kycCase: null,
      resolutionStatus: 'signed_out',
      resolvedTargetRoute: '/(auth)/sign-in',
      error: null,
    });
  },
}));
