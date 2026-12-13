import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { Vehicle } from '@/models';
import {
  createErrorFeedback,
  createSuccessFeedback,
} from '@/services/operationFeedback';
import { VehicleAvailabilityPage } from './view';

const mocks = vi.hoisted(() => ({
  userId: 'user-one',
  businessId: 'business-one',
  listVehicles: vi.fn(),
  safeUpdateAvailability: vi.fn(),
}));

vi.mock('@/context/AuthContext', () => ({
  useAuth: () => ({ session: { user: { userId: mocks.userId } } }),
}));
vi.mock('@/api/repositories/apiOwner.repository', () => ({
  apiOwnerRepository: { getActiveBusinessId: () => mocks.businessId },
}));
vi.mock('@/services/vehicle.service', () => ({
  vehicleService: {
    listVehicles: mocks.listVehicles,
    safeUpdateAvailability: mocks.safeUpdateAvailability,
  },
}));

const vehicle = {
  id: 'vehicle-one',
  registrationNumber: 'MH-01-AB-1234',
  status: 'AVAILABLE',
} as Vehicle;

function renderPage() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const result = render(
    <QueryClientProvider client={client}>
      <VehicleAvailabilityPage />
    </QueryClientProvider>,
  );
  return { ...result, client };
}

beforeEach(() => {
  mocks.userId = 'user-one';
  mocks.businessId = 'business-one';
  mocks.listVehicles.mockReset();
  mocks.safeUpdateAvailability.mockReset();
});
afterEach(cleanup);

it('shows a retryable read failure without fabricated availability or history', async () => {
  mocks.listVehicles
    .mockRejectedValueOnce(new Error('API unavailable'))
    .mockResolvedValueOnce([vehicle]);
  renderPage();
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'could not be loaded',
  );
  expect(screen.queryByText('MH-01-AB-1234')).not.toBeInTheDocument();
  expect(
    screen.queryByText('RECENT AVAILABILITY CHANGES'),
  ).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  expect(await screen.findByText('MH-01-AB-1234')).toBeInTheDocument();
});

it('keeps a failed availability change visible and does not claim success', async () => {
  mocks.listVehicles.mockResolvedValue([vehicle]);
  mocks.safeUpdateAvailability.mockResolvedValue(
    createErrorFeedback<Vehicle>('Active assignment prevents this change.'),
  );
  renderPage();
  fireEvent.click(
    await screen.findByRole('button', {
      name: 'Mark MH-01-AB-1234 unavailable',
    }),
  );
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Active assignment',
  );
  expect(mocks.listVehicles).toHaveBeenCalledTimes(1);
  expect(
    screen.getByRole('button', { name: 'Mark MH-01-AB-1234 unavailable' }),
  ).toBeInTheDocument();
});

it('refetches the same business after a confirmed change', async () => {
  mocks.listVehicles
    .mockResolvedValueOnce([vehicle])
    .mockResolvedValueOnce([{ ...vehicle, status: 'UNAVAILABLE' }]);
  mocks.safeUpdateAvailability.mockResolvedValue(
    createSuccessFeedback(
      { ...vehicle, status: 'UNAVAILABLE' },
      'Availability updated.',
    ),
  );
  renderPage();
  fireEvent.click(
    await screen.findByRole('button', {
      name: 'Mark MH-01-AB-1234 unavailable',
    }),
  );
  expect(await screen.findByRole('status')).toHaveTextContent(
    'Availability updated.',
  );
  expect(
    await screen.findByRole('button', { name: 'Mark MH-01-AB-1234 available' }),
  ).toBeInTheDocument();
  expect(mocks.safeUpdateAvailability).toHaveBeenCalledWith(
    'vehicle-one',
    'UNAVAILABLE',
  );
});

it('does not show the previous business vehicles after a workspace switch', async () => {
  let resolveSecond!: (value: Vehicle[]) => void;
  mocks.listVehicles.mockResolvedValueOnce([vehicle]).mockImplementationOnce(
    () =>
      new Promise<Vehicle[]>((resolve) => {
        resolveSecond = resolve;
      }),
  );
  const { rerender, client } = renderPage();
  expect(await screen.findByText('MH-01-AB-1234')).toBeInTheDocument();
  mocks.businessId = 'business-two';
  rerender(
    <QueryClientProvider client={client}>
      <VehicleAvailabilityPage />
    </QueryClientProvider>,
  );
  expect(screen.queryByText('MH-01-AB-1234')).not.toBeInTheDocument();
  expect(screen.getByText('Loading vehicles…')).toBeInTheDocument();
  resolveSecond([]);
  await waitFor(() =>
    expect(
      screen.getByText('No vehicles are registered for this fleet business.'),
    ).toBeInTheDocument(),
  );
});
