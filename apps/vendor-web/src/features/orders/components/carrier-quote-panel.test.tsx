import {
  fireEvent,
  render as rtlRender,
  screen,
  waitFor,
} from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, expect, it, vi } from 'vitest';
import { CarrierQuotePanel } from './carrier-quote-panel';
const mocks = vi.hoisted(() => ({ vtFetch: vi.fn() }));
const actor = vi.hoisted(() => ({
  userId: 'user-a',
  businessId: 'business-a',
  status: 'authenticated',
}));
vi.mock('@/features/auth/auth-context', () => ({
  useAuth: () => ({
    status: actor.status,
    user: { id: actor.userId, business: { id: actor.businessId } },
  }),
}));
vi.mock('@/features/workspace/workspace-context', () => ({
  useWorkspace: () => ({ activeBusinessId: actor.businessId }),
}));
function render(ui: React.ReactNode) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  );
  return { ...rtlRender(ui, { wrapper }), client };
}
vi.mock('@/lib/api-client', async (original) => ({
  ...(await original<typeof import('@/lib/api-client')>()),
  vtFetch: mocks.vtFetch,
}));
const consignmentId = '550e8400-e29b-41d4-a716-446655440002';
const price = {
  id: 'price-1',
  consignment_id: consignmentId,
  amount_minor: '40000',
  source: 'PLATFORM_TARIFF',
  accepted_at: null,
  superseded_at: null,
  distance_m: 50000,
  pricing_snapshot: {
    estimatedSeconds: 7920,
    shareBp: 2000,
    tier: { id: 'MEDIUM', rateMinorPerKm: 4000, minimumMinor: 25000 },
    tariffVersion: 'v1',
    serviceMinutesPerStop: 30,
    travelBufferBp: 2000,
  },
};
beforeEach(() => {
  mocks.vtFetch.mockReset();
  actor.userId = 'user-a';
  actor.businessId = 'business-a';
  actor.status = 'authenticated';
});
it('offers one 20%-of-total action for a new priced order and submits only after exact current-price approval', async () => {
  const onPaid = vi.fn().mockResolvedValue(undefined);
  mocks.vtFetch.mockImplementation(
    async (path: string, options?: { method?: string }) => ({
      data: path.endsWith('/freight-estimates')
        ? [price]
        : path.endsWith('/payments/demo')
          ? {
              id: 'payment-a',
              purpose: 'ADVANCE',
              method: 'UPI_SIMULATED',
              status: 'SUCCEEDED_DEMO',
              amount_minor: '25000',
              transaction_reference: 'DEMO-ADVANCE',
              created_at: '2026-12-11T00:00:00Z',
            }
          : {
              orderId: 'order-1',
              status: 'PLACED',
              advanceSchedule: 'UPFRONT_20_TOTAL',
              requiresCheckoutConsent: true,
              orderVersion: 4,
              goodsSubtotalMinor: '100000',
              freightTotalMinor: '25000',
              totalMinor: '125000',
              advanceDueMinor: '25000',
              missingFreightConsignmentIds: [],
              freightByConsignment: [
                {
                  consignmentId,
                  state: 'ESTIMATED',
                  estimateId: price.id,
                  amountMinor: '25000',
                },
              ],
              canPayAdvance: true,
            },
    }),
  );
  render(
    <CarrierQuotePanel
      buyerBusinessId={actor.businessId}
      orderId="order-1"
      consignmentIds={[consignmentId]}
      onPaid={onPaid}
    />,
  );
  const button = await screen.findByRole('button', {
    name: 'Pay 20% Advance (Demo)',
  });
  expect(button).toBeEnabled();
  expect(
    screen.queryByRole('button', { name: 'Accept calculated freight' }),
  ).not.toBeInTheDocument();
  fireEvent.click(button);
  expect(
    mocks.vtFetch.mock.calls.filter(([p]) => p.endsWith('/payments/demo')),
  ).toHaveLength(0);
  await waitFor(() =>
    expect(screen.getByLabelText('Demo payment method')).toBeEnabled(),
  );
  fireEvent.change(screen.getByLabelText('Demo payment method'), {
    target: { value: 'upi' },
  });
  fireEvent.click(screen.getByLabelText(/I approve this displayed total/));
  fireEvent.click(
    screen.getByRole('button', { name: /Confirm simulated advance/ }),
  );
  await waitFor(() => expect(onPaid).toHaveBeenCalledOnce());
  const call = mocks.vtFetch.mock.calls.find(([path]) =>
    path.endsWith('/payments/demo'),
  );
  expect(JSON.parse(call![1].body)).toEqual({
    purpose: 'ADVANCE',
    method: 'UPI_SIMULATED',
    expectedOrderVersion: 4,
    expectedTotalMinor: '125000',
    freightEstimateIds: [price.id],
  });
});
it('fails closed on an incomplete new-price approval response instead of crashing or offering payment', async () => {
  mocks.vtFetch.mockResolvedValue({
    data: {
      orderId: 'order-1',
      status: 'PLACED',
      advanceSchedule: 'UPFRONT_20_TOTAL',
      requiresCheckoutConsent: true,
      advanceDueMinor: '25000',
      canPayAdvance: true,
    },
  });
  // Freight and readiness have distinct shapes even when readiness is malformed.
  mocks.vtFetch.mockImplementation(async (path: string) => ({
    data: path.endsWith('/freight-estimates')
      ? []
      : {
          orderId: 'order-1',
          status: 'PLACED',
          advanceSchedule: 'UPFRONT_20_TOTAL',
          requiresCheckoutConsent: true,
          advanceDueMinor: '25000',
          canPayAdvance: true,
        },
  }));
  render(
    <CarrierQuotePanel
      buyerBusinessId={actor.businessId}
      orderId="order-1"
      consignmentIds={[consignmentId]}
      onPaid={vi.fn()}
    />,
  );
  expect(await screen.findByRole('alert')).toHaveTextContent(
    /price is incomplete|Reload|totals are incomplete/,
  );
  expect(
    screen.getByRole('button', { name: 'Pay 20% Advance (Demo)' }),
  ).toBeDisabled();
});
it('calculates a platform price and accepts exact server IDs without asking for a Fleet or bid', async () => {
  let prices: (typeof price)[] = [];
  mocks.vtFetch.mockImplementation(
    async (path: string, options?: { method?: string }) => {
      if (path.endsWith('/freight-estimates')) return { data: prices };
      if (path.endsWith('/payment-readiness'))
        return { data: { canPayAdvance: false, advanceDueMinor: '0' } };
      if (path.endsWith('/platform-freight')) {
        prices = [price];
        return { data: prices };
      }
      if (path.endsWith('/accept-freight')) return { data: {} };
      throw new Error(`Unexpected request ${path} ${options?.method}`);
    },
  );
  const onPaid = vi.fn(async () => {});
  render(
    <CarrierQuotePanel
      buyerBusinessId={actor.businessId}
      orderId="order-1"
      consignmentIds={[consignmentId]}
      onPaid={onPaid}
    />,
  );
  expect(
    screen.queryByRole('button', { name: 'Request quote' }),
  ).not.toBeInTheDocument();
  fireEvent.click(
    await waitFor(() => {
      const button = screen.getByRole('button', {
        name: 'Calculate freight and time',
      });
      expect(button).toBeEnabled();
      return button;
    }),
  );
  await screen.findByText('₹400');
  expect(screen.getByText(/50.0 km road distance/)).toHaveTextContent(
    '132 minutes',
  );
  fireEvent.click(
    screen.getByRole('button', { name: 'Accept calculated freight' }),
  );
  await waitFor(() => expect(onPaid).toHaveBeenCalledOnce());
  expect(mocks.vtFetch).toHaveBeenCalledWith(
    '/api/v1/orders/order-1/accept-freight',
    expect.objectContaining({
      method: 'POST',
      body: JSON.stringify({ estimateIds: ['price-1'] }),
    }),
  );
});
it('shows a server packing blocker and never invents a price', async () => {
  mocks.vtFetch.mockImplementation(async (path: string) => {
    if (path.endsWith('/platform-freight'))
      throw new Error('Seller must confirm packing');
    return {
      data: path.endsWith('/freight-estimates') ? [] : { canPayAdvance: false },
    };
  });
  render(
    <CarrierQuotePanel
      buyerBusinessId={actor.businessId}
      orderId="order-1"
      consignmentIds={[consignmentId]}
      onPaid={vi.fn()}
    />,
  );
  fireEvent.click(
    await waitFor(() => {
      const button = screen.getByRole('button', {
        name: 'Calculate freight and time',
      });
      expect(button).toBeEnabled();
      return button;
    }),
  );
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Seller must confirm packing',
  );
  expect(
    screen.queryByRole('button', { name: 'Accept calculated freight' }),
  ).not.toBeInTheDocument();
});
it('retains a historical accepted price without offering a Fleet price editor', async () => {
  mocks.vtFetch.mockImplementation(async (path: string) => ({
    data: path.endsWith('/freight-estimates')
      ? [
          {
            ...price,
            source: 'CARRIER_QUOTE',
            accepted_at: '2026-12-09',
            pricing_snapshot: undefined,
          },
        ]
      : { canPayAdvance: false },
  }));
  render(
    <CarrierQuotePanel
      buyerBusinessId={actor.businessId}
      orderId="order-1"
      consignmentIds={[consignmentId]}
      onPaid={vi.fn()}
    />,
  );
  await screen.findByText(/Previously accepted freight retained/);
  expect(
    screen.queryByRole('button', { name: 'Calculate freight and time' }),
  ).not.toBeInTheDocument();
  expect(screen.getByText(/Accepted — fixed price/)).toBeInTheDocument();
});

