import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Suspense } from 'react';
import { beforeEach, afterEach, expect, it, vi } from 'vitest';
import {
  issuedPickupFixture,
  pickupReadinessFixture,
} from '@/test/pickup-fixtures';
import OrderDetailPage from './page';
const seller = '550e8400-e29b-41d4-a716-446655440001',
  cargo = '550e8400-e29b-41d4-a716-446655440002';
const mocks = vi.hoisted(() => ({
  getOrderById: vi.fn(),
  vtFetch: vi.fn(),
  businessId: '550e8400-e29b-41d4-a716-446655440001',
  canSell: true,
}));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('@/features/auth/auth-context', () => ({
  useAuth: () => ({
    status: 'authenticated',
    user: { id: 'seller-user', business: { id: mocks.businessId } },
  }),
}));
vi.mock('@/features/workspace/workspace-context', () => ({
  useWorkspace: () => ({
    activeBusinessId: mocks.businessId,
    activeWorkspace: 'BUYER',
    hasCapability: (cap: string) => cap === 'BUYER' || mocks.canSell,
  }),
}));
vi.mock('@/services', () => ({
  orderService: { getOrderById: mocks.getOrderById },
}));
vi.mock('@/lib/api-client', async (original) => ({
  ...(await original<typeof import('@/lib/api-client')>()),
  vtFetch: mocks.vtFetch,
}));
vi.mock('@/features/reviews/business-reviews', () => ({
  BusinessReviews: () => null,
}));
vi.mock('@/features/reviews/consignment-review', () => ({
  ConsignmentReview: () => null,
}));
vi.mock('@/features/weight-variance/consignment-weight', () => ({
  ConsignmentWeight: () => null,
}));
vi.mock('@/features/documents/consignment-documents', () => ({
  ConsignmentDocuments: () => null,
}));
const order = {
  orderId: 'order-1',
  orderReference: 'ORD-1',
  buyerId: 'another-buyer',
  status: 'confirmed',
  consignments: [
    {
      consignmentId: cargo,
      supplierId: seller,
      supplierName: 'Seller',
      originLocation: 'Pune',
      destinationLocation: 'Mumbai',
      items: [],
      goodsSubtotal: 100,
      allocatedFreight: 0,
      consignmentTotal: 100,
      status: 'assigned',
      backendStatus: 'ASSIGNED',
      version: 2,
      isCargoReady: true,
    },
  ],
  timeline: [],
  aggregateGoodsAmount: 100,
  aggregateOrderTotal: 100,
  createdAt: '2026-12-12T00:00:00Z',
};
const clients: QueryClient[] = [];
let issued: ReturnType<typeof issuedPickupFixture> | undefined;
let allowed = true;
beforeEach(() => {
  mocks.businessId = seller;
  mocks.canSell = true;
  allowed = true;
  issued = undefined;
  mocks.getOrderById.mockReset().mockResolvedValue(order);
  mocks.vtFetch
    .mockReset()
    .mockImplementation(async (path: string, options: any) => {
      if (path.endsWith('/pickup-code') && options?.method === 'POST') {
        issued = issuedPickupFixture();
        return { data: issued };
      }
      if (path.endsWith('/pickup-code-readiness'))
        return {
          data: pickupReadinessFixture(
            cargo,
            {
              canIssueCode: allowed,
              quoteState: allowed ? 'ACCEPTED' : 'AWAITING_BUYER',
              blocker: allowed
                ? null
                : {
                    code: 'FREIGHT_NOT_ACCEPTED',
                    responsibleRole: 'BUYER',
                    action: 'Accept current freight',
                  },
            },
            issued,
          ),
        };
      return { data: [] };
    });
});
afterEach(() => clients.splice(0).forEach((c) => c.clear()));
async function setup() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  clients.push(client);
  const params = Promise.resolve({ id: 'order-1' });
  const tree = () => (
    <QueryClientProvider client={client}>
      <Suspense fallback="Loading">
        <OrderDetailPage params={params} />
      </Suspense>
    </QueryClientProvider>
  );
  const view = await act(async () => render(tree()));
  return { view, tree, client };
}
it('uses one inline panel, separates prerequisites and explicitly issues a PIN once after refresh', async () => {
  allowed = false;
  const { client } = await setup();
  const panel = await screen.findByRole('region', {
    name: 'Prepare & hand over cargo',
  });
  const generate = within(panel).getByRole('button', {
    name: 'Generate Driver pickup PIN',
  });
  await screen.findByText('BUYER: Accept current freight');
  expect(generate).toBeDisabled();
  expect(
    within(panel).getByRole('list', { name: 'Pickup prerequisites' }),
  ).toHaveTextContent('Fleet assignment: Assignment recorded');
  expect(
    screen.queryByRole('link', { name: 'Manage seller pickup' }),
  ).toBeNull();
  allowed = true;
  fireEvent.click(
    within(panel).getByRole('button', { name: 'Refresh pickup prerequisites' }),
  );
  await waitFor(() => expect(generate).toBeEnabled());
  fireEvent.click(generate);
  fireEvent.click(generate);
  await screen.findByText('654321');
  expect(
    mocks.vtFetch.mock.calls.filter(
      ([p, o]) => p.endsWith('/pickup-code') && o?.method === 'POST',
    ),
  ).toHaveLength(1);
  expect(
    JSON.stringify(
      client
        .getQueryCache()
        .getAll()
        .map((q) => q.state.data),
    ),
  ).not.toContain('654321');
  expect(
    within(panel).getByRole('button', { name: 'Reissue Driver pickup PIN' }),
  ).toBeDisabled();
});
it('keeps unready packing and explicit staging inline instead of sending the seller to another page', async () => {
  mocks.getOrderById.mockResolvedValue({
    ...order,
    consignments: [{ ...order.consignments[0], isCargoReady: false }],
  });
  await setup();
  expect(
    await screen.findByRole('region', { name: 'Prepare & hand over cargo' }),
  ).toBeVisible();
  expect(
    screen.getByRole('button', { name: 'Confirm cargo staged and ready' }),
  ).toBeVisible();
  expect(
    screen.queryByRole('link', { name: 'Prepare cargo for pickup' }),
  ).toBeNull();
  expect(
    mocks.vtFetch.mock.calls.filter(([, o]) => o?.method === 'POST'),
  ).toHaveLength(0);
});
it('does not expose seller controls or readiness reads without Selling capability', async () => {
  mocks.canSell = false;
  await setup();
  expect(await screen.findAllByText('ORD-1')).not.toHaveLength(0);
  expect(
    screen.queryByRole('region', { name: 'Prepare & hand over cargo' }),
  ).toBeNull();
  expect(
    mocks.vtFetch.mock.calls.some(([p]) =>
      p.endsWith('/pickup-code-readiness'),
    ),
  ).toBe(false);
});
it('retires a late old-business PIN response without showing its secret or refreshing the new workspace', async () => {
  let finish!: (value: any) => void;
  mocks.vtFetch.mockImplementation(async (path: string, options: any) =>
    path.endsWith('/pickup-code') && options?.method === 'POST'
      ? new Promise((resolve) => {
          finish = resolve;
        })
      : { data: pickupReadinessFixture(cargo) },
  );
  const { view, tree } = await setup();
  const generate = await screen.findByRole('button', {
    name: 'Generate Driver pickup PIN',
  });
  await waitFor(() => expect(generate).toBeEnabled());
  fireEvent.click(generate);
  await waitFor(() => expect(finish).toBeTypeOf('function'));
  mocks.businessId = '550e8400-e29b-41d4-a716-446655440099';
  await act(async () => view.rerender(tree()));
  await waitFor(() =>
    expect(
      screen.queryByRole('region', { name: 'Prepare & hand over cargo' }),
    ).toBeNull(),
  );
  const reads = mocks.getOrderById.mock.calls.length;
  await act(async () => finish({ data: issuedPickupFixture() }));
  expect(screen.queryByText('654321')).toBeNull();
  expect(mocks.getOrderById.mock.calls.length).toBe(reads);
});
it('reloads only non-secret server timing, preserves cooldown and does not automatically issue a replacement', async () => {
  issued = issuedPickupFixture();
  await setup();
  await screen.findByText(
    /A pickup PIN is active, but its secret is not stored/,
  );
  expect(screen.queryByText('654321')).toBeNull();
  expect(
    screen.getByRole('button', { name: 'Reissue Driver pickup PIN' }),
  ).toBeDisabled();
  expect(mocks.vtFetch.mock.calls.some(([, o]) => o?.method === 'POST')).toBe(
    false,
  );
});
it.each([
  'IN_TRANSIT',
  'DELIVERY_PENDING_CONFIRMATION',
  'DELIVERED',
  'CANCELLED',
])(
  'does not expose pickup issuance for terminal/handover state %s',
  async (status) => {
    mocks.getOrderById.mockResolvedValue({
      ...order,
      consignments: [
        {
          ...order.consignments[0],
          backendStatus: status,
          status: status.toLowerCase(),
        },
      ],
    });
    await setup();
    await screen.findByRole('region', { name: 'Prepare & hand over cargo' });
    expect(
      screen.queryByRole('button', {
        name: /Generate Driver pickup PIN|Reissue Driver pickup PIN/,
      }),
    ).toBeNull();
    expect(
      mocks.vtFetch.mock.calls.some(([p]) =>
        p.endsWith('/pickup-code-readiness'),
      ),
    ).toBe(false);
  },
);

