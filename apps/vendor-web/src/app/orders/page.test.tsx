import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import OrdersPage from './page';

const mocks = vi.hoisted(() => ({
  businessId: '550e8400-e29b-41d4-a716-446655440001',
  getOrders: vi.fn(),
  getOrderById: vi.fn(),
}));
vi.mock('@/features/auth/auth-context', () => ({
  useAuth: () => ({
    status: 'authenticated',
    user: {
      id: 'test-user',
      email: 'buyer@example.test',
      business: { id: mocks.businessId },
    },
  }),
}));
vi.mock('@/features/workspace/workspace-context', () => ({
  useWorkspace: () => ({ activeBusinessId: mocks.businessId }),
}));
vi.mock('@/services', () => ({
  orderService: {
    getOrders: mocks.getOrders,
    getOrderById: mocks.getOrderById,
  },
}));

let client: QueryClient;
beforeEach(() => {
  mocks.businessId = '550e8400-e29b-41d4-a716-446655440001';
  mocks.getOrders.mockReset();
  mocks.getOrderById.mockReset();
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
});
afterEach(() => client.clear());

it('scopes orders by business and shows a connected API failure', async () => {
  const secondBusiness = '550e8400-e29b-41d4-a716-446655440002';
  mocks.getOrders.mockImplementation((businessId: string) =>
    businessId === secondBusiness
      ? Promise.resolve([])
      : Promise.reject(new Error('Orders API unavailable')),
  );
  const view = render(
    <QueryClientProvider client={client}>
      <OrdersPage />
    </QueryClientProvider>,
  );
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Orders API unavailable',
  );
  expect(mocks.getOrders).toHaveBeenCalledWith(mocks.businessId);

  mocks.businessId = secondBusiness;
  view.rerender(
    <QueryClientProvider client={client}>
      <OrdersPage />
    </QueryClientProvider>,
  );
  await waitFor(() =>
    expect(mocks.getOrders).toHaveBeenCalledWith(secondBusiness),
  );
  await waitFor(() =>
    expect(screen.queryByRole('alert')).not.toBeInTheDocument(),
  );
  expect(screen.getByText('No Orders in this View')).toBeInTheDocument();
});

it('refreshes the order list when returning from a detail page within the cache window', async () => {
  client.setDefaultOptions({ queries: { retry: false, staleTime: 30_000 } });
  mocks.getOrders.mockResolvedValue([]);
  const view = render(
    <QueryClientProvider client={client}>
      <OrdersPage />
    </QueryClientProvider>,
  );
  await waitFor(() => expect(mocks.getOrders).toHaveBeenCalledTimes(1));
  await screen.findByText('No Orders in this View');
  view.unmount();
  render(
    <QueryClientProvider client={client}>
      <OrdersPage />
    </QueryClientProvider>,
  );
  await waitFor(() => expect(mocks.getOrders).toHaveBeenCalledTimes(2));
});

it('caches direct reference lookups under the current user and selected business', async () => {
  mocks.getOrders.mockResolvedValue([]);
  mocks.getOrderById.mockResolvedValue(null);
  render(
    <QueryClientProvider client={client}>
      <OrdersPage />
    </QueryClientProvider>,
  );
  await screen.findByText('No Orders in this View');
  fireEvent.change(screen.getByPlaceholderText(/Search by order ref/), {
    target: { value: 'ORD-UNKNOWN' },
  });
  fireEvent.click(screen.getByRole('button', { name: /^Find by Ref$/ }));
  await waitFor(() =>
    expect(mocks.getOrderById).toHaveBeenCalledWith('ORD-UNKNOWN'),
  );
  await waitFor(() =>
    expect(
      client.getQueryState([
        'vendor',
        'order',
        'test-user',
        mocks.businessId,
        'ORD-UNKNOWN',
      ])?.status,
    ).toBe('success'),
  );
});

it('does not display a late lookup failure in a replacement business', async () => {
  let fail!: (error: Error) => void;
  mocks.getOrders.mockResolvedValue([]);
  mocks.getOrderById.mockImplementationOnce(
    () =>
      new Promise((_resolve, reject) => {
        fail = reject;
      }),
  );
  const view = render(
    <QueryClientProvider client={client}>
      <OrdersPage />
    </QueryClientProvider>,
  );
  await screen.findByText('No Orders in this View');
  fireEvent.change(screen.getByPlaceholderText(/Search by order ref/), {
    target: { value: 'ORD-OLD' },
  });
  fireEvent.click(screen.getByRole('button', { name: /^Find by Ref$/ }));
  await waitFor(() => expect(fail).toBeTypeOf('function'));
  mocks.businessId = '550e8400-e29b-41d4-a716-446655440002';
  view.rerender(
    <QueryClientProvider client={client}>
      <OrdersPage />
    </QueryClientProvider>,
  );
  fail(new Error('Old business denied'));
  await waitFor(() => expect(client.isFetching()).toBe(0));
  expect(screen.queryByText('Old business denied')).not.toBeInTheDocument();
});