it('retains confirmed freight on refresh failure, blocks writes and recovers on explicit retry', async () => {
  let failed = false;
  mocks.vtFetch.mockImplementation(async (path: string) => {
    if (failed) throw new Error('Freight unavailable');
    return {
      data: path.endsWith('/freight-estimates')
        ? [price]
        : { canPayAdvance: false },
    };
  });
  render(
    <CarrierQuotePanel
      buyerBusinessId={actor.businessId}
      orderId="order-1"
      consignmentIds={[consignmentId]}
      onPaid={vi.fn()}
    />,
  );
  await screen.findByText('₹400');
  failed = true;
  fireEvent.click(screen.getByRole('button', { name: 'Refresh freight' }));
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Freight unavailable',
  );
  expect(screen.getByText('₹400')).toBeInTheDocument();
  expect(
    screen.getByRole('button', { name: 'Accept calculated freight' }),
  ).toBeDisabled();
  failed = false;
  fireEvent.click(screen.getByRole('button', { name: 'Refresh freight' }));
  await waitFor(() =>
    expect(screen.queryByRole('alert')).not.toBeInTheDocument(),
  );
  expect(
    screen.getByRole('button', { name: 'Accept calculated freight' }),
  ).toBeEnabled();
});

it('ignores an old accepted-freight completion after a business switch without invoking the new order refresh', async () => {
  let finish!: (value: unknown) => void;
  mocks.vtFetch.mockImplementation(async (path: string) => {
    if (path.endsWith('/accept-freight'))
      return new Promise((resolve) => {
        finish = resolve;
      });
    return {
      data: path.endsWith('/freight-estimates')
        ? [price]
        : { canPayAdvance: false },
    };
  });
  const onPaid = vi.fn();
  const view = render(
    <CarrierQuotePanel
      buyerBusinessId={actor.businessId}
      orderId="order-1"
      consignmentIds={[consignmentId]}
      onPaid={onPaid}
    />,
  );
  const button = await screen.findByRole('button', {
    name: 'Accept calculated freight',
  });
  fireEvent.click(button);
  await waitFor(() => expect(finish).toBeTypeOf('function'));
  actor.businessId = 'business-b';
  view.rerender(
    <CarrierQuotePanel
      buyerBusinessId={actor.businessId}
      orderId="order-2"
      consignmentIds={[consignmentId]}
      onPaid={onPaid}
    />,
  );
  finish({ data: {} });
  await waitFor(() => expect(view.client.isMutating()).toBe(0));
  expect(onPaid).not.toHaveBeenCalled();
  expect(
    screen.queryByText(/Platform freight accepted/),
  ).not.toBeInTheDocument();
});

