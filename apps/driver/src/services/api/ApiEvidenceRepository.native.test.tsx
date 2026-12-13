import { Blob as NodeBlob } from 'node:buffer';
import { ApiEvidenceRepository } from './ApiEvidenceRepository';
import { mobileApi, ApiError, generateIdempotencyKey } from './apiClient';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  ACTIVE_DRIVER_KEY,
  SqliteSyncRepository,
} from '@/src/repositories/local/SqliteSyncRepository';

const mockSyncRecords = new Map<
  string,
  {
    operation_id: string;
    idempotency_key: string;
    created_at: string;
    data: string;
  }
>();
jest.mock('expo-sqlite', () => ({
  openDatabaseAsync: jest.fn(async () => ({
    execAsync: jest.fn(async () => {}),
    getAllAsync: jest.fn(async () =>
      [...mockSyncRecords.values()].sort((a, b) =>
        a.created_at.localeCompare(b.created_at),
      ),
    ),
    getFirstAsync: jest.fn(
      async (_sql: string, key: string) =>
        [...mockSyncRecords.values()].find((r) => r.idempotency_key === key) ??
        null,
    ),
    runAsync: jest.fn(async (sql: string, ...args: string[]) => {
      if (sql.includes('INSERT OR IGNORE')) {
        const [operation_id, idempotency_key, created_at, data] = args;
        if (
          ![...mockSyncRecords.values()].some(
            (r) => r.idempotency_key === idempotency_key,
          )
        )
          mockSyncRecords.set(operation_id, {
            operation_id,
            idempotency_key,
            created_at,
            data,
          });
      } else if (sql.includes('UPDATE')) {
        const row = mockSyncRecords.get(args[1]);
        if (row) mockSyncRecords.set(args[1], { ...row, data: args[0] });
      } else if (sql.includes('DELETE')) mockSyncRecords.delete(args[0]);
    }),
  })),
}));

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('./apiClient', () => ({
  mobileApi: {
    post: jest.fn(),
    get: jest.fn(),
    getSessionGeneration: () => 0,
    assertSessionGeneration: () => {},
    getVerifiedDriverId: () => 'driver-a',
  },
  generateIdempotencyKey: jest.fn(() => 'evidence-test-key'),
  ApiError: class extends Error {
    status: number;
    code: string;
    constructor(status: number, code: string, message: string) {
      super(message);
      this.status = status;
      this.code = code;
    }
  },
}));

const api = mobileApi as unknown as { post: jest.Mock };

const originalFetch = globalThis.fetch;
const fetchMock = jest.fn();

async function queuedQuantityFixture() {
  await AsyncStorage.setItem(ACTIVE_DRIVER_KEY, 'driver-a');
  (mobileApi.get as jest.Mock).mockImplementation(async (path: string) =>
    path === '/api/v1/driver/dashboard' ? { driver: { id: 'driver-a' } } : [],
  );
  let key = 0;
  (generateIdempotencyKey as jest.Mock).mockImplementation(
    () => `quantity-attempt-${++key}`,
  );
  return {
    tripId: 'trip-retry',
    itemId: 'cargo-retry',
    consignmentId: 'cargo-retry',
    stage: 'pickup' as const,
    measuredQuantity: 100,
    unit: 'KG',
    packageCount: 2,
    evidenceId: 'server-confirmed-photo',
    capturedAt: '2026-12-11T00:00:00Z',
  };
}

beforeEach(async () => {
  await AsyncStorage.clear();
  mockSyncRecords.clear();
  api.post.mockReset();
  (mobileApi.get as jest.Mock).mockReset().mockResolvedValue([]);
  (generateIdempotencyKey as jest.Mock)
    .mockReset()
    .mockReturnValue('evidence-test-key');
  fetchMock.mockReset();
  globalThis.fetch = fetchMock;
});

afterEach(() => {
  globalThis.fetch = originalFetch;
});

