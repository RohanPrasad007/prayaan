import type { Result } from '@/src/models/common';
import type {
  QuantityRecord,
  EvidenceItem,
  DeliveryVerification,
  QuantityStage,
  VerificationMethod,
} from '@/src/models/evidence';

export interface IEvidenceRepository {
  recordQuantity(
    record: Omit<QuantityRecord, 'quantityRecordId' | 'syncStatus'>
  ): Promise<Result<QuantityRecord>>;
  getQuantitiesByTrip(tripId: string, stage?: QuantityStage): Promise<Result<QuantityRecord[]>>;
  saveEvidencePhoto(
    photo: Omit<EvidenceItem, 'evidenceId' | 'syncStatus'>
  ): Promise<Result<EvidenceItem>>;
  getEvidenceByTrip(tripId: string, stage?: QuantityStage): Promise<Result<EvidenceItem[]>>;
  prepareDelivery(tripId: string, evidenceId: string): Promise<Result<void>>;
  submitDeliveryVerification(
    tripId: string,
    method: VerificationMethod,
    codeOrSignature: string,
    evidenceIds: string[],
    consignmentId?: string
  ): Promise<Result<DeliveryVerification>>;
  submitPickupVerification(
    tripId: string,
    otp: string,
    consignmentId?: string
  ): Promise<Result<{ verificationId: string; verifiedAt: string }>>;
}

