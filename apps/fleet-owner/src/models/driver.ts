import { UUID, ISODateString } from './common';
import { FleetDocument } from './document';

export type DriverKycStatus =
  | 'VERIFIED'
  | 'PENDING_REVIEW'
  | 'UPLOADED_AWAITING_REVIEW'
  | 'REJECTED'
  | 'NOT_UPLOADED';

export type DriverAvailabilityStatus =
  | 'AVAILABLE'
  | 'ON_ASSIGNMENT'
  | 'OFF_DUTY'
  | 'SUSPENDED'
  | 'PENDING_ACTIVATION'
  | 'ACTIVE';

export interface Driver {
  id: UUID;
  publicRef: string; // e.g. "DRV-001"
  ownerBusinessId: UUID;
  authUserId?: string | null;
  /** Original account status, distinct from operational duty. */
  activationStatus?: string | null;
  recordedKycStatus?: string | null;

  // Personal Information
  fullName: string; // e.g. "Ramesh Behera"
  phoneE164: string; // e.g. "+91 98230 44812"
  email?: string;
  licenseNumber?: string;
  licenseValidUntil?: ISODateString;

  // Operational & KYC Status
  status: DriverAvailabilityStatus;
  kycStatus: DriverKycStatus;
  kycIsSimulated?: boolean;
  dutyStatus?: string;

  // Associated Vehicle
  associatedVehicleId?: UUID | null;
  associatedVehicleRegistration?: string | null; // e.g. "OD-02-AB-4471"

  // Active Job / Trip
  activeJobRef?: string | null; // e.g. "TR-0131" or "—"
  activeAssignmentId?: UUID | null;

  // Documents (DL, Aadhaar, PAN)
  documents?: FleetDocument[];
  createdAt: ISODateString;
  updatedAt?: ISODateString;
}

export interface DriverEligibilityResult {
  driver: Driver;
  isEligible: boolean;
  isDesignated?: boolean;
  isConflict?: boolean;
  reasons: string[];
}