it('preserves the rejected audit row but sends a fresh deliberate quantity request after a 409', async () => {
  const record = await queuedQuantityFixture(),
    repo = new ApiEvidenceRepository();
  api.post
    .mockRejectedValueOnce(
      new ApiError(
        409,
        'LOAD_REVIEW_REQUIRED',
        'Resolve the load review first',
      ),
    )
    .mockResolvedValueOnce({ id: 'accepted-load', status: 'CONFIRMED' });
  const first = await repo.recordQuantity(record);
  expect(first).toMatchObject({
    success: false,
    error: { code: 'QUANTITY_REJECTED' },
  });
  const sync = new SqliteSyncRepository();
  const rejected = await sync.getQueuedOperations();
  expect(rejected.success && rejected.data[0]).toMatchObject({
    status: 'conflict',
    isRetryable: false,
  });
  await sync.batchReplayRetryable();
  expect(api.post).toHaveBeenCalledTimes(1);
  const second = await repo.recordQuantity(record);
  expect(second.success && second.data).toMatchObject({
    quantityRecordId: 'accepted-load',
    syncStatus: 'confirmed',
  });
  expect(api.post).toHaveBeenCalledTimes(2);
  expect(api.post.mock.calls[0][2].idempotencyKey).not.toBe(
    api.post.mock.calls[1][2].idempotencyKey,
  );
  const rows = await sync.getQueuedOperations();
  expect(rows.success && rows.data.map((r) => r.status)).toEqual([
    'conflict',
    'confirmed',
  ]);
});
it('recognizes a persisted definitive rejection after repository restart without replaying its old key', async () => {
  const record = await queuedQuantityFixture();
  api.post
    .mockRejectedValueOnce(
      new ApiError(422, 'INVALID_QUANTITY', 'Correct the current quantity'),
    )
    .mockResolvedValueOnce({ id: 'accepted-after-restart' });
  await new ApiEvidenceRepository().recordQuantity(record);
  const result = await new ApiEvidenceRepository().recordQuantity(record);
  expect(result.success).toBe(true);
  expect(api.post.mock.calls[0][2].idempotencyKey).not.toBe(
    api.post.mock.calls[1][2].idempotencyKey,
  );
});
it('keeps the original operation and key after an unknown network outcome, including restart', async () => {
  const record = await queuedQuantityFixture();
  api.post
    .mockRejectedValueOnce(new Error('Response lost'))
    .mockResolvedValueOnce({ id: 'same-server-load' });
  const first = await new ApiEvidenceRepository().recordQuantity(record);
  expect(first.success && first.data.syncStatus).toBe('local');
  const second = await new ApiEvidenceRepository().recordQuantity(record);
  expect(second.success && second.data.syncStatus).toBe('confirmed');
  expect(api.post).toHaveBeenCalledTimes(2);
  expect(api.post.mock.calls[0][2].idempotencyKey).toBe(
    api.post.mock.calls[1][2].idempotencyKey,
  );
  expect(mockSyncRecords.size).toBe(1);
});
it('does not turn an identity conflict into a fresh authenticated write', async () => {
  const record = await queuedQuantityFixture(),
    repo = new ApiEvidenceRepository();
  (mobileApi.get as jest.Mock).mockImplementation(async (path: string) =>
    path === '/api/v1/driver/dashboard' ? { driver: { id: 'driver-b' } } : [],
  );
  await repo.recordQuantity(record);
  const second = await repo.recordQuantity(record);
  expect(second.success).toBe(false);
  expect(api.post).not.toHaveBeenCalled();
  expect(mockSyncRecords.size).toBe(1);
});
it('refuses edited payloads while the original quantity outcome is unknown', async () => {
  const record = await queuedQuantityFixture(),
    repo = new ApiEvidenceRepository();
  api.post.mockRejectedValueOnce(new Error('Response lost'));
  await repo.recordQuantity(record);
  const second = await repo.recordQuantity({
    ...record,
    measuredQuantity: 101,
  });
  expect(second).toMatchObject({
    success: false,
    error: { code: 'QUEUED_ACTION_MISMATCH' },
  });
  expect(api.post).toHaveBeenCalledTimes(1);
  expect(mockSyncRecords.size).toBe(1);
});

