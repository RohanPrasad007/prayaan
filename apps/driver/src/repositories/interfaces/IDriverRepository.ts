import type { Result } from '@/src/models/common';
import type {
  DriverProfile,
  KYCCase,
  DriverDutyStatus,
  KYCStatus,
} from '@/src/models/driver';

export interface IDriverRepository {
  clearLocalSession?(): void;
  getDriverProfile(): Promise<Result<DriverProfile>>;
  getKYCStatus(): Promise<Result<KYCCase>>;
  submitKYCConsent(version: string): Promise<Result<KYCCase>>;
  uploadKYCDocument(
    docType: 'front' | 'back' | 'driving_license',
    uri: string,
  ): Promise<Result<KYCCase>>;
  submitKYC?(
    consentVersion: string,
    assetIds: string[],
  ): Promise<Result<KYCCase>>;
  simulateKYCState(
    targetStatus: KYCStatus,
    reason?: string,
  ): Promise<Result<KYCCase>>;
  updateDutyStatus(status: DriverDutyStatus): Promise<Result<void>>;
}
