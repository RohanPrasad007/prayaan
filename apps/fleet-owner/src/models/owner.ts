import { UUID, ISODateString, Address } from './common';

export type BusinessKind = 'FLEET_OWNER' | 'LOGISTICS_OPERATOR' | 'BROKER' | 'SHIPPER';
export type BusinessStatus = 'ACTIVE' | 'PENDING_REVIEW' | 'SUSPENDED' | 'INACTIVE';
export type MembershipRole = 'OWNER' | 'ADMIN' | 'DISPATCHER' | 'MEMBER';
export type ProfileStatus = 'ACTIVE' | 'INVITED' | 'DISABLED';

export interface OwnerProfile {
  authUserId: string;
  displayName: string;
  phoneE164: string;
  email?: string | null;
  status: ProfileStatus;
  createdAt: ISODateString;
}

export interface BusinessMembership {
  id: UUID;
  businessId: UUID;
  authUserId: string;
  role: MembershipRole;
  status: ProfileStatus;
  createdAt: ISODateString;
  profile?: OwnerProfile;
}

export interface OwnerBusiness {
  id: UUID;
  publicRef: string; // e.g. "MAHALAXMI-01"
  name: string; // e.g. "Mahalaxmi Roadlines"
  kind: BusinessKind;
  status: BusinessStatus;
  primaryPhoneE164: string;
  address?: Address;
  panNumber?: string;
  gstinNumber?: string;
  createdBy: string;
  createdAt: ISODateString;
  updatedAt?: ISODateString;
  
  // Aggregate statistics for dashboard & header
  fleetSummary?: {
    totalVehicles: number;
    activeVehicles: number;
    totalDrivers: number;
    verifiedDrivers: number;
  };
  
  // Relationships
  memberships?: BusinessMembership[];
}