it('uploads incident photos as INCIDENT evidence before returning a server ID', async () => {
  fetchMock.mockImplementation(async (input: RequestInfo | URL) => ({
    ok: true,
    blob: async () => new NodeBlob([Uint8Array.of(0xff, 0xd8, 0xff, 0xe0)]),
    status: 200,
    url: String(input),
  }));
  api.post
    .mockResolvedValueOnce({
      mediaAssetId: 'media-1',
      signedUrl: 'https://storage.example.test/photo?token=test',
    })
    .mockResolvedValueOnce({ status: 'READY' })
    .mockResolvedValueOnce({ id: 'evidence-1' });
  const result = await new ApiEvidenceRepository().saveEvidencePhoto({
    tripId: 'trip-1',
    stage: 'pickup',
    type: 'incident_photo',
    localUri: 'file:///incident.jpg',
    capturedAt: '2026-12-04T00:00:00Z',
  });
  expect(result.success && result.data.evidenceId).toBe('evidence-1');
  expect(api.post).toHaveBeenNthCalledWith(
    3,
    '/api/v1/driver/trips/trip-1/evidence',
    { kind: 'INCIDENT', mediaAssetId: 'media-1' },
  );
});

it('rejects unsupported evidence without creating an upload intent', async () => {
  fetchMock.mockResolvedValue({
    ok: true,
    blob: async () => new NodeBlob(['RIFFxxxxWEBP'], { type: 'image/webp' }),
  });
  const result = await new ApiEvidenceRepository().saveEvidencePhoto({
    tripId: 'trip-1',
    stage: 'pickup',
    type: 'incident_photo',
    localUri: 'content://media/item/42',
    mimeType: 'image/jpeg',
    capturedAt: '2026-12-04T00:00:00Z',
  });
  expect(result).toMatchObject({
    success: false,
    error: { message: 'Unsupported image format. Choose a JPEG or PNG image.' },
  });
  expect(api.post).not.toHaveBeenCalled();
});

it('preserves gram/gross/tare values and returns the server review assessment without claiming approval', async () => {
  (mobileApi.get as jest.Mock).mockResolvedValue([]);
  api.post.mockResolvedValue({
    id: 'event-1',
    status: 'REVIEW_REQUIRED',
    weightAssessment: {
      classification: 'ABOVE',
      policyId: 'policy-3',
      policyVersion: 3,
      deltaKg: '-2.001',
    },
  });
  const result = await new ApiEvidenceRepository().recordQuantity({
    tripId: 'trip',
    consignmentId: 'cargo',
    itemId: 'cargo',
    stage: 'pickup',
    measuredQuantity: 97.999,
    unit: 'KG',
    grossWeightKg: 107.999,
    tareWeightKg: 10,
    packageCount: 3,
    evidenceId: 'confirmed-photo',
    capturedAt: '2026-12-07T10:00:00Z',
  });
  expect(api.post).toHaveBeenCalledWith(
    '/api/v1/driver/trips/trip/load-events',
    expect.objectContaining({
      actualWeightKg: 97.999,
      grossWeightKg: 107.999,
      tareWeightKg: 10,
    }),
    expect.anything(),
  );
  expect(result.success && result.data).toMatchObject({
    measuredQuantity: 97.999,
    reviewRequired: true,
    weightAssessment: { classification: 'ABOVE', policyVersion: 3 },
  });
});
it('rejects package units before writes and refreshes authorized server assessments after restart', async () => {
  api.post.mockClear();
  const invalid = await new ApiEvidenceRepository().recordQuantity({
    tripId: 'trip',
    itemId: 'cargo',
    stage: 'pickup',
    measuredQuantity: 1,
    unit: 'BAGS',
    evidenceId: 'photo',
    capturedAt: '2026-12-07T10:00:00Z',
  });
  expect(invalid.success).toBe(false);
  expect(api.post).not.toHaveBeenCalled();
  (mobileApi.get as jest.Mock)
    .mockResolvedValueOnce({ consignments: [{ id: 'cargo' }] })
    .mockResolvedValueOnce([
      {
        id: 'event',
        trip_id: 'trip',
        consignment_id: 'cargo',
        kind: 'UNLOAD',
        actual_weight_kg: '97.999',
        actual_package_count: 3,
        status: 'REVIEW_REQUIRED',
        weight_assessment: {
          classification: 'UNCONFIGURED',
          delta_weight_kg: '-2.001',
          delta_percent: '-2.001',
          policy_id: null,
          policy_version: null,
        },
      },
    ]);
  const read = await new ApiEvidenceRepository().getQuantitiesByTrip(
    'trip',
    'delivery',
  );
  expect(read.success && read.data[0]).toMatchObject({
    measuredQuantity: 97.999,
    reviewRequired: true,
    weightAssessment: { classification: 'UNCONFIGURED', policyId: null },
  });
});