it('does not fetch or mutate freight after sign-out', async () => {
  actor.status = 'unauthenticated';
  render(
    <CarrierQuotePanel
      buyerBusinessId={actor.businessId}
      orderId="order-1"
      consignmentIds={[consignmentId]}
      onPaid={vi.fn()}
    />,
  );
  expect(
    screen.queryByRole('button', { name: 'Calculate freight and time' }),
  ).not.toBeInTheDocument();
  expect(
    screen.queryByRole('button', { name: 'Refresh freight' }),
  ).not.toBeInTheDocument();
  expect(mocks.vtFetch).not.toHaveBeenCalled();
});

it('never reads buyer-only prices/readiness for a different selected business', () => {
  render(
    <CarrierQuotePanel
      buyerBusinessId="other-buyer"
      orderId="order-1"
      consignmentIds={[consignmentId]}
      onPaid={vi.fn()}
    />,
  );
  expect(mocks.vtFetch).not.toHaveBeenCalled();
  expect(
    screen.queryByRole('button', { name: 'Calculate freight and time' }),
  ).not.toBeInTheDocument();
});

const fullReadiness = {
  orderId: 'order-1',
  status: 'PLACED',
  orderVersion: 4,
  advanceSchedule: 'UPFRONT_20_TOTAL',
  requiresCheckoutConsent: true,
  goodsSubtotalMinor: '100000',
  freightTotalMinor: '25000',
  totalMinor: '125000',
  advanceDueMinor: '25000',
  missingFreightConsignmentIds: [],
  freightByConsignment: [
    {
      consignmentId,
      state: 'ESTIMATED',
      estimateId: price.id,
      amountMinor: '25000',
    },
  ],
  canPayAdvance: true,
};
function panel(onPaid = vi.fn().mockResolvedValue(undefined)) {
  return render(
    <CarrierQuotePanel
      buyerBusinessId={actor.businessId}
      orderId="order-1"
      consignmentIds={[consignmentId]}
      onPaid={onPaid}
    />,
  );
}
async function openAdvance(method = 'rtgs') {
  fireEvent.click(
    await screen.findByRole('button', { name: 'Pay 20% Advance (Demo)' }),
  );
  await waitFor(() =>
    expect(screen.getByLabelText('Demo payment method')).toBeEnabled(),
  );
  fireEvent.change(screen.getByLabelText('Demo payment method'), {
    target: { value: method },
  });
  fireEvent.click(screen.getByLabelText(/I approve this displayed total/));
}
function confirmAdvance() {
  fireEvent.click(
    screen.getByRole('button', {
      name: /Confirm simulated advance|Retry original simulated advance/,
    }),
  );
}
function receipt(method: string) {
  return {
    id: 'payment-a',
    purpose: 'ADVANCE',
    method,
    status: 'SUCCEEDED_DEMO',
    amount_minor: '25000',
    transaction_reference: 'DEMO-ADVANCE',
    created_at: '2026-12-12T00:00:00Z',
  };
}

