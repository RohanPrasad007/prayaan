import { paymentApiService } from '@/services/api/payment-api.service';
import {
  act,
  fireEvent,
  render,
  screen,
  within,
  waitFor,
} from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { Suspense } from 'react';
import OrderDetailPage from './page';
vi.mock('@/features/reviews/business-reviews', () => ({
  BusinessReviews: () => null,
}));
vi.mock('@/features/reviews/consignment-review', () => ({
  ConsignmentReview: () => null,
}));
import { vendorQueryKeys } from '@/features/query/keys';
import * as apiClient from '@/lib/api-client';
import { orderApiService } from '@/services/api/order-api.service';

const mocks = vi.hoisted(() => ({
  businessId: '550e8400-e29b-41d4-a716-446655440001',
  workspace: 'BUYER',
  canBuy: true,
  getOrderById: vi.fn(),
  push: vi.fn(),
}));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: mocks.push }) }));
vi.mock('@/features/auth/auth-context', () => ({
  useAuth: () => ({
    status: 'authenticated',
    user: { id: 'test-user', business: { id: mocks.businessId } },
  }),
}));
vi.mock('@/features/workspace/workspace-context', () => ({
  useWorkspace: () => ({
    activeBusinessId: mocks.businessId,
    hasCapability: (cap: string) => cap !== 'BUYER' || mocks.canBuy,
    activeWorkspace: mocks.workspace,
  }),
}));
vi.mock('@/services', () => ({
  orderService: { getOrderById: mocks.getOrderById },
}));

afterEach(() => vi.restoreAllMocks());

beforeEach(() => {
  mocks.workspace = 'BUYER';
  mocks.canBuy = true;
  mocks.getOrderById.mockReset();
});

it.each([
  ['delivered', 'Cargo: Delivered'],
  ['in_transit', 'Cargo: In transit'],
] as const)(
  'hides pickup code after %s even if cargo remains ready',
  async (status, badge) => {
    mocks.workspace = 'SELLER';
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    mocks.getOrderById.mockResolvedValueOnce({
      orderId: 'order-1',
      orderReference: 'ORD-1',
      buyerId: 'buyer-business',
      buyerBusinessName: 'Buyer',
      status,
      deliveryDestination: 'Mumbai',
      consignments: [
        {
          consignmentId: 'consignment-1',
          supplierId: mocks.businessId,
          supplierName: 'Seller',
          originLocation: 'Pune',
          destinationLocation: 'Mumbai',
          items: [],
          goodsSubtotal: 100,
          allocatedFreight: 0,
          consignmentTotal: 100,
          status,
          isCargoReady: true,
        },
      ],
      timeline: [],
      aggregateGoodsAmount: 100,
      aggregateFreightAmount: 0,
      aggregateOrderTotal: 100,
      advanceAmountRequired: 20,
      remainingBalanceAmount: 80,
      createdAt: '2026-12-06T00:00:00Z',
      updatedAt: '2026-12-06T00:00:00Z',
    });
    await act(async () => {
      render(
        <QueryClientProvider client={client}>
          <Suspense fallback={<div>Loading route</div>}>
            <OrderDetailPage params={Promise.resolve({ id: 'order-1' })} />
          </Suspense>
        </QueryClientProvider>,
      );
    });
    expect(await screen.findByText(badge)).toBeInTheDocument();
    expect(
      screen.queryByText('Generate Driver pickup PIN'),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByText('✓ Staged & Ready for Carrier Pickup'),
    ).not.toBeInTheDocument();
    client.clear();
  },
);

