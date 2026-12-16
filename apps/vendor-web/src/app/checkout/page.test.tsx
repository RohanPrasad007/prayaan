import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, expect, it, vi } from 'vitest';
import CheckoutPage from './page';
import { vendorQueryKeys } from '@/features/query/keys';

const mocks = vi.hoisted(() => ({
  getCart: vi.fn(),
  estimateFreight: vi.fn(),
  searchParams: new URLSearchParams(),
  findNegotiatedOrder: vi.fn(),
  replace: vi.fn(),
  previewFreight: vi.fn(),
}));
vi.mock('next/navigation', () => ({
  useSearchParams: () => mocks.searchParams,
  useRouter: () => ({ replace: mocks.replace }),
}));
vi.mock('@/services/api/order-api.service', () => ({
  orderApiService: {
    findNegotiatedOrder: mocks.findNegotiatedOrder,
    previewFreight: mocks.previewFreight,
  },
}));
vi.mock('@/features/auth/auth-context', () => ({
  useAuth: () => ({
    status: 'authenticated',
    user: { id: 'test-user', business: { id: 'test-business' } },
  }),
}));
vi.mock('@/features/workspace/workspace-context', () => ({
  useWorkspace: () => ({ activeBusinessId: 'test-business' }),
}));
vi.mock('@/services', () => ({
  cartService: { getCart: mocks.getCart },
  freightService: { estimateFreight: mocks.estimateFreight },
}));
vi.mock('@/features/checkout/components/destination-selector', () => ({
  DestinationSelector: ({
    onDestinationChange,
  }: {
    onDestinationChange: (destination: {
      city: string;
      address: string;
      pin?: { locationId: string; version: number };
      contactConfirmed?: boolean;
      deliveryContact?: { contactName: string; contactPhone: string };
    }) => void;
  }) => (
    <button
      type="button"
      onClick={() =>
        onDestinationChange({
          city: 'Delhi',
          address: 'Warehouse Road',
          pin: { locationId: 'delivery-gate', version: 2 },
          contactConfirmed: true,
          deliveryContact: {
            contactName: 'Receiver fixture',
            contactPhone: '+919876543210',
          },
        })
      }
    >
      Select Delhi
    </button>
  ),
}));
vi.mock('@/features/checkout/components/simulated-advance-modal', () => ({
  SimulatedAdvanceModal: ({ cart }: { cart: { itemCount: number } }) => (
    <button type="button" data-item-count={cart.itemCount}>
      Pay advance
    </button>
  ),
}));
vi.mock('@/features/checkout/components/negotiated-order-checkout', () => ({
  NegotiatedOrderCheckout: ({
    agreementId,
    open,
  }: {
    agreementId: string;
    open: boolean;
  }) =>
    open ? (
      <output aria-label="Accepted agreement">{agreementId}</output>
    ) : null,
}));

function renderCheckout() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return {
    client,
    ...render(
      <QueryClientProvider client={client}>
        <CheckoutPage />
      </QueryClientProvider>,
    ),
  };
}

beforeEach(() => {
  mocks.getCart.mockReset();
  mocks.estimateFreight.mockReset();
  mocks.searchParams = new URLSearchParams();
  mocks.findNegotiatedOrder.mockReset().mockResolvedValue(null);
  mocks.replace.mockReset();
  mocks.previewFreight.mockReset().mockResolvedValue({
    buyerBusinessId: 'test-business',
    goodsSubtotalMinor: '100000',
    freightTotalMinor: '25000',
    totalMinor: '125000',
    advanceDueMinor: '25000',
    observedAt: new Date().toISOString(),
    expiresInSeconds: 300,
    consignments: [],
  });
});

