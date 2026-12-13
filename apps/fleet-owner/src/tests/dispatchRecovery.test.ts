import { ApiError } from '@/api/client/apiError';
import { beforeEach, expect, it, vi } from 'vitest';
import { ApiAssignmentRepository } from '@/api/repositories/apiAssignment.repository';
import { apiOwnerRepository } from '@/api/repositories/apiOwner.repository';
import { httpClient } from '@/api/client/httpClient';
const gate = (id: string) => ({
  sourceLocationId: id,
  sourceLocationVersion: 2,
  confirmationStatus: 'USER_CONFIRMED',
  latitude: 26.9,
  longitude: 75.8,
});
const primary = { id: 'cargo-a', origin: gate('a'), destination: gate('b') },
  secondary = { id: 'cargo-b', origin: gate('c'), destination: gate('d') };
const input = {
  transportRequestId: 'request-a',
  poolingRequestIds: ['request-b'],
  driverId: 'driver-a',
  vehicleId: 'vehicle-a',
  operatorReviewConfirmed: true,
  operatorReviewNote:
    'Reviewed exact gates, physical cargo fit and truck access.',
  stops: [
    { kind: 'PICKUP' as const, address: primary.origin },
    { kind: 'PICKUP' as const, address: secondary.origin },
    { kind: 'DROP' as const, address: primary.destination },
    { kind: 'DROP' as const, address: secondary.destination },
  ],
  legs: [
    { consignmentIds: ['cargo-a'] },
    { consignmentIds: ['cargo-a', 'cargo-b'] },
    { consignmentIds: ['cargo-b'] },
  ],
};
let trip: any, assignment: any;
beforeEach(() => {
  vi.restoreAllMocks();
  vi.spyOn(apiOwnerRepository, 'getActiveBusinessId').mockReturnValue(
    'business-a',
  );
  trip = {
    id: 'trip-a',
    owner_business_id: 'business-a',
    version: 2,
    status: 'PLANNED',
    consignments: [primary],
    legs: [],
    stops: [],
    planned_start_at: '2026-12-12T09:01:00.000Z',
    planned_end_at: '2026-12-13T09:01:00.000Z',
  };
  assignment = {
    id: 'assignment-a',
    trip_id: 'trip-a',
    owner_business_id: 'business-a',
    driver_id: 'driver-a',
    vehicle_id: 'vehicle-a',
    status: 'PENDING_ACK',
  };
  vi.spyOn(httpClient, 'get').mockImplementation(async (path: string) => {
    if (path.endsWith('/dispatch-state'))
      return {
        requestId: 'request-a',
        businessId: 'business-a',
        mode: 'RESUME',
        reason: null,
        assignmentId: null,
        trip: {
          id: trip.id,
          publicRef: null,
          version: trip.version,
          status: trip.status,
          plannedStartAt: trip.planned_start_at,
          plannedEndAt: trip.planned_end_at,
          plannedVehicleId: trip.planned_vehicle_id || null,
          routeSaved: trip.legs.length > 0,
          requestIds: trip.consignments.some((c: any) => c.id === 'cargo-b')
            ? ['request-a', 'request-b']
            : ['request-a'],
        },
      };
    if (path === '/api/v1/trips')
      return [{ id: 'trip-a', status: trip.status }];
    if (path === '/api/v1/assignments') return [assignment];
    if (path.includes('/transport-requests/'))
      return {
        consignment_id: path.endsWith('request-a') ? 'cargo-a' : 'cargo-b',
      };
    return structuredClone(trip);
  });
  vi.spyOn(httpClient, 'post').mockImplementation(async (path: string) => {
    if (path === '/api/v1/trips')
      throw new ApiError({
        message: 'Request already used',
        status: 409,
        code: 'BUSINESS_CONFLICT',
        backendCode: 'REQUEST_CLOSED',
      });
    if (path.endsWith('/consignments')) {
      trip.consignments.push(secondary);
      return { id: 'cargo-b' };
    }
    if (path.endsWith('/route/road')) {
      saveRoad();
      return { version: 3 };
    }
    if (path.endsWith('/assign')) return assignment;
    throw new Error(`Unexpected ${path}`);
  });
});
function saveRoad() {
  trip.planned_vehicle_id = 'vehicle-a';
  trip.stops = input.stops.map((s, i) => ({ ...s, sequence: i }));
  trip.legs = input.legs.map((l, i) => ({
    sequence: i,
    source: 'ROAD_PROVIDER',
    allocations: l.consignmentIds.map((consignmentId) => ({ consignmentId })),
  }));
}
it('recovers an exact partial dispatch after reload, without duplicating pooled cargo', async () => {
  trip.consignments.push(secondary);
  const result = await new ApiAssignmentRepository().assignVehicleAndDriver(
    input,
  );
  expect(result.id).toBe('assignment-a');
  expect(vi.mocked(httpClient.post).mock.calls.map((c) => c[0])).toEqual([
    '/api/v1/trips/trip-a/route/road',
    '/api/v1/trips/trip-a/assign',
  ]);
});
it('recovers a lost pooling response only after the server confirms the real attached cargo', async () => {
  const original = vi.mocked(httpClient.post).getMockImplementation()!;
  vi.mocked(httpClient.post).mockImplementation(async (path, body, options) => {
    if (path.endsWith('/consignments')) {
      trip.consignments.push(secondary);
      throw new Error('response lost');
    }
    return original(path, body, options);
  });
  await expect(
    new ApiAssignmentRepository().assignVehicleAndDriver(input),
  ).resolves.toMatchObject({ id: 'assignment-a' });
  expect(
    vi
      .mocked(httpClient.post)
      .mock.calls.filter((c) => c[0].endsWith('/consignments')),
  ).toHaveLength(1);
});
it('does not resume another Fleet business or add cargo to an unrelated trip', async () => {
  trip.owner_business_id = 'business-b';
  await expect(
    new ApiAssignmentRepository().assignVehicleAndDriver(input),
  ).rejects.toThrow('selected Fleet business');
  expect(httpClient.post).not.toHaveBeenCalled();
});
it('rejects a recovered trip containing cargo outside the exact current selection', async () => {
  trip.consignments.push({ id: 'other-cargo' });
  await expect(
    new ApiAssignmentRepository().assignVehicleAndDriver(input),
  ).rejects.toThrow('outside this dispatch selection');
  expect(httpClient.post).not.toHaveBeenCalled();
});
it('requires request-to-consignment identity rather than using a request ID as cargo', async () => {
  const original = vi.mocked(httpClient.get).getMockImplementation()!;
  vi.mocked(httpClient.get).mockImplementation(async (path, options) =>
    path.includes('/transport-requests/') && !path.endsWith('/dispatch-state')
      ? {}
      : original(path, options),
  );
  await expect(
    new ApiAssignmentRepository().assignVehicleAndDriver(input),
  ).rejects.toThrow('distinct real consignment');
  expect(httpClient.post).not.toHaveBeenCalled();
});
it('does not ignore ROUTE_EXISTS when the saved gates, vehicle or leg cargo differ', async () => {
  trip.consignments.push(secondary);
  saveRoad();
  trip.stops[0].address = gate('different-gate');
  await expect(
    new ApiAssignmentRepository().assignVehicleAndDriver(input),
  ).rejects.toThrow('Existing route differs');
  expect(httpClient.post).not.toHaveBeenCalled();
});
it('reuses an exact saved provider plan and does not charge another routing request', async () => {
  trip.consignments.push(secondary);
  saveRoad();
  await expect(
    new ApiAssignmentRepository().assignVehicleAndDriver(input),
  ).resolves.toMatchObject({ id: 'assignment-a' });
  expect(vi.mocked(httpClient.post).mock.calls.map((c) => c[0])).toEqual([
    '/api/v1/trips/trip-a/assign',
  ]);
});
it('never returns a cancelled assignment as successful recovery', async () => {
  trip.consignments.push(secondary);
  saveRoad();
  assignment.status = 'CANCELLED';
  const original = vi.mocked(httpClient.post).getMockImplementation()!;
  vi.mocked(httpClient.post).mockImplementation(async (path, body, options) => {
    if (path.endsWith('/assign'))
      throw Object.assign(new Error('Trip cannot be assigned'), {
        code: 'INVALID_TRIP_STATE',
      });
    return original(path, body, options);
  });
  await expect(
    new ApiAssignmentRepository().assignVehicleAndDriver(input),
  ).rejects.toThrow('Driver and vehicle assignment failed');
});
it('does not accept client leg membership that substitutes request identifiers', async () => {
  trip.consignments.push(secondary);
  await expect(
    new ApiAssignmentRepository().assignVehicleAndDriver({
      ...input,
      legs: [{ consignmentIds: ['request-a'] }],
    }),
  ).rejects.toThrow('never request IDs');
});