it('scopes order detail by business and exposes a retryable API error', async () => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  mocks.getOrderById
    .mockRejectedValueOnce(new Error('API unavailable'))
    .mockRejectedValueOnce({ status: 404, code: 'NOT_FOUND' });
  await act(async () => {
    render(
      <QueryClientProvider client={client}>
        <Suspense fallback={<div>Loading route</div>}>
          <OrderDetailPage params={Promise.resolve({ id: 'order-1' })} />
        </Suspense>
      </QueryClientProvider>,
    );
  });
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Could not load order',
  );
  expect(screen.queryByText('Order Not Found')).not.toBeInTheDocument();
  expect(
    client.getQueryState(
      vendorQueryKeys.order('test-user', mocks.businessId, 'order-1'),
    )?.status,
  ).toBe('error');
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  await waitFor(() =>
    expect(screen.getByText('Order Not Found')).toBeInTheDocument(),
  );
  expect(mocks.getOrderById).toHaveBeenCalledTimes(2);
  client.clear();
});

it('keeps the not-found state for an API 404', async () => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  mocks.getOrderById.mockRejectedValueOnce({ status: 404, code: 'NOT_FOUND' });
  await act(async () => {
    render(
      <QueryClientProvider client={client}>
        <Suspense fallback={<div>Loading route</div>}>
          <OrderDetailPage params={Promise.resolve({ id: 'missing-order' })} />
        </Suspense>
      </QueryClientProvider>,
    );
  });
  expect(await screen.findByText('Order Not Found')).toBeInTheDocument();
  expect(screen.queryByText('Could not load order')).not.toBeInTheDocument();
  client.clear();
});

it('shows Advance Due instead of Simulated Advance Paid when order is unpaid', async () => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  mocks.getOrderById.mockResolvedValueOnce({
    financialScope: 'BUYER_ORDER',
    paymentSummary: {
      basis: 'SIMULATION_ONLY',
      state: 'AVAILABLE',
      totalMinor: '30000',
      advanceDueMinor: '6000',
      scheduledBalanceMinor: '24000',
      recordedAdvanceMinor: null,
      recordedBalanceMinor: null,
      remainingMinor: '30000',
      balanceDueMinor: null,
    },
    orderId: 'order-unpaid-1',
    orderReference: 'ORD-UNPAID-1',
    buyerId: mocks.businessId,
    buyerName: 'Buyer',
    status: 'placed',
    deliveryDestination: 'Mumbai',
    consignments: [],
    timeline: [],
    totalGoodsAmount: 300,
    totalFreightAmount: 0,
    aggregateOrderTotal: 300,
    advanceAmountRequired: 60,
    remainingBalanceAmount: 240,
    createdAt: '2026-12-05T00:00:00Z',
    updatedAt: '2026-12-05T00:00:00Z',
  });
  await act(async () => {
    render(
      <QueryClientProvider client={client}>
        <Suspense fallback={<div>Loading route</div>}>
          <OrderDetailPage params={Promise.resolve({ id: 'order-unpaid-1' })} />
        </Suspense>
      </QueryClientProvider>,
    );
  });
  expect(await screen.findByText('Demo-schedule advance:')).toBeInTheDocument();
  expect(screen.queryByText('Simulated Advance Paid:')).not.toBeInTheDocument();
  client.clear();
});

