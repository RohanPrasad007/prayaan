/**
 * Quantity records, Photo Evidence, and Delivery Verification Models
 */
import type { SyncStatus } from './common';

export type QuantityStage = 'pickup' | 'delivery';

export interface QuantityRecord {
  quantityRecordId: string;
  splitDropId?: string;
  tripId: string;
  stage: QuantityStage;
  itemId: string;
  consignmentId?: string;
  packageCount?: number;
  evidenceId?: string;
  measuredQuantity: number;
  grossWeightKg?: number;
  tareWeightKg?: number;
  scalePrecisionG?: number;
  reviewRequired?: boolean;
  canCorrect?: boolean;
  correctionRevision?: number;
  correctionReason?: string;
  correction?: { eventId: string; expectedRevision: number; reason: string };
  weightAssessment?: {
    classification: string;
    baselineKind?: string;
    firstMeasurementAccepted?: boolean;
    policyId?: string | null;
    policyVersion?: number | null;
    deltaKg?: number;
    deltaPercent?: number | null;
  };
  unit: string; // e.g. 'KG', 'MT', 'BAGS'
  varianceNote?: string;
  items?: { orderItemId: string; actualQuantity: number }[];
  syncStatus: SyncStatus;
  capturedAt: string;
}

export type EvidenceType =
  | 'weighbridge_slip'
  | 'cargo_loaded'
  | 'cargo_delivered'
  | 'cargo_damage'
  | 'incident_photo'
  | 'odometer'
  | 'document_sign';

export interface EvidenceItem {
  consignmentId?: string;
  evidenceId: string;
  tripId: string;
  stage: QuantityStage;
  type: EvidenceType;
  localUri: string;
  remoteUrl?: string;
  syncStatus: SyncStatus;
  capturedAt: string;
  fileSizeBytes?: number;
  mimeType?: string;
}

export type VerificationMethod =
  'otp' | 'receiver_signature' | 'photo_fallback';
export type OTPVerificationState =
  'pending' | 'verified' | 'expired' | 'failed';

export interface DeliveryVerification {
  deliveryComplete?: boolean;
  consignmentId?: string;
  verificationId: string;
  tripId: string;
  receiverName?: string;
  receiverPhoneMasked?: string;
  verificationMethod: VerificationMethod;
  otpState: OTPVerificationState;
  verifiedAt?: string;
  evidenceIds: string[];
  syncStatus: SyncStatus;
}