it('preserves routing cause and exact unsaved trip while repeated retries reuse it without assignment', async () => {
  trip.consignments.push(secondary);
  const original = vi.mocked(httpClient.post).getMockImplementation()!;
  vi.mocked(httpClient.post).mockImplementation(async (path, body, options) => {
    if (path.endsWith('/route/road'))
      throw new ApiError({
        status: 503,
        code: 'SERVER_ERROR',
        backendCode: 'ROUTE_GEOMETRY_TOO_LARGE',
        requestId: 'request-geometry',
        message: 'Provider geometry exceeds the safe size',
      });
    return original(path, body, options);
  });
  const repo = new ApiAssignmentRepository();
  for (let i = 0; i < 2; i++)
    await expect(repo.assignVehicleAndDriver(input)).rejects.toMatchObject({
      backendCode: 'ROUTE_GEOMETRY_TOO_LARGE',
      requestId: 'request-geometry',
      details: {
        tripId: 'trip-a',
        routeSaved: false,
        assignmentAttempted: false,
      },
      message: expect.stringContaining('not saved'),
    });
  expect(
    vi
      .mocked(httpClient.post)
      .mock.calls.filter((c) => c[0].endsWith('/assign')),
  ).toHaveLength(0);
  expect(trip.id).toBe('trip-a');
});
it('reports unknown save outcome if readback fails and never attempts driver assignment', async () => {
  trip.consignments.push(secondary);
  const original = vi.mocked(httpClient.post).getMockImplementation()!;
  let routeFailed = false;
  const originalGet = vi.mocked(httpClient.get).getMockImplementation()!;
  vi.mocked(httpClient.get).mockImplementation(async (path, options) => {
    if (routeFailed && path === '/api/v1/trips/trip-a')
      throw new Error('offline');
    return originalGet(path, options);
  });
  vi.mocked(httpClient.post).mockImplementation(async (path, body, options) => {
    if (path.endsWith('/route/road')) {
      routeFailed = true;
      throw new Error('response lost');
    }
    return original(path, body, options);
  });
  await expect(
    new ApiAssignmentRepository().assignVehicleAndDriver(input),
  ).rejects.toMatchObject({
    backendCode: 'ROUTE_SAVE_UNCONFIRMED',
    details: { tripId: 'trip-a', routeSaved: null, assignmentAttempted: false },
  });
  expect(
    vi
      .mocked(httpClient.post)
      .mock.calls.filter((c) => c[0].endsWith('/assign')),
  ).toHaveLength(0);
});

