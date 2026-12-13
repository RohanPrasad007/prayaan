import AsyncStorage from '@react-native-async-storage/async-storage';
import { mobileApi } from '@/src/services/api/apiClient';
import * as SQLite from 'expo-sqlite';
import {
  ACTIVE_DRIVER_KEY,
  SqliteSyncRepository,
} from './SqliteSyncRepository';

const mockRecords = new Map<
  string,
  {
    operation_id: string;
    idempotency_key: string;
    created_at: string;
    data: string;
  }
>();
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('expo-sqlite', () => ({
  openDatabaseAsync: jest.fn(async () => ({
    execAsync: jest.fn(async () => {}),
    getAllAsync: jest.fn(async () =>
      [...mockRecords.values()].sort((a, b) =>
        a.created_at.localeCompare(b.created_at),
      ),
    ),
    getFirstAsync: jest.fn(
      async (_query: string, key: string) =>
        [...mockRecords.values()].find((row) => row.idempotency_key === key) ||
        null,
    ),
    runAsync: jest.fn(async (query: string, ...args: string[]) => {
      if (query.includes('INSERT OR IGNORE')) {
        const [operation_id, idempotency_key, created_at, data] = args;
        if (
          ![...mockRecords.values()].some(
            (row) => row.idempotency_key === idempotency_key,
          )
        ) {
          mockRecords.set(operation_id, {
            operation_id,
            idempotency_key,
            created_at,
            data,
          });
        }
      } else if (query.includes('UPDATE')) {
        const row = mockRecords.get(args[1]);
        if (row) mockRecords.set(args[1], { ...row, data: args[0] });
      } else if (query.includes('DELETE')) mockRecords.delete(args[0]);
    }),
  })),
}));
jest.mock('@/src/services/api/apiClient', () => ({
  mobileApi: {
    get: jest.fn(),
    post: jest.fn(),
    getSessionGeneration: () => 0,
    assertSessionGeneration: () => {},
    getVerifiedDriverId: jest.fn(() => 'driver-a'),
  },
  ApiError: Error,
}));

const api = mobileApi as unknown as { get: jest.Mock; post: jest.Mock };
const payload = {
  driverId: 'driver-a',
  tripId: 'trip-1',
  kind: 'trip_start' as const,
  body: {},
};
const action = {
  idempotencyKey: 'stable-key-1',
  actionType: 'milestone' as const,
  title: 'Start trip',
  description: 'Start queued',
  maxRetries: 8,
  payload,
};

it.each(['IDEMPOTENCY_ACCESS_CHANGED', 'REQUEST_RECONCILIATION_REQUIRED'])(
  'retains the original quantity key for uncertain %s rather than treating it as a rejected write',
  async (code) => {
    const repo = new SqliteSyncRepository();
    const request = {
      ...action,
      actionType: 'quantity' as const,
      payload: {
        ...payload,
        kind: 'load_event' as const,
        body: {
          consignmentId: 'cargo',
          kind: 'LOAD',
          actualWeightKg: 100,
          actualPackageCount: 5,
          evidenceId: 'photo',
          items: [{ orderItemId: 'line', actualQuantity: 1 }],
        },
      },
    };
    api.get.mockResolvedValue({ driver: { id: 'driver-a' } });
    api.post.mockRejectedValueOnce(
      Object.assign(new Error('Reconcile original action'), {
        status: 409,
        code,
      }),
    );
    const saved = await repo.queueOperation(request);
    if (!saved.success) throw Error('Not queued');
    const failed = await repo.retryOperation(saved.data.operationId);
    expect(failed.success && failed.data.status).toBe('conflict');
    const retry = await repo.queueOperation({
      ...request,
      idempotencyKey: 'must-not-create-new-effect',
    });
    expect(retry.success && retry.data.idempotencyKey).toBe(
      request.idempotencyKey,
    );
    expect(mockRecords.size).toBe(1);
  },
);

