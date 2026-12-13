import { requiresMutationReconciliation } from '@vt/api-contract/mutation-outcome';
import { documentBlockerMessage } from '@/src/services/documentBlockerMessage';
import type * as SQLite from 'expo-sqlite';
import AsyncStorage from '@/src/storage/compatible-storage';
import type {
  ISyncRepository,
  BatchReplayResult,
} from '../interfaces/ISyncRepository';
import type { Result, SyncStatus } from '@/src/models/common';
import type { SyncOperation, SyncSummary } from '@/src/models/sync';
import { createError, createSuccess } from '@/src/models/common';
import { ApiError, mobileApi } from '@/src/services/api/apiClient';

import { ACTIVE_DRIVER_KEY } from '@/src/services/api/sessionIdentity';
export { ACTIVE_DRIVER_KEY } from '@/src/services/api/sessionIdentity';

type ReplayPayload = {
  driverId: string;
  tripId: string;
  kind:
    | 'trip_start'
    | 'incident'
    | 'load_event'
    | 'location_ping'
    | 'arrival'
    | 'split_unload';
  splitDropId?: string;
  body: Record<string, unknown>;
  expectedTripVersion?: number;
};

type StoredRow = { operation_id: string; data: string };
const inFlightReplays = new Map<string, Promise<Result<SyncOperation>>>();
// Persisted provenance from the existing 4xx rejection path. Keep this value
// stable so older outbox rows can be distinguished from identity/link conflicts.
const SERVER_REJECTED_ACTION_REASON =
  'Server rejected this action; review the current trip state.';

function isValidLocationBody(body: Record<string, unknown>): boolean {
  if (!Array.isArray(body.events) || body.events.length === 0) return false;
  return body.events.every(
    (ev) =>
      ev &&
      typeof ev === 'object' &&
      typeof (ev as any).clientEventId === 'string' &&
      typeof (ev as any).capturedAt === 'string' &&
      typeof (ev as any).latitude === 'number' &&
      typeof (ev as any).longitude === 'number',
  );
}

function isReplayPayload(value: unknown): value is ReplayPayload {
  if (!value || typeof value !== 'object') return false;
  const payload = value as Partial<ReplayPayload>;
  const validKind =
    payload.kind === 'split_unload' ||
    payload.kind === 'arrival' ||
    payload.kind === 'trip_start' ||
    payload.kind === 'incident' ||
    payload.kind === 'load_event' ||
    payload.kind === 'location_ping';
  if (
    typeof payload.driverId !== 'string' ||
    typeof payload.tripId !== 'string' ||
    !validKind ||
    typeof payload.body !== 'object' ||
    payload.body === null
  ) {
    return false;
  }
  if (
    payload.kind === 'split_unload' &&
    (typeof payload.splitDropId !== 'string' ||
      !/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(
        payload.splitDropId,
      ))
  )
    return false;
  if (payload.kind === 'location_ping') {
    return isValidLocationBody(payload.body);
  }
  return true;
}

let queueWrites: Promise<unknown> = Promise.resolve();

export class SqliteSyncRepository implements ISyncRepository {
  private database: Promise<SQLite.SQLiteDatabase> | null = null;
  private replaying: Promise<Result<BatchReplayResult>> | null = null;

  private async db(): Promise<SQLite.SQLiteDatabase> {
    if (!this.database) {
      // Load only when the connected queue opens; the legacy Node test runner imports this module too.
      const SQLiteRuntime =
        require('expo-sqlite') as typeof import('expo-sqlite');
      this.database = SQLiteRuntime.openDatabaseAsync('vt_driver_outbox.db')
        .then(async (db) => {
          await db.execAsync(`PRAGMA journal_mode = WAL;
          CREATE TABLE IF NOT EXISTS sync_operations (
            operation_id TEXT PRIMARY KEY NOT NULL,
            idempotency_key TEXT NOT NULL UNIQUE,
            created_at TEXT NOT NULL,
            data TEXT NOT NULL
          );`);
          return db;
        })
        .catch((error) => {
          this.database = null;
          throw error;
        });
    }
    return this.database;
  }

