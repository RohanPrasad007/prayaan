export type TripResolution =
  | { state: 'RESOLVED'; tripId: string }
  | { state: 'MISSING' | 'AMBIGUOUS' | 'INVALID' | 'SELLER_MANAGED' };
export declare function isTripIdentity(value: unknown): value is string;
export declare function resolveConsignmentTrip(input: {
  orderId: string;
  consignmentId: string;
  consignmentStatus?: string;
  candidates: readonly {
    id: string;
    status: string;
    orderId: string;
    consignmentId: string;
  }[];
  sellerManaged?: boolean;
}): TripResolution;
export interface TripAssignment {
  id: string;
  trip_id: string;
  driver_id: string;
  vehicle_id: string;
  status: string;
  created_at?: string;
  vehicle_registration?: string | null;
  driver_name?: string | null;
}
export interface AssignmentResolution {
  state:
    | 'PENDING_ACK'
    | 'ACKNOWLEDGED'
    | 'COMPLETED'
    | 'CANCELLED'
    | 'UNASSIGNED'
    | 'UNAVAILABLE'
    | 'AMBIGUOUS';
  assignment: TripAssignment | null;
}
export declare function resolveTripAssignment(
  tripId: string,
  tripStatus: string,
  rows: readonly TripAssignment[] | unknown,
): AssignmentResolution;