it('retries an in-progress response with its original key after completion becomes available', async () => {
  const repo = new SqliteSyncRepository();
  api.get.mockResolvedValue({ driver: { id: 'driver-a' } });
  api.post
    .mockRejectedValueOnce(
      Object.assign(new Error('Still running'), {
        status: 409,
        code: 'REQUEST_IN_PROGRESS',
      }),
    )
    .mockResolvedValueOnce({ id: 'finished' });
  const saved = await repo.queueOperation(action);
  if (!saved.success) throw Error('Not queued');
  const pending = await repo.retryOperation(saved.data.operationId);
  expect(pending.success && pending.data.isRetryable).toBe(true);
  await repo.retryOperation(saved.data.operationId);
  expect(api.post.mock.calls.map((call) => call[2].idempotencyKey)).toEqual([
    action.idempotencyKey,
    action.idempotencyKey,
  ]);
});

it('hides retained rows and rejects new writes until the original owner is verified again', async () => {
  const repository = new SqliteSyncRepository();
  await repository.queueOperation(action);
  const original = [...mockRecords.values()].map((row) => ({ ...row }));
  jest.mocked(mobileApi.getVerifiedDriverId).mockReturnValue(null);
  expect(await repository.getQueuedOperations()).toEqual({
    success: true,
    data: [],
  });
  expect(
    await repository.queueOperation({
      ...action,
      idempotencyKey: 'unverified',
    }),
  ).toMatchObject({
    success: false,
    error: { code: 'DRIVER_SESSION_REQUIRED' },
  });
  expect([...mockRecords.values()]).toEqual(original);
  jest.mocked(mobileApi.getVerifiedDriverId).mockReturnValue('driver-a');
  const recovered = await repository.getQueuedOperations();
  expect(recovered.success && recovered.data).toHaveLength(1);
  expect([...mockRecords.values()]).toEqual(original);
  expect(api.post).not.toHaveBeenCalled();
});

beforeEach(async () => {
  mockRecords.clear();
  jest.clearAllMocks();
  jest.mocked(mobileApi.getVerifiedDriverId).mockReturnValue('driver-a');
  await AsyncStorage.clear();
  await AsyncStorage.setItem(ACTIVE_DRIVER_KEY, 'driver-a');
});

it('restores the original namespace partition over the unchanged outbox without rewriting queued keys', async () => {
  const original = new SqliteSyncRepository();
  const saved = await original.queueOperation(action);
  expect(saved.success).toBe(true);
  const before = [...mockRecords.values()].map((row) => ({ ...row }));
  await AsyncStorage.removeItem(ACTIVE_DRIVER_KEY);
  await AsyncStorage.setItem('@vt:active_driver_id', 'driver-a');
  const upgraded = new SqliteSyncRepository();
  const queued = await upgraded.getQueuedOperations();
  expect(queued.success && queued.data).toHaveLength(1);
  expect(SQLite.openDatabaseAsync).toHaveBeenLastCalledWith(
    'vt_driver_outbox.db',
  );
  expect([...mockRecords.values()]).toEqual(before);
  expect(await AsyncStorage.getItem(ACTIVE_DRIVER_KEY)).toBe('driver-a');
  await AsyncStorage.setItem(ACTIVE_DRIVER_KEY, 'driver-b');
  const other = await upgraded.getQueuedOperations();
  expect(other.success && other.data).toHaveLength(0);
  expect([...mockRecords.values()]).toEqual(before);
  expect(api.post).not.toHaveBeenCalled();
});

it('persists a queued action across repository instances and confirms only after server response', async () => {
  const first = new SqliteSyncRepository();
  const saved = await first.queueOperation(action);
  expect(saved.success ? '' : saved.error.message).toBe('');
  const duplicate = await first.queueOperation(action);
  expect(duplicate.success && saved.success && duplicate.data.operationId).toBe(
    saved.success && saved.data.operationId,
  );
  const restarted = new SqliteSyncRepository();
  const pending = await restarted.getQueuedOperations();
  expect(pending.success && pending.data[0].status).toBe('local');
  api.get.mockResolvedValue({ driver: { id: 'driver-a' } });
  api.post.mockResolvedValue({ id: 'trip-1' });
  const replay = await restarted.batchReplayRetryable();
  expect(replay.success && replay.data.succeeded).toBe(1);
  expect(api.post).toHaveBeenCalledWith(
    '/api/v1/driver/trips/trip-1/start',
    {},
    { idempotencyKey: 'stable-key-1', expectedDriverId: 'driver-a' },
  );
  const confirmed = await first.getQueuedOperations();
  expect(confirmed.success && confirmed.data[0].status).toBe('confirmed');
});