  private async all(): Promise<SyncOperation[]> {
    const rows = await (
      await this.db()
    ).getAllAsync<StoredRow>(
      'SELECT operation_id, data FROM sync_operations ORDER BY created_at ASC, operation_id ASC',
    );
    return rows.map((row) => JSON.parse(row.data) as SyncOperation);
  }

  private async save(op: SyncOperation): Promise<void> {
    await (
      await this.db()
    ).runAsync(
      `UPDATE sync_operations SET data = ? WHERE operation_id = ?`,
      JSON.stringify(op),
      op.operationId,
    );
  }

  async getQueuedOperations(
    statusFilter?: SyncStatus,
  ): Promise<Result<SyncOperation[]>> {
    try {
      const generation = mobileApi.getSessionGeneration();
      const driverId = await AsyncStorage.getItem(ACTIVE_DRIVER_KEY);
      const rows =
        driverId && driverId === mobileApi.getVerifiedDriverId()
          ? (await this.all()).filter(
              (op) =>
                isReplayPayload(op.payload) && op.payload.driverId === driverId,
            )
          : [];
      mobileApi.assertSessionGeneration(generation);
      return createSuccess(
        statusFilter ? rows.filter((op) => op.status === statusFilter) : rows,
      );
    } catch (error) {
      return createError('SYNC_STORAGE_ERROR', String(error));
    }
  }

  async getSyncSummary(): Promise<Result<SyncSummary>> {
    const result = await this.getQueuedOperations();
    if (!result.success) return result;
    const rows = result.data;
    const confirmed = rows
      .filter((op) => op.confirmedAt)
      .sort((a, b) => b.confirmedAt!.localeCompare(a.confirmedAt!));
    return createSuccess({
      totalCount: rows.length,
      localCount: rows.filter(
        (op) => op.status === 'local' || op.status === 'pending',
      ).length,
      syncingCount: rows.filter((op) => op.status === 'syncing').length,
      failedCount: rows.filter((op) => op.status === 'failed').length,
      confirmedCount: rows.filter((op) => op.status === 'confirmed').length,
      conflictCount: rows.filter((op) => op.status === 'conflict').length,
      lastServerSyncAt: confirmed[0]?.confirmedAt,
    });
  }

  async queueOperation<T>(
    op: Omit<
      SyncOperation<T>,
      'operationId' | 'status' | 'retryCount' | 'createdAt' | 'isRetryable'
    > & {
      status?: SyncStatus;
      isRetryable?: boolean;
    },
  ): Promise<Result<SyncOperation<T>>> {
    const pending = queueWrites.then(() => this.persistOperation(op));
    queueWrites = pending.then(
      () => undefined,
      () => undefined,
    );
    return pending;
  }

