/**
 * Trip, Milestone, and Telematics Models
 */
import type { SyncStatus } from './common';
import type { StopAddress } from './shipment';

export type TripStatus =
  | 'assigned'
  | 'at_pickup'
  | 'loading'
  | 'in_transit'
  | 'at_delivery'
  | 'unloading'
  | 'delivered'
  | 'disputed'
  | 'cancelled';

export type MilestoneType =
  | 'pickup_arrival'
  | 'loading_start'
  | 'loading_complete'
  | 'transit_start'
  | 'delivery_arrival'
  | 'unloading_complete'
  | 'delivery_verified';

export interface LocationPoint {
  tripId: string;
  latitude: number;
  longitude: number;
  accuracyMeters: number;
  capturedAt: string;
  isSimulated?: boolean;
}

export interface TripMilestone {
  milestoneId: string;
  consignmentId?: string;
  tripId: string;
  type: MilestoneType;
  capturedAt: string;
  serverConfirmedAt?: string;
  syncStatus: SyncStatus;
  locationSnapshot?: LocationPoint;
  note?: string;
}

/**
 * Audit trail event mirroring docs/database/schema-catalogue.md table `trip_events`
 */
export interface TripEvent {
  id: string;
  tripId: string;
  actorUserId: string;
  kind: 'status_transition' | 'milestone_reached' | 'exception_raised';
  fromStatus: TripStatus;
  toStatus: TripStatus;
  details?: Record<string, any>;
  syncStatus: SyncStatus;
  createdAt: string;
}

export interface Trip {
  tripId: string;
  shipmentId: string;
  assignmentId: string;
  driverId: string;
  vehicleId: string;
  status: TripStatus;
  milestones: TripMilestone[];
  origin: StopAddress;
  destination: StopAddress;
  routeVersion?: number;
  roadGeometry?: [number, number][][]; // GeoJSON longitude, latitude per leg
  currentStopIndex: number;
  totalStops: number;
  lastLocation?: LocationPoint;
  cargoReady?: boolean;
  awaitingBuyerConfirmation?: boolean;
  hasPooledRoute?: boolean;
  localStatusPending?: boolean;
  consignments?: {
    id: string;
    status: string;
    publicRef?: string;
    delivery_receipt_verified_at?: string | null;
    is_cargo_ready?: boolean;
    isCargoReady?: boolean;
    origin?: unknown;
    destination?: unknown;
  }[];
  startedAt?: string;
  completedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export type ChecklistCategory =
  'vehicle_safety' | 'cargo_securing' | 'statutory_weighbridge';

export interface ChecklistItem {
  id: string;
  code: string;
  title: string;
  description: string;
  category: ChecklistCategory;
  isRequired: boolean;
  isCompleted: boolean;
  completedAt?: string;
  notes?: string;
}

export interface TripChecklist {
  consignmentId?: string;
  checklistId: string;
  tripId: string;
  driverId: string;
  stage?: 'pickup' | 'delivery';
  status: 'draft' | 'completed' | 'ready_for_verification';
  items: ChecklistItem[];
  completedItemCount: number;
  totalItemCount: number;
  createdAt: string;
  updatedAt: string;
  completedAt?: string;
}