it('opens the existing paid order on checkout reload even after the cart was cleared', async () => {
  mocks.searchParams = new URLSearchParams('offerId=offer-1');
  mocks.getCart.mockResolvedValue({
    items: [],
    itemCount: 0,
    supplierGroups: [],
    totalGoodsAmount: 0,
  });
  mocks.findNegotiatedOrder.mockResolvedValue({
    orderId: 'existing-paid',
    status: 'CONFIRMED',
  });
  renderCheckout();
  await waitFor(() =>
    expect(mocks.replace).toHaveBeenCalledWith('/orders/existing-paid'),
  );
  expect(
    screen.queryByRole('button', { name: 'Pay advance' }),
  ).not.toBeInTheDocument();
});
it('blocks payment while checking durable order state and offers retry on lookup failure', async () => {
  mocks.searchParams = new URLSearchParams('offerId=offer-1');
  mocks.getCart.mockResolvedValue({
    items: [
      {
        id: 'offer',
        offerId: 'offer-1',
        sellerId: 'seller',
        lineSubtotal: 800,
      },
    ],
    itemCount: 1,
    supplierGroups: [],
    totalGoodsAmount: 800,
  });
  mocks.findNegotiatedOrder
    .mockRejectedValueOnce(new Error('Network unavailable'))
    .mockResolvedValue(null);
  renderCheckout();
  await screen.findByRole('button', { name: 'Retry order check' });
  expect(
    screen.queryByRole('button', { name: 'Pay advance' }),
  ).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Retry order check' }));
  await screen.findByRole('button', {
    name: 'Open accepted order with freight',
  });
});

it('requires a choice before checking out a mixed cart', async () => {
  mocks.getCart.mockResolvedValue({
    items: [
      { id: 'standard', sellerId: 'seller', lineSubtotal: 1000 },
      {
        id: 'offer',
        sellerId: 'seller',
        offerId: 'offer-1',
        isNegotiated: true,
        lineSubtotal: 800,
      },
    ],
    itemCount: 2,
    supplierGroups: [],
    totalGoodsAmount: 1800,
    updatedAt: 'v1',
  });
  renderCheckout();
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Choose one checkout',
  );
  expect(
    screen.queryByRole('button', { name: 'Pay advance' }),
  ).not.toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Return to cart' })).toHaveAttribute(
    'href',
    '/cart',
  );
});

it('opens the selected accepted agreement directly into its priced-order gate confirmation, without paying standard listing prices', async () => {
  mocks.searchParams = new URLSearchParams('offerId=offer-1');
  mocks.getCart.mockResolvedValue({
    items: [
      {
        id: 'standard',
        sellerId: 'seller',
        sellerBusinessName: 'Seller',
        originLocation: 'Odisha',
        lineSubtotal: 1000,
      },
      {
        id: 'offer',
        sellerId: 'seller',
        sellerBusinessName: 'Seller',
        originLocation: 'Odisha',
        offerId: 'offer-1',
        isNegotiated: true,
        lineSubtotal: 800,
      },
    ],
    itemCount: 2,
    supplierGroups: [],
    totalGoodsAmount: 1800,
    updatedAt: 'v1',
  });
  renderCheckout();
  await screen.findByRole('button', {
    name: 'Open accepted order with freight',
  });
  fireEvent.click(screen.getByRole('button', { name: 'Select Delhi' }));
  fireEvent.click(
    screen.getByRole('button', { name: 'Open accepted order with freight' }),
  );
  expect(screen.getByLabelText('Accepted agreement')).toHaveTextContent(
    'offer-1',
  );
  expect(mocks.previewFreight).not.toHaveBeenCalled();
  expect(
    screen.queryByRole('button', { name: 'Pay advance' }),
  ).not.toBeInTheDocument();
});

it('blocks checkout when the selected business owns an item', async () => {
  mocks.getCart.mockResolvedValue({
    items: [{ id: 'owned', sellerId: 'test-business', lineSubtotal: 1000 }],
    itemCount: 1,
    supplierGroups: [],
    totalGoodsAmount: 1000,
    updatedAt: 'v1',
  });
  renderCheckout();
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Your business owns this lot',
  );
  expect(
    screen.queryByRole('button', { name: 'Pay advance' }),
  ).not.toBeInTheDocument();
});

it('shows a retryable cart error instead of a false empty checkout', async () => {
  mocks.getCart.mockRejectedValueOnce(new Error('Cart API unavailable'));
  mocks.getCart.mockResolvedValueOnce({
    items: [],
    itemCount: 0,
    supplierGroups: [],
    totalGoodsAmount: 0,
    updatedAt: 'v1',
  });
  renderCheckout();
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Could not load the cart',
  );
  expect(screen.queryByText('Wholesale Cart is Empty')).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  expect(
    await screen.findByText('Wholesale Cart is Empty'),
  ).toBeInTheDocument();
});

