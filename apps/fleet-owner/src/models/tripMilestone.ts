import { UUID, ISODateString } from './common';

export type TripStatus =
  | 'PLANNED'
  | 'AWAITING_ACK'
  | 'LOADING'
  | 'IN_TRANSIT'
  | 'UNLOADING'
  | 'COMPLETED'
  | 'EXCEPTION';

export type MilestoneKind =
  | 'ASSIGNED'
  | 'ACKNOWLEDGED'
  | 'ARRIVED_PICKUP'
  | 'LOADING_STARTED'
  | 'LOADING_COMPLETED'
  | 'IN_TRANSIT'
  | 'ARRIVED_DESTINATION'
  | 'UNLOADING_COMPLETED'
  | 'POD_UPLOADED'
  | 'COMPLETED';

export type MilestoneProgressStatus =
  | 'PENDING'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'DISCREPANCY'
  | 'SKIPPED';

export interface TripMilestone {
  id: UUID;
  tripId: UUID;
  kind: MilestoneKind;
  title: string; // e.g. "Loading", "In transit · Jajpur"
  locationName?: string;
  plannedAt?: ISODateString;
  actualAt?: ISODateString | null;
  status: MilestoneProgressStatus;
  notes?: string;
  actorUserId?: string;
  evidenceAssetId?: UUID | null;
  createdAt: ISODateString;
}

export interface LoadEvent {
  id: UUID;
  tripId: UUID;
  consignmentId: UUID;
  driverId: UUID;
  kind: 'LOAD' | 'UNLOAD';
  plannedWeightKg: number; // e.g. 18400
  actualWeightKg: number; // e.g. 17900 (discrepancy)
  plannedPackageCount?: number;
  actualPackageCount?: number;
  status: 'MATCHED' | 'DISCREPANCY' | 'OVERLOAD';
  discrepancyNote?: string;
  createdAt: ISODateString;
}

export interface Trip {
  id: UUID;
  publicRef: string; // e.g. "TRP-2026-0131"
  ownerBusinessId: UUID;
  transportRequestId: UUID;
  transportRequestRef: string;
  plannedVehicleId?: UUID | null;
  plannedDriverId?: UUID | null;
  status: TripStatus;
  currentMilestone: string;
  milestones: TripMilestone[];
  loadEvents?: LoadEvent[];
  startedAt?: ISODateString | null;
  completedAt?: ISODateString | null;
  createdAt: ISODateString;
}

