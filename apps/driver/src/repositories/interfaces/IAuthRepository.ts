import type { Result } from '@/src/models/common';
import type { OTPChallenge, DriverSession } from '@/src/models/auth';
import type { DriverProfile } from '@/src/models/driver';

export interface IAuthRepository {
  requestOTP(identifier: string): Promise<Result<OTPChallenge>>;
  verifyOTP(challengeId: string, identifier: string, otp: string): Promise<Result<DriverSession>>;
  getCurrentSession(): Promise<Result<DriverSession | null>>;
  getAuthenticatedDriver(): Promise<Result<DriverProfile | null>>;
  signOut(): Promise<Result<void>>;
  setActivationCode?(code: string | null): void;
  getActivationCode?(): string | null;
}

