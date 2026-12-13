/**
 * Offline Sync and Durable Operation Queue Models (Version 5.4 - D21)
 * Standardizes in-cab queued actions, idempotency keys, conflict states,
 * and gateway synchronization metrics.
 */
import type { SyncStatus } from './common';

export type SyncActionType =
  | 'milestone'
  | 'quantity'
  | 'evidence'
  | 'incident'
  | 'delivery_otp'
  | 'location_telematics'
  | 'support_inquiry';

export interface SyncOperation<T = unknown> {
  operationId: string;
  idempotencyKey: string;
  actionType: SyncActionType;
  title: string;
  description: string;
  payload: T;
  status: SyncStatus;
  isRetryable: boolean;
  retryCount: number;
  maxRetries: number;
  conflictReason?: string;
  errorMessage?: string;
  errorCode?: string;
  createdAt: string;
  lastAttemptedAt?: string;
  confirmedAt?: string;
  serverResult?: Record<string, unknown>;
}

export interface SyncSummary {
  totalCount: number;
  localCount: number;
  syncingCount: number;
  failedCount: number;
  confirmedCount: number;
  conflictCount: number;
  lastServerSyncAt?: string;
}
