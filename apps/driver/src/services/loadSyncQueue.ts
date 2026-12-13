import type { ISyncRepository } from '@/src/repositories/interfaces/ISyncRepository';
import type { SyncSummary } from '@/src/models/sync';

export async function loadSyncQueue(
  repository: Pick<ISyncRepository, 'getQueuedOperations' | 'getSyncSummary'>,
) {
  const [queue, summary] = await Promise.all([
    repository.getQueuedOperations(),
    repository.getSyncSummary(),
  ]);
  if (!queue.success) throw new Error(queue.error.message);
  if (!summary.success) throw new Error(summary.error.message);
  return { queue: queue.data, summary: summary.data };
}

export function syncQueueStatus(summary: SyncSummary): string {
  if (summary.failedCount > 0 || summary.conflictCount > 0)
    return 'SYNC ATTN REQUIRED';
  if (summary.syncingCount > 0) return 'SYNC IN PROGRESS';
  if (summary.localCount > 0) return 'LOCAL QUEUED';
  if (summary.totalCount === 0) return 'NO QUEUED ACTIONS';
  if (summary.confirmedCount === summary.totalCount) return 'ALL SYNCED';
  return 'REVIEW QUEUE';
}
