import type { Result } from '@/src/models/common';
import type {
  Trip,
  TripMilestone,
  MilestoneType,
  LocationPoint,
  TripStatus,
  TripEvent,
  TripChecklist,
} from '@/src/models/trip';

export interface ITripRepository {
  getActiveTrip(): Promise<Result<Trip | null>>;
  getTripById(tripId: string): Promise<Result<Trip>>;
  getTripHistory(): Promise<Result<Trip[]>>;
  getTripEvents(tripId: string): Promise<Result<TripEvent[]>>;
  getTripChecklist(
    tripId: string,
    stage?: 'pickup' | 'delivery',
    consignmentId?: string,
  ): Promise<Result<TripChecklist | null>>;
  saveTripChecklist(checklist: TripChecklist): Promise<Result<TripChecklist>>;
  updateTripStatus(
    tripId: string,
    targetStatus: TripStatus,
    options?: {
      consignmentId?: string;
      note?: string;
      details?: Record<string, any>;
      location?: LocationPoint;
    },
  ): Promise<Result<{ trip: Trip; event: TripEvent }>>;
  recordMilestone(
    tripId: string,
    type: MilestoneType,
    location?: LocationPoint,
    note?: string,
  ): Promise<Result<TripMilestone>>;
  recordLocation(point: LocationPoint): Promise<Result<void>>;
  acknowledgeAssignment?(assignmentId: string): Promise<Result<void>>;
}