  private async persistOperation<T>(
    op: Omit<
      SyncOperation<T>,
      'operationId' | 'status' | 'retryCount' | 'createdAt' | 'isRetryable'
    > & {
      status?: SyncStatus;
      isRetryable?: boolean;
    },
  ): Promise<Result<SyncOperation<T>>> {
    if (
      !isReplayPayload(op.payload) ||
      !(
        (op.actionType === 'milestone' &&
          (op.payload.kind === 'trip_start' ||
            op.payload.kind === 'arrival')) ||
        (op.actionType === 'incident' && op.payload.kind === 'incident') ||
        (op.actionType === 'quantity' &&
          (op.payload.kind === 'load_event' ||
            op.payload.kind === 'split_unload')) ||
        (op.actionType === 'location_telematics' &&
          op.payload.kind === 'location_ping')
      )
    ) {
      return createError(
        'UNSAFE_OFFLINE_ACTION',
        'This action requires an online response.',
      );
    }
    try {
      const driverId = await AsyncStorage.getItem(ACTIVE_DRIVER_KEY);
      if (
        !driverId ||
        driverId !== mobileApi.getVerifiedDriverId() ||
        driverId !== op.payload.driverId
      ) {
        return createError(
          'DRIVER_SESSION_REQUIRED',
          'Sign in as the assigned driver before saving an offline action.',
        );
      }
      const replayPayload = op.payload;
      if (replayPayload.kind === 'split_unload') {
        const canonical = (v: unknown): string =>
          Array.isArray(v)
            ? JSON.stringify(v.map(canonical))
            : v && typeof v === 'object'
              ? JSON.stringify(
                  Object.entries(v)
                    .filter(([, x]) => x !== undefined)
                    .sort(([a], [b]) => a.localeCompare(b))
                    .map(([k, x]) => [k, canonical(x)]),
                )
              : JSON.stringify(v);
        const revision = (body: Record<string, unknown>) =>
          (body.correction as { expectedRevision?: number } | undefined)
            ?.expectedRevision ?? null;
        const previous = (await this.all()).find(
          (item) =>
            isReplayPayload(item.payload) &&
            item.payload.kind === 'split_unload' &&
            item.payload.driverId === driverId &&
            item.payload.tripId === replayPayload.tripId &&
            item.payload.splitDropId === replayPayload.splitDropId &&
            revision(item.payload.body) === revision(replayPayload.body) &&
            !(
              item.status === 'conflict' &&
              !item.isRetryable &&
              item.idempotencyKey !== op.idempotencyKey &&
              !item.serverResult &&
              item.conflictReason === SERVER_REJECTED_ACTION_REASON
            ),
        );
        if (previous) {
          if (
            canonical((previous.payload as ReplayPayload).body) !==
            canonical(replayPayload.body)
          )
            return createError(
              'QUEUED_ACTION_MISMATCH',
              'A different measurement for this drop is already saved. Reconcile it in Sync before changing quantities.',
            );
          return createSuccess(previous as SyncOperation<T>);
        }
      }

      if (
        replayPayload.kind === 'trip_start' ||
        replayPayload.kind === 'load_event'
      ) {
        const existingAction = (await this.all()).find(
          (item) =>
            isReplayPayload(item.payload) &&
            item.payload.kind === replayPayload.kind &&
            item.payload.driverId === driverId &&
            item.payload.tripId === replayPayload.tripId &&
            // Keep the rejected audit row but let an explicit new-key quantity
            // attempt reach the server. Never replace uncertain, confirmed,
            // identity-conflicted or partially acknowledged operations.
            !(
              replayPayload.kind === 'load_event' &&
              item.status === 'conflict' &&
              !item.isRetryable &&
              item.idempotencyKey !== op.idempotencyKey &&
              !item.serverResult &&
              item.conflictReason === SERVER_REJECTED_ACTION_REASON
            ) &&
            (replayPayload.kind !== 'load_event' ||
              (item.payload.body.consignmentId ===
                replayPayload.body.consignmentId &&
                item.payload.body.kind === replayPayload.body.kind)),
        );
        if (existingAction && replayPayload.kind === 'load_event') {
          const canonical = (value: unknown): string => {
            if (Array.isArray(value))
              return JSON.stringify(value.map((v) => canonical(v)));
            if (value && typeof value === 'object')
              return JSON.stringify(
                Object.entries(value)
                  .filter(([, v]) => v !== undefined)
                  .sort(([a], [b]) => a.localeCompare(b))
                  .map(([k, v]) => [k, canonical(v)]),
              );
            return JSON.stringify(value);
          };
          if (
            canonical((existingAction.payload as ReplayPayload).body) !==
            canonical(replayPayload.body)
          )
            return createError(
              'QUEUED_ACTION_MISMATCH',
              'A different measurement or explanation is already saved on this device. Review the original action in Sync and refresh before making a correction.',
            );
        }
        if (existingAction)
          return createSuccess(existingAction as SyncOperation<T>);
      }
      const now = new Date().toISOString();
      const created: SyncOperation<T> = {
        ...op,
        operationId: `OP-${Date.now()}-${Math.random().toString(36).slice(2)}`,
        status: 'local',
        retryCount: 0,
        isRetryable: true,
        createdAt: now,
      };
      const db = await this.db();
      await db.runAsync(
        `INSERT OR IGNORE INTO sync_operations (operation_id,idempotency_key,created_at,data) VALUES (?,?,?,?)`,
        created.operationId,
        created.idempotencyKey,
        now,
        JSON.stringify(created),
      );
      const existing = await db.getFirstAsync<StoredRow>(
        'SELECT operation_id,data FROM sync_operations WHERE idempotency_key=?',
        op.idempotencyKey,
      );
      if (!existing) throw new Error('Queued action could not be read');
      return createSuccess(JSON.parse(existing.data) as SyncOperation<T>);
    } catch (error) {
      return createError('SYNC_STORAGE_ERROR', String(error));
    }
  }

