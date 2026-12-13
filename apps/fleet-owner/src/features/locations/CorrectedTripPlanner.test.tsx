import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock('@/api/client/httpClient', () => ({
  httpClient: mocks,
  generateIdempotencyKey: () => 'controlled-key',
}));
import { CorrectedTripPlanner } from './CorrectedTripPlanner';
const gate = (id: string) => ({
  city: id,
  sourceLocationId: id,
  sourceLocationVersion: 2,
  confirmationStatus: 'USER_CONFIRMED',
  latitude: 19,
  longitude: 73,
});
const audit = {
  trip: { id: 'trip', version: 7, planned_vehicle_id: null },
  cargo: [
    {
      id: 'consignment',
      origin: gate('seller-gate'),
      destination: gate('buyer-gate'),
    },
  ],
  stops: [],
};
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});
it('previews and commits booked consignment gates and server pricing, then refreshes the exact trip', async () => {
  mocks.get.mockImplementation((path: string) =>
    Promise.resolve(
      path.includes('vehicles')
        ? [
            {
              id: 'vehicle',
              registration_number: 'VT01TEST',
              status: 'AVAILABLE',
            },
          ]
        : [],
    ),
  );
  mocks.post.mockImplementation((path: string) =>
    Promise.resolve(
      path.includes('preview')
        ? { distanceM: 12000, durationSeconds: 600, truckSafe: false }
        : { tripId: 'trip' },
    ),
  );
  const refresh = vi.fn().mockResolvedValue(undefined);
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <CorrectedTripPlanner
        businessId="fleet"
        userId="owner"
        audit={audit}
        refresh={refresh}
      />
    </QueryClientProvider>,
  );
  fireEvent.click(
    screen.getByRole('button', { name: 'Preview provider road route' }),
  );
  await screen.findByText(/12.0 km/);
  await screen.findByRole('option', { name: 'VT01TEST' });
  fireEvent.change(screen.getByLabelText('Vehicle'), {
    target: { value: 'vehicle' },
  });
  fireEvent.change(screen.getByRole('textbox'), {
    target: {
      value:
        'Reviewed exact gate order, physical cargo fit and truck road access.',
    },
  });
  fireEvent.click(screen.getByRole('checkbox'));
  fireEvent.click(
    screen.getByRole('button', { name: 'Save reviewed road route' }),
  );
  await waitFor(() => expect(refresh).toHaveBeenCalled());
  const payload = mocks.post.mock.calls.find(([path]) =>
    path.endsWith('/route/road'),
  )![1];
  expect(payload).toMatchObject({
    expectedTripVersion: 7,
    vehicleId: 'vehicle',
    legs: [{ consignmentIds: ['consignment'] }],
    operatorReviewConfirmed: true,
  });
  expect(payload).not.toHaveProperty('distanceM');
  expect(payload).not.toHaveProperty('amountMinor');
  expect(mocks.get).toHaveBeenCalledWith('/api/v1/vehicles', {
    params: { businessId: 'fleet' },
  });
});
