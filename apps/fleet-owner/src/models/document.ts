import type { DocumentReviewState } from './documentReview';
import { UUID, ISODateString } from './common';

export type DocumentKind =
  | 'REGISTRATION_CERTIFICATE' // RC
  | 'DRIVING_LICENSE' // DL
  | 'INSURANCE_POLICY'
  | 'FITNESS_CERTIFICATE'
  | 'POLLUTION_UNDER_CONTROL' // PUC
  | 'NATIONAL_PERMIT'
  | 'AADHAAR'
  | 'PAN_CARD'
  | 'PROOF_OF_DELIVERY'; // POD

export type DocumentVerificationStatus =
  | 'UPLOAD_PENDING'
  | 'MANUALLY_REVIEWED'
  | 'SUSPECTED_FORGERY'
  | 'VERIFIED'
  | 'PENDING_REVIEW'
  | 'UPLOADED_AWAITING_REVIEW'
  | 'REJECTED'
  | 'EXPIRED'
  | 'MISSING';

export type DocumentEntityKind = 'VEHICLE' | 'DRIVER' | 'BUSINESS' | 'TRIP';

export interface FleetDocument {
  id: UUID;
  entityKind: DocumentEntityKind;
  entityId: UUID; // Vehicle ID, Driver ID, Business ID
  kind: DocumentKind;
  documentNumber?: string; // e.g. RC number, DL number
  fileName: string;
  fileSizeBytes: number;
  mimeType: string;
  storagePath: string; // Private storage path
  verificationStatus: DocumentVerificationStatus;
  reviewState?: DocumentReviewState | null;
  rejectionReason?: string | null;
  uploadedAt: ISODateString;
  verifiedAt?: ISODateString | null;
  verifiedBy?: string | null;
  expiresAt?: ISODateString | null;
  metadata?: Record<string, unknown>;
  createdAt: ISODateString;
}
