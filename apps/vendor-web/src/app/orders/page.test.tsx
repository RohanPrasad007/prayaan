import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import OrdersPage from './page';
import type { AggregateOrder } from '@/types/order';
const mocks = vi.hoisted(() => ({
  businessId: '550e8400-e29b-41d4-a716-446655440001',
  mode: 'BUYER',
  getDashboardOrders: vi.fn(),
  getOrderById: vi.fn(),
  setActiveWorkspace: vi.fn(),
}));
vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(window.location.search),
}));
vi.mock('@/features/auth/auth-context', () => ({
  useAuth: () => ({
    status: 'authenticated',
    user: {
      id: 'test-user',
      email: 'buyer@example.test',
      business: { id: mocks.businessId, name: 'Selected business' },
    },
  }),
}));
vi.mock('@/features/workspace/workspace-context', () => ({
  useWorkspace: () => ({
    activeBusinessId: mocks.businessId,
    activeWorkspace: mocks.mode,
    hasCapability: () => true,
    setActiveWorkspace: mocks.setActiveWorkspace,
  }),
}));
vi.mock('@/services', () => ({
  orderService: {
    getDashboardOrders: mocks.getDashboardOrders,
    getOrderById: mocks.getOrderById,
  },
}));
vi.mock('@/features/wholesale/safe-reorder', () => ({
  SafeReorder: () => null,
}));
let client: QueryClient;
const empty = () => ({
  orders: [],
  unavailableCount: 0,
  hasMore: false,
  page: 1,
  totalCount: 0,
  limitReached: false,
  unavailableOrders: [],
});
function order(id: string, buyerId = mocks.businessId): AggregateOrder {
  return {
    orderId: id,
    orderReference: 'ORD-' + id,
    buyerId,
    buyerBusinessName: 'Buyer business',
    status: 'confirmed',
    consignments: [],
    aggregateGoodsAmount: 100,
    aggregateFreightAmount: null,
    additionalCharges: 0,
    aggregateOrderTotal: 100,
    advanceAmountRequired: null,
    remainingBalanceAmount: null,
    financialScope: 'BUYER_ORDER',
    goodsSubtotalMinor: '10000',
    timeline: [],
    createdAt: '2026-12-14T05:00:00Z',
    updatedAt: '2026-12-14T05:00:00Z',
  };
}
function mount() {
  return render(
    <QueryClientProvider client={client}>
      <OrdersPage />
    </QueryClientProvider>,
  );
}
beforeEach(() => {
  vi.clearAllMocks();
  mocks.businessId = '550e8400-e29b-41d4-a716-446655440001';
  mocks.mode = 'BUYER';
  mocks.getDashboardOrders.mockReset().mockResolvedValue(empty());
  mocks.getOrderById.mockReset();
  window.history.replaceState({}, '', '/orders');
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
});
afterEach(() => {
  client.clear();
  window.history.replaceState({}, '', '/');
});
it('scopes the list to the chosen role and shows a retryable failure instead of an empty list', async () => {
  mocks.getDashboardOrders
    .mockRejectedValueOnce(new Error('Orders API unavailable'))
    .mockResolvedValue(empty());
  mount();
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Orders API unavailable',
  );
  expect(screen.queryByText('No orders yet')).toBeNull();
  expect(mocks.getDashboardOrders).toHaveBeenCalledWith(
    mocks.businessId,
    'BUYER',
    { page: 1 },
  );
  fireEvent.click(screen.getByRole('button', { name: 'Retry loading orders' }));
  await screen.findByText('No orders yet');
});
it('refreshes durable list state when returning within the cache window', async () => {
  client.setDefaultOptions({ queries: { retry: false, staleTime: 30000 } });
  const view = mount();
  await screen.findByText('No orders yet');
  view.unmount();
  mount();
  await waitFor(() =>
    expect(mocks.getDashboardOrders).toHaveBeenCalledTimes(2),
  );
});
it('uses an explicit reference lookup scoped to the current user and business', async () => {
  mocks.getOrderById.mockResolvedValue(null);
  mount();
  await screen.findByText('No orders yet');
  fireEvent.change(
    screen.getByRole('textbox', { name: 'Order reference or UUID' }),
    { target: { value: 'ORD-UNKNOWN' } },
  );
  fireEvent.click(screen.getByRole('button', { name: 'Find by Ref' }));
  await waitFor(() =>
    expect(mocks.getOrderById).toHaveBeenCalledWith(
      'ORD-UNKNOWN',
      mocks.businessId,
    ),
  );
  expect(
    client.getQueryState([
      'vendor',
      'order',
      'test-user',
      mocks.businessId,
      'ORD-UNKNOWN',
    ])?.status,
  ).toBe('error');
});
it('does not display a late lookup error after the business changes', async () => {
  let fail!: (error: Error) => void;
  mocks.getOrderById.mockImplementation(
    () =>
      new Promise((_resolve, reject) => {
        fail = reject;
      }),
  );
  const view = mount();
  await screen.findByText('No orders yet');
  fireEvent.change(
    screen.getByRole('textbox', { name: 'Order reference or UUID' }),
    { target: { value: 'ORD-OLD' } },
  );
  fireEvent.click(screen.getByRole('button', { name: 'Find by Ref' }));
  await waitFor(() => expect(fail).toBeTypeOf('function'));
  mocks.businessId = '550e8400-e29b-41d4-a716-446655440002';
  view.rerender(
    <QueryClientProvider client={client}>
      <OrdersPage />
    </QueryClientProvider>,
  );
  fail(new Error('Old business denied'));
  await waitFor(() => expect(client.isFetching()).toBe(0));
  expect(screen.queryByText('Old business denied')).toBeNull();
});
it('resets the view and requests Seller records when dual-capability mode changes', async () => {
  const view = mount();
  await screen.findByText('No orders yet');
  fireEvent.change(
    screen.getByPlaceholderText('Product, business, route or order reference'),
    { target: { value: 'Rice' } },
  );
  fireEvent.click(screen.getByRole('button', { name: 'Selling' }));
  expect(mocks.setActiveWorkspace).toHaveBeenCalledWith('SELLER');
  mocks.mode = 'SELLER';
  view.rerender(
    <QueryClientProvider client={client}>
      <OrdersPage />
    </QueryClientProvider>,
  );
  await waitFor(() =>
    expect(mocks.getDashboardOrders).toHaveBeenCalledWith(
      mocks.businessId,
      'SELLER',
      { page: 1 },
    ),
  );
  expect(
    screen.getByPlaceholderText('Product, business, route or order reference'),
  ).toHaveValue('');
});
it('retains filters in the URL and restores them when returning from details', async () => {
  const view = mount();
  await screen.findByText('No orders yet');
  fireEvent.change(
    screen.getByPlaceholderText('Product, business, route or order reference'),
    { target: { value: 'Rice & feed' } },
  );
  fireEvent.click(screen.getByRole('button', { name: 'Active (0)' }));
  await waitFor(() =>
    expect(new URLSearchParams(window.location.search).get('q')).toBe(
      'Rice & feed',
    ),
  );
  view.unmount();
  mount();
  expect(
    screen.getByPlaceholderText('Product, business, route or order reference'),
  ).toHaveValue('Rice & feed');
  expect(screen.getByRole('button', { name: 'Active (0)' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
});
it('separates no matching records from an empty workspace without making search API calls per keystroke', async () => {
  mocks.getDashboardOrders.mockResolvedValue({
    ...empty(),
    orders: [order('rice')],
    totalCount: 1,
  });
  mount();
  await screen.findByText('ORD-rice');
  fireEvent.change(
    screen.getByPlaceholderText('Product, business, route or order reference'),
    { target: { value: 'No match' } },
  );
  await screen.findByText('No matching orders on this page');
  expect(mocks.getDashboardOrders).toHaveBeenCalledTimes(1);
  expect(mocks.getOrderById).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
  await screen.findByText('ORD-rice');
});
it('shows unreadable order references without inventing an empty cargo or financial total', async () => {
  mocks.getDashboardOrders.mockResolvedValue({
    ...empty(),
    unavailableCount: 1,
    totalCount: 1,
    unavailableOrders: [{ id: 'missing', reference: 'ORD-MISSING' }],
  });
  mount();
  await screen.findByText('Order details unavailable');
  expect(
    screen.getByRole('link', { name: 'Open ORD-MISSING' }),
  ).toHaveAttribute(
    'href',
    expect.stringContaining('/orders/missing?returnTo='),
  );
  expect(screen.queryByText('No orders yet')).toBeNull();
});
it('uses the returned page for bounded navigation and keeps unknown data out of scope', async () => {
  mocks.getDashboardOrders.mockImplementation(
    (_business: string, _mode: string, options: { page: number }) =>
      Promise.resolve({
        ...empty(),
        page: options.page,
        totalCount: 18,
        hasMore: options.page === 1,
      }),
  );
  mount();
  await screen.findByText(/Page 1 of 2/);
  fireEvent.click(screen.getByRole('button', { name: 'Next page' }));
  await waitFor(() =>
    expect(mocks.getDashboardOrders).toHaveBeenCalledWith(
      mocks.businessId,
      'BUYER',
      { page: 2 },
    ),
  );
  await screen.findByText(/Page 2 of 2/);
});
it('does not display an unrelated direct lookup result', async () => {
  mocks.getOrderById.mockResolvedValue(order('private', 'different-buyer'));
  mount();
  await screen.findByText('No orders yet');
  fireEvent.change(
    screen.getByRole('textbox', { name: 'Order reference or UUID' }),
    { target: { value: 'ORD-PRIVATE' } },
  );
  fireEvent.click(screen.getByRole('button', { name: 'Find by Ref' }));
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'current Buying/Selling view',
  );
  expect(screen.queryByText('ORD-private')).toBeNull();
});

it('validates exact reference readback before caching a result', async () => {
  mocks.getOrderById.mockResolvedValue(order('different'));
  mount();
  await screen.findByText('No orders yet');
  fireEvent.change(
    screen.getByRole('textbox', { name: 'Order reference or UUID' }),
    { target: { value: 'ORD-WANTED' } },
  );
  fireEvent.click(screen.getByRole('button', { name: 'Find by Ref' }));
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'current Buying/Selling view',
  );
  expect(
    client.getQueryData([
      'vendor',
      'order',
      'test-user',
      mocks.businessId,
      'ORD-WANTED',
    ]),
  ).toBeUndefined();
  expect(screen.queryByText('ORD-different')).toBeNull();
});

it('rechecks the role when a pending lookup promise is shared across a workspace switch', async () => {
  let resolve!: (value: AggregateOrder) => void;
  mocks.getOrderById.mockImplementation(
    () =>
      new Promise<AggregateOrder>((done) => {
        resolve = done;
      }),
  );
  const view = mount();
  await screen.findByText('No orders yet');
  fireEvent.change(
    screen.getByRole('textbox', { name: 'Order reference or UUID' }),
    { target: { value: 'ORD-same' } },
  );
  fireEvent.click(screen.getByRole('button', { name: 'Find by Ref' }));
  await waitFor(() => expect(mocks.getOrderById).toHaveBeenCalledOnce());
  mocks.mode = 'SELLER';
  view.rerender(
    <QueryClientProvider client={client}>
      <OrdersPage />
    </QueryClientProvider>,
  );
  await screen.findByText('No orders yet');
  fireEvent.change(
    screen.getByRole('textbox', { name: 'Order reference or UUID' }),
    { target: { value: 'ORD-same' } },
  );
  fireEvent.click(screen.getByRole('button', { name: 'Find by Ref' }));
  await act(async () => resolve(order('same')));
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'current Buying/Selling view',
  );
  expect(mocks.getOrderById).toHaveBeenCalledOnce();
  expect(screen.queryByText('ORD-same')).toBeNull();
});
it('displays a valid exact reference from the current workspace', async () => {
  mocks.getOrderById.mockResolvedValue(order('same'));
  mount();
  await screen.findByText('No orders yet');
  fireEvent.change(
    screen.getByRole('textbox', { name: 'Order reference or UUID' }),
    { target: { value: 'ORD-SAME' } },
  );
  fireEvent.click(screen.getByRole('button', { name: 'Find by Ref' }));
  await screen.findByText('ORD-same');
  expect(
    client.getQueryData([
      'vendor',
      'order',
      'test-user',
      mocks.businessId,
      'ORD-SAME',
    ]),
  ).toMatchObject({ orderId: 'same' });
});