it('shows the recorded demo balance instead of an unpaid balance after payment', async () => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  mocks.getOrderById.mockResolvedValueOnce({
    financialScope: 'BUYER_ORDER',
    paymentSummary: {
      basis: 'SIMULATION_ONLY',
      state: 'AVAILABLE',
      totalMinor: '31000',
      advanceDueMinor: '6000',
      scheduledBalanceMinor: '25000',
      recordedAdvanceMinor: '6000',
      recordedBalanceMinor: '25000',
      remainingMinor: '0',
      balanceDueMinor: null,
    },
    orderId: 'order-paid-1',
    orderReference: 'ORD-PAID-1',
    buyerId: mocks.businessId,
    buyerName: 'Buyer',
    status: 'delivered',
    deliveryDestination: 'Mumbai',
    consignments: [],
    timeline: [],
    totalGoodsAmount: 300,
    totalFreightAmount: 10,
    aggregateOrderTotal: 310,
    advanceAmountRequired: 60,
    remainingBalanceAmount: 250,
    advancePaymentRecord: {
      amount: 60,
      method: 'upi',
      transactionReference: 'ADV-1',
    },
    balancePaymentRecord: {
      amount: 250,
      method: 'upi',
      transactionReference: 'BAL-1',
    },
    createdAt: '2026-12-05T00:00:00Z',
    updatedAt: '2026-12-05T00:00:00Z',
  });
  await act(async () => {
    render(
      <QueryClientProvider client={client}>
        <Suspense fallback={<div>Loading route</div>}>
          <OrderDetailPage params={Promise.resolve({ id: 'order-paid-1' })} />
        </Suspense>
      </QueryClientProvider>,
    );
  });
  expect(await screen.findByText('Recorded demo balance:')).toBeInTheDocument();
  expect(
    screen.queryByText('Balance Due on Delivery:'),
  ).not.toBeInTheDocument();
  expect(
    screen.queryByText(/Verified in Mandi Escrow/i),
  ).not.toBeInTheDocument();
  client.clear();
});

it.each([
  ['BUYER', true],
  ['SELLER', true],
] as const)(
  'shows the actual buyer receiver action independently of the %s presentation mode',
  async (workspace, visible) => {
    mocks.workspace = workspace;
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    mocks.getOrderById.mockResolvedValue(
      orderApiService.adaptBackendOrder({
        id: '550e8400-e29b-41d4-a716-446655440041',
        status: 'IN_TRANSIT',
        buyer_business_id: mocks.businessId,
        created_at: '2026-12-08T00:00:00Z',
        items: [],
        consignments: [
          {
            id: '550e8400-e29b-41d4-a716-446655440031',
            status: 'DELIVERY_PENDING_CONFIRMATION',
            is_cargo_ready: true,
            delivery_receipt_ready: true,
          },
        ],
        journey: [
          {
            consignmentId: '550e8400-e29b-41d4-a716-446655440031',
            trip: {
              id: '550e8400-e29b-41d4-a716-446655440032',
              status: 'IN_PROGRESS',
            },
          },
        ],
      }),
    );
    await act(async () => {
      render(
        <QueryClientProvider client={client}>
          <Suspense fallback={<div>Loading route</div>}>
            <OrderDetailPage
              params={Promise.resolve({
                id: '550e8400-e29b-41d4-a716-446655440041',
              })}
            />
          </Suspense>
        </QueryClientProvider>,
      );
    });
    await screen.findAllByRole('link', { name: /Delivery Progress/ });
    const button = screen.queryByRole('button', {
      name: /Generate delivery PIN|Replace delivery PIN/,
    });
    if (visible) {
      expect(button).toBeInTheDocument();
      const issue = vi
        .spyOn(apiClient, 'vtFetch')
        .mockResolvedValue({ data: { code: '123456', expiresInSeconds: 300 } });
      fireEvent.click(button!);
      await waitFor(() =>
        expect(issue).toHaveBeenCalledWith(
          '/api/v1/trips/550e8400-e29b-41d4-a716-446655440032/consignments/550e8400-e29b-41d4-a716-446655440031/delivery-code',
          expect.objectContaining({ method: 'POST' }),
        ),
      );
      expect(
        await screen.findByText('123456', { exact: false }),
      ).toBeInTheDocument();
      issue.mockRestore();
    } else expect(button).not.toBeInTheDocument();
    client.clear();
  },
);

