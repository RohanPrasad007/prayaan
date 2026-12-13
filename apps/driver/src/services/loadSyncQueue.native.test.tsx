import { createError, createSuccess } from '@/src/models/common';
import type { SyncSummary } from '@/src/models/sync';
import { loadSyncQueue, syncQueueStatus } from './loadSyncQueue';

const summary: SyncSummary = {
  totalCount: 0,
  localCount: 0,
  syncingCount: 0,
  failedCount: 0,
  confirmedCount: 0,
  conflictCount: 0,
};
const repository = {
  getQueuedOperations: jest.fn(),
  getSyncSummary: jest.fn(),
};

beforeEach(() => {
  jest.resetAllMocks();
  repository.getQueuedOperations.mockResolvedValue(createSuccess([]));
  repository.getSyncSummary.mockResolvedValue(createSuccess(summary));
});

it('returns a confirmed queue and summary together', async () => {
  expect(await loadSyncQueue(repository)).toEqual({ queue: [], summary });
});

it.each(['getQueuedOperations', 'getSyncSummary'] as const)(
  'surfaces a %s failure rather than an empty queue',
  async (method) => {
    repository[method].mockResolvedValue(
      createError('STORAGE', 'Queue unavailable'),
    );
    await expect(loadSyncQueue(repository)).rejects.toThrow(
      'Queue unavailable',
    );
  },
);

it('distinguishes no queued actions, conflicts, and in-progress replay', () => {
  expect(syncQueueStatus(summary)).toBe('NO QUEUED ACTIONS');
  expect(syncQueueStatus({ ...summary, totalCount: 1, conflictCount: 1 })).toBe(
    'SYNC ATTN REQUIRED',
  );
  expect(syncQueueStatus({ ...summary, totalCount: 1, syncingCount: 1 })).toBe(
    'SYNC IN PROGRESS',
  );
  expect(
    syncQueueStatus({ ...summary, totalCount: 1, confirmedCount: 1 }),
  ).toBe('ALL SYNCED');
  expect(syncQueueStatus({ ...summary, totalCount: 1 })).toBe('REVIEW QUEUE');
});