it('keeps a server-rejected action visible as a conflict and blocks another driver', async () => {
  const repository = new SqliteSyncRepository();
  const saved = await repository.queueOperation(action);
  expect(saved).toMatchObject({ success: true });
  api.get.mockResolvedValue({ driver: { id: 'driver-a' } });
  api.post.mockRejectedValue(
    Object.assign(new Error('Trip already closed'), { status: 409 }),
  );
  const replay = await repository.batchReplayRetryable();
  expect(replay.success && replay.data.failed).toBe(1);
  const conflicted = await repository.getQueuedOperations();
  expect(conflicted.success && conflicted.data[0].status).toBe('conflict');
  await AsyncStorage.setItem(ACTIVE_DRIVER_KEY, 'driver-b');
  const otherDriver = await repository.getQueuedOperations();
  expect(otherDriver.success && otherDriver.data).toHaveLength(0);
});

it('refuses to queue online-only OTP actions', async () => {
  const result = await new SqliteSyncRepository().queueOperation({
    ...action,
    actionType: 'delivery_otp',
  });
  expect(result.success).toBe(false);
  expect(mockRecords.size).toBe(0);
});

it('retains the original owner and retry key when the account switches before POST', async () => {
  const repository = new SqliteSyncRepository();
  await repository.queueOperation(action);
  api.get.mockResolvedValue({ driver: { id: 'driver-a' } });
  api.post.mockRejectedValue(
    Object.assign(new Error('Driver changed'), {
      status: 409,
      code: 'DRIVER_SESSION_CHANGED',
    }),
  );
  await repository.batchReplayRetryable();
  const queued = await repository.getQueuedOperations();
  expect(queued.success && queued.data[0]).toMatchObject({
    status: 'failed',
    isRetryable: true,
    idempotencyKey: 'stable-key-1',
    payload: { driverId: 'driver-a' },
  });
});

it('rejects a mismatched action type and replay payload', async () => {
  const result = await new SqliteSyncRepository().queueOperation({
    ...action,
    actionType: 'incident',
  });
  expect(result.success).toBe(false);
  if (!result.success) expect(result.error.code).toBe('UNSAFE_OFFLINE_ACTION');
  expect(mockRecords.size).toBe(0);
});

it('replays a load event with its already uploaded evidence before confirming', async () => {
  const repository = new SqliteSyncRepository();
  const body = {
    consignmentId: 'consignment-1',
    kind: 'LOAD',
    actualWeightKg: 100,
    actualPackageCount: 5,
    evidenceId: 'server-evidence-1',
  };
  const saved = await repository.queueOperation({
    ...action,
    idempotencyKey: 'stable-load-key',
    actionType: 'quantity',
    payload: { ...payload, kind: 'load_event', body },
  });
  expect(saved).toMatchObject({ success: true });
  api.get.mockResolvedValue({ driver: { id: 'driver-a' } });
  api.post.mockResolvedValue({ id: 'load-1' });
  const replay = await repository.batchReplayRetryable();
  expect(replay.success && replay.data.succeeded).toBe(1);
  expect(api.post).toHaveBeenCalledWith(
    '/api/v1/driver/trips/trip-1/load-events',
    body,
    { idempotencyKey: 'stable-load-key', expectedDriverId: 'driver-a' },
  );
});

