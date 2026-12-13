import { mobileApi } from './apiClient';
import AsyncStorage from '@/src/storage/compatible-storage';
import {
  ACTIVE_DRIVER_KEY,
  SqliteSyncRepository,
} from '@/src/repositories/local/SqliteSyncRepository';
import type { SyncOperation } from '@/src/models/sync';
import type { TripMilestone } from '@/src/models/trip';
export interface PickupReadiness {
  tripId: string;
  canRecordArrival: boolean;
  canDepart: boolean;
  consignments: {
    consignmentId: string;
    cargoReady: boolean;
    codeVerified: boolean;
    canVerifyCode: boolean;
    canLoad: boolean;
    blockers: { code: string; responsibleRole: string; action: string }[];
  }[];
}
export const getPickupReadiness = (tripId: string) =>
  mobileApi.get<PickupReadiness>(
    `/api/v1/driver/trips/${tripId}/pickup-readiness`,
  );
async function persistPickupArrival(
  tripId: string,
  consignmentId?: string,
): Promise<TripMilestone> {
  const driverId = await AsyncStorage.getItem(ACTIVE_DRIVER_KEY);
  if (!driverId)
    throw new Error('Sign in as the assigned driver before recording arrival.');
  const queue = new SqliteSyncRepository();
  const rows = await queue.getQueuedOperations();
  if (!rows.success) throw new Error(rows.error.message);
  const matching = rows.data.filter((op) => {
    const p = op.payload as any;
    return (
      p.kind === 'arrival' &&
      p.tripId === tripId &&
      p.driverId === driverId &&
      p.body.consignmentId === consignmentId
    );
  });
  // A new explicit check-in may replace a definitively rejected timestamp.
  // Keep rejected rows for audit; never recapture ambiguous/network retries.
  const rejectedTime = (op: SyncOperation) =>
    (op.status === 'conflict' || (op.status === 'failed' && !op.isRetryable)) &&
    (op.errorCode
      ? ['ARRIVAL_BEFORE_ASSIGNMENT', 'ARRIVAL_TIME_WINDOW'].includes(
          op.errorCode,
        )
      : [
          'Arrival predates assignment acknowledgement',
          'New arrival must be captured within the last 24 hours',
        ].includes(op.errorMessage || ''));
  const prior =
    matching.find((op) => op.status === 'confirmed') ||
    matching.find((op) => !rejectedTime(op));
  const capturedAt = new Date().toISOString();
  const clientEventId = 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(
    /[xy]/g,
    (c) => {
      const n = Math.floor(Math.random() * 16);
      return (c === 'x' ? n : (n & 3) | 8).toString(16);
    },
  );
  const saved = prior
    ? { success: true as const, data: prior }
    : await queue.queueOperation({
        idempotencyKey: clientEventId,
        actionType: 'milestone',
        title: 'Pickup arrival',
        description: 'Physical arrival only; no pickup authorization.',
        maxRetries: 8,
        payload: {
          driverId,
          tripId,
          kind: 'arrival',
          body: {
            clientEventId,
            capturedAt,
            ...(consignmentId ? { consignmentId } : {}),
          },
        },
      });
  if (!saved.success) throw new Error(saved.error.message);
  const replay =
    saved.data.status === 'confirmed'
      ? saved
      : await queue.retryOperation(saved.data.operationId);
  const op = replay.success ? replay.data : saved.data;
  if (op.status === 'conflict' || (op.status === 'failed' && !op.isRetryable))
    throw new Error(op.errorMessage || 'Arrival rejected. Refresh assignment.');
  const body = (saved.data.payload as any).body;
  return {
    milestoneId: String(op.serverResult?.id || op.operationId),
    tripId,
    type: 'pickup_arrival',
    capturedAt: body.capturedAt,
    serverConfirmedAt:
      op.status === 'confirmed'
        ? String(op.serverResult?.recordedAt || op.confirmedAt)
        : undefined,
    syncStatus: op.status === 'confirmed' ? 'confirmed' : 'pending',
    consignmentId,
  };
}

const arrivals = new Map<string, Promise<TripMilestone>>();
export async function recordPickupArrival(
  tripId: string,
  consignmentId?: string,
): Promise<TripMilestone> {
  const driver = await AsyncStorage.getItem(ACTIVE_DRIVER_KEY);
  const key = JSON.stringify([driver, tripId, consignmentId]);
  const current = arrivals.get(key);
  if (current) return current;
  const pending = persistPickupArrival(tripId, consignmentId);
  arrivals.set(key, pending);
  try {
    return await pending;
  } finally {
    arrivals.delete(key);
  }
}