it('blocks stale saved versions and intentional unsaved window edits before writes', async () => {
  const repo = new ApiAssignmentRepository();
  await expect(
    repo.assignVehicleAndDriver({
      ...input,
      resumeTripId: 'trip-a',
      expectedTripVersion: 1,
    }),
  ).rejects.toThrow('unfinished trip changed');
  await expect(
    repo.assignVehicleAndDriver({
      ...input,
      plannedStartAt: '2026-12-12T10:05:00Z',
    }),
  ).rejects.toThrow('different departure/delivery window');
  expect(httpClient.post).not.toHaveBeenCalled();
});
it('rejects a delayed resolution after the active business changes', async () => {
  const original = vi.mocked(httpClient.get).getMockImplementation()!;
  vi.mocked(httpClient.get).mockImplementation(async (path, options) => {
    const result = await original(path, options);
    if (path.endsWith('/dispatch-state'))
      vi.mocked(apiOwnerRepository.getActiveBusinessId).mockReturnValue(
        'business-b',
      );
    return result;
  });
  await expect(
    new ApiAssignmentRepository().resolveDispatch('request-a'),
  ).rejects.toThrow('Fleet business changed');
  expect(httpClient.post).not.toHaveBeenCalled();
});
it('recovers a lost successful assignment response by exact targeted assignment readback', async () => {
  trip.consignments.push(secondary);
  saveRoad();
  const repo = new ApiAssignmentRepository();
  const originalResolve = repo.resolveDispatch.bind(repo);
  const originalPost = vi.mocked(httpClient.post).getMockImplementation()!;
  let assigned = false;
  vi.spyOn(repo, 'resolveDispatch').mockImplementation(async (id) => {
    const state = await originalResolve(id);
    return assigned
      ? { ...state, mode: 'ASSIGNED', assignmentId: 'assignment-a' }
      : state;
  });
  vi.mocked(httpClient.post).mockImplementation(async (path, body, options) => {
    if (path.endsWith('/assign')) {
      assigned = true;
      throw ApiError.networkError('response lost');
    }
    return originalPost(path, body, options);
  });
  await expect(repo.assignVehicleAndDriver(input)).resolves.toMatchObject({
    id: 'assignment-a',
  });
  expect(
    vi
      .mocked(httpClient.post)
      .mock.calls.filter((call) => call[0] === '/api/v1/trips'),
  ).toHaveLength(0);
  expect(
    vi
      .mocked(httpClient.post)
      .mock.calls.filter((call) => call[0].endsWith('/assign')),
  ).toHaveLength(1);
});

it('reconciles a lost successful new-trip response once without recreating it', async () => {
  trip.consignments.push(secondary);
  const repo = new ApiAssignmentRepository();
  const originalResolve = repo.resolveDispatch.bind(repo);
  const resume = await originalResolve('request-a');
  vi.spyOn(repo, 'resolveDispatch')
    .mockResolvedValueOnce({ ...resume, mode: 'NEW', trip: null })
    .mockResolvedValueOnce(resume);
  const originalPost = vi.mocked(httpClient.post).getMockImplementation()!;
  vi.mocked(httpClient.post).mockImplementation(async (path, body, options) => {
    if (path === '/api/v1/trips')
      throw ApiError.networkError('response lost after create');
    return originalPost(path, body, options);
  });
  await expect(
    repo.assignVehicleAndDriver({
      ...input,
      plannedStartAt: trip.planned_start_at,
      plannedEndAt: trip.planned_end_at,
    }),
  ).resolves.toMatchObject({ id: 'assignment-a' });
  expect(
    vi
      .mocked(httpClient.post)
      .mock.calls.filter((call) => call[0] === '/api/v1/trips'),
  ).toHaveLength(1);
  expect(
    vi
      .mocked(httpClient.post)
      .mock.calls.filter((call) => call[0].endsWith('/assign')),
  ).toHaveLength(1);
  expect(repo.resolveDispatch).toHaveBeenCalledTimes(2);
});