it('does not silently overwrite a prior measurement with a different duplicate', async () => {
  api.post.mockClear();
  (mobileApi.get as jest.Mock).mockResolvedValue([
    {
      id: 'event',
      trip_id: 'trip',
      kind: 'LOAD',
      actual_weight_kg: '100.125',
      actual_package_count: 3,
      status: 'RECORDED',
    },
  ]);
  const result = await new ApiEvidenceRepository().recordQuantity({
    tripId: 'trip',
    itemId: 'cargo',
    stage: 'pickup',
    measuredQuantity: 101.125,
    unit: 'KG',
    packageCount: 3,
    evidenceId: 'photo',
    capturedAt: '2026-12-07T10:00:00Z',
  });
  expect(result.success).toBe(false);
  if (!result.success)
    expect(result.error.code).toBe('QUANTITY_ALREADY_RECORDED');
  expect(api.post).not.toHaveBeenCalled();
});

it('rejects changed gross/tare metadata even when net and packages are identical', async () => {
  (mobileApi.get as jest.Mock).mockResolvedValue([
    {
      trip_id: 'trip',
      kind: 'LOAD',
      actual_weight_kg: 100,
      actual_package_count: 5,
      weight_assessment: { gross_weight_kg: 120, tare_weight_kg: 20 },
    },
  ]);
  const result = await new ApiEvidenceRepository().recordQuantity({
    tripId: 'trip',
    stage: 'pickup',
    itemId: 'consignment',
    consignmentId: 'consignment',
    measuredQuantity: 100,
    unit: 'KG',
    packageCount: 5,
    grossWeightKg: 130,
    tareWeightKg: 30,
    capturedAt: '2026-12-08',
  });
  expect(result).toMatchObject({
    success: false,
    error: { code: 'QUANTITY_ALREADY_RECORDED' },
  });
  expect(api.post).not.toHaveBeenCalled();
});

it('sends per-line actuals and the trimmed explanation, then confirms their persisted readback', async () => {
  const line = '550e8400-e29b-41d4-a716-446655440001';
  const event = {
    id: 'new-load',
    trip_id: 'trip',
    consignment_id: 'cargo',
    kind: 'LOAD',
    actual_weight_kg: 100,
    actual_package_count: 5,
    variance_note: 'Seal checked',
    items: [{ order_item_id: line, actual_quantity: '0.1250' }],
  };
  (mobileApi.get as jest.Mock)
    .mockResolvedValueOnce([])
    .mockResolvedValueOnce([event]);
  api.post.mockResolvedValue({ ...event, items: undefined });
  const result = await new ApiEvidenceRepository().recordQuantity({
    tripId: 'trip',
    consignmentId: 'cargo',
    itemId: 'cargo',
    stage: 'pickup',
    measuredQuantity: 100,
    unit: 'KG',
    packageCount: 5,
    evidenceId: 'server-photo',
    items: [{ orderItemId: line, actualQuantity: 0.125 }],
    varianceNote: '  Seal checked  ',
    capturedAt: '2026-12-08',
  });
  expect(api.post).toHaveBeenCalledWith(
    '/api/v1/driver/trips/trip/load-events',
    expect.objectContaining({
      items: [{ orderItemId: line, actualQuantity: 0.125 }],
      varianceNote: 'Seal checked',
    }),
    expect.anything(),
  );
  expect(result).toMatchObject({
    success: true,
    data: {
      syncStatus: 'confirmed',
      varianceNote: 'Seal checked',
      items: [{ orderItemId: line, actualQuantity: 0.125 }],
    },
  });
});
it.each(['items', 'varianceNote'])(
  'rejects changed confirmed %s rather than returning a false saved measurement',
  async (field) => {
    const line = '550e8400-e29b-41d4-a716-446655440001';
    (mobileApi.get as jest.Mock).mockResolvedValue([
      {
        id: 'load',
        trip_id: 'trip',
        kind: 'LOAD',
        actual_weight_kg: 100,
        actual_package_count: 5,
        variance_note: 'Original note',
        items: [{ order_item_id: line, actual_quantity: '1.0000' }],
      },
    ]);
    const result = await new ApiEvidenceRepository().recordQuantity({
      tripId: 'trip',
      consignmentId: 'cargo',
      itemId: 'cargo',
      stage: 'pickup',
      measuredQuantity: 100,
      unit: 'KG',
      packageCount: 5,
      evidenceId: 'photo',
      items: [{ orderItemId: line, actualQuantity: field === 'items' ? 2 : 1 }],
      varianceNote:
        field === 'varianceNote' ? 'Different note' : 'Original note',
      capturedAt: '2026-12-08',
    });
    expect(result).toMatchObject({
      success: false,
      error: { code: 'QUANTITY_ALREADY_RECORDED' },
    });
    expect(api.post).not.toHaveBeenCalled();
  },
);