function receiptOrder(ready: boolean, verified: string | null = null) {
  return orderApiService.adaptBackendOrder({
    id: '550e8400-e29b-41d4-a716-446655440042',
    status: 'IN_TRANSIT',
    buyer_business_id: mocks.businessId,
    created_at: '2026-12-09T00:00:00Z',
    items: [],
    consignments: [
      {
        id: '550e8400-e29b-41d4-a716-446655440033',
        status: 'DELIVERY_PENDING_CONFIRMATION',
        is_cargo_ready: true,
        delivery_receipt_ready: ready,
        delivery_receipt_verified_at: verified,
      },
    ],
    journey: [
      {
        consignmentId: '550e8400-e29b-41d4-a716-446655440033',
        trip: {
          id: '550e8400-e29b-41d4-a716-446655440034',
          status: 'IN_PROGRESS',
        },
      },
    ],
  });
}
async function renderReceiptOrder() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const params = Promise.resolve({
    id: '550e8400-e29b-41d4-a716-446655440042',
  });
  await act(async () => {
    render(
      <QueryClientProvider client={client}>
        <Suspense fallback={<div>Loading</div>}>
          <OrderDetailPage params={params} />
        </Suspense>
      </QueryClientProvider>,
    );
  });
  return client;
}
it('blocks buyer receipt code generation until quantities and both photos are saved', async () => {
  mocks.getOrderById.mockResolvedValue(receiptOrder(false));
  const issue = vi.spyOn(orderApiService, 'getDeliveryHandoffCode');
  const client = await renderReceiptOrder();
  const button = await screen.findByRole('button', {
    name: /Generate delivery PIN|Replace delivery PIN/,
  });
  expect(button).toBeDisabled();
  expect(
    screen.getByText(/Waiting for complete Driver proof/),
  ).toBeInTheDocument();
  fireEvent.click(button);
  expect(issue).not.toHaveBeenCalled();
  issue.mockRestore();
  client.clear();
});
it('restores an earlier verified pending PIN as review-required without another PIN or email', async () => {
  mocks.getOrderById.mockResolvedValue(
    receiptOrder(true, '2026-12-09T17:00:00Z'),
  );
  const writes = vi.spyOn(apiClient, 'vtFetch');
  const client = await renderReceiptOrder();
  expect(
    await screen.findByText(/pending reviewed reconciliation/),
  ).toBeVisible();
  expect(
    screen.queryByRole('button', {
      name: /Generate delivery PIN|Replace delivery PIN/,
    }),
  ).not.toBeInTheDocument();
  expect(
    screen.queryByRole('button', { name: 'Request buyer email confirmation' }),
  ).not.toBeInTheDocument();
  expect(
    writes.mock.calls.filter(([, options]) => options?.method === 'POST'),
  ).toHaveLength(0);
  client.clear();
});
it('refreshes readiness and reads final Driver completion without another Buyer action', async () => {
  mocks.getOrderById.mockResolvedValue(receiptOrder(false));
  const client = await renderReceiptOrder();
  expect(
    await screen.findByRole('button', {
      name: /Generate delivery PIN|Replace delivery PIN/,
    }),
  ).toBeDisabled();
  mocks.getOrderById.mockResolvedValue(receiptOrder(true));
  fireEvent.click(
    screen.getByRole('button', { name: 'Refresh receipt status' }),
  );
  await waitFor(() =>
    expect(
      screen.getByRole('button', {
        name: /Generate delivery PIN|Replace delivery PIN/,
      }),
    ).toBeEnabled(),
  );
  const done = receiptOrder(true, '2026-12-13T00:00:00Z');
  mocks.getOrderById.mockResolvedValue({
    ...done,
    status: 'delivered',
    consignments: done.consignments.map((c) => ({
      ...c,
      backendStatus: 'DELIVERED',
      status: 'delivered',
    })),
  });
  fireEvent.click(
    screen.getByRole('button', { name: 'Refresh receipt status' }),
  );
  await screen.findByText(
    'No pending deliveries remain in the current server state.',
  );
  expect(
    screen.queryByRole('button', {
      name: /Generate delivery PIN|Replace delivery PIN/,
    }),
  ).not.toBeInTheDocument();
  expect(
    screen.queryByRole('button', { name: 'Request buyer email confirmation' }),
  ).not.toBeInTheDocument();
  client.clear();
});