it.each(['neft', 'rtgs'])(
  'uses explicit %s for an existing order without creating a second order',
  async (method) => {
    const paid = vi.fn().mockResolvedValue(undefined);
    mocks.vtFetch.mockImplementation(async (path: string) => ({
      data: path.endsWith('/freight-estimates')
        ? [price]
        : path.endsWith('/payments/demo')
          ? receipt(`${method.toUpperCase()}_SIMULATED`)
          : fullReadiness,
    }));
    panel(paid);
    await openAdvance(method);
    confirmAdvance();
    confirmAdvance();
    await waitFor(() => expect(paid).toHaveBeenCalledOnce());
    const posts = mocks.vtFetch.mock.calls.filter(
      ([, options]) => options?.method === 'POST',
    );
    expect(posts).toHaveLength(1);
    expect(posts[0][0]).toBe('/api/v1/orders/order-1/payments/demo');
    expect(JSON.parse(posts[0][1].body).method).toBe(
      `${method.toUpperCase()}_SIMULATED`,
    );
  },
);

it('updates a stale saved price and requires fresh consent before sending its exact new version', async () => {
  let changed = false;
  const next = {
    ...fullReadiness,
    orderVersion: 5,
    freightTotalMinor: '30000',
    totalMinor: '130000',
    advanceDueMinor: '26000',
  };
  mocks.vtFetch.mockImplementation(async (path: string) => ({
    data: path.endsWith('/freight-estimates')
      ? [price]
      : path.endsWith('/payments/demo')
        ? receipt('RTGS_SIMULATED')
        : changed
          ? next
          : fullReadiness,
  }));
  panel();
  await openAdvance();
  changed = true;
  confirmAdvance();
  await screen.findAllByText(/current order price changed/);
  expect(
    mocks.vtFetch.mock.calls.filter(([p]) => p.endsWith('/payments/demo')),
  ).toHaveLength(0);
  expect(screen.getByRole('checkbox')).not.toBeChecked();
  expect(screen.getByText('₹1,300.00')).toBeVisible();
  fireEvent.click(screen.getByRole('checkbox'));
  confirmAdvance();
  await waitFor(() =>
    expect(
      mocks.vtFetch.mock.calls.filter(([p]) => p.endsWith('/payments/demo')),
    ).toHaveLength(1),
  );
  const post = mocks.vtFetch.mock.calls.find(([p]) =>
    p.endsWith('/payments/demo'),
  );
  expect(JSON.parse(post![1].body)).toMatchObject({
    expectedOrderVersion: 5,
    expectedTotalMinor: '130000',
  });
});

