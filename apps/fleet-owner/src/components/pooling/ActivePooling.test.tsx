import { validatePoolingPreview } from './poolingPreview';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import {
  render,
  screen,
  fireEvent,
  waitFor,
  cleanup,
  act,
} from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ActivePooling } from './ActivePooling';
import { ApiError } from '@/api/client/apiError';
const mocks = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn(), put: vi.fn() }));
vi.mock('@/api/client/httpClient', () => ({ httpClient: mocks }));
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});
const data = {
  trips: [
    {
      id: 'trip-a',
      public_ref: 'TRIP-A',
      vehicle_id: 'truck-a',
      registration_number: 'MH-01-TEST',
      driver_name: 'Test Driver',
      accepting_pool_loads: true,
    },
  ],
  requests: [
    {
      id: 'request-b',
      public_ref: 'REQUEST-B',
      origin: { city: 'Surat' },
      destination: { city: 'Vadodara' },
      weight_kg: '1000',
      volume_m3: '4',
      hidden: false,
    },
  ],
};
const preview = {
  tripId: 'trip-a',
  requestId: 'request-b',
  previewId: 'preview-b',
  tripVersion: 7,
  cargoVersion: 3,
  freightEstimateId: 'price-b',
  freightAmountMinor: '10000',
  tripFreightAmountMinor: '20000',
  extraDistanceM: 50823,
  extraDurationSeconds: 3942,
  capacity: { remainingWeightKg: 8000, remainingVolumeM3: 32 },
  stops: [{ kind: 'PICKUP', address: { city: 'Surat' } }],
  notice: 'Truck access review required',
  deliveryEstimates: [
    {
      consignmentId: 'a',
      estimatedDeliveryAt: '2026-12-10T06:00:00Z',
      destinationCity: 'Ahmedabad',
      isExistingLoad: true,
    },
    {
      consignmentId: 'b',
      estimatedDeliveryAt: '2026-12-10T04:00:00Z',
      destinationCity: 'Vadodara',
      isExistingLoad: false,
    },
  ],
};
beforeEach(() => {
  mocks.get.mockResolvedValue(data);
  mocks.post.mockResolvedValue(preview);
  mocks.put.mockResolvedValue({});
});
it.each([
  'negative-weight',
  'negative-volume',
  'wrong-trip',
  'wrong-request',
  'missing-capacity',
])('rejects %s preview without enabling a claim', async (kind) => {
  const result = { ...preview, capacity: { ...preview.capacity } } as Record<
    string,
    any
  >;
  if (kind === 'negative-weight') result.capacity.remainingWeightKg = -1;
  if (kind === 'negative-volume') result.capacity.remainingVolumeM3 = -1;
  if (kind === 'wrong-trip') result.tripId = 'other-trip';
  if (kind === 'wrong-request') result.requestId = 'other-request';
  if (kind === 'missing-capacity') delete result.capacity;
  mocks.post.mockResolvedValue(result);
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <ActivePooling
        businessId="fleet"
        userId="owner"
        initialTripId="trip-a"
        initialRequestId="request-b"
        lockSelection
      />
    </QueryClientProvider>,
  );
  await screen.findByText(/Pooling calculation is incomplete/);
  expect(
    screen.getByRole('button', { name: 'Assign this vehicle' }),
  ).toBeDisabled();
  expect(
    mocks.post.mock.calls.every(
      (call) => call[0] === '/api/v1/fleet/pooling/preview',
    ),
  ).toBe(true);
});
const mount = (initialRequestId = '') =>
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <ActivePooling
        businessId="fleet-a"
        userId="owner-a"
        initialRequestId={initialRequestId}
      />
    </QueryClientProvider>,
  );
