import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router';
import type { Subscription, Vehicle } from '@/models';
import { VehiclesPage } from './view';

const mocks = vi.hoisted(() => ({
  userId: 'user-one',
  businessId: 'business-one',
  listVehicles: vi.fn(),
  getCurrentSubscription: vi.fn(),
}));

vi.mock('@/context/AuthContext', () => ({
  useAuth: () => ({ session: { user: { userId: mocks.userId } } }),
}));
vi.mock('@/api/repositories/apiOwner.repository', () => ({
  apiOwnerRepository: { getActiveBusinessId: () => mocks.businessId },
}));
vi.mock('@/services/vehicle.service', () => ({
  vehicleService: { listVehicles: mocks.listVehicles },
}));
vi.mock('@/services/subscription.service', () => ({
  subscriptionService: { getCurrentSubscription: mocks.getCurrentSubscription },
}));

const vehicle = {
  id: 'vehicle-one',
  registrationNumber: 'MH-01-AB-1234',
  capacity: { payloadTonnes: 12, volumeM3: 30 },
  status: 'AVAILABLE',
  verificationStatus: 'VERIFIED',
} as Vehicle;
const subscription = { status: 'ACTIVE' } as Subscription;

function renderPage() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const page = (
    <MemoryRouter>
      <VehiclesPage />
    </MemoryRouter>
  );
  const result = render(
    <QueryClientProvider client={client}>{page}</QueryClientProvider>,
  );
  return { ...result, client };
}

beforeEach(() => {
  mocks.userId = 'user-one';
  mocks.businessId = 'business-one';
  mocks.listVehicles.mockReset();
  mocks.getCurrentSubscription.mockReset();
  mocks.getCurrentSubscription.mockResolvedValue(subscription);
});

afterEach(cleanup);

it('distinguishes a failed vehicle read from an empty fleet and retries', async () => {
  mocks.listVehicles
    .mockRejectedValueOnce(new Error('Offline'))
    .mockResolvedValueOnce([vehicle]);
  renderPage();
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Vehicles could not be loaded',
  );
  expect(screen.queryByText('No Vehicles in Fleet')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  expect(await screen.findByText('MH-01-AB-1234')).toBeInTheDocument();
});

it('keeps vehicle records visible when the subscription read fails', async () => {
  mocks.listVehicles.mockResolvedValue([vehicle]);
  mocks.getCurrentSubscription
    .mockRejectedValueOnce(new Error('Offline'))
    .mockResolvedValueOnce(subscription);
  renderPage();
  expect(await screen.findByText('MH-01-AB-1234')).toBeInTheDocument();
  expect(screen.getByRole('alert')).toHaveTextContent(
    'Subscription status could not be loaded',
  );
  expect(screen.queryByTestId('add-vehicle-btn')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  expect(await screen.findByTestId('add-vehicle-btn')).toBeInTheDocument();
});

it('does not show another business vehicles during a workspace switch', async () => {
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
      <MemoryRouter>
        <VehiclesPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  expect(screen.queryByText('MH-01-AB-1234')).not.toBeInTheDocument();
  resolveSecond([]);
  await waitFor(() =>
    expect(screen.getByText('No Vehicles in Fleet')).toBeInTheDocument(),
  );
});
