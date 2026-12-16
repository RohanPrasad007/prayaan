import { beforeEach, expect, it, vi } from 'vitest';
import { act, render, screen, within } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { WorkspaceDashboard } from './WorkspaceDashboard';
import { vendorQueryKeys } from '@/features/query/keys';
const buyer = '550e8400-e29b-41d4-a716-446655440001';
const seller = '550e8400-e29b-41d4-a716-446655440002';
const state = vi.hoisted(() => ({
  businessId: '550e8400-e29b-41d4-a716-446655440001',
  mode: 'BUYER' as 'BUYER' | 'SELLER',
  capabilities: ['BUYER', 'SELLER'],
  unavailable: 0,
  orders: vi.fn(),
  threads: vi.fn(),
  listings: vi.fn(),
  allowance: vi.fn(),
}));
vi.mock('next/navigation', () => ({ useRouter: () => ({ replace: vi.fn() }) }));
vi.mock('@/features/auth/auth-context', () => ({
  useAuth: () => ({
    status: 'authenticated',
    user: {
      id: 'user',
      business: { id: state.businessId, name: 'QA Business' },
    },
  }),
}));
vi.mock('@/features/workspace/workspace-context', () => ({
  useWorkspace: () => ({
    currentUser: { companyName: 'QA Business' },
    activeWorkspace: state.mode,
    activeBusinessId: state.businessId,
    hasCapability: (cap: string) => state.capabilities.includes(cap),
    setActiveWorkspace: (mode: 'BUYER' | 'SELLER') => {
      state.mode = mode;
    },
  }),
}));
vi.mock('@/services', () => ({
  orderService: {
    getDashboardOrders: async () => ({
      orders: await state.orders(),
      unavailableCount: state.unavailable,
      hasMore: false,
    }),
  },
  listingService: {
    getMyListings: state.listings,
    getPriceEditAllowance: state.allowance,
  },
  negotiationService: { getNegotiations: state.threads },
}));
vi.mock('@/features/listings/components/edit-listing-dialog', () => ({
  EditListingDialog: ({ trigger }: { trigger: React.ReactNode }) => trigger,
}));
function mount() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const tree = () => (
    <QueryClientProvider client={client}>
      <WorkspaceDashboard />
    </QueryClientProvider>
  );
  return { ...render(tree()), client, tree };
}
const cargo = (id: string, status: string) => ({
  consignmentId: id,
  supplierId: seller,
  supplierName: 'Rice Mills',
  originLocation: 'Bhiwandi',
  destinationLocation: 'Vadodara',
  items: [{ productTitle: 'Rice', quantity: 1000, unit: 'KG' }],
  goodsSubtotal: 10000,
  goodsSubtotalMinor: '1000000',
  backendStatus: status,
  status: 'in_transit',
  packingVersion: 1,
  isCargoReady: false,
});
const order = {
  orderId: 'order',
  orderReference: 'ORD-1',
  buyerId: buyer,
  buyerBusinessName: 'Buyer',
  consignments: [cargo('moving', 'IN_TRANSIT'), cargo('waiting', 'ASSIGNED')],
  aggregateGoodsAmount: 10000,
  goodsSubtotalMinor: '1000000',
  status: 'in_transit',
  createdAt: '2026-12-12T00:00:00Z',
  updatedAt: '2026-12-13T00:00:00Z',
};
beforeEach(() => {
  vi.resetAllMocks();
  state.unavailable = 0;
  state.businessId = buyer;
  state.mode = 'BUYER';
  state.capabilities = ['BUYER', 'SELLER'];
  state.orders.mockResolvedValue([order]);
  state.threads.mockResolvedValue([]);
  state.listings.mockResolvedValue([]);
  state.allowance.mockResolvedValue({ limit: 5, remainingToday: 4 });
});
it('keeps mixed consignments distinct and links to their own order context', async () => {
  mount();
  await screen.findByRole('heading', { name: 'ORD-1' });
  const work = screen.getByRole('region', { name: 'Purchases & deliveries' });
  expect(within(work).getByText('In transit')).toBeInTheDocument();
  expect(within(work).getByText('Awaiting pickup')).toBeInTheDocument();
  expect(
    within(work)
      .getAllByRole('link')
      .some(
        (a) => a.getAttribute('href') === '/orders/order#consignment-waiting',
      ),
  ).toBe(true);
  expect(screen.queryByText('Demo Checkout Ready')).not.toBeInTheDocument();
});
it('shows Seller pickup work and direct listing actions after a permitted workspace change', async () => {
  state.businessId = seller;
  state.mode = 'SELLER';
  state.listings.mockResolvedValue([
    {
      id: 'lot',
      sellerId: seller,
      title: 'Rice listing',
      unit: 'KG',
      availableQuantity: 1000,
      sellerAskingPricePerUnit: 10,
      status: 'draft',
      originLocation: 'Bhiwandi',
      createdAt: '2026-12-12',
    },
  ]);
  mount();
  expect(
    await screen.findByRole('link', { name: /Confirm cargo readiness/ }),
  ).toHaveAttribute('href', '/orders/order#pickup-waiting');
  expect(
    await screen.findByRole('button', { name: 'Edit Rice listing' }),
  ).toBeEnabled();
  expect(
    screen.getByRole('region', { name: 'Pickups & dispatch' }),
  ).toBeInTheDocument();
});
it('retains good sections on independent failure and does not claim no actions or zero data', async () => {
  state.threads.mockRejectedValue(Error('offline'));
  mount();
  expect(
    await screen.findByText('Could not load conversations.'),
  ).toBeInTheDocument();
  expect(
    await screen.findByRole('heading', { name: 'ORD-1' }),
  ).toBeInTheDocument();
  expect(
    screen.getByRole('button', { name: 'Retry conversations' }),
  ).toBeInTheDocument();
  expect(
    screen.queryByText('No specific action identified in the loaded records'),
  ).not.toBeInTheDocument();
});
it('retires previous business work during a delayed new-scope read and hides unauthorized switches', async () => {
  const view = mount();
  await screen.findByRole('heading', { name: 'ORD-1' });
  state.orders.mockImplementation(() => new Promise(() => {}));
  state.businessId = '550e8400-e29b-41d4-a716-446655440003';
  state.capabilities = ['BUYER'];
  view.rerender(view.tree());
  expect(
    screen.queryByRole('heading', { name: 'ORD-1' }),
  ).not.toBeInTheDocument();
  expect(
    screen.queryByRole('button', { name: 'Selling' }),
  ).not.toBeInTheDocument();
});
it('marks stale rows after failed refresh and withholds specific next-action claims', async () => {
  state.businessId = seller;
  state.mode = 'SELLER';
  const view = mount();
  await screen.findByRole('link', { name: /Confirm cargo readiness/ });
  state.orders.mockRejectedValue(Error('offline'));
  await act(async () => {
    await view.client.refetchQueries({
      queryKey: [
        ...vendorQueryKeys.orders('user', seller),
        'dashboard',
        'SELLER',
      ],
    });
  });
  expect(
    await screen.findByText(
      'Showing previously loaded orders; refresh failed.',
    ),
  ).toBeInTheDocument();
  expect(
    screen.queryByRole('link', { name: /Confirm cargo readiness/ }),
  ).not.toBeInTheDocument();
  expect(screen.getByRole('heading', { name: 'ORD-1' })).toBeInTheDocument();
});

it('does not turn failed detail hydration into an empty order list or zero totals', async () => {
  state.unavailable = 2;
  state.orders.mockResolvedValue([]);
  mount();
  expect(await screen.findByText(/2 order detail read/)).toBeInTheDocument();
  expect(
    screen.queryByText('Your first purchase starts here'),
  ).not.toBeInTheDocument();
  expect(
    screen.queryByText('No specific action identified in the loaded records'),
  ).not.toBeInTheDocument();
  expect(
    screen.getByRole('button', { name: 'Retry order details' }),
  ).toBeInTheDocument();
});
