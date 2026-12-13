import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import {
  render,
  screen,
  fireEvent,
  waitFor,
  cleanup,
} from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { AggregateOrder } from '@/types/order';
import { vtFetch } from '@/lib/api-client';
import { SplitDeliveryPanel } from './split-delivery-panel';
vi.mock('@/lib/api-client', () => ({
  vtFetch: vi.fn(),
  generateIdempotencyKey: () => `split-${Math.random()}`,
}));
const api = vi.mocked(vtFetch),
  saved = vi.fn(),
  snapshot = {
    consignmentId: 'cargo',
    buyerBusinessId: 'buyer',
    orderVersion: 3,
    consignmentVersion: 4,
    latestPlanVersion: 0,
    weightKg: '100.000',
    volumeM3: '1.000000',
    packageCount: 10,
    items: [
      {
        orderItemId: 'item',
        quantity: '100.0000',
        title: 'Rice',
        unitCode: 'KG',
      },
    ],
    editable: true,
    plan: null,
  };
const order = {
  orderId: 'order',
  buyerId: 'buyer',
  consignments: [{ consignmentId: 'cargo', status: 'pending', items: [] }],
} as unknown as AggregateOrder;
const clients: QueryClient[] = [];
let stale = false,
  lost = false;
beforeEach(() => {
  vi.clearAllMocks();
  stale = false;
  lost = false;
  api.mockImplementation(async (path, options) => {
    if (String(path).endsWith('/locations'))
      return {
        data: [1, 2].map((i) => ({
          id: `gate-${i}`,
          business_id: 'buyer',
          kind: 'DELIVERY_GATE',
          current_version: i,
          confirmation_status: 'USER_CONFIRMED',
          label: `Gate ${i}`,
          address_line: `Buyer gate ${i}`,
        })),
      } as never;
    if (options?.method === 'PUT') {
      if (lost) {
        lost = false;
        throw Error('Reply interrupted; retain original attempt.');
      }
      return {
        data: { plan: { id: 'approved' }, freightReapprovalRequired: true },
      } as never;
    }
    return { data: { ...snapshot, orderVersion: stale ? 5 : 3 } } as never;
  });
});
afterEach(() => {
  cleanup();
  clients.forEach((c) => c.clear());
  clients.length = 0;
});
function setup(businessId = 'buyer') {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  clients.push(client);
  return render(
    <QueryClientProvider client={client}>
      <SplitDeliveryPanel
        order={order}
        userId="user"
        businessId={businessId}
        onSaved={saved}
      />
    </QueryClientProvider>,
  );
}
async function fill() {
  fireEvent.click(
    await screen.findByRole('button', { name: 'Plan multiple delivery gates' }),
  );
  await screen.findAllByRole('option', { name: 'Gate 2 · Buyer gate 2' });
  for (const [index, quantity, volume, packages] of [
    [1, '40', '0.4', '4'],
    [2, '60', '0.6', '6'],
  ] as const) {
    fireEvent.change(screen.getByLabelText(`Drop ${index} gate`), {
      target: { value: `gate-${index}` },
    });
    for (const [key, value] of [
      ['weight', quantity],
      ['volume', volume],
      ['packages', packages],
      ['item 1', quantity],
    ])
      fireEvent.change(screen.getByLabelText(`Drop ${index} ${key}`), {
        target: { value },
      });
  }
  fireEvent.click(
    screen.getByRole('checkbox', { name: /I approve this complete gate/ }),
  );
}
it('requires explicit allocations and sends current gate/resource versions before the advance', async () => {
  setup();
  await fill();
  fireEvent.click(
    screen.getByRole('button', { name: 'Approve complete split plan' }),
  );
  await waitFor(() => expect(saved).toHaveBeenCalled());
  const call = api.mock.calls.find(([, options]) => options?.method === 'PUT')!;
  expect(JSON.parse(call[1]!.body as string)).toMatchObject({
    expectedOrderVersion: 3,
    expectedConsignmentVersion: 4,
    expectedPlanVersion: 0,
    approved: true,
    drops: [
      {
        location: { locationId: 'gate-1', version: 1 },
        plannedWeightKg: '40',
        plannedVolumeM3: '0.4',
        plannedPackageCount: 4,
        items: [{ orderItemId: 'item', quantity: '40' }],
      },
      {
        location: { locationId: 'gate-2', version: 2 },
        plannedWeightKg: '60',
        plannedPackageCount: 6,
      },
    ],
  });
});
it('blocks stale approval after a fresh order read instead of writing an old price/plan', async () => {
  setup();
  await fill();
  stale = true;
  fireEvent.click(
    screen.getByRole('button', { name: 'Approve complete split plan' }),
  );
  await screen.findByText(
    'Order or split plan changed. Refresh before approving again.',
  );
  expect(api.mock.calls.some(([, options]) => options?.method === 'PUT')).toBe(
    false,
  );
});
it('retries an interrupted approval with its original body and key', async () => {
  setup();
  await fill();
  lost = true;
  fireEvent.click(
    screen.getByRole('button', { name: 'Approve complete split plan' }),
  );
  await screen.findByText('Reply interrupted; retain original attempt.');
  stale = true;
  fireEvent.click(
    screen.getByRole('button', { name: 'Approve complete split plan' }),
  );
  await waitFor(() => expect(saved).toHaveBeenCalled());
  const writes = api.mock.calls.filter(([, o]) => o?.method === 'PUT');
  expect(writes).toHaveLength(2);
  expect(writes[1][1]?.idempotencyKey).toBe(writes[0][1]?.idempotencyKey);
  expect(writes[1][1]?.body).toBe(writes[0][1]?.body);
});
it('does not fetch a different business inbox or render a Buyer plan in another workspace', () => {
  setup('other-business');
  expect(api).not.toHaveBeenCalled();
  expect(screen.queryByRole('button')).toBeNull();
});