it('locks an uncertain method and replays the same body/key instead of creating another advance', async () => {
  let writes = 0;
  const paid = vi.fn().mockResolvedValue(undefined);
  mocks.vtFetch.mockImplementation(async (path: string) => {
    if (path.endsWith('/freight-estimates')) return { data: [price] };
    if (path.endsWith('/payments/demo')) {
      if (++writes === 1) throw Error('Controlled response lost');
      return { data: receipt('RTGS_SIMULATED') };
    }
    return { data: fullReadiness };
  });
  panel(paid);
  await openAdvance();
  confirmAdvance();
  await screen.findAllByText(/Controlled response lost/);
  expect(screen.getByLabelText('Demo payment method')).toBeDisabled();
  expect(screen.getByLabelText('Demo payment method')).toHaveValue('rtgs');
  expect(screen.getByRole('checkbox')).not.toBeChecked();
  fireEvent.click(screen.getByRole('checkbox'));
  confirmAdvance();
  await waitFor(() => expect(paid).toHaveBeenCalledOnce());
  const posts = mocks.vtFetch.mock.calls.filter(([p]) =>
    p.endsWith('/payments/demo'),
  );
  expect(posts).toHaveLength(2);
  expect(posts[0][1].body).toBe(posts[1][1].body);
  expect(posts[0][1].idempotencyKey).toBe(posts[1][1].idempotencyKey);
});

it('ignores a late advance readiness response after account retirement', async () => {
  let pending = false,
    resolve!: (value: unknown) => void;
  const paid = vi.fn();
  mocks.vtFetch.mockImplementation(async (path: string) => {
    if (path.endsWith('/freight-estimates')) return { data: [price] };
    if (pending && path.endsWith('/payment-readiness'))
      return new Promise((r) => {
        resolve = r;
      });
    return { data: fullReadiness };
  });
  const view = panel(paid);
  await openAdvance();
  pending = true;
  confirmAdvance();
  await waitFor(() => expect(resolve).toBeTypeOf('function'));
  actor.status = 'unauthenticated';
  view.rerender(
    <CarrierQuotePanel
      buyerBusinessId={actor.businessId}
      orderId="order-1"
      consignmentIds={[consignmentId]}
      onPaid={paid}
    />,
  );
  resolve({ data: fullReadiness });
  await Promise.resolve();
  await Promise.resolve();
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(
    mocks.vtFetch.mock.calls.filter(([p]) => p.endsWith('/payments/demo')),
  ).toHaveLength(0);
  expect(paid).not.toHaveBeenCalled();
});

it('refreshes a known receipt after order readback failure without sending another advance', async () => {
  const paid = vi
    .fn()
    .mockRejectedValueOnce(Error('Order status readback unavailable'))
    .mockResolvedValueOnce(undefined);
  mocks.vtFetch.mockImplementation(async (path: string) => ({
    data: path.endsWith('/freight-estimates')
      ? [price]
      : path.endsWith('/payments/demo')
        ? receipt('RTGS_SIMULATED')
        : fullReadiness,
  }));
  panel(paid);
  await openAdvance();
  confirmAdvance();
  await screen.findAllByText(/Order status readback unavailable/);
  expect(screen.getByText(/Advance confirmed by the API:/)).toBeVisible();
  fireEvent.click(
    screen.getByRole('button', { name: 'Refresh confirmed advance status' }),
  );
  await waitFor(() =>
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
  );
  expect(paid).toHaveBeenCalledTimes(2);
  expect(
    mocks.vtFetch.mock.calls.filter(([p]) => p.endsWith('/payments/demo')),
  ).toHaveLength(1);
});
