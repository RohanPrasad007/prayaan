import { recordPickupArrival } from './pickupReadiness';
const mockQueue = {
  getQueuedOperations: jest.fn(),
  queueOperation: jest.fn(),
  retryOperation: jest.fn(),
};
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async () => 'driver-a'),
}));
jest.mock('@/src/repositories/local/SqliteSyncRepository', () => ({
  ACTIVE_DRIVER_KEY: 'driver',
  SqliteSyncRepository: jest.fn(() => mockQueue),
}));
beforeEach(() => jest.clearAllMocks());
it('persists one stable event for concurrent taps and shows pending until the server acknowledges', async () => {
  mockQueue.getQueuedOperations.mockResolvedValue({ success: true, data: [] });
  mockQueue.queueOperation.mockImplementation(async (op) => ({
    success: true,
    data: { ...op, operationId: 'op', status: 'local' },
  }));
  mockQueue.retryOperation.mockResolvedValue({
    success: true,
    data: { status: 'failed', isRetryable: true },
  });
  const [a, b] = await Promise.all([
    recordPickupArrival('trip', 'cargo'),
    recordPickupArrival('trip', 'cargo'),
  ]);
  expect(mockQueue.queueOperation).toHaveBeenCalledTimes(1);
  expect(a).toEqual(b);
  expect(a.syncStatus).toBe('pending');
  expect(a.serverConfirmedAt).toBeUndefined();
  expect(
    mockQueue.queueOperation.mock.calls[0][0].payload.body.consignmentId,
  ).toBe('cargo');
});
it('retries an existing outbox payload without a new capture/id and returns the real server event', async () => {
  const prior = {
    operationId: 'old',
    status: 'failed',
    payload: {
      kind: 'arrival',
      driverId: 'driver-a',
      tripId: 'trip',
      body: {
        consignmentId: 'cargo',
        capturedAt: '2026-12-07T08:00:00Z',
        clientEventId: 'stable',
      },
    },
  };
  mockQueue.getQueuedOperations.mockResolvedValue({
    success: true,
    data: [prior],
  });
  mockQueue.retryOperation.mockResolvedValue({
    success: true,
    data: {
      status: 'confirmed',
      serverResult: { id: 'server-event', recordedAt: '2026-12-07T08:01:00Z' },
    },
  });
  const result = await recordPickupArrival('trip', 'cargo');
  expect(mockQueue.queueOperation).not.toHaveBeenCalled();
  expect(result).toMatchObject({
    milestoneId: 'server-event',
    capturedAt: '2026-12-07T08:00:00Z',
    serverConfirmedAt: '2026-12-07T08:01:00Z',
    syncStatus: 'confirmed',
  });
});

const rejected = (overrides = {}) => ({
  operationId: 'rejected',
  status: 'conflict',
  isRetryable: false,
  errorCode: 'ARRIVAL_BEFORE_ASSIGNMENT',
  payload: {
    kind: 'arrival',
    driverId: 'driver-a',
    tripId: 'trip',
    body: {
      consignmentId: 'cargo',
      capturedAt: '2026-12-07T08:00:00Z',
      clientEventId: 'rejected-id',
    },
  },
  ...overrides,
});
it.each([
  { errorCode: 'ARRIVAL_BEFORE_ASSIGNMENT' },
  { errorCode: 'ARRIVAL_TIME_WINDOW' },
  {
    errorCode: undefined,
    errorMessage: 'Arrival predates assignment acknowledgement',
  },
])(
  'lets an explicit tap capture a fresh event after a definitive time rejection: %j',
  async (error) => {
    mockQueue.getQueuedOperations.mockResolvedValue({
      success: true,
      data: [rejected(error)],
    });
    mockQueue.queueOperation.mockImplementation(async (op) => ({
      success: true,
      data: { ...op, operationId: 'fresh', status: 'local' },
    }));
    mockQueue.retryOperation.mockResolvedValue({
      success: true,
      data: {
        status: 'confirmed',
        serverResult: {
          id: 'fresh-server',
          recordedAt: new Date().toISOString(),
        },
      },
    });
    const result = await recordPickupArrival('trip', 'cargo');
    const body = mockQueue.queueOperation.mock.calls[0][0].payload.body;
    expect(body.clientEventId).not.toBe('rejected-id');
    expect(body.capturedAt).not.toBe('2026-12-07T08:00:00Z');
    expect(mockQueue.retryOperation).toHaveBeenCalledWith('fresh');
    expect(result.syncStatus).toBe('confirmed');
  },
);
it('does not recapture a different server conflict', async () => {
  const prior = rejected({
    errorCode: 'TRIP_ACCESS_DENIED',
    errorMessage: 'Acknowledged assignment required',
  });
  mockQueue.getQueuedOperations.mockResolvedValue({
    success: true,
    data: [prior],
  });
  mockQueue.retryOperation.mockResolvedValue({ success: true, data: prior });
  await expect(recordPickupArrival('trip', 'cargo')).rejects.toThrow(
    'Acknowledged assignment required',
  );
  expect(mockQueue.queueOperation).not.toHaveBeenCalled();
});
it('reuses a confirmed event even when an older rejected event is present', async () => {
  const confirmed = rejected({
    operationId: 'confirmed',
    status: 'confirmed',
    serverResult: { id: 'server', recordedAt: '2026-12-07T08:01:00Z' },
  });
  mockQueue.getQueuedOperations.mockResolvedValue({
    success: true,
    data: [rejected(), confirmed],
  });
  expect((await recordPickupArrival('trip', 'cargo')).milestoneId).toBe(
    'server',
  );
  expect(mockQueue.queueOperation).not.toHaveBeenCalled();
  expect(mockQueue.retryOperation).not.toHaveBeenCalled();
});