it('submits an explicit delivery correction online with its revision and existing evidence', async () => {
  const itemId = '550e8400-e29b-41d4-a716-446655440001';
  (mobileApi.get as jest.Mock).mockResolvedValue([
    {
      id: 'unload',
      trip_id: 'trip',
      kind: 'UNLOAD',
      consignment_id: 'cargo',
      actual_weight_kg: 1020,
      actual_package_count: 20,
      evidence_id: 'confirmed-photo',
      status: 'REVIEW_REQUIRED',
      correction_revision: 0,
      items: [{ order_item_id: itemId, actual_quantity: 100 }],
    },
  ]);
  api.post.mockResolvedValue({
    id: 'unload',
    actual_weight_kg: 1020,
    actual_package_count: 20,
    evidence_id: 'confirmed-photo',
    status: 'RECORDED',
    correction_revision: 1,
    correction_reason: 'Correct Rice typing mistake',
    items: [{ order_item_id: itemId, actual_quantity: 1000 }],
  });
  const result = await new ApiEvidenceRepository().recordQuantity({
    tripId: 'trip',
    consignmentId: 'cargo',
    itemId: 'cargo',
    stage: 'delivery',
    measuredQuantity: 1020,
    unit: 'KG',
    packageCount: 20,
    evidenceId: 'confirmed-photo',
    capturedAt: '2026-12-09T00:00:00Z',
    items: [{ orderItemId: itemId, actualQuantity: 1000 }],
    correction: {
      eventId: 'unload',
      expectedRevision: 0,
      reason: 'Correct Rice typing mistake',
    },
  });
  expect(api.post).toHaveBeenCalledWith(
    '/api/v1/driver/trips/trip/load-events',
    expect.objectContaining({
      correction: {
        eventId: 'unload',
        expectedRevision: 0,
        reason: 'Correct Rice typing mistake',
      },
      items: [{ orderItemId: itemId, actualQuantity: 1000 }],
      actualWeightKg: 1020,
      actualPackageCount: 20,
    }),
    expect.anything(),
  );
  expect(result).toMatchObject({
    success: true,
    data: {
      quantityRecordId: 'unload',
      correctionRevision: 1,
      reviewRequired: false,
      measuredQuantity: 1020,
      items: [{ orderItemId: itemId, actualQuantity: 1000 }],
    },
  });
});

it.each(['RECORDED', 'REVIEW_REQUIRED'])(
  'restores profile pickup acceptance from its saved status after restart: %s',
  async (status) => {
    (mobileApi.get as jest.Mock)
      .mockResolvedValueOnce({ consignments: [{ id: 'cargo' }] })
      .mockResolvedValueOnce([
        {
          id: 'event',
          trip_id: 'trip',
          consignment_id: 'cargo',
          kind: 'LOAD',
          actual_weight_kg: '1000',
          actual_package_count: 20,
          status,
          weight_assessment: {
            classification: 'NO_BASELINE',
            baseline_kind: 'PROFILE_ALLOWANCE',
            delta_weight_kg: '-20',
            delta_percent: null,
            policy_id: null,
          },
        },
      ]);
    const read = await new ApiEvidenceRepository().getQuantitiesByTrip(
      'trip',
      'pickup',
    );
    expect(read.success && read.data[0]).toMatchObject({
      measuredQuantity: 1000,
      reviewRequired: status === 'REVIEW_REQUIRED',
      weightAssessment: {
        classification: 'NO_BASELINE',
        baselineKind: 'PROFILE_ALLOWANCE',
        firstMeasurementAccepted: status === 'RECORDED',
      },
    });
  },
);