it('keeps two seller consignments and their private PINs independent on the same order page', async () => {
  const other = '550e8400-e29b-41d4-a716-446655440009';
  mocks.getOrderById.mockResolvedValue({
    ...order,
    consignments: [
      ...order.consignments,
      {
        ...order.consignments[0],
        consignmentId: other,
        supplierName: 'Second cargo',
      },
    ],
  });
  mocks.vtFetch.mockImplementation(async (path: string, options: any) => {
    const target = path.includes(other) ? other : cargo;
    if (path.endsWith('/pickup-code') && options?.method === 'POST') {
      issued = issuedPickupFixture();
      return { data: issued };
    }
    if (path.endsWith('/pickup-code-readiness'))
      return {
        data: pickupReadinessFixture(
          target,
          {},
          target === cargo ? issued : undefined,
        ),
      };
    return { data: [] };
  });
  await setup();
  const panels = await screen.findAllByRole('region', {
    name: 'Prepare & hand over cargo',
  });
  expect(panels).toHaveLength(2);
  const first = within(panels[0]).getByRole('button', {
    name: 'Generate Driver pickup PIN',
  });
  await waitFor(() => expect(first).toBeEnabled());
  fireEvent.click(first);
  await within(panels[0]).findByText('654321');
  expect(within(panels[1]).queryByText('654321')).toBeNull();
  expect(
    within(panels[1]).getByRole('button', {
      name: 'Generate Driver pickup PIN',
    }),
  ).toBeEnabled();
});