it('keeps a photo-backed incident in conflict when the server omits its link', async () => {
  const repository = new SqliteSyncRepository();
  const body = {
    category: 'breakdown',
    description: 'Engine stopped',
    evidenceIds: ['photo-1'],
  };
  const saved = await repository.queueOperation({
    ...action,
    idempotencyKey: 'incident-photo-key',
    actionType: 'incident',
    payload: { ...payload, kind: 'incident', body },
  });
  expect(saved.success).toBe(true);
  api.get.mockResolvedValue({ driver: { id: 'driver-a' } });
  api.post.mockResolvedValue({ id: 'incident-1' });
  const replay = await repository.batchReplayRetryable();
  expect(replay.success && replay.data.failed).toBe(1);
  const rows = await repository.getQueuedOperations();
  expect(rows.success && rows.data[0].status).toBe('conflict');
  expect(rows.success && rows.data[0].errorMessage).toContain(
    'photo linkage was not confirmed',
  );
  expect(api.post).toHaveBeenCalledWith(
    '/api/v1/driver/trips/trip-1/incidents',
    body,
    { idempotencyKey: 'incident-photo-key', expectedDriverId: 'driver-a' },
  );
});

it('persists location before first attempt, survives lost response + restart, and replays same clientEventId & capturedAt to confirmed', async () => {
  const capturedAt = '2026-12-06T03:00:00.000Z';
  const clientEventId = 'loc-evt-1111-2222-3333-444444444444';
  const locationBody = {
    events: [
      {
        clientEventId,
        latitude: 20.2961,
        longitude: 85.8245,
        accuracyM: 8.5,
        capturedAt,
      },
    ],
  };

  const firstInstance = new SqliteSyncRepository();
  const saved = await firstInstance.queueOperation({
    idempotencyKey: clientEventId,
    actionType: 'location_telematics',
    title: 'Location update',
    description: 'GPS ping saved on device',
    maxRetries: 8,
    payload: {
      driverId: 'driver-a',
      tripId: 'trip-1',
      kind: 'location_ping',
      body: locationBody,
    },
  });
  expect(saved.success).toBe(true);

  // First attempt: API commits ping, but client loses response (network timeout)
  api.get.mockResolvedValue({ driver: { id: 'driver-a' } });
  api.post.mockRejectedValueOnce(new Error('Network request failed'));
  const firstAttempt = await firstInstance.retryOperation(
    saved.success ? saved.data.operationId : '',
  );
  expect(firstAttempt.success && firstAttempt.data.status).toBe('failed');
  expect(firstAttempt.success && firstAttempt.data.isRetryable).toBe(true);

  // Simulated app restart + reconnect: new repository instance replays original event
  const restarted = new SqliteSyncRepository();
  const pending = await restarted.getQueuedOperations();
  expect(pending.success && pending.data).toHaveLength(1);
  expect(pending.success && pending.data[0].status).toBe('failed');

  api.post.mockResolvedValueOnce({
    acceptedCount: 1,
    insertedCount: 0,
    replayedCount: 1,
  });
  const replay = await restarted.batchReplayRetryable();
  expect(replay.success && replay.data.succeeded).toBe(1);
  expect(api.post).toHaveBeenLastCalledWith(
    '/api/v1/driver/trips/trip-1/location/batch',
    locationBody,
    { idempotencyKey: clientEventId, expectedDriverId: 'driver-a' },
  );

  const confirmed = await restarted.getQueuedOperations();
  expect(confirmed.success && confirmed.data[0].status).toBe('confirmed');
  expect(confirmed.success && confirmed.data[0].serverResult).toMatchObject({
    acceptedCount: 1,
    replayedCount: 1,
  });
});

it('marks terminal location rejection as conflict and blocks replay under a different driver login', async () => {
  const repository = new SqliteSyncRepository();
  const saved = await repository.queueOperation({
    idempotencyKey: 'loc-evt-stale',
    actionType: 'location_telematics',
    title: 'Location update',
    description: 'Stale GPS ping',
    maxRetries: 8,
    payload: {
      driverId: 'driver-a',
      tripId: 'trip-1',
      kind: 'location_ping',
      body: {
        events: [
          {
            clientEventId: 'loc-evt-stale',
            latitude: 20.2961,
            longitude: 85.8245,
            accuracyM: 10,
            capturedAt: '2026-12-01T00:00:00.000Z',
          },
        ],
      },
    },
  });
  expect(saved.success).toBe(true);

  api.get.mockResolvedValue({ driver: { id: 'driver-a' } });
  api.post.mockRejectedValueOnce(
    Object.assign(
      new Error('Location must be captured within the last 24 hours'),
      {
        status: 400,
      },
    ),
  );

  const replay = await repository.batchReplayRetryable();
  expect(replay.success && replay.data.failed).toBe(1);
  const conflicted = await repository.getQueuedOperations();
  expect(conflicted.success && conflicted.data[0].status).toBe('conflict');
  expect(conflicted.success && conflicted.data[0].isRetryable).toBe(false);

  // Switching to a different driver hides/blocks driver-a's queued location ping
  await AsyncStorage.setItem(ACTIVE_DRIVER_KEY, 'driver-b');
  const otherDriverQueue = await repository.getQueuedOperations();
  expect(otherDriverQueue.success && otherDriverQueue.data).toHaveLength(0);
});