it('blocks checkout when a saved listing is no longer orderable', async () => {
  mocks.getCart.mockResolvedValue({
    items: [
      {
        id: 'item',
        validationIssue: { type: 'out_of_stock', message: 'Stock changed' },
      },
    ],
    itemCount: 1,
    supplierGroups: [],
    totalGoodsAmount: 1000,
    updatedAt: 'v1',
  });
  renderCheckout();
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Review your cart',
  );
  expect(
    screen.queryByRole('button', { name: 'Pay advance' }),
  ).not.toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Return to cart' })).toHaveAttribute(
    'href',
    '/cart',
  );
});

it('uses the authoritative pinned-gate freight preview and displays full total and 20% advance without browser price calculation', async () => {
  mocks.getCart.mockResolvedValue({
    items: [
      { id: 'item', listingId: 'lot-a', quantity: 2, sellerId: 'seller' },
    ],
    itemCount: 1,
    supplierGroups: [],
    totalGoodsAmount: 1000,
    updatedAt: 'v1',
  });
  mocks.estimateFreight.mockImplementation(
    ({ deliveryDestination }: { deliveryDestination: string }) =>
      deliveryDestination === 'Jaipur'
        ? Promise.resolve({ aggregateFreightAmount: 100 })
        : Promise.reject(new Error('Estimate unavailable')),
  );
  renderCheckout();
  expect(
    await screen.findByRole('heading', { name: 'Checkout' }),
  ).toBeInTheDocument();
  expect(
    screen.getByText(/Confirm delivery, review goods and freight/),
  ).toBeInTheDocument();
  expect(
    screen.getByText(/Confirm your saved delivery gate/),
  ).toBeInTheDocument();
  expect(
    await screen.findByRole('button', { name: 'Pay advance' }),
  ).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Select Delhi' }));
  expect(await screen.findByText('₹1,250.00')).toBeInTheDocument();
  expect(screen.getByText('20% Advance Due:')).toBeInTheDocument();
  expect(mocks.previewFreight).toHaveBeenCalledWith({
    buyerBusinessId: 'test-business',
    items: [{ lotId: 'lot-a', quantity: 2 }],
    destination: { locationId: 'delivery-gate', version: 2 },
  });
  expect(
    screen.getByRole('button', { name: 'Pay advance' }),
  ).toBeInTheDocument();
  expect(mocks.estimateFreight).not.toHaveBeenCalled();
});

it('keeps the payment dialog mounted while an unchanged cart refetches', async () => {
  const baseCart = {
    items: [
      {
        id: 'item',
        listingId: 'lot',
        sellerId: 'seller',
        quantity: 1,
        unitPrice: 1000,
      },
    ],
    itemCount: 1,
    supplierGroups: [],
    totalGoodsAmount: 1000,
    updatedAt: 'v1',
  };
  let finishRefetch!: (cart: typeof baseCart) => void;
  mocks.getCart.mockResolvedValueOnce(baseCart).mockImplementationOnce(
    () =>
      new Promise<typeof baseCart>((resolve) => {
        finishRefetch = resolve;
      }),
  );
  mocks.estimateFreight.mockResolvedValue({ aggregateFreightAmount: 100 });
  const { client } = renderCheckout();
  const paymentAction = await screen.findByRole('button', {
    name: 'Pay advance',
  });
  void client.invalidateQueries({
    queryKey: vendorQueryKeys.cart('test-user', 'test-business'),
  });
  await waitFor(() => expect(mocks.getCart).toHaveBeenCalledTimes(2));
  expect(screen.getByRole('button', { name: 'Pay advance' })).toBe(
    paymentAction,
  );
  finishRefetch({ ...baseCart, updatedAt: 'v2' });
  await waitFor(() =>
    expect(screen.getByRole('button', { name: 'Pay advance' })).toBe(
      paymentAction,
    ),
  );
  expect(mocks.estimateFreight).not.toHaveBeenCalled();
});