it.each(['pickup', 'delivery'] as const)(
  'submits an explicit %s correction and verifies against current submitted proof',
  async (stage) => {
    const itemId = '550e8400-e29b-41d4-a716-446655440001';
    (mobileApi.get as jest.Mock).mockResolvedValue([
      {
        id: 'load',
        trip_id: 'trip',
        kind: stage === 'pickup' ? 'LOAD' : 'UNLOAD',
        consignment_id: 'cargo',
        actual_weight_kg: 1020,
        actual_package_count: 20,
        evidence_id: 'confirmed-photo',
        status: 'REVIEW_REQUIRED',
        correction_revision: 0,
        items: [{ order_item_id: itemId, actual_quantity: 100 }],
      },
    ]);
    api.post.mockResolvedValue({
      id: 'load',
      actual_weight_kg: 1020,
      actual_package_count: 20,
      evidence_id: 'confirmed-photo',
      status: 'RECORDED',
      correction_revision: 1,
      correction_reason: 'Correct Rice typing mistake',
      items: [{ order_item_id: itemId, actual_quantity: 1000 }],
    });
    const result = await new ApiEvidenceRepository().recordQuantity({
      tripId: 'trip',
      consignmentId: 'cargo',
      itemId: 'cargo',
      stage,
      measuredQuantity: 1020,
      unit: 'KG',
      packageCount: 20,
      evidenceId: 'confirmed-photo',
      capturedAt: '2026-12-09T00:00:00Z',
      items: [{ orderItemId: itemId, actualQuantity: 1000 }],
      correction: {
        eventId: 'load',
        expectedRevision: 0,
        reason: 'Correct Rice typing mistake',
      },
    });
    expect(api.post).toHaveBeenCalledWith(
      '/api/v1/driver/trips/trip/load-events',
      expect.objectContaining({
        correction: {
          eventId: 'load',
          expectedRevision: 0,
          reason: 'Correct Rice typing mistake',
        },
        items: [{ orderItemId: itemId, actualQuantity: 1000 }],
        actualWeightKg: 1020,
        actualPackageCount: 20,
      }),
      expect.anything(),
    );
    expect(result).toMatchObject({
      success: true,
      data: {
        quantityRecordId: 'load',
        correctionRevision: 1,
        reviewRequired: false,
        measuredQuantity: 1020,
        items: [{ orderItemId: itemId, actualQuantity: 1000 }],
      },
    });
    if (stage === 'delivery') {
      (mobileApi.get as jest.Mock).mockResolvedValue(
        submittedTrip('cargo', 'corrected-proof'),
      );
      api.post.mockResolvedValue(completedReceipt('cargo', 'corrected-proof'));
      const verified =
        await new ApiEvidenceRepository().submitDeliveryVerification(
          'trip',
          'otp',
          '123456',
          ['old-proof'],
          'cargo',
        );
      expect(verified.success).toBe(true);
      expect(api.post).toHaveBeenLastCalledWith(
        expect.stringContaining('/verify-delivery-otp'),
        { otp: '123456', evidenceId: 'corrected-proof' },
        expect.anything(),
      );
    }
  },
);