it('does not infer this seller cargo was picked up from a sibling order status and routes staging to the validated workflow', async () => {
  mocks.workspace = 'SELLER';
  const raw = receiptOrder(false);
  mocks.getOrderById.mockResolvedValue({
    ...raw,
    status: 'in_transit',
    consignments: raw.consignments.map((c) => ({
      ...c,
      supplierId: mocks.businessId,
      status: 'assigned',
      backendStatus: 'ASSIGNED',
      isCargoReady: false,
    })),
  });
  const client = await renderReceiptOrder();
  expect(
    await screen.findByRole('region', { name: 'Prepare & hand over cargo' }),
  ).toBeVisible();
  expect(
    screen.queryByRole('link', { name: 'Prepare cargo for pickup' }),
  ).not.toBeInTheDocument();
  expect(screen.queryByText('✓ Picked Up')).not.toBeInTheDocument();
  expect(
    screen.queryByRole('button', { name: 'Confirm Staged at Loading Bay' }),
  ).not.toBeInTheDocument();
  client.clear();
});
vi.mock('@/features/weight-variance/consignment-weight', () => ({
  ConsignmentWeight: () => null,
}));
vi.mock('@/features/documents/consignment-documents', () => ({
  ConsignmentDocuments: () => null,
}));

const receiptCargoId = '550e8400-e29b-41d4-a716-446655440033';
const receiptTripId = '550e8400-e29b-41d4-a716-446655440034';
const receiptChallengeId = '550e8400-e29b-41d4-a716-446655440035';

function mockReceiptPin(
  failure?: 'request' | 'trip' | 'consignment' | 'expiry',
) {
  return vi
    .spyOn(apiClient, 'vtFetch')
    .mockImplementation(async (path, options) => {
      if (options?.method !== 'POST') return { data: [] };
      if (!path.endsWith('/delivery-code'))
        throw Error('Unexpected post-PIN Buyer write');
      if (failure === 'request')
        throw Object.assign(new Error('You cannot approve this delivery.'), {
          status: 403,
          code: 'FORBIDDEN',
        });
      return {
        data: {
          code: '112233',
          expiresInSeconds: failure === 'expiry' ? 1 : 300,
          tripId: failure === 'trip' ? receiptChallengeId : receiptTripId,
          consignmentId:
            failure === 'consignment' ? receiptChallengeId : receiptCargoId,
        },
      };
    });
}
it('issues only this cargo PIN from Order Details and explains final receipt before sharing', async () => {
  mocks.getOrderById.mockResolvedValue(receiptOrder(true));
  const writes = mockReceiptPin(),
    client = await renderReceiptOrder();
  fireEvent.click(
    await screen.findByRole('button', {
      name: /Generate delivery PIN|Replace delivery PIN/,
    }),
  );
  await screen.findByText('112233');
  expect(
    writes.mock.calls
      .filter(([, o]) => o?.method === 'POST')
      .map(([path]) => path),
  ).toEqual([
    `/api/v1/trips/${receiptTripId}/consignments/${receiptCargoId}/delivery-code`,
  ]);
  expect(
    screen.getAllByText(
      /Successful Driver verification confirms goods received/,
    )[0],
  ).toBeVisible();
  expect(
    screen.queryByLabelText('Buyer email action code'),
  ).not.toBeInTheDocument();
  client.clear();
});
it('shows a real PIN-issuance 403 without any email form or automatic resend', async () => {
  mocks.getOrderById.mockResolvedValue(receiptOrder(true));
  const writes = mockReceiptPin('request'),
    client = await renderReceiptOrder();
  fireEvent.click(
    await screen.findByRole('button', {
      name: /Generate delivery PIN|Replace delivery PIN/,
    }),
  );
  await screen.findByText(/You cannot approve this delivery/);
  expect(
    screen.queryByLabelText('Buyer email action code'),
  ).not.toBeInTheDocument();
  expect(
    writes.mock.calls.filter(([, o]) => o?.method === 'POST'),
  ).toHaveLength(1);
  client.clear();
});
it.each(['trip', 'consignment'] as const)(
  'hides a PIN returned for the wrong %s',
  async (kind) => {
    mocks.getOrderById.mockResolvedValue(receiptOrder(true));
    const writes = mockReceiptPin(kind),
      client = await renderReceiptOrder();
    fireEvent.click(
      await screen.findByRole('button', {
        name: /Generate delivery PIN|Replace delivery PIN/,
      }),
    );
    await screen.findByText(/Delivery PIN response is incomplete/);
    expect(screen.queryByText('112233')).not.toBeInTheDocument();
    expect(
      writes.mock.calls.filter(([, o]) => o?.method === 'POST'),
    ).toHaveLength(1);
    client.clear();
  },
);
it('expires the private displayed PIN without a completion or email request', async () => {
  mocks.getOrderById.mockResolvedValue(receiptOrder(true));
  const writes = mockReceiptPin('expiry'),
    client = await renderReceiptOrder();
  fireEvent.click(
    await screen.findByRole('button', {
      name: /Generate delivery PIN|Replace delivery PIN/,
    }),
  );
  await screen.findByText('112233');
  await waitFor(
    () => expect(screen.queryByText('112233')).not.toBeInTheDocument(),
    { timeout: 2500 },
  );
  expect(
    writes.mock.calls.filter(([, o]) => o?.method === 'POST'),
  ).toHaveLength(1);
  client.clear();
});

