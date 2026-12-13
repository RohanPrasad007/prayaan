import type { Result, SyncStatus } from "@/src/models/common";
import type { SyncOperation, SyncSummary } from "@/src/models/sync";

export interface BatchReplayResult {
  attempted: number;
  succeeded: number;
  failed: number;
  conflictsSkipped: number;
}

export interface ISyncRepository {
  getQueuedOperations(
    statusFilter?: SyncStatus,
  ): Promise<Result<SyncOperation[]>>;
  getSyncSummary(): Promise<Result<SyncSummary>>;
  queueOperation<T>(
    op: Omit<
      SyncOperation<T>,
      "operationId" | "status" | "retryCount" | "createdAt" | "isRetryable"
    > & {
      status?: SyncStatus;
      isRetryable?: boolean;
    },
  ): Promise<Result<SyncOperation<T>>>;
  retryOperation(operationId: string): Promise<Result<SyncOperation>>;
  batchReplayRetryable(): Promise<Result<BatchReplayResult>>;
  discardOperation(operationId: string): Promise<Result<void>>;
  clearCompletedOperations(): Promise<Result<void>>;
}
