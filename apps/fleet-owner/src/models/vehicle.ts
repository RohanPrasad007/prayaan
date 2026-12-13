import { UUID, ISODateString } from './common';
import { FleetDocument } from './document';

import type { CreateFleetVehicleRequest } from '@vt/api-contract';
export type VehicleBodyCode = NonNullable<
  CreateFleetVehicleRequest['bodyTypeCode']
>;
export type VehicleFuelType = NonNullable<
  CreateFleetVehicleRequest['fuelType']
>;
// The API preserves free-text descriptions for legacy/custom vehicles.
export type VehicleBodyType = string;

export type VehicleAvailabilityStatus =
  'AVAILABLE' | 'ON_ASSIGNMENT' | 'UNAVAILABLE' | 'MAINTENANCE';

export type VehicleVerificationStatus =
  | 'VERIFIED'
  | 'PENDING_REVIEW'
  | 'UPLOADED_AWAITING_REVIEW'
  | 'MISSING_RC'
  | 'REJECTED';

export interface VehicleCapacity {
  payloadKg: number; // e.g. 19000
  payloadTonnes: number; // e.g. 19.0
  volumeM3: number; // e.g. 58
  packageCapacity?: number;
}

export interface Vehicle {
  id: UUID;
  publicRef: string; // e.g. "VEH-001"
  registrationNumber: string; // e.g. "OD-02-AB-4471"
  ownerBusinessId: UUID;

  /** Present on the authoritative detail read; absence must not unlock editing. */
  specificationEditLocked?: boolean;
  missingLengthCompletionAvailable?: boolean;

  // Specifications
  bodyType: VehicleBodyType;
  bodyTypeCode?: VehicleBodyCode | null;
  fuelType?: VehicleFuelType | null;
  vehicleModelId?: string | null;
  /** Actual internal usable cargo length; absent legacy declarations remain unknown. */
  maxCargoLengthM?: number | null;
  categoryName: string; // e.g. "32 ft MXL · closed"
  makeModel?: string; // e.g. "Tata Signa 3523.TK"
  yearOfManufacture?: number;
  capacity: VehicleCapacity;

  // Operational & Compliance State
  status: VehicleAvailabilityStatus;
  verificationStatus: VehicleVerificationStatus;
  insuranceValidUntil?: ISODateString;
  fitnessValidUntil?: ISODateString;

  // Associations & Active Trips
  associatedDriverId?: UUID | null;
  associatedDriverName?: string | null;
  activeAssignmentId?: UUID | null;
  activeTripRef?: string | null;

  // Documents attached (RC, Insurance, Fitness)
  documents?: FleetDocument[];
  createdAt: ISODateString;
  updatedAt?: ISODateString;
}

export interface VehicleEligibilityResult {
  vehicle: Vehicle;
  isEligible: boolean;
  weightEligible?: boolean;
  volumeEligible?: boolean;
  verificationEligible?: boolean;
  availabilityEligible?: boolean;
  reasons: string[];
}