const selectPair = async () => {
  await screen.findByText(/MH-01-TEST · Test Driver · TRIP-A/);
  fireEvent.change(screen.getByLabelText('Travelling truck'), {
    target: { value: 'trip-a' },
  });
  await screen.findByRole('option', { name: /REQUEST-B/ });
  fireEvent.change(screen.getByLabelText('Planned load'), {
    target: { value: 'request-b' },
  });
};
const ready = async () => {
  await selectPair();
  await screen.findByText('Extra driving: 50.8 km · 66 minutes');
};
it.each([{ remainingLegs: 'invalid' }, { legs: [null] }])(
  'rejects malformed optional road legs before rendering or claiming (%j)',
  async (extra) => {
    mocks.post.mockResolvedValue({ ...preview, ...extra });
    mount();
    await selectPair();
    await screen.findByText(/Pooling calculation is incomplete/);
    expect(screen.getByText('Assign this vehicle')).toBeDisabled();
    expect(mocks.post).toHaveBeenCalledTimes(1);
  },
);
it('treats a wrong-trip claim response as uncertain and retries the exact same attempt', async () => {
  const busy = vi.fn(),
    onAdded = vi.fn();
  mocks.post
    .mockResolvedValueOnce(preview)
    .mockResolvedValueOnce({ tripId: 'wrong-trip' })
    .mockResolvedValueOnce({ tripId: 'trip-a', assignmentId: 'assignment-a' });
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <ActivePooling
        businessId="fleet-a"
        userId="owner-a"
        onBusyChange={busy}
        onAdded={onAdded}
      />
    </QueryClientProvider>,
  );
  await ready();
  fireEvent.click(screen.getByRole('checkbox'));
  fireEvent.click(screen.getByText('Assign this vehicle'));
  await screen.findByText(/Booking result is not confirmed/);
  expect(onAdded).not.toHaveBeenCalled();
  expect(busy).toHaveBeenLastCalledWith(true);
  fireEvent.click(screen.getByRole('button', { name: 'Retry assignment' }));
  await waitFor(() =>
    expect(onAdded).toHaveBeenCalledWith('trip-a', 'assignment-a'),
  );
  expect(mocks.post.mock.calls[2][1]).toEqual(mocks.post.mock.calls[1][1]);
  expect(mocks.post.mock.calls[2][2].idempotencyKey).toBe(
    mocks.post.mock.calls[1][2].idempotencyKey,
  );
});
it('disables assignment when a parent refresh has unconfirmed request facts', async () => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const page = render(
    <QueryClientProvider client={client}>
      <ActivePooling businessId="fleet-a" userId="owner-a" />
    </QueryClientProvider>,
  );
  await ready();
  fireEvent.click(screen.getByRole('checkbox'));
  expect(screen.getByText('Assign this vehicle')).toBeEnabled();
  page.rerender(
    <QueryClientProvider client={client}>
      <ActivePooling businessId="fleet-a" userId="owner-a" suspended />
    </QueryClientProvider>,
  );
  expect(screen.getByText('Assign this vehicle')).toBeDisabled();
  expect(screen.getByText('Recalculate route')).toBeDisabled();
  expect(mocks.post).toHaveBeenCalledTimes(1);
});
it('automatically calculates from the selected IDs without policy inputs or manual notes', async () => {
  mount();
  await ready();
  expect(mocks.post).toHaveBeenCalledTimes(1);
  expect(mocks.post.mock.calls[0]).toEqual([
    '/api/v1/fleet/pooling/preview',
    {
      fleetBusinessId: 'fleet-a',
      tripId: 'trip-a',
      requestId: 'request-b',
      operation: 'ADD',
    },
    { timeoutMs: 60000 },
  ]);
  expect(
    screen.queryByLabelText('Maximum extra distance (km)'),
  ).not.toBeInTheDocument();
  expect(
    screen.queryByLabelText('Maximum extra travel (minutes)'),
  ).not.toBeInTheDocument();
  expect(
    screen.queryByLabelText('Service allowance (minutes)'),
  ).not.toBeInTheDocument();
  expect(screen.getByText('Assign this vehicle')).toBeDisabled();
  expect(screen.getByText(/Existing order · Ahmedabad/)).toBeInTheDocument();
  expect(screen.getByText(/New pickup · Vadodara/)).toBeInTheDocument();
});
it('confirms the existing assignment after a fit/access acknowledgement with no written note', async () => {
  mocks.post
    .mockResolvedValueOnce(preview)
    .mockResolvedValueOnce({ tripId: 'trip-a', assignmentId: 'assignment-a' });
  mount();
  await ready();
  fireEvent.click(screen.getByRole('checkbox'));
  fireEvent.click(screen.getByText('Assign this vehicle'));
  await screen.findByText(/Driver notification queued/);
  expect(mocks.post.mock.calls[1][1]).toEqual({
    fleetBusinessId: 'fleet-a',
    operation: 'ADD',
    tripId: 'trip-a',
    requestId: 'request-b',
    previewId: 'preview-b',
    expectedTripVersion: 7,
    expectedCargoVersion: 3,
    expectedFreightEstimateId: 'price-b',
    physicalFitConfirmed: true,
  });
  expect(mocks.post.mock.calls[1][2].idempotencyKey).toMatch(/^pool-/);
});
it('preserves the exact claim/key after lost responses and an in-progress retry', async () => {
  mocks.post
    .mockResolvedValueOnce(preview)
    .mockRejectedValueOnce(ApiError.networkError('Response lost'))
    .mockRejectedValueOnce(
      ApiError.fromResponse(409, {
        error: { code: 'REQUEST_IN_PROGRESS', message: 'Pending' },
      }),
    )
    .mockResolvedValueOnce({ tripId: 'trip-a' });
  mount();
  await ready();
  fireEvent.click(screen.getByRole('checkbox'));
  fireEvent.click(screen.getByText('Assign this vehicle'));
  await screen.findByText(/Booking result is not confirmed/);
  expect(screen.getByLabelText('Review note')).toBeDisabled();
  expect(screen.getByText('Recalculate route')).toBeDisabled();
  fireEvent.click(screen.getByText('Retry assignment'));
  await waitFor(() => expect(mocks.post).toHaveBeenCalledTimes(3));
  await waitFor(() =>
    expect(screen.getByText('Retry assignment')).toBeEnabled(),
  );
  fireEvent.click(screen.getByText('Retry assignment'));
  await screen.findByText(/Driver notification queued/);
  expect(mocks.post.mock.calls[2]).toEqual(mocks.post.mock.calls[1]);
  expect(mocks.post.mock.calls[3]).toEqual(mocks.post.mock.calls[1]);
});
it('shows a real calculation failure, keeps assignment disabled and supports retry', async () => {
  mocks.post
    .mockRejectedValueOnce(new Error('Delivery deadline cannot be met'))
    .mockResolvedValueOnce(preview);
  mount();
  await selectPair();
  await screen.findByText('Delivery deadline cannot be met');
  expect(screen.getByText('Assign this vehicle')).toBeDisabled();
  fireEvent.click(screen.getByText('Recalculate route'));
  await screen.findByText('Extra driving: 50.8 km · 66 minutes');
  expect(mocks.post).toHaveBeenCalledTimes(2);
});
it('directs reconciliation without claiming success for an unknown booking outcome', async () => {
  mocks.post.mockResolvedValueOnce(preview).mockRejectedValueOnce(
    ApiError.fromResponse(409, {
      error: { code: 'REQUEST_RECONCILIATION_REQUIRED', message: 'Unknown' },
    }),
  );
  mount();
  await ready();
  fireEvent.click(screen.getByRole('checkbox'));
  fireEvent.click(screen.getByText('Assign this vehicle'));
  await screen.findByText(
    /Do not start a new booking until the original request is reconciled/,
  );
  expect(screen.queryByText(/Load added to trip/)).not.toBeInTheDocument();
});
it('does not calculate or assign until both truck and load are selected', async () => {
  mount();
  await screen.findByText(/MH-01-TEST · Test Driver · TRIP-A/);
  expect(mocks.post).not.toHaveBeenCalled();
  expect(screen.getByText('Assign this vehicle')).toBeDisabled();
});
it('explains empty discovery and permits retry when discovery fails', async () => {
  mocks.get.mockRejectedValue(new Error('Discovery unavailable'));
  mount();
  await screen.findByRole('alert');
  expect(screen.getByText('Retry pooling')).toBeInTheDocument();
  expect(mocks.post).not.toHaveBeenCalled();
});
it('hides a load for this Fleet and clears its selection without claiming it', async () => {
  mount();
  await ready();
  fireEvent.click(screen.getByText('Decline / hide'));
  await waitFor(() =>
    expect(mocks.put).toHaveBeenCalledWith(
      '/api/v1/fleet/pooling/request-b/visibility',
      { fleetBusinessId: 'fleet-a', hidden: true },
    ),
  );
  expect(screen.getByLabelText('Planned load')).toHaveValue('');
  expect(mocks.post).toHaveBeenCalledTimes(1);
});
it('can stop accepting new opportunities without cancelling an assignment', async () => {
  mount();
  await screen.findByText(/MH-01-TEST · Test Driver · TRIP-A/);
  fireEvent.click(screen.getByText('Stop showing this truck new loads'));
  await waitFor(() =>
    expect(mocks.put).toHaveBeenCalledWith(
      '/api/v1/fleet/vehicles/truck-a/pooling',
      { fleetBusinessId: 'fleet-a', acceptingMoreLoads: false },
    ),
  );
});
it('carries a selected request without automatically claiming or choosing a truck', async () => {
  mount('request-b');
  await screen.findByText(/MH-01-TEST · Test Driver · TRIP-A/);
  expect(screen.getByLabelText('Planned load')).toHaveValue('request-b');
  expect(mocks.post).not.toHaveBeenCalled();
});
it('explains an unavailable request and does not substitute another load', async () => {
  mount('missing');
  await screen.findByText(/selected request is not available/);
  expect(screen.getByText('Assign this vehicle')).toBeDisabled();
  expect(mocks.post).not.toHaveBeenCalled();
});
it('lets a live calculation assess uploaded GPS even if discovery had an older GPS warning', async () => {
  mocks.get.mockResolvedValue({
    ...data,
    trips: [{ ...data.trips[0], gpsReady: false }],
  });
  mount();
  await ready();
  expect(mocks.post).toHaveBeenCalledTimes(1);
});

