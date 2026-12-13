import type { FinalReviewFeedback, KYCReviewDocument } from './reviewFeedback';
/**
 * Driver, KYC, and Vehicle Domain Models
 */

export type KYCStatus =
  'pending' | 'submitted' | 'approved' | 'rejected' | 'unknown';

export type DriverDutyStatus =
  'active' | 'on_trip' | 'break' | 'off_duty' | 'suspended' | 'blocked';

export interface VehicleInfo {
  vehicleId: string;
  plateNumber: string;
  registrationNumber?: string; // DB alignment with vehicles.registration_number
  model: string;
  payloadCapacityKg: number;
  bodyType: string;
  fleetHub: string;
  rcNumber?: string;
  publicRef?: string; // DB alignment with vehicles.public_ref
}

export interface DriverProfile {
  driverId: string; // maps to drivers.id
  publicRef?: string; // DB alignment with drivers.public_ref
  ownerBusinessId?: string; // DB alignment with drivers.owner_business_id
  fullName: string;
  registeredPhone: string;
  email?: string;
  profilePhotoUrl?: string;
  dutyStatus: DriverDutyStatus;
  dutyStatusUpdatedAt?: string; // DB alignment recommendation
  kycStatus: KYCStatus;
  kycDemo?: boolean;
  manualReviewReady?: boolean; // Latest server-computed independent review result, not issuer authenticity.
  kycSubmittedAt?: string;
  assignedVehicle?: VehicleInfo;
  fleetOwnerName?: string;
  createdAt: string;
  updatedAt: string;
}

export interface KYCCase {
  reviewDocuments?: KYCReviewDocument[];
  finalDecision?: FinalReviewFeedback | null;
  caseId: string;
  driverId: string;
  status: KYCStatus;
  isDemo?: boolean;
  consentVersion: string;
  consentTimestamp?: string;
  reasonCode?: string;
  rejectionMessage?: string;
  submittedAt?: string;
  decidedAt?: string;
  aadhaarFrontCaptured?: boolean;
  aadhaarBackCaptured?: boolean;
  drivingLicenseCaptured?: boolean;
  aadhaarFrontUri?: string;
  aadhaarBackUri?: string;
  drivingLicenseUri?: string;
  documentAssetIds?: {
    front?: string;
    back?: string;
    drivingLicense?: string;
  };
}
