import { ApiTripRepository } from './ApiTripRepository';
import { getPickupReadiness } from './pickupReadiness';
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('./pickupReadiness', () => ({
  recordPickupArrival: jest.fn(),
  getPickupReadiness: jest.fn(),
}));
it('does not infer physical arrival from OTP, but restores real server arrival independently', () => {
  const repository = new ApiTripRepository() as any;
  const otp = repository.reconcileStatusAndMilestones({
    id: 'trip',
    status: 'ACKNOWLEDGED',
    events: [
      {
        kind: 'PICKUP_CODE_VERIFIED',
        id: 'otp',
        created_at: '2026-12-07T10:00:00Z',
      },
    ],
  });
  expect(otp.milestones).toHaveLength(0);
  const arrived = repository.reconcileStatusAndMilestones({
    id: 'trip',
    status: 'ACKNOWLEDGED',
    events: [
      {
        kind: 'DRIVER_ARRIVED',
        id: 'arrival',
        created_at: '2026-12-07T10:01:00Z',
        details: { consignmentId: 'a', capturedAt: '2026-12-07T10:00:00Z' },
      },
    ],
  });
  expect(arrived.status).toBe('at_pickup');
  expect(arrived.milestones[0]).toMatchObject({
    milestoneId: 'arrival',
    consignmentId: 'a',
    serverConfirmedAt: '2026-12-07T10:01:00Z',
    syncStatus: 'confirmed',
  });
});
it('does not unlock loading from arrival/inspection alone', async () => {
  (getPickupReadiness as jest.Mock).mockResolvedValue({
    consignments: [{ codeVerified: false, cargoReady: true, blockers: [] }],
  });
  const result = await new ApiTripRepository().updateTripStatus(
    'trip',
    'loading',
  );
  expect(result.success).toBe(false);
  if (!result.success) expect(result.error.code).toBe('PICKUP_NOT_AUTHORIZED');
});
it('honors a server canLoad=false even when cargo and OTP facts look ready', async () => {
  (getPickupReadiness as jest.Mock).mockResolvedValue({
    consignments: [
      { canLoad: false, codeVerified: true, cargoReady: true, blockers: [] },
    ],
  });
  const result = await new ApiTripRepository().updateTripStatus(
    'trip',
    'loading',
  );
  expect(result.success).toBe(false);
});
it('allows a loading draft only when the server explicitly authorizes it', async () => {
  (getPickupReadiness as jest.Mock).mockResolvedValue({
    consignments: [{ canLoad: true }],
  });
  const repository = new ApiTripRepository();
  jest.spyOn(repository, 'getTripById').mockResolvedValue({
    success: true,
    data: {
      tripId: 'trip',
      driverId: 'driver',
      status: 'at_pickup',
      milestones: [],
    } as any,
  });
  const result = await repository.updateTripStatus('trip', 'loading');
  expect(result.success && result.data.trip).toMatchObject({
    status: 'loading',
    localStatusPending: true,
  });
});

it('keeps pooled loading closed when only one consignment is authorized', async () => {
  (getPickupReadiness as jest.Mock).mockResolvedValue({
    consignments: [{ canLoad: true }, { canLoad: false }],
  });
  const repository = new ApiTripRepository();
  const refresh = jest.spyOn(repository, 'getTripById');
  const result = await repository.updateTripStatus('trip', 'loading');
  expect(result.success).toBe(false);
  expect(refresh).not.toHaveBeenCalled();
});

it('keeps a failed readiness read visible instead of storing loading progress', async () => {
  (getPickupReadiness as jest.Mock).mockRejectedValue(
    new Error('Readiness unavailable'),
  );
  const result = await new ApiTripRepository().updateTripStatus(
    'trip',
    'loading',
  );
  expect(result.success).toBe(false);
  if (!result.success)
    expect(result.error.message).toContain('Readiness unavailable');
});

it('keeps each pooled consignee inspection checklist separate across reloads', async () => {
  const repository = new ApiTripRepository();
  const first = await repository.getTripChecklist(
    'pooled-inspection-trip',
    'delivery',
    'buyer-a-cargo',
  );
  expect(first.success).toBe(true);
  if (!first.success || !first.data) throw new Error('Checklist unavailable');
  await repository.saveTripChecklist({
    ...first.data,
    items: first.data.items.map((item) => ({ ...item, isCompleted: true })),
  });
  const second = await repository.getTripChecklist(
    'pooled-inspection-trip',
    'delivery',
    'buyer-b-cargo',
  );
  expect(
    second.success && second.data?.items.every((item) => !item.isCompleted),
  ).toBe(true);
  const restored = await repository.getTripChecklist(
    'pooled-inspection-trip',
    'delivery',
    'buyer-a-cargo',
  );
  expect(
    restored.success && restored.data?.items.every((item) => item.isCompleted),
  ).toBe(true);
});

