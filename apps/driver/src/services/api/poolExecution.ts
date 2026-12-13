import { mobileApi, generateIdempotencyKey } from './apiClient';
export interface PoolStop {
  id: string;
  sequence: number;
  kind: 'PICKUP' | 'DROP' | 'WAYPOINT';
  address: {
    city?: string;
    address?: string;
    latitude?: number;
    longitude?: number;
  };
  completed: boolean;
  pickupConsignmentIds: string[];
  dropConsignmentIds: string[];
  partialDropConsignmentIds?: string[];
  splitDropId?: string;
  splitDrop?: { consignmentId: string };
}
export interface PoolExecution {
  waiting?: boolean;
  tripVersion: number;
  tripStatus: string;
  stops: PoolStop[];
  nextStop: PoolStop | null;
  consignments: {
    id: string;
    public_ref: string;
    status: string;
    is_cargo_ready?: boolean;
    pickupState?: string;
    pickupCodeVerified?: boolean;
    pickupItemVariance?: boolean;
    pickupLoadStatus?: string | null;
    pickupEvidenceSaved?: boolean;
    target_pickup_at?: string | null;
    arrivedAt?: string | null;
    deliveryEvidenceId: string | null;
    receiptReady: boolean;
    receiptVerifiedAt: string | null;
    estimatedDeliveryConditional?: boolean;
    estimated_delivery_at?: string | null;
  }[];
}
export const getPoolExecution = (tripId: string) =>
  mobileApi.get<PoolExecution | null>(
    `/api/v1/driver/trips/${tripId}/pool-execution`,
  );
export async function completePoolStop(
  tripId: string,
  stopId: string,
  version: number,
  evidenceId?: string,
  key = generateIdempotencyKey('pool-stop'),
) {
  return mobileApi.post(
    `/api/v1/driver/trips/${tripId}/pool-stops/${stopId}/complete`,
    { expectedTripVersion: version, evidenceId },
    { idempotencyKey: key },
  );
}
