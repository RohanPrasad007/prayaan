/**
 * SOS Emergency Models (Explicitly Demarcated as Demo / Simulated)
 */
import type { LocationPoint } from './trip';

export type SOSStatus =
  | 'draft'
  | 'transmitting'
  | 'transmitted'
  | 'acknowledged_demo'
  | 'cancelled';

export interface SOSEvent {
  sosId: string;
  driverId: string;
  tripId?: string;
  locationSnapshot?: LocationPoint;
  status: SOSStatus;
  createdAt: string;
  isSimulatedDemo: true; // Rule 8 & 9: Always explicitly flagged as simulated demo
  acknowledgedAt?: string;
  cancelReason?: string;
}

