import { UUID, ISODateString } from './common';

export type ExceptionCategory =
  | 'WEIGHT_DISCREPANCY'
  | 'PACKAGE_COUNT_DISCREPANCY'
  | 'ACK_OVERDUE'
  | 'VEHICLE_BREAKDOWN'
  | 'ROUTE_DELAY'
  | 'DOCUMENT_REJECTED'
  | 'CARGO_DAMAGE';

export type ExceptionSeverity = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export type ExceptionStatus =
  | 'OPEN'
  | 'IN_REVIEW'
  | 'WAITING_DRIVER'
  | 'RESOLVED'
  | 'ESCALATED';

export interface ExceptionUpdate {
  id: UUID;
  incidentId: UUID;
  actorUserId: string;
  actorName: string;
  message: string;
  createdAt: ISODateString;
}

export interface TripException {
  id: UUID;
  publicRef: string; // e.g. "INC-0128"
  tripId: UUID;
  tripRef?: string; // e.g. "TR-0128"
  assignmentId?: UUID | null;
  reportedBy: string; // e.g. "Driver: R. Behera"
  category: ExceptionCategory;
  severity: ExceptionSeverity;
  status: ExceptionStatus;
  title: string; // e.g. "Discrepancy: Loaded 17.9 t vs 18.4 t"
  description: string;
  responseDueAt: ISODateString;
  resolvedAt?: ISODateString | null;
  resolutionSummary?: string | null;
  resolutionNotes?: string;

  // Specific discrepancy metrics when category is WEIGHT/COUNT
  discrepancyMetrics?: {
    plannedWeightKg?: number;
    actualWeightKg?: number;
    differenceWeightKg?: number;
    plannedCount?: number;
    actualCount?: number;
  };

  updates: ExceptionUpdate[];
  createdAt: ISODateString;
  updatedAt?: ISODateString;
}

export type TripIncident = TripException;

export interface UpdateIncidentPayload {
  status: 'RESOLVED';
  resolutionNotes: string;
}