it('authorizes the second pickup independently and retains the travelling trip state', async () => {
  (getPickupReadiness as jest.Mock).mockResolvedValue({
    consignments: [
      { consignmentId: 'first', canLoad: false, codeVerified: true },
      { consignmentId: 'second', canLoad: true, codeVerified: true },
    ],
  });
  const repository = new ApiTripRepository();
  jest.spyOn(repository, 'getTripById').mockResolvedValue({
    success: true,
    data: {
      tripId: 'trip',
      driverId: 'driver',
      status: 'in_transit',
      hasPooledRoute: true,
      milestones: [],
    } as any,
  });
  const storage = require('@react-native-async-storage/async-storage');
  storage.setItem.mockClear();
  const result = await repository.updateTripStatus('trip', 'loading', {
    consignmentId: 'second',
  });
  expect(result.success).toBe(true);
  if (result.success) {
    expect(result.data.trip.status).toBe('in_transit');
    expect(result.data.trip.localStatusPending).not.toBe(true);
    expect(result.data.event.details).toMatchObject({
      consignmentId: 'second',
    });
  }
  expect(storage.setItem).not.toHaveBeenCalledWith(
    'vt_trip_status_trip',
    'loading',
  );
});
it.each(['second', 'unknown'])(
  'does not borrow first-order authorization for blocked/unknown cargo %s',
  async (consignmentId) => {
    (getPickupReadiness as jest.Mock).mockResolvedValue({
      consignments: [
        { consignmentId: 'first', canLoad: true },
        { consignmentId: 'second', canLoad: false },
      ],
    });
    const result = await new ApiTripRepository().updateTripStatus(
      'trip',
      'loading',
      { consignmentId },
    );
    expect(result.success).toBe(false);
  },
);

it.each(['at_delivery', 'unloading'])(
  'ignores legacy trip-wide %s drafts for a pooled route but preserves them for single orders',
  (cached) => {
    const repository = new ApiTripRepository() as any;
    expect(
      repository.reconcileStatusAndMilestones(
        { status: 'IN_PROGRESS', events: [{ kind: 'POOL_PICKUP_ADDED' }] },
        cached,
      ).status,
    ).toBe('in_transit');
    expect(
      repository.reconcileStatusAndMilestones(
        { status: 'IN_PROGRESS', events: [] },
        cached,
      ).status,
    ).toBe(cached);
  },
);
it.each(['at_delivery', 'unloading'])(
  'does not save a new trip-wide pooled %s draft',
  async (target) => {
    const repository = new ApiTripRepository();
    jest.spyOn(repository, 'getTripById').mockResolvedValue({
      success: true,
      data: {
        tripId: 'trip',
        hasPooledRoute: true,
        status: 'in_transit',
      } as any,
    });
    const storage = require('@react-native-async-storage/async-storage');
    storage.setItem.mockClear();
    const result = await repository.updateTripStatus('trip', target as any);
    expect(result.success).toBe(false);
    if (!result.success) expect(result.error.code).toBe('POOLED_STOP_REQUIRED');
    expect(storage.setItem).not.toHaveBeenCalled();
  },
);
it.each(['getActiveTrip', 'getTripById'] as const)(
  '%s does not report submitted unloading as unsynced, but retains real local drafts',
  async (method) => {
    const { mobileApi } = require('./apiClient');
    const storage = require('@react-native-async-storage/async-storage');
    await storage.setItem('prayaan_trip_status_server-draft-trip', 'unloading');
    let status = 'DELIVERY_PENDING_CONFIRMATION';
    const get = jest
      .spyOn(mobileApi, 'get')
      .mockImplementation(async (path: unknown) =>
        String(path).includes('/dashboard')
          ? {
              driver: { id: 'driver' },
              activeAssignment: {
                id: 'assignment',
                trip_id: 'server-draft-trip',
                assignment_status: 'ACKNOWLEDGED',
              },
            }
          : {
              id: 'server-draft-trip',
              status,
              assignments: [
                {
                  id: 'assignment',
                  driver_id: 'driver',
                  status: 'ACKNOWLEDGED',
                },
              ],
              consignments: [{ id: 'cargo', status }],
              events: [],
              stops: [],
              legs: [],
            },
      );
    try {
      const repository = new ApiTripRepository();
      let result = await repository[method]('server-draft-trip');
      expect(result.success && result.data).toMatchObject({
        status: 'unloading',
        awaitingBuyerConfirmation: true,
        localStatusPending: false,
      });
      status = 'IN_PROGRESS';
      result = await repository[method]('server-draft-trip');
      expect(result.success && result.data).toMatchObject({
        status: 'unloading',
        awaitingBuyerConfirmation: false,
        localStatusPending: true,
      });
      status = 'DELIVERED';
      result = await repository[method]('server-draft-trip');
      expect(result.success && result.data).toMatchObject({
        status: 'delivered',
        awaitingBuyerConfirmation: false,
        localStatusPending: false,
      });
    } finally {
      get.mockRestore();
      await storage.removeItem('prayaan_trip_status_server-draft-trip');
    }
  },
);
