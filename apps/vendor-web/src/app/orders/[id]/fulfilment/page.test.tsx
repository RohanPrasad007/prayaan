import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Suspense } from 'react';
import { beforeEach, expect, it, vi } from 'vitest';
import FulfilmentPage from './page';
import { vendorQueryKeys } from '@/features/query/keys';

const mocks = vi.hoisted(() => ({
  businessId: 'business-a',
  getOrderById: vi.fn(),
}));
vi.mock('@/features/auth/auth-context', () => ({
  useAuth: () => ({
    status: 'authenticated',
    user: { id: 'user-1', business: { id: mocks.businessId } },
  }),
}));
vi.mock('@/features/workspace/workspace-context', () => ({
  useWorkspace: () => ({
    activeBusinessId: mocks.businessId,
    hasCapability: () => true,
  }),
}));
vi.mock('@/services', () => ({
  orderService: { getOrderById: mocks.getOrderById },
}));
vi.mock('@/features/documents/consignment-documents', () => ({
  ConsignmentDocuments: () => <div>Authenticated e-POD access</div>,
}));

const params = Promise.resolve({ id: 'order-1' });
const order = {
  orderId: 'order-1',
  orderReference: 'ORD-1',
  consignments: [
    {
      consignmentId: 'consignment-1',
      supplierName: 'Seller',
      status: 'in_transit',
      originLocation: 'Pune',
      destinationLocation: 'Mumbai',
      tripRef: 'TRIP-1',
    },
  ],
};

beforeEach(() => {
  mocks.businessId = 'business-a';
  mocks.getOrderById.mockReset();
});

it('keeps confirmed progress visible after a failed refresh and isolates business caches', async () => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  mocks.getOrderById
    .mockResolvedValueOnce(order)
    .mockRejectedValueOnce(new Error('Network unavailable'))
    .mockResolvedValueOnce(null);
  const element = () => (
    <QueryClientProvider client={client}>
      <Suspense fallback={<div>Loading route</div>}>
        <FulfilmentPage params={params} />
      </Suspense>
    </QueryClientProvider>
  );
  let page: ReturnType<typeof render>;
  await act(async () => {
    page = render(element());
  });
  expect(
    await screen.findByText('Delivery progress · ORD-1'),
  ).toBeInTheDocument();

  await act(async () => {
    await client.refetchQueries({
      queryKey: vendorQueryKeys.order('user-1', 'business-a', 'order-1'),
    });
  });
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Network unavailable',
  );
  expect(screen.getByText('Delivery progress · ORD-1')).toBeInTheDocument();

  mocks.businessId = 'business-b';
  await act(async () => {
    page!.rerender(element());
  });
  expect(await screen.findByText('Order Not Found')).toBeInTheDocument();
  expect(
    client.getQueryData(
      vendorQueryKeys.order('user-1', 'business-a', 'order-1'),
    ),
  ).toEqual(order);
  expect(
    client.getQueryData(
      vendorQueryKeys.order('user-1', 'business-b', 'order-1'),
    ),
  ).toBeNull();
  client.clear();
});

it('offers retry when the first delivery-progress read fails', async () => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  mocks.getOrderById
    .mockRejectedValueOnce(new Error('API unavailable'))
    .mockResolvedValueOnce(order);
  await act(async () => {
    render(
      <QueryClientProvider client={client}>
        <Suspense fallback={<div>Loading route</div>}>
          <FulfilmentPage params={params} />
        </Suspense>
      </QueryClientProvider>,
    );
  });
  expect(
    await screen.findByText('Delivery progress unavailable'),
  ).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  await waitFor(() =>
    expect(screen.getByText('Delivery progress · ORD-1')).toBeInTheDocument(),
  );
  client.clear();
});

it('shows proof access to a participating business only', async () => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const delivered = {
    ...order,
    buyerId: 'business-a',
    consignments: [
      {
        ...order.consignments[0],
        tripId: '550e8400-e29b-41d4-a716-446655440001',
        supplierId: 'business-seller',
        status: 'delivered',
      },
    ],
  };
  mocks.getOrderById.mockResolvedValue(delivered);
  const page = render(
    <QueryClientProvider client={client}>
      <Suspense fallback={<div>Loading route</div>}>
        <FulfilmentPage params={params} />
      </Suspense>
    </QueryClientProvider>,
  );
  expect(
    await screen.findByText('Authenticated e-POD access'),
  ).toBeInTheDocument();
  mocks.businessId = 'unrelated-business';
  page.rerender(
    <QueryClientProvider client={client}>
      <Suspense fallback={<div>Loading route</div>}>
        <FulfilmentPage params={params} />
      </Suspense>
    </QueryClientProvider>,
  );
  await waitFor(() =>
    expect(
      screen.queryByText('Authenticated e-POD access'),
    ).not.toBeInTheDocument(),
  );
  client.clear();
});
