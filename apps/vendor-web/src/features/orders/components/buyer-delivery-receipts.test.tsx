import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { AggregateOrder, SupplierConsignment } from '@/types/order';
import { vtFetch } from '@/lib/api-client';
import { BuyerDeliveryReceipts } from './buyer-delivery-receipts';
vi.mock('@/lib/api-client', async (original) => ({
  ...(await original<typeof import('@/lib/api-client')>()),
  vtFetch: vi.fn(),
}));
const seller = '550e8400-e29b-41d4-a716-446655440001',
  buyer = '550e8400-e29b-41d4-a716-446655440002',
  cargoId = '550e8400-e29b-41d4-a716-446655440003',
  tripId = '550e8400-e29b-41d4-a716-446655440004',
  challengeId = '550e8400-e29b-41d4-a716-446655440005';
const cargo: SupplierConsignment = {
  consignmentId: cargoId,
  supplierId: seller,
  supplierName: 'Seller',
  originLocation: 'Pune',
  destinationLocation: 'Mumbai',
  items: [],
  goodsSubtotal: 100,
  allocatedFreight: 10,
  consignmentTotal: 110,
  status: 'assigned',
  backendStatus: 'ASSIGNED',
  version: 2,
  packingVersion: 1,
  isCargoReady: false,
  cargoRequirements: {
    requiredBodyType: 'CLOSED',
    requiresRefrigeration: true,
    isHazmat: false,
    maxPackageLengthM: 2,
  },
  originDetails: {
    city: 'Pune',
    address: 'Warehouse Gate 4',
    sourceLocationVersion: 2,
  },
};
const order: AggregateOrder = {
  orderId: '550e8400-e29b-41d4-a716-446655440006',
  orderReference: 'ORD-TEST',
  buyerId: buyer,
  buyerBusinessName: 'Buyer',
  consignments: [cargo],
  aggregateGoodsAmount: 100,
  aggregateFreightAmount: 10,
  additionalCharges: 0,
  aggregateOrderTotal: 110,
  advanceAmountRequired: 30,
  remainingBalanceAmount: 80,
  status: 'confirmed',
  timeline: [],
  createdAt: '2026-12-11T00:00:00Z',
  updatedAt: '2026-12-11T00:00:00Z',
};

const secondId = '550e8400-e29b-41d4-a716-446655440007';
const pending: SupplierConsignment = {
  ...cargo,
  backendStatus: 'DELIVERY_PENDING_CONFIRMATION',
  tripId,
  deliveryReceiptReady: true,
};
const second: SupplierConsignment = {
  ...pending,
  consignmentId: secondId,
  supplierName: 'Second seller',
  destinationLocation: 'Delhi',
};

const clients: QueryClient[] = [];
function setup(consignments = [pending, second]) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  clients.push(client);
  const props = {
    order: { ...order, consignments },
    userId: 'buyer-user',
    businessId: buyer,
    readValid: true,
    onSaved: vi.fn().mockResolvedValue(undefined),
  };
  const tree = (p: typeof props) => (
    <QueryClientProvider client={client}>
      <BuyerDeliveryReceipts {...p} />
    </QueryClientProvider>
  );
  const view = render(tree(props));
  return {
    ...view,
    props,
    rerender: (extra: Partial<typeof props>) =>
      view.rerender(tree({ ...props, ...extra })),
  };
}
const select = (id = secondId) =>
  fireEvent.click(screen.getByLabelText(`Select delivery ${id}`));
const request = () =>
  fireEvent.click(
    screen.getByRole('button', {
      name: /Generate delivery PIN|Replace delivery PIN/,
    }),
  );
beforeEach(() => {
  vi.mocked(vtFetch).mockImplementation(async (path) => ({
    data: {
      code: '445566',
      expiresInSeconds: 300,
      tripId,
      consignmentId: path.split('/consignments/')[1]?.split('/')[0],
    },
  }));
});
afterEach(() => {
  for (const c of clients.splice(0)) c.clear();
  vi.resetAllMocks();
});
it('requires an explicit exact delivery selection when two Buyers deliveries are pending', () => {
  setup();
  expect(screen.getAllByRole('radio')).toHaveLength(2);
  expect(
    screen.queryByRole('region', { name: 'Buyer delivery PIN' }),
  ).not.toBeInTheDocument();
  expect(vtFetch).not.toHaveBeenCalled();
});
it('issues only the selected delivery PIN and never requests an email or final confirmation', async () => {
  setup();
  select();
  request();
  await screen.findByText('445566');
  expect(vi.mocked(vtFetch).mock.calls.map((c) => c[0])).toEqual([
    `/api/v1/trips/${tripId}/consignments/${secondId}/delivery-code`,
  ]);
  expect(
    screen.getAllByText(
      /Successful Driver verification confirms goods received/,
    )[0],
  ).toBeVisible();
  expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
  expect(
    screen.queryByLabelText('Buyer email action code'),
  ).not.toBeInTheDocument();
});
it('preserves the selected delivery and PIN across server result reordering', async () => {
  const v = setup();
  select();
  request();
  await screen.findByText('445566');
  v.rerender({ order: { ...order, consignments: [second, pending] } });
  expect(screen.getByLabelText(`Select delivery ${secondId}`)).toBeChecked();
  expect(screen.getByText('445566')).toBeVisible();
  expect(vi.mocked(vtFetch)).toHaveBeenCalledTimes(1);
});
for (const change of [
  'completed',
  'cancelled',
  'version',
  'trip',
  'assignment',
] as const)
  it(`retires the selected private PIN on ${change} without jumping to another delivery`, async () => {
    const v = setup();
    select();
    request();
    await screen.findByText('445566');
    const changed = {
      ...second,
      ...(change === 'version'
        ? { version: 3 }
        : change === 'trip'
          ? { tripId: challengeId }
          : change === 'assignment'
            ? { tripResolution: { state: 'AMBIGUOUS' as const } }
            : {
                backendStatus:
                  change === 'completed' ? 'DELIVERED' : 'CANCELLED',
              }),
    };
    v.rerender({ order: { ...order, consignments: [pending, changed] } });
    expect(screen.queryByText('445566')).not.toBeInTheDocument();
    expect(
      screen.queryByRole('region', { name: 'Buyer delivery PIN' }),
    ).not.toBeInTheDocument();
    expect(
      screen
        .getAllByRole('radio')
        .every((r) => !(r as HTMLInputElement).checked),
    ).toBe(true);
  });