it.each([
  'seller',
  'legacy',
  'bank-release',
  'inconsistent',
  'no-advance',
  'no-buyer-capability',
] as const)(
  'does not expose simulated balance payment for %s financial state',
  async (kind) => {
    if (kind === 'no-buyer-capability') mocks.canBuy = false;
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const raw = orderApiService.adaptBackendOrder({
      id: '550e8400-e29b-41d4-a716-446655440050',
      buyer_business_id: kind === 'seller' ? 'another-buyer' : mocks.businessId,
      financialScope:
        kind === 'seller'
          ? 'SELLER_GOODS'
          : kind === 'legacy'
            ? undefined
            : 'BUYER_ORDER',
      status: 'DELIVERED',
      goods_subtotal_minor: '20000',
      total_minor: '20000',
      advance_due_minor: '4000',
      paymentSummary:
        kind === 'legacy'
          ? undefined
          : {
              basis: 'SIMULATION_ONLY',
              state: kind === 'inconsistent' ? 'INCONSISTENT' : 'AVAILABLE',
              totalMinor: '20000',
              advanceDueMinor: '4000',
              scheduledBalanceMinor: '16000',
              recordedAdvanceMinor:
                kind === 'no-buyer-capability' ? '4000' : null,
              recordedBalanceMinor: null,
              remainingMinor:
                kind === 'no-buyer-capability' ? '16000' : '20000',
              balanceDueMinor: kind === 'no-buyer-capability' ? '16000' : null,
            },
      items: [],
      consignments: [],
    });
    mocks.getOrderById.mockResolvedValue(raw);
    await act(async () =>
      render(
        <QueryClientProvider client={client}>
          <Suspense fallback="Loading">
            <OrderDetailPage params={Promise.resolve({ id: raw.orderId })} />
          </Suspense>
        </QueryClientProvider>,
      ),
    );
    await screen.findByRole('region', { name: 'Order financial scope' });
    expect(
      screen.queryByRole('button', {
        name: /Record simulated balance|Settle Balance/,
      }),
    ).not.toBeInTheDocument();
    client.clear();
  },
);

