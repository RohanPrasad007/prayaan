import { afterEach, expect, it, vi } from 'vitest';
import {
  cleanup,
  render,
  screen,
  fireEvent,
  waitFor,
} from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { PoolInvitations } from './PoolInvitations';
const mocks = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock('@/api/client/httpClient', () => ({ httpClient: mocks }));
vi.mock('@/lib/navigation', () => ({
  Link: ({ to, children }: { to: string; children: React.ReactNode }) => (
    <a href={to}>{children}</a>
  ),
}));
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});
const invite = {
  id: 'i',
  request_id: 'request-a',
  trip_id: 'trip-a',
  trip_ref: 'TRIP-A',
  registration_number: 'MH-TEST',
  cargo_ref: 'CARGO-A',
  pickup_city: 'Surat',
  delivery_city: 'Ahmedabad',
  approach_distance_m: 12500,
  extra_distance_m: 30000,
  extra_duration_seconds: 3600,
  remaining_weight_kg: 1000,
  remaining_volume_m3: 4,
  qualified_at: new Date().toISOString(),
  expires_at: new Date(Date.now() + 300000).toISOString(),
};
const data = {
  invitations: [invite],
  hasMore: false,
  nextOffset: null,
  outcomes: [],
  notice: 'Not reserved',
};
function setup() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <PoolInvitations businessId="fleet-a" userId="owner" />
    </QueryClientProvider>,
  );
}
it('opens the exact suggested truck/load and distinguishes approach from extra driving', async () => {
  mocks.get.mockResolvedValue(data);
  setup();
  expect(
    await screen.findByRole('link', { name: 'Review this truck and pickup' }),
  ).toHaveAttribute(
    'href',
    '/transport-requests?poolRequestId=request-a&poolTripId=trip-a',
  );
  expect(screen.getByText(/Road approach 12.5 km/)).toHaveTextContent(
    'Extra driving 30.0 km / 60 minutes',
  );
  expect(mocks.get).toHaveBeenCalledWith('/api/v1/fleet/pooling/invitations', {
    params: { businessId: 'fleet-a', offset: 0 },
  });
});
it('does not show expired invitations as actionable', async () => {
  mocks.get.mockResolvedValue({
    ...data,
    invitations: [
      { ...invite, expires_at: new Date(Date.now() - 1).toISOString() },
    ],
  });
  setup();
  expect(
    await screen.findByText(/No current qualified invitations/),
  ).toBeInTheDocument();
  expect(screen.queryByRole('link')).not.toBeInTheDocument();
});
it('hides stale suggestions on refresh failure and supports explicit recovery', async () => {
  mocks.get
    .mockResolvedValueOnce(data)
    .mockRejectedValueOnce(new Error('Offline'))
    .mockResolvedValue(data);
  setup();
  await screen.findByRole('link');
  fireEvent.click(screen.getByRole('button', { name: 'Refresh suggestions' }));
  await screen.findByRole('alert');
  expect(screen.queryByRole('link')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Refresh suggestions' }));
  expect(await screen.findByRole('link')).toBeInTheDocument();
});
it('paginates on the server and keeps recent rejection reasons explicit', async () => {
  mocks.get
    .mockResolvedValueOnce({
      ...data,
      hasMore: true,
      nextOffset: 20,
      outcomes: [{ outcome: 'CAPACITY_EXCEEDED', count: 2 }],
    })
    .mockResolvedValue({ ...data, invitations: [] });
  setup();
  await screen.findByRole('link');
  fireEvent.click(screen.getByText('Recent checks for this business'));
  expect(screen.getByText('CAPACITY EXCEEDED: 2')).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'More suggestions' }));
  await waitFor(() =>
    expect(mocks.get).toHaveBeenLastCalledWith(
      '/api/v1/fleet/pooling/invitations',
      { params: { businessId: 'fleet-a', offset: 20 } },
    ),
  );
});
it('isolates cached suggestions across Fleet business changes', async () => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  mocks.get
    .mockResolvedValueOnce(data)
    .mockImplementation(() => new Promise(() => {}));
  const view = render(
    <QueryClientProvider client={client}>
      <PoolInvitations businessId="fleet-a" userId="owner" />
    </QueryClientProvider>,
  );
  await screen.findByRole('link');
  view.rerender(
    <QueryClientProvider client={client}>
      <PoolInvitations businessId="fleet-b" userId="owner" />
    </QueryClientProvider>,
  );
  expect(screen.queryByText('MH-TEST · CARGO-A')).not.toBeInTheDocument();
  expect(screen.queryByRole('link')).not.toBeInTheDocument();
});