it('shows verified handover without offering another pickup PIN', async () => {
  mocks.vtFetch.mockImplementation(async (path: string) => ({
    data: path.endsWith('/pickup-code-readiness')
      ? pickupReadinessFixture(cargo, {
          codeState: 'VERIFIED',
          canIssueCode: false,
          blocker: { responsibleRole: 'DRIVER', action: 'Continue loading' },
        })
      : [],
  }));
  await setup();
  await screen.findByText(/Pickup PIN verified by the current Driver/);
  expect(screen.getByRole('list', { name: 'Pickup steps' })).toHaveTextContent(
    'PIN verified',
  );
  expect(
    screen.queryByRole('button', {
      name: /Generate Driver pickup PIN|Reissue Driver pickup PIN/,
    }),
  ).not.toBeInTheDocument();
  expect(
    mocks.vtFetch.mock.calls.some(([, options]) => options?.method === 'POST'),
  ).toBe(false);
});

it('keeps a ready declaration compact while retaining a readable cooldown description', async () => {
  issued = issuedPickupFixture();
  mocks.getOrderById.mockResolvedValue({
    ...order,
    consignments: [{ ...order.consignments[0], packingVersion: 1 }],
  });
  await setup();
  await screen.findByRole('timer');
  const packing = screen
    .getByText('1. Review packing · version 1')
    .closest('details');
  expect(packing).not.toHaveAttribute('open');
  expect(screen.getByRole('timer')).toHaveAttribute('aria-live', 'off');
  expect(
    screen.getByRole('button', { name: 'Reissue Driver pickup PIN' }),
  ).toHaveAccessibleDescription(/new pickup PIN can be requested in/);
  fireEvent.click(screen.getByText('1. Review packing · version 1'));
  expect(
    screen.getByText('Saved declaration unavailable.', { exact: false }),
  ).toBeInTheDocument();
  expect(
    mocks.vtFetch.mock.calls.some(([, options]) => options?.method === 'POST'),
  ).toBe(false);
});

it('keeps the issued pickup PIN when automatic order readback advances the same consignment version', async () => {
  mocks.getOrderById.mockResolvedValueOnce(order).mockResolvedValue({
    ...order,
    consignments: [{ ...order.consignments[0], version: 3 }],
  });
  const { client } = await setup();
  const generate = await screen.findByRole('button', {
    name: 'Generate Driver pickup PIN',
  });
  await waitFor(() => expect(generate).toBeEnabled());
  fireEvent.click(generate);
  await waitFor(() =>
    expect(
      client
        .getQueryCache()
        .getAll()
        .some(
          (query) =>
            (query.state.data as typeof order | undefined)?.consignments?.[0]
              ?.version === 3,
        ),
    ).toBe(true),
  );
  expect(await screen.findByText('654321')).toBeVisible();
  expect(
    screen.queryByText(/A pickup PIN is active, but its secret is not stored/),
  ).not.toBeInTheDocument();
  expect(
    mocks.vtFetch.mock.calls.filter(
      ([path, options]) =>
        path.endsWith('/pickup-code') && options?.method === 'POST',
    ),
  ).toHaveLength(1);
  expect(
    JSON.stringify(
      client
        .getQueryCache()
        .getAll()
        .map((query) => query.state.data),
    ),
  ).not.toContain('654321');
});