it('plans saved-packing cargo while clearly disclosing pending Seller readiness', async () => {
  mocks.get.mockResolvedValue({
    ...data,
    requests: [
      { ...data.requests[0], planningEligible: true, pickupReady: false },
    ],
  });
  mocks.post.mockResolvedValue({
    ...preview,
    readinessUncertain: true,
    deliveryEstimates: preview.deliveryEstimates.map((e) => ({
      ...e,
      conditionalOnReadiness: true,
    })),
  });
  mount();
  await ready();
  expect(
    screen.getByRole('option', { name: /Seller readiness pending/ }),
  ).toBeInTheDocument();
  expect(screen.getAllByText(/Conditional on Seller readiness/)).toHaveLength(
    2,
  );
});
it('previews and releases only an unpicked load with an explicit reason and matching operation', async () => {
  mocks.get.mockImplementation(async (path) =>
    path.includes('/pooling/trips/')
      ? {
          consignments: [
            {
              consignment_id: 'b',
              public_ref: 'PLANNED-B',
              request_id: 'request-b',
              unpicked: true,
            },
            {
              consignment_id: 'a',
              public_ref: 'LOADED-A',
              request_id: 'request-a',
              unpicked: false,
            },
          ],
        }
      : data,
  );
  mocks.post.mockResolvedValue({ ...preview, operation: 'REMOVE' });
  mount();
  await screen.findByText(/MH-01-TEST · Test Driver · TRIP-A/);
  fireEvent.change(screen.getByLabelText('Travelling truck'), {
    target: { value: 'trip-a' },
  });
  fireEvent.change(screen.getByLabelText('Route action'), {
    target: { value: 'REMOVE' },
  });
  await screen.findByRole('option', { name: 'PLANNED-B' });
  expect(
    screen.queryByRole('option', { name: 'LOADED-A' }),
  ).not.toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Assigned load'), {
    target: { value: 'request-b' },
  });
  fireEvent.click(screen.getByText('Recalculate route'));
  await screen.findByText(/Extra driving:/);
  fireEvent.click(screen.getByRole('checkbox'));
  expect(
    screen.getByRole('button', { name: 'Release unpicked load' }),
  ).toBeDisabled();
  fireEvent.change(screen.getByLabelText('Review note'), {
    target: {
      value:
        'Seller delayed readiness; retain accepted commitment and reschedule.',
    },
  });
  mocks.post.mockResolvedValue({ tripId: 'trip-a' });
  fireEvent.click(
    screen.getByRole('button', { name: 'Release unpicked load' }),
  );
  await screen.findByText(/Route updated for trip/);
  expect(mocks.post.mock.calls[1][1]).toMatchObject({
    operation: 'REMOVE',
    requestId: 'request-b',
    physicalFitConfirmed: true,
    operatorReviewNote: expect.stringContaining('Seller delayed'),
  });
});
it('rejects a preview for a different route action', async () => {
  mocks.post.mockResolvedValue({ ...preview, operation: 'REMOVE' });
  mount();
  await selectPair();
  await screen.findByRole('alert');
  expect(screen.getByText('Assign this vehicle')).toBeDisabled();
});

