import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { httpClient } from '@/api/client/httpClient';
import {
  referenceCategories,
  referenceModels,
} from '@/features/vehicles/referenceFixtures';
import { beforeEach, afterEach, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import { SelectVehiclePage } from './view';
import { transportRequestService } from '@/services/transportRequest.service';
import { vehicleService } from '@/services/vehicle.service';
import * as fitService from '@/features/vehicle-fit/service';

vi.mock('@/context/AuthContext', () => ({
  useAuth: () => ({ session: { userId: 'owner' } }),
}));
vi.mock('@/api/repositories/apiOwner.repository', () => ({
  apiOwnerRepository: { getActiveBusinessId: () => 'fleet' },
}));
beforeEach(() => {
  vi.spyOn(fitService, 'readVehicleFit').mockResolvedValue({
    requestId: 'request-1',
    requestStatus: 'ACCEPTED',
    consignmentId: 'cargo',
    cargoVersion: 3,
    packingVersion: 1,
    window: null,
    assessedAt: '2026-12-11T10:00:00Z',
    binding: false,
    candidates: ['vehicle-1', 'vehicle', 'truck-a'].map((vehicleId) => ({
      vehicleId,
      cargoVersion: 3,
      packingVersion: 1,
      staticChecksPassed: true,
      reasons: [],
      windowAssessment: 'NOT_CHECKED',
      physicalFitReviewRequired: true,
      scheduleAndReservationReviewRequired: true,
      binding: false,
    })),
  } as never);
  vi.spyOn(httpClient, 'get').mockResolvedValue({
    trips: [],
    requests: [],
  } as never);
});
afterEach(() => vi.restoreAllMocks());

const request = {
  id: 'request-1',
  displayRef: 'REQ-1',
  cargo: { weightTonnes: 10, weightKg: 10000, volumeM3: 20 },
};

function renderSelection() {
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <MemoryRouter initialEntries={['/requests/request-1/select']}>
        <Routes>
          <Route path="/requests/:id/select" element={<SelectVehiclePage />} />
          <Route
            path="/assignments/assignment-a"
            element={<div>Updated assignment detail</div>}
          />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

it('shows a retryable eligibility failure, then permits keyboard-accessible vehicle selection', async () => {
  vi.spyOn(transportRequestService, 'getRequestById').mockResolvedValue(
    request as never,
  );
  const eligibility = vi
    .spyOn(vehicleService, 'checkEligibility')
    .mockRejectedValueOnce(new Error('Eligibility API unavailable'))
    .mockResolvedValueOnce([
      {
        isEligible: true,
        reasons: [],
        vehicle: {
          id: 'vehicle-1',
          registrationNumber: 'MH01AB1234',
          bodyType: 'CLOSED',
          capacity: { payloadTonnes: 15, volumeM3: 30 },
        },
      },
    ] as never);
  renderSelection();
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Eligibility API unavailable',
  );
  fireEvent.click(screen.getByRole('button', { name: 'Retry vehicle check' }));
  const vehicle = await screen.findByRole('button', { name: /MH01AB1234/ });
  expect(vehicle).toHaveAttribute('aria-pressed', 'true');
  expect(screen.getByTestId('continue-to-driver-btn')).toBeEnabled();
  expect(eligibility).toHaveBeenCalledTimes(2);
});

it('blocks vehicle selection until cargo measurements are recorded', async () => {
  vi.spyOn(transportRequestService, 'getRequestById').mockResolvedValue({
    ...request,
    cargo: { weightTonnes: 0, weightKg: 0, volumeM3: 0 },
  } as never);
  const eligibility = vi.spyOn(vehicleService, 'checkEligibility');
  renderSelection();
  await waitFor(() =>
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Cargo weight and volume are missing',
    ),
  );
  expect(eligibility).not.toHaveBeenCalled();
});
it('does not continue with locally eligible capacity while authoritative fit is unavailable', async () => {
  vi.spyOn(transportRequestService, 'getRequestById').mockResolvedValue(
    request as never,
  );
  vi.spyOn(vehicleService, 'checkEligibility').mockResolvedValue([
    {
      isEligible: true,
      reasons: [],
      vehicle: {
        id: 'vehicle-1',
        registrationNumber: 'MH01AB1234',
        bodyType: 'CLOSED',
        capacity: { payloadTonnes: 15, volumeM3: 30 },
      },
    },
  ] as never);
  vi.mocked(fitService.readVehicleFit).mockRejectedValueOnce(
    new Error('Fit service unavailable'),
  );
  renderSelection();
  await screen.findByText(/Fit service unavailable/);
  expect(screen.getByTestId('continue-to-driver-btn')).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: 'Retry fit preview' }));
  await waitFor(() =>
    expect(screen.getByTestId('continue-to-driver-btn')).toBeEnabled(),
  );
});

it('displays the selected catalogue manufacturer/model beside independently declared small-vehicle capacity', async () => {
  vi.spyOn(httpClient, 'get').mockImplementation(
    async (path) =>
      (path === '/api/v1/fleet/pooling'
        ? { trips: [], requests: [] }
        : path.endsWith('vehicle-categories')
          ? referenceCategories
          : referenceModels) as never,
  );
  vi.spyOn(transportRequestService, 'getRequestById').mockResolvedValue({
    ...request,
    cargo: { weightKg: 50, weightTonnes: 0.05, volumeM3: 0.3 },
  } as never);
  vi.spyOn(vehicleService, 'checkEligibility').mockResolvedValue([
    {
      isEligible: true,
      reasons: [],
      vehicle: {
        id: 'vehicle',
        registrationNumber: 'MH01AB1234',
        bodyType: 'TWO_WHEELER',
        vehicleModelId: referenceModels[0]!.id,
        capacity: { payloadTonnes: 0.07, volumeM3: 0.4 },
      },
    },
  ] as never);
  renderSelection();
  expect(
    await screen.findByText('Cargo Maker · Cargo cycle'),
  ).toBeInTheDocument();
  expect(screen.getByText(/payload 0.07 t/)).toBeInTheDocument();
});

