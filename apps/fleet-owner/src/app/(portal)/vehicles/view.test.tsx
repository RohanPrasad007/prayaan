import { ApiError } from '@/api/client/apiError';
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
  listAssignments: vi.fn(),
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
vi.mock('@/services/assignment.service', () => ({
  assignmentService: { listAssignments: mocks.listAssignments },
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
  mocks.listAssignments.mockResolvedValue([]);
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

it('separates approval from reconciled availability and includes maintenance in the unavailable filter', async () => {
  mocks.listVehicles.mockResolvedValue([
    vehicle,
    {
      ...vehicle,
      id: 'maintenance',
      registrationNumber: 'MAINTENANCE-PLATE',
      status: 'MAINTENANCE',
    },
  ]);
  mocks.listAssignments.mockResolvedValue([
    {
      id: 'assignment',
      publicRef: 'ASN-BLOCK',
      vehicleId: vehicle.id,
      status: 'ACKNOWLEDGED',
    },
  ]);
  renderPage();
  await screen.findByRole('link', { name: 'ASN-BLOCK' });
  expect(screen.getByTestId('filter-tab-available')).toHaveTextContent('0');
  expect(screen.getByRole('link', { name: 'ASN-BLOCK' })).toHaveAttribute(
    'href',
    '/assignments/assignment',
  );
  fireEvent.click(screen.getByTestId('filter-tab-unavailable'));
  expect(screen.getByText('MAINTENANCE-PLATE')).toBeInTheDocument();
  expect(screen.queryByText('MH-01-AB-1234')).not.toBeInTheDocument();
});
it('assignment read failure cannot imply availability and retries independently', async () => {
  mocks.listVehicles.mockResolvedValue([vehicle]);
  mocks.listAssignments
    .mockRejectedValueOnce(new Error('private assignment detail'))
    .mockResolvedValueOnce([]);
  renderPage();
  await screen.findByText('MH-01-AB-1234');
  await waitFor(() =>
    expect(screen.getByTestId('filter-tab-available')).toHaveTextContent('—'),
  );
  expect(
    screen.queryByText('private assignment detail'),
  ).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  await waitFor(() =>
    expect(screen.getByTestId('filter-tab-available')).toHaveTextContent('1'),
  );
  expect(mocks.listVehicles).toHaveBeenCalledOnce();
});
it('search clear resets pagination and a shorter refresh cannot strand the list on an empty page', async () => {
  const vehicles = Array.from({ length: 8 }, (_, i) => ({
    ...vehicle,
    id: String(i),
    registrationNumber: `PLATE-${i}`,
    createdAt: `2026-12-${String(i + 1).padStart(2, '0')}T00:00:00Z`,
  }));
  mocks.listVehicles.mockResolvedValue(vehicles);
  const { client } = renderPage();
  await screen.findByText('PLATE-7');
  fireEvent.click(screen.getByRole('button', { name: /Next/i }));
  expect(screen.getByText('PLATE-0')).toBeInTheDocument();
  mocks.listVehicles.mockResolvedValue([vehicles[7]]);
  await client.invalidateQueries({ queryKey: ['fleet', 'vehicles'] });
  await waitFor(() => expect(screen.getByText('PLATE-7')).toBeInTheDocument());
  fireEvent.change(screen.getByTestId('vehicle-search-input'), {
    target: { value: 'missing' },
  });
  expect(screen.queryByText('PLATE-7')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Clear search' }));
  expect(screen.getByText('PLATE-7')).toBeInTheDocument();
});

it('the assignment endpoint cap cannot turn an unmatched vehicle into confirmed free capacity', async () => {
  mocks.listVehicles.mockResolvedValue([vehicle]);
  mocks.listAssignments.mockResolvedValue(
    Array.from({ length: 100 }, (_, i) => ({
      id: String(i),
      vehicleId: 'other-' + i,
      vehicleRegistration: 'OTHER',
      status: 'ACKNOWLEDGED',
    })),
  );
  renderPage();
  await screen.findByText('MH-01-AB-1234');
  await screen.findByText(/Assignment checks reached/);
  expect(screen.getByTestId('filter-tab-available')).toHaveTextContent('—');
  expect(screen.getByTestId('vehicle-row-MH-01-AB-1234')).toHaveTextContent(
    'Availability unknown',
  );
});

it('withholds a cached roster after an explicit access denial instead of exposing it as stale data', async () => {
  mocks.listVehicles.mockResolvedValue([vehicle]);
  const { client } = renderPage();
  await screen.findByText('MH-01-AB-1234');
  mocks.listVehicles.mockRejectedValue(
    new ApiError({
      status: 403,
      code: 'UNKNOWN_ERROR',
      message: 'private denied source',
    }),
  );
  await client.invalidateQueries({ queryKey: ['fleet', 'vehicles'] });
  await waitFor(() =>
    expect(screen.queryByText('MH-01-AB-1234')).not.toBeInTheDocument(),
  );
  expect(screen.getByRole('alert')).toHaveTextContent(
    'Vehicles could not be loaded',
  );
  expect(screen.getByRole('alert')).not.toHaveTextContent(
    'private denied source',
  );
});