it('replays physical arrival with a stable event body without issuing OTP or starting a trip', async () => {
  const repository = new SqliteSyncRepository();
  const body = {
    clientEventId: '12345678-1234-4234-8234-123456789abc',
    capturedAt: new Date().toISOString(),
    consignmentId: 'cargo-1',
  };
  api.post.mockResolvedValue({
    id: 'arrival-1',
    recordedAt: new Date().toISOString(),
  });
  const saved = await repository.queueOperation({
    ...action,
    idempotencyKey: body.clientEventId,
    payload: { ...payload, kind: 'arrival', body },
  });
  expect(saved.success).toBe(true);
  if (!saved.success) return;
  const replay = await repository.retryOperation(saved.data.operationId);
  expect(replay.success && replay.data.status).toBe('confirmed');
  expect(api.post).toHaveBeenCalledWith(
    '/api/v1/driver/trips/trip-1/arrival',
    body,
    { idempotencyKey: body.clientEventId, expectedDriverId: 'driver-a' },
  );
  expect(api.post).toHaveBeenCalledTimes(1);
  await AsyncStorage.setItem(ACTIVE_DRIVER_KEY, 'driver-b');
  const wrongDriver = await repository.retryOperation(saved.data.operationId);
  expect(wrongDriver.success).toBe(false);
});

it('preserves the full load body and original key after a lost response and repository restart', async () => {
  const body = {
    consignmentId: 'cargo',
    kind: 'LOAD',
    actualWeightKg: 100,
    actualPackageCount: 5,
    evidenceId: 'photo',
    items: [{ orderItemId: 'line', actualQuantity: 0 }],
    varianceNote: 'Seals checked',
  };
  const request = {
    ...action,
    actionType: 'quantity' as const,
    idempotencyKey: 'original-item-key',
    payload: { ...payload, kind: 'load_event' as const, body },
  };
  const repo = new SqliteSyncRepository();
  const saved = await repo.queueOperation(request);
  expect(saved.success).toBe(true);
  api.get.mockResolvedValue({ driver: { id: 'driver-a' } });
  api.post
    .mockRejectedValueOnce(new TypeError('Lost response'))
    .mockResolvedValue({ id: 'load' });
  if (!saved.success) throw new Error('Queue failed');
  await repo.retryOperation(saved.data.operationId);
  const restarted = new SqliteSyncRepository();
  const retry = await restarted.queueOperation({
    ...request,
    idempotencyKey: 'must-not-replace-original',
  });
  expect(retry.success && retry.data.idempotencyKey).toBe('original-item-key');
  expect(retry.success && retry.data.payload).toEqual(request.payload);
  await restarted.batchReplayRetryable();
  expect(api.post).toHaveBeenCalledTimes(2);
  for (const call of api.post.mock.calls)
    expect(call).toEqual([
      '/api/v1/driver/trips/trip-1/load-events',
      body,
      { idempotencyKey: 'original-item-key', expectedDriverId: 'driver-a' },
    ]);
});
it.each(['items', 'varianceNote', 'grossWeightKg'])(
  'refuses to silently replace queued %s',
  async (field) => {
    const body = {
      consignmentId: 'cargo',
      kind: 'LOAD',
      actualWeightKg: 100,
      actualPackageCount: 5,
      evidenceId: 'photo',
      items: [{ orderItemId: 'line', actualQuantity: 1 }],
      varianceNote: 'Original note',
      grossWeightKg: 110,
      tareWeightKg: 10,
    };
    const request = {
      ...action,
      actionType: 'quantity' as const,
      idempotencyKey: 'first-key',
      payload: { ...payload, kind: 'load_event' as const, body },
    };
    const repo = new SqliteSyncRepository();
    await repo.queueOperation(request);
    const changed = {
      ...body,
      ...(field === 'items'
        ? { items: [{ orderItemId: 'line', actualQuantity: 0 }] }
        : field === 'varianceNote'
          ? { varianceNote: 'Edited note' }
          : { grossWeightKg: 120, tareWeightKg: 20 }),
    };
    expect(
      await repo.queueOperation({
        ...request,
        idempotencyKey: 'another-key',
        payload: { ...request.payload, body: changed },
      }),
    ).toMatchObject({
      success: false,
      error: { code: 'QUEUED_ACTION_MISMATCH' },
    });
    const operations = await repo.getQueuedOperations();
    expect(operations.success && operations.data).toHaveLength(1);
    expect(operations.success && operations.data[0].payload).toEqual(
      request.payload,
    );
  },
);