const travelling = {
  trips: [
    {
      id: 'trip-a',
      public_ref: 'TRIP-A',
      vehicle_id: 'truck-a',
      registration_number: 'MH04QA1001',
      driver_name: 'Existing Driver A',
      accepting_pool_loads: true,
      gpsReady: false,
    },
  ],
  requests: [
    {
      id: 'request-1',
      public_ref: 'REQUEST-B',
      origin: { city: 'Surat' },
      destination: { city: 'Vadodara' },
      weight_kg: '1000',
      volume_m3: '2',
      hidden: false,
    },
  ],
};
const poolPreview = {
  tripId: 'trip-a',
  requestId: 'request-1',
  previewId: 'preview-a',
  tripVersion: 7,
  cargoVersion: 3,
  freightEstimateId: 'freight-b',
  freightAmountMinor: '10000',
  tripFreightAmountMinor: '20000',
  extraDistanceM: 4000,
  extraDurationSeconds: 900,
  capacity: { remainingWeightKg: 8000, remainingVolumeM3: 10 },
  stops: [{ kind: 'PICKUP', address: { city: 'Surat' } }],
  notice: 'Reviewed route',
};
async function selectTravellingTruck() {
  vi.mocked(httpClient.get).mockResolvedValue(travelling as never);
  vi.spyOn(transportRequestService, 'getRequestById').mockResolvedValue(
    request as never,
  );
  vi.spyOn(vehicleService, 'checkEligibility').mockResolvedValue([
    {
      isEligible: false,
      reasons: ['Booking conflict: Active assignment TRIP-A'],
      vehicle: {
        id: 'truck-a',
        registrationNumber: 'MH04QA1001',
        bodyType: 'CLOSED',
        capacity: { payloadTonnes: 15, volumeM3: 30 },
      },
    },
  ] as never);
  renderSelection();
  fireEvent.click(await screen.findByTestId('pooling-vehicle-MH04QA1001'));
  expect(
    screen.queryByText(/No idle truck is available/),
  ).not.toBeInTheDocument();
  expect(screen.queryByText(/NOT ELIGIBLE/)).not.toBeInTheDocument();
  expect(
    screen.queryByText(/Booking conflict: Active assignment TRIP-A/),
  ).not.toBeInTheDocument();
  expect(
    screen.queryByTestId('vehicle-ineligible-MH04QA1001'),
  ).not.toBeInTheDocument();
  expect(
    screen.queryByTestId('continue-to-driver-btn'),
  ).not.toBeInTheDocument();
  expect(
    await screen.findByText(/Existing Driver: Existing Driver A/),
  ).toHaveTextContent('Existing Driver A');
  expect(screen.queryByLabelText('Travelling truck')).not.toBeInTheDocument();
  expect(screen.queryByLabelText('Ready load')).not.toBeInTheDocument();
}
it('selects the occupied truck, previews on the same page and claims only its existing trip', async () => {
  const post = vi
    .spyOn(httpClient, 'post')
    .mockResolvedValueOnce(poolPreview as never)
    .mockResolvedValueOnce({
      tripId: 'trip-a',
      assignmentId: 'assignment-a',
    } as never);
  await selectTravellingTruck();
  await screen.findByText('Extra driving: 4.0 km · 15 minutes');
  fireEvent.click(screen.getByRole('checkbox'));
  fireEvent.change(screen.getByLabelText('Review note'), {
    target: { value: 'Checked cargo and delivery windows for both orders.' },
  });
  fireEvent.click(screen.getByText('Assign this vehicle'));
  await screen.findByText('Vehicle assigned to this order');
  expect(post.mock.calls.map(([path]) => path)).toEqual([
    '/api/v1/fleet/pooling/preview',
    '/api/v1/fleet/pooling/claim',
  ]);
  expect(post.mock.calls[0]?.[1]).toMatchObject({
    tripId: 'trip-a',
    requestId: 'request-1',
  });
  expect(post.mock.calls[1]?.[1]).toMatchObject({
    tripId: 'trip-a',
    requestId: 'request-1',
    expectedTripVersion: 7,
    previewId: 'preview-a',
  });
  fireEvent.click(screen.getByRole('button', { name: 'Open updated trip' }));
  await screen.findByText('Updated assignment detail');
});
it('keeps the travelling truck selected and shows the real route rejection', async () => {
  vi.spyOn(httpClient, 'post').mockRejectedValue(
    new Error('Insertion exceeds allowed extra travel time'),
  );
  await selectTravellingTruck();
  await screen.findByText('Insertion exceeds allowed extra travel time');
  expect(screen.getByTestId('pooling-vehicle-MH04QA1001')).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  expect(screen.getByText('Assign this vehicle')).toBeDisabled();
  expect(
    screen.queryByTestId('continue-to-driver-btn'),
  ).not.toBeInTheDocument();
});
it('shows a discovery failure instead of silently starting a second assignment', async () => {
  vi.mocked(httpClient.get).mockRejectedValue(
    new Error('Discovery unavailable'),
  );
  vi.spyOn(transportRequestService, 'getRequestById').mockResolvedValue(
    request as never,
  );
  vi.spyOn(vehicleService, 'checkEligibility').mockResolvedValue([]);
  const post = vi.spyOn(httpClient, 'post');
  renderSelection();
  await screen.findByText(/Travelling trucks could not be checked/);
  expect(screen.getByTestId('continue-to-driver-btn')).toBeDisabled();
  expect(post).not.toHaveBeenCalled();
});