it('keeps a pending payment dialog mounted when a background cart refresh fails', async () => {
  const cart = {
    items: [
      {
        id: 'item',
        listingId: 'lot',
        sellerId: 'seller',
        quantity: 1,
        unitPrice: 1000,
      },
    ],
    itemCount: 1,
    supplierGroups: [],
    totalGoodsAmount: 1000,
    updatedAt: 'v1',
  };
  mocks.getCart
    .mockResolvedValueOnce(cart)
    .mockRejectedValueOnce(new Error('refresh failed'));
  mocks.estimateFreight.mockResolvedValue({ aggregateFreightAmount: 100 });
  const { client } = renderCheckout();
  const paymentAction = await screen.findByRole('button', {
    name: 'Pay advance',
  });
  void client.invalidateQueries({
    queryKey: vendorQueryKeys.cart('test-user', 'test-business'),
  });
  expect(
    await screen.findByRole('button', { name: 'Retry cart refresh' }),
  ).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Pay advance' })).toBe(
    paymentAction,
  );
});

it('refreshes the bound freight preview when cart prices change and hides the old total while it is pending', async () => {
  const cart = {
    items: [
      {
        id: 'item',
        listingId: 'lot-a',
        quantity: 2,
        sellerId: 'seller',
        unitPriceMinor: 50000,
        lineSubtotalMinor: 100000,
        lineSubtotal: 1000,
      },
    ],
    itemCount: 1,
    supplierGroups: [],
    totalGoodsAmount: 1000,
    updatedAt: 'v1',
  };
  mocks.getCart.mockResolvedValueOnce(cart).mockResolvedValue({
    ...cart,
    totalGoodsAmount: 1100,
    items: [
      {
        ...cart.items[0],
        unitPriceMinor: 55000,
        lineSubtotalMinor: 110000,
        lineSubtotal: 1100,
      },
    ],
  });
  const preview = {
    buyerBusinessId: 'test-business',
    goodsSubtotalMinor: '100000',
    freightTotalMinor: '25000',
    totalMinor: '125000',
    advanceDueMinor: '25000',
    observedAt: new Date().toISOString(),
    expiresInSeconds: 300,
    consignments: [],
  };
  let resolve!: (value: typeof preview) => void;
  mocks.previewFreight.mockResolvedValueOnce(preview).mockImplementationOnce(
    () =>
      new Promise<typeof preview>((done) => {
        resolve = done;
      }),
  );
  const view = renderCheckout();
  fireEvent.click(await screen.findByRole('button', { name: 'Select Delhi' }));
  await screen.findByText('₹1,250.00');
  await view.client.refetchQueries({
    queryKey: vendorQueryKeys.cart('test-user', 'test-business'),
  });
  await waitFor(() => expect(mocks.previewFreight).toHaveBeenCalledTimes(2));
  expect(screen.queryByText('₹1,250.00')).toBeNull();
  resolve({
    ...preview,
    goodsSubtotalMinor: '110000',
    totalMinor: '135000',
    advanceDueMinor: '27000',
  });
  await screen.findByText('₹1,350.00');
});
it('keeps the selected gate for a provider retry without displaying stale preview money', async () => {
  mocks.getCart.mockResolvedValue({
    items: [
      { id: 'item', listingId: 'lot-a', quantity: 2, sellerId: 'seller' },
    ],
    itemCount: 1,
    supplierGroups: [],
    totalGoodsAmount: 1000,
    updatedAt: 'v1',
  });
  mocks.previewFreight
    .mockRejectedValueOnce(new Error('Road geometry unavailable'))
    .mockResolvedValue({
      buyerBusinessId: 'test-business',
      goodsSubtotalMinor: '100000',
      freightTotalMinor: '25000',
      totalMinor: '125000',
      advanceDueMinor: '25000',
      observedAt: new Date().toISOString(),
      expiresInSeconds: 300,
      consignments: [],
    });
  renderCheckout();
  fireEvent.click(await screen.findByRole('button', { name: 'Select Delhi' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('Support');
  expect(screen.queryByText('₹1,250.00')).toBeNull();
  fireEvent.click(
    screen.getByRole('button', { name: 'Refresh freight preview' }),
  );
  await screen.findByText('₹1,250.00');
  expect(mocks.previewFreight).toHaveBeenLastCalledWith({
    buyerBusinessId: 'test-business',
    items: [{ lotId: 'lot-a', quantity: 2 }],
    destination: { locationId: 'delivery-gate', version: 2 },
  });
});