it('serializes concurrent duplicate load writes across repository instances', async () => {
  const body = {
    consignmentId: 'cargo',
    kind: 'LOAD',
    actualWeightKg: 100,
    actualPackageCount: 5,
    evidenceId: 'photo',
    items: [{ orderItemId: 'line', actualQuantity: 1 }],
  };
  const request = {
    ...action,
    actionType: 'quantity' as const,
    payload: { ...payload, kind: 'load_event' as const, body },
  };
  const [first, second] = await Promise.all([
    new SqliteSyncRepository().queueOperation({
      ...request,
      idempotencyKey: 'one',
    }),
    new SqliteSyncRepository().queueOperation({
      ...request,
      idempotencyKey: 'two',
    }),
  ]);
  expect(first.success && first.data.operationId).toBe(
    second.success && second.data.operationId,
  );
  expect(mockRecords.size).toBe(1);
});

it('queues split measurements per allocation, preserving the original key and refusing a different uncertain body', async () => {
  const repo = new SqliteSyncRepository(),
    dropA = '00000000-0000-4000-8000-000000000001',
    dropB = '00000000-0000-4000-8000-000000000002';
  const entry = {
    ...action,
    actionType: 'quantity' as const,
    idempotencyKey: 'split-a',
    payload: {
      driverId: 'driver-a',
      tripId: 'split-trip',
      kind: 'split_unload' as const,
      splitDropId: dropA,
      body: {
        expectedTripVersion: 7,
        weightKg: '40.000',
        packageCount: 4,
        items: [{ orderItemId: 'line-a', quantity: '40.0000' }],
        evidenceId: 'photo-a',
      },
    },
  };
  const saved = await repo.queueOperation(entry);
  expect(saved.success).toBe(true);
  const duplicate = await repo.queueOperation({
    ...entry,
    idempotencyKey: 'another-attempt',
  });
  expect(duplicate).toEqual(saved);
  const changed = await repo.queueOperation({
    ...entry,
    idempotencyKey: 'changed',
    payload: {
      ...entry.payload,
      body: { ...entry.payload.body, weightKg: '39.000' },
    },
  });
  expect(changed.success).toBe(false);
  expect(
    (
      await repo.queueOperation({
        ...entry,
        idempotencyKey: 'split-b',
        payload: { ...entry.payload, splitDropId: dropB },
      })
    ).success,
  ).toBe(true);
  api.get.mockResolvedValue({ driver: { id: 'driver-a' } });
  api.post.mockResolvedValue({ id: 'measurement-a' });
  if (!saved.success) throw Error('not queued');
  expect((await repo.retryOperation(saved.data.operationId)).success).toBe(
    true,
  );
  expect(api.post).toHaveBeenCalledWith(
    `/api/v1/driver/trips/split-trip/split-drops/${dropA}/measurement`,
    entry.payload.body,
    expect.objectContaining({ idempotencyKey: 'split-a' }),
  );
});
