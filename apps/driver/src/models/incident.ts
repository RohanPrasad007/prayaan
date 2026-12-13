/**
 * Incident, Breakdown, and Dispute Models
 */
import type { SyncStatus } from './common';

export type IncidentCategory =
  | 'breakdown'
  | 'cargo_damage'
  | 'roadblock'
  | 'accident'
  | 'toll_dispute'
  | 'other';

export type IncidentStatus =
  | 'submitted'
  | 'under_review'
  | 'resolved'
  | 'closed';

export interface IncidentReport {
  incidentId: string;
  tripId: string;
  category: IncidentCategory;
  description: string;
  evidenceIds: string[];
  status: IncidentStatus;
  reportedAt: string;
  triageDeadline: string; // PRD: 48-hour target
  syncStatus: SyncStatus;
  resolutionNote?: string;
  updatedAt?: string;
}

