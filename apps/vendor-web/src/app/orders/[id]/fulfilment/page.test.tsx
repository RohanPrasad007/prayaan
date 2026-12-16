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

async function renderProgress(data: unknown, returnTo = '/orders') {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  mocks.getOrderById.mockResolvedValue(data);
  await act(async () => {
    render(
      <QueryClientProvider client={client}>
        <Suspense fallback="Loading">
          <FulfilmentPage
            params={params}
            searchParams={Promise.resolve({ returnTo })}
          />
        </Suspense>
      </QueryClientProvider>,
    );
  });
  await screen.findByText('Delivery progress · ORD-1');
  return client;
}
it('keeps independent cargo stages and delivery context across a deep link back to Order Details', async () => {
  const target = '550e8400-e29b-41d4-a716-446655440023';
  const returnTo = '/orders?business=business-a&view=buyer&q=Rice';
  window.history.replaceState(
    {},
    '',
    `/orders/order-1/fulfilment#cargo-${target}`,
  );
  const client = await renderProgress(
    {
      ...order,
      buyerId: 'business-a',
      status: 'delivered',
      consignments: [
        {
          ...order.consignments[0],
          consignmentId: '550e8400-e29b-41d4-a716-446655440022',
          supplierId: 'seller-b',
          supplierName: 'Seller B',
          backendStatus: 'LOADED',
          status: 'in_transit',
        },
        {
          ...order.consignments[0],
          consignmentId: target,
          supplierId: 'seller-c',
          supplierName: 'Seller C',
          backendStatus: 'DELIVERED',
          status: 'delivered',
        },
      ],
    },
    returnTo,
  );
  expect(
    screen.getByRole('navigation', { name: 'Choose delivery' }),
  ).toHaveTextContent('In transit');
  expect(screen.getByRole('link', { name: 'Order details' })).toHaveAttribute(
    'href',
    `/orders/order-1?returnTo=${encodeURIComponent(returnTo)}#consignment-${target}`,
  );
  expect(screen.getByText('Cargo: In transit')).toBeVisible();
  expect(screen.getByText('Cargo: Delivered')).toBeVisible();
  expect(
    screen.getByText(/Delivery is complete in the current server record/),
  ).toBeVisible();
  expect(
    screen.queryByText(/Seller is preparing this consignment/),
  ).not.toBeInTheDocument();
  expect(
    screen.queryByRole('button', { name: /Generate Driver pickup PIN/ }),
  ).not.toBeInTheDocument();
  client.clear();
  window.history.replaceState({}, '', '/');
});
it('shows only the Seller’s cargo and returns pickup preparation to the scoped canonical panel', async () => {
  const cargoId = '550e8400-e29b-41d4-a716-446655440024';
  const returnTo = '/orders?business=business-a&view=seller';
  const client = await renderProgress(
    {
      ...order,
      buyerId: 'buyer-b',
      status: 'confirmed',
      consignments: [
        {
          ...order.consignments[0],
          consignmentId: cargoId,
          supplierId: 'business-a',
          supplierName: 'Own Seller',
          backendStatus: 'ASSIGNED',
          status: 'assigned',
          items: [],
          isCargoReady: false,
        },
        {
          ...order.consignments[0],
          consignmentId: '550e8400-e29b-41d4-a716-446655440025',
          supplierId: 'seller-other',
          supplierName: 'Other Seller',
          backendStatus: 'PENDING',
          status: 'assigned',
          items: [],
        },
      ],
    },
    returnTo,
  );
  expect(screen.queryByText('Other Seller')).not.toBeInTheDocument();
  expect(
    screen.getByRole('link', {
      name: 'Prepare & hand over cargo on Order Details',
    }),
  ).toHaveAttribute(
    'href',
    `/orders/order-1?returnTo=${encodeURIComponent(returnTo)}#pickup-${cargoId}`,
  );
  expect(
    screen.queryByRole('button', {
      name: /Generate Driver pickup PIN|Packed as shown/,
    }),
  ).not.toBeInTheDocument();
  expect(
    screen.getByText('Contacts & booked delivery').closest('details'),
  ).not.toHaveAttribute('open');
  client.clear();
});