const searchPolicy = {
  radiusM: 200000,
  metric: 'WGS84_GEODESIC_TO_TRUCK_OR_REMAINING_ROAD_V1',
  tripId: 'trip-a',
  status: 'READY',
  routeGeometryStatus: 'COMPLETE',
  gpsMaximumAccuracyM: 200,
  gpsMaximumAgeSeconds: 600,
};
it('shows selected truck search distance independently from GPS accuracy and actual extra driving', async () => {
  mocks.get.mockResolvedValue({
    ...data,
    pickupSearch: searchPolicy,
    trips: [
      {
        ...data.trips[0],
        gpsReady: true,
        gpsAccuracyM: 180,
        gpsAgeSeconds: 60,
      },
    ],
    requests: [
      {
        ...data.requests[0],
        pickupProximity: {
          radiusM: 200000,
          truckDistanceM: 300000,
          remainingRouteDistanceM: 14000,
          withinRange: true,
          status: 'WITHIN_RANGE',
          routeGeometryStatus: 'COMPLETE',
        },
      },
    ],
  });
  mount();
  await ready();
  expect(screen.getByText(/Pickup search range: 200 km/)).toBeInTheDocument();
  expect(
    screen.getByText(/GPS accuracy requirement: 200 m/),
  ).toBeInTheDocument();
  expect(screen.getByText(/300.00 km from truck/)).toHaveTextContent(
    '14.00 km from remaining route',
  );
  expect(screen.getByText(/60 seconds old/)).toHaveTextContent(
    '180 m accuracy',
  );
  expect(mocks.get).toHaveBeenCalledWith('/api/v1/fleet/pooling', {
    params: expect.objectContaining({ searchTripId: 'trip-a' }),
  });
});
it('retires a displayed preview when refreshed search policy changes without spending another automatic road calculation', async () => {
  let radius = 200000;
  mocks.get.mockImplementation(() =>
    Promise.resolve({
      ...data,
      pickupSearch: { ...searchPolicy, radiusM: radius },
    }),
  );
  mount();
  await ready();
  radius = 201000;
  fireEvent.click(
    screen.getByRole('button', { name: 'Refresh pickup search' }),
  );
  await screen.findByText(/Pickup search range: 201 km/);
  expect(
    screen.queryByText('Extra driving: 50.8 km · 66 minutes'),
  ).not.toBeInTheDocument();
  expect(
    screen.getByRole('button', { name: 'Assign this vehicle' }),
  ).toBeDisabled();
  expect(mocks.post).toHaveBeenCalledTimes(1);
});
it('explains exact out-of-range requests and never starts a road preview for them', async () => {
  mocks.get.mockResolvedValue({
    ...data,
    pickupSearch: searchPolicy,
    requests: [
      {
        ...data.requests[0],
        planningEligible: false,
        blocker: {
          code: 'PICKUP_OUTSIDE_SEARCH_RANGE',
          responsibleRole: 'FLEET',
        },
        pickupProximity: {
          radiusM: 200000,
          truckDistanceM: 300000,
          remainingRouteDistanceM: 250000,
          withinRange: false,
          status: 'OUTSIDE_RANGE',
          routeGeometryStatus: 'COMPLETE',
        },
      },
    ],
  });
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <ActivePooling
        businessId="fleet"
        userId="owner"
        initialTripId="trip-a"
        initialRequestId="request-b"
        lockSelection
      />
    </QueryClientProvider>,
  );
  await screen.findByText(/This pickup is outside the selected truck/);
  expect(mocks.post).not.toHaveBeenCalled();
  expect(
    screen.getByRole('button', { name: 'Assign this vehicle' }),
  ).toBeDisabled();
});