for (const scope of ['user', 'business', 'order'] as const)
  it(`discards a late PIN response after ${scope} scope changes`, async () => {
    let finish!: (v: unknown) => void;
    vi.mocked(vtFetch).mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = resolve as typeof finish;
        }),
    );
    const v = setup();
    select();
    request();
    await waitFor(() => expect(finish).toBeTypeOf('function'));
    v.rerender(
      scope === 'user'
        ? { userId: 'another-user' }
        : scope === 'business'
          ? { businessId: seller }
          : {
              order: {
                ...order,
                orderId: challengeId,
                consignments: [pending, second],
              },
            },
    );
    await act(async () =>
      finish({
        data: {
          code: '987654',
          expiresInSeconds: 300,
          tripId,
          consignmentId: secondId,
        },
      }),
    );
    expect(screen.queryByText('987654')).not.toBeInTheDocument();
    expect(v.props.onSaved).not.toHaveBeenCalled();
  });
it('blocks PIN actions and hides the private PIN while authoritative reads are invalid', async () => {
  const v = setup([pending]);
  request();
  await screen.findByText('445566');
  v.rerender({ readValid: false });
  expect(screen.queryByText('445566')).not.toBeInTheDocument();
  expect(
    screen.getByRole('button', {
      name: /Generate delivery PIN|Replace delivery PIN/,
    }),
  ).toBeDisabled();
});
it('keeps an earlier verified pending receipt in review without offering another PIN or email', () => {
  setup([{ ...pending, deliveryReceiptVerifiedAt: '2026-12-12T00:00:00Z' }]);
  expect(screen.getByText(/pending reviewed reconciliation/)).toBeVisible();
  expect(
    screen.queryByRole('button', {
      name: /Generate delivery PIN|Replace delivery PIN/,
    }),
  ).not.toBeInTheDocument();
  expect(vtFetch).not.toHaveBeenCalled();
});
it('does not display a returned PIN for a different consignment', async () => {
  vi.mocked(vtFetch).mockResolvedValue({
    data: {
      code: '987654',
      expiresInSeconds: 300,
      tripId,
      consignmentId: cargoId,
    },
  });
  setup();
  select();
  request();
  await screen.findByText(/Delivery PIN response is incomplete/);
  expect(screen.queryByText('987654')).not.toBeInTheDocument();
});
it('retires an expired PIN without assuming delivery completion', async () => {
  vi.mocked(vtFetch).mockImplementation(async (path) => ({
    data: {
      code: '445566',
      expiresInSeconds: 1,
      tripId,
      consignmentId: path.split('/consignments/')[1]?.split('/')[0],
    },
  }));
  setup([pending]);
  request();
  await screen.findByText('445566');
  await waitFor(
    () => expect(screen.queryByText('445566')).not.toBeInTheDocument(),
    { timeout: 2500 },
  );
  expect(
    screen.queryByText('Goods received · Delivery complete'),
  ).not.toBeInTheDocument();
});

it('replaces the cleared pending selection with confirmed receipt facts after readback', () => {
  const v = setup([pending]);
  v.rerender({
    order: {
      ...order,
      consignments: [
        {
          ...pending,
          status: 'delivered',
          backendStatus: 'DELIVERED',
          deliveryReceiptVerifiedAt: '2026-12-14T06:00:00Z',
        },
      ],
    },
  });
  expect(
    screen.getByRole('region', { name: 'Verified delivery receipts' }),
  ).toBeVisible();
  expect(screen.getByText('Receipt confirmed')).toBeVisible();
  expect(
    screen.queryByText('Choose the delivery you received'),
  ).not.toBeInTheDocument();
  expect(
    screen.queryByRole('button', {
      name: /Generate delivery PIN|Replace delivery PIN/,
    }),
  ).not.toBeInTheDocument();
  expect(vtFetch).not.toHaveBeenCalled();
});
