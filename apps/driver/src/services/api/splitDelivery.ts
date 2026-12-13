import { mobileApi, generateIdempotencyKey } from './apiClient';
import { SqliteSyncRepository } from '@/src/repositories/local/SqliteSyncRepository';
export type SplitItem = {
  orderItemId: string;
  quantity: string;
  title?: string;
  unitCode?: string;
};
export type SplitMeasurement = {
  id: string;
  revision: number;
  weightKg: string;
  packageCount: number;
  status: string;
  evidenceId: string;
  items: SplitItem[];
};
export type SplitExecution = {
  id: string;
  consignmentId: string;
  tripId: string;
  parentStatus: string;
  unloaded: {
    weightKg: string;
    packageCount: number;
    items: SplitItem[];
  } | null;
  version: number;
  loaded: SplitMeasurement | null;
  remaining: {
    weightKg: string;
    packageCount: number;
    items: SplitItem[];
    empty: boolean;
  } | null;
  balanced: boolean;
  fingerprint: string;
  reconciliation: {
    weightKg: string;
    packageCount: number;
    reason: string;
  } | null;
  drops: {
    id: string;
    sequence: number;
    address: Record<string, unknown>;
    plannedWeightKg: string;
    plannedPackageCount: number;
    items: SplitItem[];
    measurement: SplitMeasurement | null;
    prepared: { evidenceId: string } | null;
    receipt: { verifiedAt: string } | null;
  }[];
};
export const getSplitExecution = (tripId: string, consignmentId: string) =>
  mobileApi.get<SplitExecution>(
    `/api/v1/trips/${tripId}/consignments/${consignmentId}/split-execution`,
  );
export async function queueSplitMeasurement(
  driverId: string,
  tripId: string,
  dropId: string,
  body: Record<string, unknown>,
  key = generateIdempotencyKey('split-unload'),
) {
  const sync = new SqliteSyncRepository();
  const queued = await sync.queueOperation({
    idempotencyKey: key,
    actionType: 'quantity',
    title: 'Split drop quantity',
    description:
      'Drop-scoped quantities with uploaded evidence; route is revalidated by the server.',
    maxRetries: 8,
    payload: {
      driverId,
      tripId,
      splitDropId: dropId,
      kind: 'split_unload' as const,
      body,
    },
  });
  if (!queued.success) throw Error(queued.error.message);
  const result = await sync.retryOperation(queued.data.operationId);
  if (!result.success) throw Error(result.error.message);
  return result.data;
}