  async retryOperation(operationId: string): Promise<Result<SyncOperation>> {
    const inFlight = inFlightReplays.get(operationId);
    if (inFlight) return inFlight;
    const replay = this.replayOne(operationId);
    inFlightReplays.set(operationId, replay);
    try {
      return await replay;
    } finally {
      inFlightReplays.delete(operationId);
    }
  }

  private async replayOne(operationId: string): Promise<Result<SyncOperation>> {
    const rows = await this.getQueuedOperations();
    if (!rows.success) return rows;
    const op = rows.data.find((row) => row.operationId === operationId);
    if (!op)
      return createError(
        'OP_NOT_FOUND',
        'Queued action was not found for this driver.',
      );
    if (op.status === 'confirmed') return createSuccess(op);
    if (
      op.status === 'conflict' ||
      !op.isRetryable ||
      op.retryCount >= op.maxRetries
    ) {
      return createError(
        'UNSAFE_REPLAY',
        'This action needs review before retrying.',
      );
    }
    if (!isReplayPayload(op.payload))
      return createError('INVALID_OPERATION', 'Queued payload is invalid.');
    const payload = op.payload;
    try {
      // A fresh server session confirms that another driver's queued work cannot replay.
      const dashboard = await mobileApi.get<{ driver?: { id?: string } }>(
        '/api/v1/driver/dashboard',
      );
      if (dashboard.driver?.id !== payload.driverId) {
        const conflict = {
          ...op,
          status: 'conflict' as const,
          isRetryable: false,
          conflictReason:
            'The signed-in driver differs from the driver who saved this action.',
        };
        await this.save(conflict);
        return createSuccess(conflict);
      }
      const syncing = {
        ...op,
        status: 'syncing' as const,
        retryCount: op.retryCount + 1,
        lastAttemptedAt: new Date().toISOString(),
      };
      await this.save(syncing);
      const path = `/api/v1/driver/trips/${payload.tripId}/${
        payload.kind === 'split_unload'
          ? `split-drops/${payload.splitDropId}/measurement`
          : payload.kind === 'arrival'
            ? 'arrival'
            : payload.kind === 'trip_start'
              ? 'start'
              : payload.kind === 'incident'
                ? 'incidents'
                : payload.kind === 'location_ping'
                  ? 'location/batch'
                  : 'load-events'
      }`;
      const result = await mobileApi.post<Record<string, unknown>>(
        path,
        payload.body,
        {
          idempotencyKey: op.idempotencyKey,
          expectedDriverId: payload.driverId,
        },
      );
      if (payload.kind === 'location_ping') {
        if (
          typeof result?.acceptedCount !== 'number' ||
          result.acceptedCount < 1
        ) {
          throw new Error('Server did not confirm location upload.');
        }
      } else if (
        payload.kind !== 'trip_start' &&
        typeof result?.id !== 'string'
      ) {
        throw new Error('Server did not return an action ID.');
      }
      if (payload.kind === 'incident') {
        const requested = Array.isArray(payload.body.evidenceIds)
          ? payload.body.evidenceIds
          : [];
        const linked = Array.isArray(result.evidence_ids)
          ? result.evidence_ids
          : [];
        if (
          requested.length !== linked.length ||
          requested.some((id) => !linked.includes(id))
        ) {
          const conflict = {
            ...syncing,
            status: 'conflict' as const,
            isRetryable: false,
            errorMessage:
              'Incident was received, but photo linkage was not confirmed. Check incident status before retrying.',
            serverResult: result,
          };
          await this.save(conflict);
          return createSuccess(conflict);
        }
      }
      const confirmed = {
        ...syncing,
        status: 'confirmed' as const,
        confirmedAt: new Date().toISOString(),
        errorMessage: undefined,
        errorCode: undefined,
        serverResult: result,
      };
      await this.save(confirmed);
      return createSuccess(confirmed);
    } catch (error) {
      if (
        error instanceof ApiError &&
        error.code === 'DRIVER_SESSION_CHANGED'
      ) {
        const retained = {
          ...op,
          status: 'failed' as const,
          isRetryable: true,
          errorCode: error.code,
          errorMessage:
            'Restore the original Driver session to retry this saved action with its original key.',
        };
        await this.save(retained);
        return createSuccess(retained);
      }
      const conflict =
        error instanceof ApiError &&
        error.status >= 400 &&
        error.status < 500 &&
        error.status !== 408 &&
        error.status !== 429 &&
        error.code !== 'REQUEST_IN_PROGRESS';
      const failed: SyncOperation = {
        ...op,
        status: conflict ? 'conflict' : 'failed',
        isRetryable: !conflict && op.retryCount + 1 < op.maxRetries,
        retryCount: op.retryCount + 1,
        lastAttemptedAt: new Date().toISOString(),
        errorCode: error instanceof ApiError ? error.code : undefined,
        errorMessage:
          error instanceof ApiError
            ? documentBlockerMessage(error.code, error.message)
            : error instanceof Error
              ? error.message
              : String(error),
        conflictReason: conflict
          ? requiresMutationReconciliation(error)
            ? 'The original action may already have committed. Keep its key and reconcile the saved trip before another attempt.'
            : SERVER_REJECTED_ACTION_REASON
          : undefined,
      };
      await this.save(failed);
      return createSuccess(failed);
    }
  }