it('edits remaining stop order and requires the same order in preview and claim', async () => {
  mocks.get.mockImplementation(async (path) =>
    path.includes('/pooling/trips/')
      ? {
          consignments: [
            {
              consignment_id: 'b',
              public_ref: 'PLANNED-B',
              request_id: 'request-b',
              unpicked: false,
            },
          ],
          route: {
            tripVersion: 7,
            tripStatus: 'IN_PROGRESS',
            completedStopCount: 1,
            currentStopLocked: false,
            pendingStops: [
              {
                id: 'gate-a',
                kind: 'DROP',
                sequence: 1,
                label: 'Gate A',
                cargoRefs: ['A'],
                locked: false,
                splitDropId: null,
              },
              {
                id: 'gate-b',
                kind: 'DROP',
                sequence: 2,
                label: 'Gate B',
                cargoRefs: ['B'],
                locked: false,
                splitDropId: null,
              },
            ],
          },
        }
      : data,
  );
  mount();
  await screen.findByText(/MH-01-TEST · Test Driver · TRIP-A/);
  fireEvent.change(screen.getByLabelText('Travelling truck'), {
    target: { value: 'trip-a' },
  });
  fireEvent.change(screen.getByLabelText('Route action'), {
    target: { value: 'REPLAN' },
  });
  await screen.findByRole('option', { name: 'PLANNED-B' });
  fireEvent.change(screen.getByLabelText('Assigned load'), {
    target: { value: 'request-b' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Move Gate B earlier' }));
  mocks.post.mockResolvedValue({
    ...preview,
    operation: 'REPLAN',
    pendingStopIds: ['gate-b', 'gate-a'],
    preservedStopCount: 1,
    stops: [
      { id: 'done', kind: 'PICKUP', address: {} },
      { id: 'gate-b', kind: 'DROP', address: {} },
      { id: 'gate-a', kind: 'DROP', address: {} },
    ],
  });
  fireEvent.click(screen.getByText('Recalculate route'));
  await screen.findByText(/Extra driving:/);
  expect(
    mocks.post.mock.calls[mocks.post.mock.calls.length - 1][1],
  ).toMatchObject({
    operation: 'REPLAN',
    pendingStopIds: ['gate-b', 'gate-a'],
  });
  fireEvent.click(screen.getByRole('checkbox'));
  fireEvent.click(screen.getByRole('button', { name: 'Move Gate B later' }));
  expect(
    screen.getByRole('button', { name: 'Apply remaining route' }),
  ).toBeDisabled();
  mocks.post.mockResolvedValue({
    ...preview,
    operation: 'REPLAN',
    pendingStopIds: ['gate-a', 'gate-b'],
    preservedStopCount: 1,
    stops: [
      { id: 'done', kind: 'PICKUP', address: {} },
      { id: 'gate-a', kind: 'DROP', address: {} },
      { id: 'gate-b', kind: 'DROP', address: {} },
    ],
  });
  fireEvent.click(screen.getByText('Recalculate route'));
  await screen.findByText(/Extra driving:/);
  fireEvent.click(screen.getByRole('checkbox'));
  mocks.post.mockResolvedValue({ tripId: 'trip-a' });
  fireEvent.click(
    screen.getByRole('button', { name: 'Apply remaining route' }),
  );
  await screen.findByText(/Route updated for trip/);
  expect(
    mocks.post.mock.calls[mocks.post.mock.calls.length - 1][1],
  ).toMatchObject({
    operation: 'REPLAN',
    pendingStopIds: ['gate-a', 'gate-b'],
    physicalFitConfirmed: true,
  });
});

it('preserves an edited draft across background route changes and requires explicit reload', async () => {
  const route = {
    tripVersion: 7,
    tripStatus: 'IN_PROGRESS',
    completedStopCount: 1,
    currentStopLocked: false,
    pendingStops: [
      {
        id: 'gate-a',
        kind: 'DROP',
        sequence: 1,
        label: 'Gate A',
        cargoRefs: ['A'],
        locked: false,
        splitDropId: null,
      },
      {
        id: 'gate-b',
        kind: 'DROP',
        sequence: 2,
        label: 'Gate B',
        cargoRefs: ['B'],
        locked: false,
        splitDropId: null,
      },
    ],
  };
  const cargo = {
    consignment_id: 'b',
    public_ref: 'PLANNED-B',
    request_id: 'request-b',
    unpicked: false,
  };
  mocks.get.mockImplementation(async (path) =>
    path.includes('/pooling/trips/') ? { route, consignments: [cargo] } : data,
  );
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <ActivePooling businessId="fleet-a" userId="owner-a" />
    </QueryClientProvider>,
  );
  await screen.findByText(/MH-01-TEST · Test Driver · TRIP-A/);
  fireEvent.change(screen.getByLabelText('Travelling truck'), {
    target: { value: 'trip-a' },
  });
  fireEvent.change(screen.getByLabelText('Route action'), {
    target: { value: 'REPLAN' },
  });
  await screen.findByRole('option', { name: 'PLANNED-B' });
  fireEvent.change(screen.getByLabelText('Assigned load'), {
    target: { value: 'request-b' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Move Gate B earlier' }));
  await act(async () =>
    client.setQueryData(
      ['fleet', 'pooling-trip-cargo', 'owner-a', 'fleet-a', 'trip-a'],
      {
        route: { ...route, tripVersion: 8, currentStopLocked: true },
        consignments: [cargo],
      },
    ),
  );
  expect(await screen.findByText(/saved route changed/)).toBeInTheDocument();
  expect(screen.getByText('Recalculate route')).toBeDisabled();
  expect(
    screen.getByRole('button', { name: 'Move Gate B later' }),
  ).toBeDisabled();
  expect(mocks.post).not.toHaveBeenCalled();
  client.clear();
});

it('rejects a preview whose echoed order matches but actual remaining stops differ', () => {
  expect(() =>
    validatePoolingPreview(
      {
        ...preview,
        operation: 'REPLAN',
        pendingStopIds: ['gate-b', 'gate-a'],
        preservedStopCount: 1,
        stops: [
          { id: 'done', kind: 'PICKUP', address: {} },
          { id: 'gate-a', kind: 'DROP', address: {} },
          { id: 'gate-b', kind: 'DROP', address: {} },
        ],
      },
      'trip-a',
      'request-b',
      'REPLAN',
      ['gate-b', 'gate-a'],
    ),
  ).toThrow(/incomplete/);
});
