import { UUID, ISODateString } from './common';
import { Vehicle } from './vehicle';
import { Driver } from './driver';
import { TransportRequest, CargoDetails } from './transportRequest';
import { TripMilestone } from './tripMilestone';
import { TripException } from './exception';

export type AssignmentStatus =
  | 'AWAITING_ACK'
  | 'ACK_OVERDUE'
  | 'ACKNOWLEDGED'
  | 'IN_PROGRESS'
  | 'DISCREPANCY'
  | 'COMPLETED'
  | 'REASSIGNED'
  | 'CANCELLED';

export type AssignmentCategory =
  'ALL' | 'AWAITING ACK' | 'ACTIVE' | 'EXCEPTIONS' | 'COMPLETED';

export interface ReassignmentRecord {
  id: string;
  previousAssignmentId: string;
  vehicleId: string;
  vehicleRegistration: string;
  driverId: string;
  driverName: string;
  reason: string;
  reassignedAt: ISODateString;
  reassignedBy?: string;
}

export interface DriverAssignment {
  id: UUID;
  publicRef: string; // e.g. "ASN-0131"
  tripId: UUID;
  tripStatus?: string;
  routeOriginCity?: string;
  routeDestinationCity?: string;
  transportRequestId: UUID;
  transportRequestRef: string; // e.g. "TR-2026-0131"
  ownerBusinessId: UUID;

  // Selected Resources
  vehicleId: UUID;
  vehicleRegistration: string; // e.g. "OD-02-CD-1190"
  driverId: UUID;
  driverName: string; // e.g. "Sanjay Nayak"

  // Status & Timers
  status: AssignmentStatus;
  category: AssignmentCategory;
  assignedBy: string;
  assignedAt: ISODateString;
  acknowledgementDueAt: ISODateString; // Empty only when an API row lacks a deadline
  acknowledgedAt?: ISODateString | null;

  // Current Progress Display
  milestoneDescription: string; // e.g. "Awaiting acknowledgement" or "In transit · Jajpur"
  lastUpdateDisplay: string; // e.g. "09:41"

  // Milestones Timeline & Exceptions (PRD 4.11, 4.13, 4.15)
  milestones?: TripMilestone[];
  exception?: TripException | null;

  // Reassignment handling (PRD 4.16 & 4.17)
  reassignedFromAssignmentId?: UUID | null;
  reassignmentReason?: string | null;
  reassignmentHistory?: ReassignmentRecord[];

  // Route & Cargo snapshot
  cargo?: CargoDetails;
  formattedEstimate?: string;

  // Hydrated Relations
  vehicle?: Vehicle;
  driver?: Driver;
  transportRequest?: TransportRequest;
  createdAt: ISODateString;
  updatedAt?: ISODateString;
}