it.each([false, true])(
  'records a buyer simulation once and reconciles server state (lost reply %s)',
  async (lostReply) => {
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    const raw = orderApiService.adaptBackendOrder({
      id: '550e8400-e29b-41d4-a716-446655440051',
      buyer_business_id: mocks.businessId,
      financialScope: 'BUYER_ORDER',
      status: 'DELIVERED',
      goods_subtotal_minor: '20000',
      total_minor: '20000',
      advance_due_minor: '4000',
      paymentSummary: {
        basis: 'SIMULATION_ONLY',
        state: 'AVAILABLE',
        totalMinor: '20000',
        advanceDueMinor: '4000',
        scheduledBalanceMinor: '16000',
        recordedAdvanceMinor: '4000',
        recordedBalanceMinor: null,
        remainingMinor: '16000',
        balanceDueMinor: '16000',
      },
      items: [],
      consignments: [],
    });
    mocks.getOrderById.mockResolvedValue(raw);
    let release!: (value: any) => void;
    const write = vi
      .spyOn(paymentApiService, 'simulateOrderBalancePayment')
      .mockImplementation(
        () =>
          new Promise((resolve, reject) => {
            release = (value) =>
              lostReply
                ? reject(new Error('Lost simulation reply'))
                : resolve(value);
          }),
      );
    await act(async () =>
      render(
        <QueryClientProvider client={client}>
          <Suspense fallback="Loading">
            <OrderDetailPage params={Promise.resolve({ id: raw.orderId })} />
          </Suspense>
        </QueryClientProvider>,
      ),
    );
    const button = await screen.findByRole('button', {
      name: 'Record simulated balance \u20b9160',
    });
    fireEvent.click(button);
    fireEvent.click(button);
    expect(write).toHaveBeenCalledTimes(1);
    mocks.getOrderById.mockResolvedValue({
      ...raw,
      paymentSummary: {
        ...raw.paymentSummary!,
        recordedBalanceMinor: '16000',
        remainingMinor: '0',
        balanceDueMinor: null,
      },
    });
    await act(async () => release({}));
    await waitFor(() =>
      expect(
        screen.queryByRole('button', { name: /Record simulated balance/ }),
      ).not.toBeInTheDocument(),
    );
    expect(mocks.getOrderById).toHaveBeenLastCalledWith(
      raw.orderId,
      mocks.businessId,
    );
    client.clear();
  },
);

it('does not restore an old business assignment when its slow refresh finishes after switching scope', async () => {
  const previousBusiness = mocks.businessId;
  const id = (n: number) =>
    `550e8400-e29b-41d4-a716-${String(n).padStart(12, '0')}`;
  const makeOrder = (name: string) =>
    orderApiService.adaptBackendOrder({
      id: id(301),
      buyer_business_id: mocks.businessId,
      status: 'CONFIRMED',
      items: [],
      goods_subtotal_minor: '0',
      total_minor: '0',
      consignments: [
        {
          id: id(302),
          seller_business_id: id(303),
          status: 'ASSIGNED',
          items: [],
          goods_subtotal_minor: '0',
          origin: { city: 'Pune' },
          destination: { city: 'Delhi' },
        },
      ],
      journey: [
        {
          orderId: id(301),
          consignmentId: id(302),
          trip: {
            id: id(304),
            status: 'ACKNOWLEDGED',
            assignment: {
              id: id(305),
              trip_id: id(304),
              driver_id: id(306),
              vehicle_id: id(307),
              status: 'ACKNOWLEDGED',
              driver_name: name,
              vehicle_registration: 'RJ14AB1234',
            },
          },
        },
      ],
    });
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const params = Promise.resolve({ id: id(301) });
  const element = () => (
    <QueryClientProvider client={client}>
      <Suspense fallback="Loading">
        <OrderDetailPage params={params} />
      </Suspense>
    </QueryClientProvider>
  );
  const oldOrder = makeOrder('Old business Driver');
  mocks.getOrderById.mockResolvedValue(oldOrder);
  let view!: ReturnType<typeof render>;
  await act(async () => {
    view = render(element());
  });
  try {
    await screen.findAllByText('Old business Driver');
    let release!: (value: any) => void;
    mocks.getOrderById.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          release = resolve;
        }),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Refresh assignment' }));
    await waitFor(() => expect(release).toBeTypeOf('function'));
    mocks.businessId = id(308);
    mocks.getOrderById.mockResolvedValue(makeOrder('New business Driver'));
    await act(async () => {
      view.rerender(element());
    });
    await screen.findAllByText('New business Driver');
    await act(async () => release(oldOrder));
    expect(screen.queryAllByText('Old business Driver')).toHaveLength(0);
    fireEvent.click(screen.getByText('Transport & booked route'));
    expect(screen.getAllByText('New business Driver')[0]).toBeVisible();
    expect(mocks.getOrderById).toHaveBeenLastCalledWith(id(301), id(308));
  } finally {
    view.unmount();
    client.clear();
    mocks.businessId = previousBusiness;
  }
});

