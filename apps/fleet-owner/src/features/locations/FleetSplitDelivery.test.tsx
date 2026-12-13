import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import {
  render,
  screen,
  fireEvent,
  waitFor,
  cleanup,
} from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { FleetSplitDelivery } from './FleetSplitDelivery';
import { httpClient } from '@/api/client/httpClient';
vi.mock('@/context/AuthContext', () => ({
  useAuth: () => ({ session: { userId: 'user' } }),
}));
vi.mock('@/api/repositories/apiOwner.repository', () => ({
  apiOwnerRepository: { getActiveBusinessId: () => 'fleet' },
}));
vi.mock('@/api/client/httpClient', () => ({
  httpClient: { get: vi.fn(), post: vi.fn() },
  generateIdempotencyKey: () => 'fleet-accounting-key',
}));
const trip = '00000000-0000-4000-8000-000000000001',
  clients: QueryClient[] = [];
const state = {
  fingerprint: 'a'.repeat(32),
  balanced: false,
  loaded: { weightKg: '100.000', packageCount: 10 },
  remaining: {
    weightKg: '10.000',
    packageCount: 1,
    empty: false,
    items: [{ orderItemId: 'line', quantity: '10.0000' }],
  },
  reconciliation: null,
  drops: [1, 2].map((i) => ({
    id: `drop-${i}`,
    sequence: i - 1,
    address: { address: `Gate ${i}` },
    plannedWeightKg: '50.000',
    plannedPackageCount: 5,
    measurement: {
      id: `measurement-${i}`,
      status: 'RESOLVED',
      weightKg: '45.000',
      packageCount: i === 1 ? 4 : 5,
      items: [],
    },
    receipt: i === 1 ? { verifiedAt: '2026-12-12T00:00:00Z' } : null,
  })),
};
beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(httpClient.get).mockImplementation(async (path) =>
    String(path).endsWith('split-execution')
      ? (state as never)
      : ({
          owner_business_id: 'fleet',
          consignments: [
            {
              id: 'cargo',
              public_ref: 'CARGO-ONE',
              split_plan: { id: 'plan' },
            },
          ],
        } as never),
  );
  vi.mocked(httpClient.post).mockResolvedValue({} as never);
});
afterEach(() => {
  cleanup();
  clients.forEach((c) => c.clear());
  clients.length = 0;
});
function setup() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  clients.push(client);
  render(
    <QueryClientProvider client={client}>
      <FleetSplitDelivery tripId={trip} />
    </QueryClientProvider>,
  );
}
it('shows signed per-gate state and explicit physical remainder for this Fleet business', async () => {
  setup();
  await screen.findByText('CARGO-ONE');
  await screen.findByText(/Receiver signed 2026-12-12/);
  expect(
    screen.getByText('Not yet physically unloaded: 10.000 kg · 1 packages.'),
  ).toBeInTheDocument();
});
it('requires explicit shortage acknowledgement and sends only the current fingerprint and reason', async () => {
  setup();
  const button = await screen.findByRole('button', {
    name: 'Record exact remaining shortage',
  });
  expect(button).toBeDisabled();
  fireEvent.change(
    screen.getByLabelText('Split review explanation CARGO-ONE'),
    { target: { value: 'Reviewed every gate and all physical quantities' } },
  );
  fireEvent.click(screen.getByRole('checkbox'));
  fireEvent.click(button);
  await waitFor(() =>
    expect(httpClient.post).toHaveBeenCalledWith(
      `/api/v1/trips/${trip}/consignments/cargo/split-reconciliation`,
      {
        expectedFingerprint: 'a'.repeat(32),
        reason: 'Reviewed every gate and all physical quantities',
        accountForShortage: true,
      },
      { idempotencyKey: 'fleet-accounting-key' },
    ),
  );
});
it('rejects a trip from a different selected business before querying its split quantities', async () => {
  vi.mocked(httpClient.get).mockResolvedValue({
    owner_business_id: 'other',
    consignments: [],
  } as never);
  setup();
  await screen.findByText(
    'Split delivery status unavailable for this Fleet business.',
  );
  expect(httpClient.get).toHaveBeenCalledTimes(1);
});
