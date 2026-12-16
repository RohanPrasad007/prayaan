import { UUID, ISODateString, Address } from './common';
import { FreightEstimate } from './freightEstimate';

export type TransportRequestStatus =
  'NEW' | 'REVIEWING' | 'ACCEPTED' | 'REJECTED' | 'EXPIRED' | 'CANCELLED';

export interface CargoDetails {
  measurementSource?: string;
  commodityName: string; // e.g. "Commercial produce"
  weightKg: number; // e.g. 18400 kg = 18.4 t
  weightTonnes: number; // e.g. 18.4
  volumeM3: number; // e.g. 42
  packageCount?: number; // e.g. 350
  packageType?: string; // e.g. "Crates"
  handlingNotes?: string; // e.g. "Keep dry. Dock loading only."
}

export interface RouteStop {
  locationName: string; // e.g. "Bhubaneswar APMC"
  hubRef?: string;
  address?: Address;
  windowStart: ISODateString; // e.g. "2026-11-02T06:00:00Z"
  windowEnd: ISODateString; // e.g. "2026-11-02T10:00:00Z"
  estimatedTimeArrival?: ISODateString;
}

export interface TransportRequest {
  id: UUID;
  publicRef: string; // e.g. "TR-2026-0142"
  displayRef: string; // e.g. "TR-0142"
  ownerBusinessId: UUID;
  consignmentId: UUID;
  splitPlan?: {
    id: string;
    version: number;
    drops: { id: string; sequence: number; address: Record<string, unknown> }[];
  } | null;
  orderId?: UUID;
  orderRef?: string;
  status: TransportRequestStatus;
  sourceStatus?: string | null;
  ownershipKnown?: boolean;
  cargoReady?: boolean;

  // Route & Stops
  origin: RouteStop;
  destination: RouteStop;
  estimatedTransitMinutes?: number;
  estimatedDeliveryAt?: string;
  distanceKm: number; // e.g. 440 km
  routeSummary: string; // e.g. "Bhubaneswar → Kolkata"

  // Load / Cargo
  cargo: CargoDetails;
  requiredBodyType?: string; // e.g. "closed container"

  // Estimate
  freightEstimateId?: UUID;
  freightEstimate?: FreightEstimate;
  formattedEstimate?: string; // e.g. "₹45,300"
  freightStatus?: 'ACCEPTED' | 'INDICATIVE' | 'STALE' | 'UNAVAILABLE';
  freightAmountMinor?: string;
  freightSource?: string;

  // Dates & Auditing
  receivedAt: ISODateString;
  deadlineAt: ISODateString;
  createdAt: ISODateString;
  decidedAt?: ISODateString | null;
  rejectionReason?: string | null;

  // Optional relationship to active assignment/trip once accepted
  assignedVehicleId?: UUID | null;
  assignedDriverId?: UUID | null;
  assignmentId?: UUID | null;
  consignmentStatus?: string;
  planningState?: string;
}