it('keeps each cargo stage separate when the order says delivered', async () => {
  const order = receiptOrder(false);
  order.status = 'delivered';
  order.consignments[0].status = 'in_transit';
  order.consignments[0].backendStatus = 'LOADED';
  mocks.getOrderById.mockResolvedValue(order);
  const client = await renderReceiptOrder();
  expect(await screen.findByText('Cargo: In transit')).toBeVisible();
  expect(screen.queryByText('✓ Delivered')).not.toBeInTheDocument();
  const next = screen.getByRole('region', { name: 'Your next step' });
  expect(
    within(next).getByRole('link', { name: 'Review delivery status' }),
  ).toHaveAttribute('href', '#order-deliveries');
  expect(
    screen.getByRole('navigation', { name: 'Order sections' }),
  ).toBeVisible();
  client.clear();
});

it('shows exact authorized money and counts verified receipts independently of order status', async () => {
  const order = receiptOrder(true);
  order.financialScope = 'BUYER_ORDER';
  order.goodsSubtotalMinor = '1000001';
  order.aggregateGoodsAmount = 0;
  order.consignments.push({
    ...order.consignments[0],
    consignmentId: 'second-cargo',
    status: 'delivered',
    backendStatus: 'DELIVERED',
    deliveryReceiptVerifiedAt: '2026-12-14T06:00:00Z',
  });
  mocks.getOrderById.mockResolvedValue(order);
  const client = await renderReceiptOrder();
  await screen.findByRole('region', { name: 'Your next step' });
  const summary = screen.getByLabelText('Order facts');
  expect(within(summary).getByText('₹10,000.01')).toBeVisible();
  expect(within(summary).getByText('1 of 2')).toBeVisible();
  expect(
    within(summary).getByText('Receipt does not confirm payment.'),
  ).toBeVisible();
  expect(
    within(screen.getByRole('region', { name: 'Your next step' })).getByRole(
      'link',
      { name: 'Review delivery PIN' },
    ),
  ).toHaveAttribute('href', '#order-deliveries');
  client.clear();
});

it('does not turn missing item or goods amounts into a zero-price claim', async () => {
  const order = receiptOrder(false);
  order.financialScope = 'BUYER_ORDER';
  order.goodsSubtotalMinor = undefined;
  order.consignments[0].goodsSubtotal = undefined as never;
  order.consignments[0].items = [
    {
      id: 'unpriced',
      productTitle: 'Rice',
      quantity: 1000,
      unit: 'KG',
      pricePerUnit: undefined,
      subtotal: undefined,
    } as never,
  ];
  mocks.getOrderById.mockResolvedValue(order);
  const client = await renderReceiptOrder();
  await screen.findByText('1000 KG · Unavailable / KG');
  expect(
    within(screen.getByLabelText('Order facts')).getByText('Unavailable'),
  ).toBeVisible();
  expect(screen.queryByText('₹0 / KG')).not.toBeInTheDocument();
  client.clear();
});
