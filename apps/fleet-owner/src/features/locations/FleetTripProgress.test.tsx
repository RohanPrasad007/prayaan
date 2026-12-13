import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import {
  render,
  screen,
  cleanup,
  within,
  fireEvent,
  waitFor,
} from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { FleetTripProgress } from './FleetTripProgress';
import {
  fleetProgressFixture,
  progressTripId,
  progressBusinessId,
} from '../../../../../tests/fixtures/fleet-trip-progress';
const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  business: '11111111-1111-4111-8111-111111111111',
}));
vi.mock('@/context/AuthContext', () => ({
  useAuth: () => ({ session: { userId: 'actor' } }),
}));
vi.mock('@/api/repositories/apiOwner.repository', () => ({
  apiOwnerRepository: { getActiveBusinessId: () => mocks.business },
}));
vi.mock('@/api/client/httpClient', () => ({ httpClient: { get: mocks.get } }));
let client: QueryClient;
beforeEach(() => {
  mocks.get.mockReset();
  mocks.business = progressBusinessId;
  mocks.get.mockResolvedValue(fleetProgressFixture());
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
});
afterEach(() => {
  cleanup();
  client.clear();
});
const mount = () =>
  render(
    <QueryClientProvider client={client}>
      <FleetTripProgress tripId={progressTripId} />
    </QueryClientProvider>,
  );
it('shows split remainder, proof, receipts, separate consignments and conservative leg reservation', async () => {
  mount();
  const split = await screen.findByRole('article', {
    name: 'Progress SPLIT-A',
  });
  expect(
    within(split).getByText('Physically unloaded: 40.000 kg · 4 packages'),
  ).toBeInTheDocument();
  expect(
    within(split).getByText(
      'Not yet physically unloaded: 60.000 kg · 6 packages',
    ),
  ).toBeInTheDocument();
  expect(within(split).getByText(/1 \/ 2/)).toBeInTheDocument();
  expect(
    within(screen.getByRole('article', { name: 'Progress OTHER-B' })).getByText(
      'Actual loaded: Not recorded',
    ),
  ).toBeInTheDocument();
  expect(screen.getByText(/Recorded \(proof-one\)/)).toBeInTheDocument();
  expect(screen.getByText(/TRAFFIC_DELAY/)).toHaveTextContent(
    'Controlled road delay',
  );
  fireEvent.click(screen.getByText('Cargo by booked leg'));
  expect(
    screen.getByText('Reserved: 100 kg · 1 m³ · 10 packages'),
  ).toBeInTheDocument();
  expect(mocks.get).toHaveBeenCalledWith(
    expect.stringContaining(progressTripId),
    expect.objectContaining({
      params: { businessId: progressBusinessId },
      signal: expect.any(AbortSignal),
    }),
  );
});
it('restores saved progress after remount and announces a new trip revision on refresh', async () => {
  const view = mount();
  await screen.findByText(/Trip revision 3/);
  view.unmount();
  mount();
  await screen.findByText(/Trip revision 3/);
  mocks.get.mockResolvedValue({ ...fleetProgressFixture(), tripVersion: 4 });
  await waitFor(() =>
    expect(screen.getByText('Refresh trip progress')).toBeEnabled(),
  );
  fireEvent.click(screen.getByText('Refresh trip progress'));
  await screen.findByText(/Trip revision changed from 3 to 4/);
});
it('rejects a response for another Fleet business and does not render its cargo', async () => {
  mocks.get.mockResolvedValue({
    ...fleetProgressFixture(),
    businessId: 'other',
  });
  mount();
  await screen.findByRole('alert');
  expect(screen.queryByText(/SPLIT-A/)).not.toBeInTheDocument();
});
it('clears old business progress while the new selected business is loading', async () => {
  const view = mount();
  await screen.findByRole('article', { name: 'Progress SPLIT-A' });
  mocks.business = 'other';
  mocks.get.mockImplementation(() => new Promise(() => {}));
  view.rerender(
    <QueryClientProvider client={client}>
      <FleetTripProgress tripId={progressTripId} />
    </QueryClientProvider>,
  );
  await waitFor(() =>
    expect(
      screen.queryByRole('article', { name: 'Progress SPLIT-A' }),
    ).not.toBeInTheDocument(),
  );
});
it('renders no pooled progress when the server reports a non-pooled trip', async () => {
  mocks.get.mockResolvedValue(null);
  mount();
  await waitFor(() =>
    expect(
      screen.queryByRole('region', { name: 'Trip stop and cargo progress' }),
    ).not.toBeInTheDocument(),
  );
});

it('opens only an explicitly requested short-lived HTTPS proof link', async () => {
  mount();
  await screen.findByRole('button', { name: 'Prepare proof photo' });
  mocks.get.mockResolvedValue({
    signedUrl: 'https://example.test/private-proof?token=synthetic',
    expiresInSeconds: 60,
  });
  fireEvent.click(screen.getByRole('button', { name: 'Prepare proof photo' }));
  const link = await screen.findByRole('link', { name: 'Open proof photo' });
  expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  expect(mocks.get).toHaveBeenLastCalledWith(
    '/api/v1/media/55555555-5555-4555-8555-555555555555/download-url',
  );
  mocks.get.mockResolvedValue({
    signedUrl: 'javascript:alert(1)',
    expiresInSeconds: 60,
  });
  fireEvent.click(screen.getByRole('button', { name: 'Prepare proof photo' }));
  await screen.findByText(/Invalid proof link/);
  expect(
    screen.queryByRole('link', { name: 'Open proof photo' }),
  ).not.toBeInTheDocument();
});
