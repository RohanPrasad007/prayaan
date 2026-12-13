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
import type { Driver, Subscription } from '@/models';
import { DriversPage } from './view';

const mocks = vi.hoisted(() => ({
  userId: 'user-one',
  businessId: 'business-one',
  listDrivers: vi.fn(),
  getCurrentSubscription: vi.fn(),
}));
vi.mock('@/context/AuthContext', () => ({
  useAuth: () => ({ session: { user: { userId: mocks.userId } } }),
}));
vi.mock('@/api/repositories/apiOwner.repository', () => ({
  apiOwnerRepository: { getActiveBusinessId: () => mocks.businessId },
}));
vi.mock('@/services/driver.service', () => ({
  driverService: { listDrivers: mocks.listDrivers },
}));
vi.mock('@/services/subscription.service', () => ({
  subscriptionService: { getCurrentSubscription: mocks.getCurrentSubscription },
}));

const driver = {
  id: 'driver-one',
  publicRef: 'DRV-001',
  ownerBusinessId: 'business-one',
  fullName: 'Driver One',
  phoneE164: '+919876543210',
  status: 'AVAILABLE',
  kycStatus: 'VERIFIED',
  createdAt: '2026-12-04T06:00:00.000Z',
} satisfies Driver;
const subscription = { status: 'ACTIVE' } as Subscription;

function renderPage() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const result = render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <DriversPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return { ...result, client };
}

beforeEach(() => {
  mocks.userId = 'user-one';
  mocks.businessId = 'business-one';
  mocks.listDrivers.mockReset();
  mocks.getCurrentSubscription.mockReset();
  mocks.getCurrentSubscription.mockResolvedValue(subscription);
});
afterEach(cleanup);

it('shows a retryable roster failure instead of an empty fleet', async () => {
  mocks.listDrivers
    .mockRejectedValueOnce(new Error('Offline'))
    .mockResolvedValueOnce([driver]);
  renderPage();
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Driver roster could not be loaded',
  );
  expect(screen.queryByText('No Drivers in Fleet')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  expect(await screen.findByText('Driver One')).toBeInTheDocument();
});

it('keeps the roster visible and registration enabled in live API mode', async () => {
  mocks.listDrivers.mockResolvedValue([driver]);
  renderPage();
  expect(await screen.findByText('Driver One')).toBeInTheDocument();
  expect(screen.getByTestId('register-driver-btn')).toBeEnabled();
});

it('does not show the previous business roster after a switch', async () => {
  let resolveSecond!: (value: Driver[]) => void;
  mocks.listDrivers.mockResolvedValueOnce([driver]).mockImplementationOnce(
    () =>
      new Promise<Driver[]>((resolve) => {
        resolveSecond = resolve;
      }),
  );
  const { rerender, client } = renderPage();
  expect(await screen.findByText('Driver One')).toBeInTheDocument();
  mocks.businessId = 'business-two';
  rerender(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <DriversPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  expect(screen.queryByText('Driver One')).not.toBeInTheDocument();
  resolveSecond([]);
  await waitFor(() =>
    expect(screen.getByText('No Drivers in Fleet')).toBeInTheDocument(),
  );
});