function submittedTrip(id: string, proof: string) {
  return {
    id: 'trip',
    consignments: [{ id }],
    events: [
      {
        id: 'submitted',
        kind: 'DELIVERY_SUBMITTED',
        created_at: '2026-12-13T00:00:00Z',
        details: { evidenceId: proof },
      },
    ],
  };
}
function completedReceipt(id: string, proof: string) {
  return {
    tripId: 'trip',
    consignmentId: id,
    consignmentStatus: 'DELIVERED',
    receiptId: 'receipt',
    receivedAt: '2026-12-13T00:00:00Z',
    codeVerified: true,
    buyerSignoffRequired: false,
    proofOfDeliveryId: proof,
  };
}
it('never sends another Buyer proof or guesses a consignment from cached evidence', async () => {
  (mobileApi.get as jest.Mock).mockResolvedValue(submittedTrip('a', 'proof-a'));
  const repo = new ApiEvidenceRepository();
  expect(
    (
      await repo.submitDeliveryVerification(
        'trip',
        'otp',
        '123456',
        ['proof-a'],
        'b',
      )
    ).success,
  ).toBe(false);
  expect(api.post).not.toHaveBeenCalled();
  (mobileApi.get as jest.Mock).mockResolvedValue({
    id: 'trip',
    consignments: [{ id: 'a' }, { id: 'b' }],
    events: [
      {
        id: 'event-b',
        kind: 'POOL_STOP_PREPARED',
        created_at: '2026-12-13T00:00:00Z',
        details: { kind: 'DROP', consignmentId: 'b', evidenceId: 'proof-b' },
      },
    ],
  });
  api.post.mockResolvedValue(completedReceipt('b', 'proof-b'));
  expect(
    (
      await repo.submitDeliveryVerification(
        'trip',
        'otp',
        '123456',
        ['proof-a'],
        'b',
      )
    ).success,
  ).toBe(true);
  expect(api.post).toHaveBeenCalledWith(
    '/api/v1/driver/trips/trip/consignments/b/verify-delivery-otp',
    { otp: '123456', evidenceId: 'proof-b' },
    expect.anything(),
  );
});
it('uses the submitted proof after correcting 100 to 1000, not the first or newest upload', async () => {
  await AsyncStorage.setItem(
    'prayaan_trip_evidence_trip',
    JSON.stringify(
      ['old-proof', 'corrected-proof', 'unsubmitted-proof'].map(
        (evidenceId) => ({
          tripId: 'trip',
          consignmentId: 'b',
          stage: 'delivery',
          type: 'document_sign',
          syncStatus: 'confirmed',
          evidenceId,
        }),
      ),
    ),
  );
  const trip = submittedTrip('b', 'corrected-proof');
  (mobileApi.get as jest.Mock).mockResolvedValue(trip);
  api.post.mockResolvedValue(completedReceipt('b', 'corrected-proof'));
  const repo = new ApiEvidenceRepository();
  expect(
    (
      await repo.submitDeliveryVerification(
        'trip',
        'otp',
        '123456',
        ['old-proof', 'corrected-proof', 'unsubmitted-proof'],
        'b',
      )
    ).success,
  ).toBe(true);
  expect(api.post).toHaveBeenLastCalledWith(
    expect.anything(),
    { otp: '123456', evidenceId: 'corrected-proof' },
    expect.anything(),
  );
  // Reopen with no local proof cache; already-saved server evidence stays usable.
  await AsyncStorage.clear();
  expect(
    (
      await new ApiEvidenceRepository().submitDeliveryVerification(
        'trip',
        'otp',
        '123456',
        [],
        'b',
      )
    ).success,
  ).toBe(true);
  expect(api.post).toHaveBeenLastCalledWith(
    expect.anything(),
    { otp: '123456', evidenceId: 'corrected-proof' },
    expect.anything(),
  );
});
it('does not post a PIN when current submitted proof cannot be read', async () => {
  (mobileApi.get as jest.Mock).mockRejectedValue(new Error('offline'));
  expect(
    (
      await new ApiEvidenceRepository().submitDeliveryVerification(
        'trip',
        'otp',
        '123456',
        ['cached-proof'],
        'b',
      )
    ).success,
  ).toBe(false);
  expect(api.post).not.toHaveBeenCalled();
});
it('does not verify a PIN if the Driver session changes during proof readback', async () => {
  (mobileApi.get as jest.Mock).mockResolvedValue(submittedTrip('b', 'proof-b'));
  const guard = jest
    .spyOn(mobileApi, 'assertSessionGeneration')
    .mockImplementationOnce(() => {
      throw new Error('Driver session changed');
    });
  try {
    expect(
      (
        await new ApiEvidenceRepository().submitDeliveryVerification(
          'trip',
          'otp',
          '123456',
          [],
          'b',
        )
      ).success,
    ).toBe(false);
    expect(api.post).not.toHaveBeenCalled();
  } finally {
    guard.mockRestore();
  }
});