  async batchReplayRetryable(): Promise<Result<BatchReplayResult>> {
    if (this.replaying) return this.replaying;
    this.replaying = this.replayBatch();
    try {
      return await this.replaying;
    } finally {
      this.replaying = null;
    }
  }

  private async replayBatch(): Promise<Result<BatchReplayResult>> {
    const rows = await this.getQueuedOperations();
    if (!rows.success) return rows;
    const summary: BatchReplayResult = {
      attempted: 0,
      succeeded: 0,
      failed: 0,
      conflictsSkipped: 0,
    };
    for (const op of rows.data) {
      if (op.status === 'conflict') {
        summary.conflictsSkipped++;
        continue;
      }
      if (
        !['local', 'failed', 'syncing'].includes(op.status) ||
        !op.isRetryable
      )
        continue;
      summary.attempted++;
      const result = await this.retryOperation(op.operationId);
      if (result.success && result.data.status === 'confirmed')
        summary.succeeded++;
      else summary.failed++;
      // Preserve per-trip order. A later action cannot overtake an unconfirmed one.
      if (!result.success || result.data.status !== 'confirmed') break;
    }
    return createSuccess(summary);
  }

  async discardOperation(operationId: string): Promise<Result<void>> {
    const rows = await this.getQueuedOperations();
    if (!rows.success) return rows;
    if (!rows.data.some((op) => op.operationId === operationId))
      return createError('OP_NOT_FOUND', 'Action not found.');
    await (
      await this.db()
    ).runAsync('DELETE FROM sync_operations WHERE operation_id=?', operationId);
    return createSuccess(undefined);
  }

  async clearCompletedOperations(): Promise<Result<void>> {
    const rows = await this.getQueuedOperations();
    if (!rows.success) return rows;
    for (const op of rows.data.filter((row) => row.status === 'confirmed')) {
      await (
        await this.db()
      ).runAsync(
        'DELETE FROM sync_operations WHERE operation_id=?',
        op.operationId,
      );
    }
    return createSuccess(undefined);
  }
}
