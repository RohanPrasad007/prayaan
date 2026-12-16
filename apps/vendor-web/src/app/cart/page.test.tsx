import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { CartState } from '@/types/cart';
import CartPage from './page';
import { vendorQueryKeys } from '@/features/query/keys';

const mocks = vi.hoisted(() => ({
  validateCart: vi.fn(),
  updateQuantity: vi.fn(),
  clearCart: vi.fn(),
  removeItem: vi.fn(),
  errorToast: vi.fn(),
  businessId: 'test-business',
}));

vi.mock('@/services', () => ({
  cartService: {
    validateCart: mocks.validateCart,
    updateQuantity: mocks.updateQuantity,
    clearCart: mocks.clearCart,
    removeItem: mocks.removeItem,
  },
}));

vi.mock('sonner', () => ({ toast: { error: mocks.errorToast } }));
vi.mock('@/features/auth/auth-context', () => ({
  useAuth: () => ({
    status: 'authenticated',
    user: { id: 'test-user', business: { id: 'test-business' } },
  }),
}));
vi.mock('@/features/workspace/workspace-context', () => ({
  useWorkspace: () => ({ activeBusinessId: mocks.businessId }),
}));

function renderCart() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return {
    client,
    ...render(
      <QueryClientProvider client={client}>
        <CartPage />
      </QueryClientProvider>,
    ),
  };
}

vi.mock('@/features/cart/components/supplier-consignment-group', () => ({
  cartMoney: (amount: number) => `₹${amount}`,
  SupplierConsignmentGroup: ({
    group,
    onUpdateQuantity,
  }: {
    group: CartState['supplierGroups'][number];
    onUpdateQuantity: (itemId: string, quantity: number) => void;
  }) => (
    <div>
      <span>
        {group.sellerBusinessName}: Quantity {group.items[0].quantity}
      </span>
      <button
        type="button"
        onClick={() =>
          onUpdateQuantity(group.items[0].id, group.items[0].quantity + 1)
        }
      >
        Increase quantity
      </button>
    </div>
  ),
}));

vi.mock('@/features/cart/components/cart-order-summary', () => ({
  CartOrderSummary: ({
    cart,
    onClearCart,
    hasIssues,
    checkoutHref,
  }: {
    cart: CartState;
    onClearCart: () => void;
    hasIssues?: boolean;
    checkoutHref?: string;
  }) => (
    <div>
      Order total: {cart.totalGoodsAmount}
      <span data-testid="checkout-href">{checkoutHref}</span>
      <span data-testid="checkout-state">
        {hasIssues ? 'Checkout blocked' : 'Checkout available'}
      </span>
      <button type="button" onClick={onClearCart}>
        Clear cart
      </button>
    </div>
  ),
}));

const emptyCart: CartState = {
  items: [],
  supplierGroups: [],
  totalGoodsAmount: 0,
  itemCount: 0,
  updatedAt: '2026-01-01T00:00:00Z',
};

function cartWithQuantity(quantity: number): CartState {
  const item = {
    id: 'cart-item-1',
    listingId: 'listing-1',
    sellerId: 'seller-1',
    sellerBusinessName: 'Kheda Farms',
    title: 'Wheat',
    commodity: 'Wheat',
    originLocation: 'Kheda',
    unit: 'quintal',
    unitPrice: 1000,
    quantity,
    minimumOrderQuantity: 1,
    availableQuantity: 10,
    lineSubtotal: 1000 * quantity,
  };
  return {
    items: [item],
    supplierGroups: [
      {
        sellerId: item.sellerId,
        sellerBusinessName: item.sellerBusinessName,
        originLocation: item.originLocation,
        items: [item],
        supplierGoodsSubtotal: item.lineSubtotal,
      },
    ],
    totalGoodsAmount: item.lineSubtotal,
    itemCount: 1,
    updatedAt: '2026-01-01T00:00:00Z',
  };
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.businessId = 'test-business';
});
describe('vendor cart journey', () => {
  it('renders a successful empty read with a labelled route back to catalogue', async () => {
    mocks.validateCart.mockResolvedValue({ cart: emptyCart, issuesCount: 0 });
    renderCart();

    expect(await screen.findByText('Your cart is empty')).toBeInTheDocument();
    expect(
      screen.getByRole('navigation', { name: 'Breadcrumb' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: /Browse catalogue/ }),
    ).toHaveAttribute('href', '/catalogue');
  });

  it('shows a recoverable error instead of a false empty cart after a failed read', async () => {
    mocks.validateCart
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce({ cart: emptyCart, issuesCount: 0 });
    renderCart();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Could not load the cart',
    );
    expect(screen.queryByText('Your cart is empty')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Retry loading cart' }));
    expect(await screen.findByText('Your cart is empty')).toBeInTheDocument();
    expect(mocks.validateCart).toHaveBeenCalledTimes(2);
  });

  it('refreshes server cart state after a successful quantity mutation', async () => {
    mocks.validateCart
      .mockResolvedValueOnce({ cart: cartWithQuantity(2), issuesCount: 0 })
      .mockResolvedValueOnce({ cart: cartWithQuantity(3), issuesCount: 0 });
    mocks.updateQuantity.mockResolvedValue(cartWithQuantity(3));
    renderCart();

    fireEvent.click(
      await screen.findByRole('button', { name: 'Increase quantity' }),
    );
    await waitFor(() =>
      expect(screen.getByText('Kheda Farms: Quantity 3')).toBeInTheDocument(),
    );
    expect(mocks.updateQuantity).toHaveBeenCalledWith(
      'cart-item-1',
      3,
      'test-business',
    );
    expect(mocks.validateCart).toHaveBeenCalledTimes(2);
  });

  it('blocks standard checkout for a lot owned by the selected business', async () => {
    const ownCart = cartWithQuantity(2);
    ownCart.items[0].sellerId = 'test-business';
    ownCart.supplierGroups[0].sellerId = 'test-business';
    mocks.validateCart.mockResolvedValue({ cart: ownCart, issuesCount: 0 });
    renderCart();
    await waitFor(() =>
      expect(screen.getByTestId('checkout-state')).toHaveTextContent(
        'Checkout blocked',
      ),
    );
    expect(screen.getByTestId('checkout-state')).toHaveTextContent(
      'Checkout blocked',
    );
  });

  it('hides negotiated checkout for an offer from the selected business', async () => {
    const ownCart = cartWithQuantity(2);
    ownCart.items[0].sellerId = 'test-business';
    ownCart.items[0].offerId = 'offer-1';
    ownCart.items[0].isNegotiated = true;
    mocks.validateCart.mockResolvedValue({ cart: ownCart, issuesCount: 0 });
    renderCart();
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'belongs to your selected business',
    );
    expect(
      screen.queryByRole('link', { name: /Checkout this agreement/ }),
    ).not.toBeInTheDocument();
  });

  it('surfaces a failed mutation and preserves the last confirmed cart state', async () => {
    mocks.validateCart.mockResolvedValue({
      cart: cartWithQuantity(2),
      issuesCount: 0,
    });
    mocks.updateQuantity.mockRejectedValue(new Error('Stock changed'));
    renderCart();

    fireEvent.click(
      await screen.findByRole('button', { name: 'Increase quantity' }),
    );
    await waitFor(() =>
      expect(mocks.errorToast).toHaveBeenCalledWith('Stock changed'),
    );
    expect(screen.getByText('Kheda Farms: Quantity 2')).toBeInTheDocument();
    expect(mocks.validateCart).toHaveBeenCalledTimes(2);
  });

  it('invalidates only the business that started a mutation after a workspace switch', async () => {
    mocks.validateCart.mockImplementation((businessId: string) =>
      Promise.resolve({
        cart: cartWithQuantity(businessId === 'second-business' ? 5 : 2),
        issuesCount: 0,
      }),
    );
    let finishMutation!: (cart: CartState) => void;
    mocks.updateQuantity.mockImplementation(
      () =>
        new Promise<CartState>((resolve) => {
          finishMutation = resolve;
        }),
    );
    const { client, rerender } = renderCart();
    fireEvent.click(
      await screen.findByRole('button', { name: 'Increase quantity' }),
    );
    await waitFor(() => expect(mocks.updateQuantity).toHaveBeenCalledTimes(1));
    mocks.businessId = 'second-business';
    rerender(
      <QueryClientProvider client={client}>
        <CartPage />
      </QueryClientProvider>,
    );
    expect(
      await screen.findByText('Kheda Farms: Quantity 5'),
    ).toBeInTheDocument();
    finishMutation(cartWithQuantity(3));
    await waitFor(() =>
      expect(
        client.getQueryState(
          vendorQueryKeys.cartValidation('test-user', 'test-business'),
        )?.isInvalidated,
      ).toBe(true),
    );
    expect(
      client.getQueryState(
        vendorQueryKeys.cartValidation('test-user', 'second-business'),
      )?.isInvalidated,
    ).toBe(false);
    expect(mocks.validateCart).toHaveBeenCalledWith('second-business');
  });

  it('refetches after a failed clear that may have removed some lots', async () => {
    mocks.validateCart.mockResolvedValue({
      cart: cartWithQuantity(2),
      issuesCount: 0,
    });
    mocks.clearCart.mockRejectedValue(new Error('Second delete failed'));
    renderCart();
    fireEvent.click(await screen.findByRole('button', { name: 'Clear cart' }));
    fireEvent.click(
      await screen.findByRole('button', { name: 'Remove All Lots' }),
    );
    await waitFor(() =>
      expect(mocks.errorToast).toHaveBeenCalledWith('Second delete failed'),
    );
    await waitFor(() => expect(mocks.validateCart).toHaveBeenCalledTimes(2));
  });
});

it('groups multiple negotiated lines into one exact agreement checkout and keeps standard checkout scoped', async () => {
  const cart = cartWithQuantity(2);
  const negotiated = {
    ...cart.items[0],
    id: 'agreement-line',
    offerId: 'agreed-offer',
    isNegotiated: true,
    title: 'Agreed Wheat',
  };
  cart.items.push(negotiated, {
    ...negotiated,
    id: 'agreement-line-2',
    title: 'Agreed Barley',
  });
  cart.itemCount = 3;
  mocks.validateCart.mockResolvedValue({ cart, issuesCount: 0 });
  renderCart();
  expect(
    await screen.findByRole('link', { name: 'Checkout this agreement' }),
  ).toHaveAttribute('href', '/checkout?offerId=agreed-offer');
  expect(
    screen.getAllByRole('link', { name: 'Checkout this agreement' }),
  ).toHaveLength(1);
  expect(screen.getByTestId('checkout-href')).toHaveTextContent(
    '/checkout?mode=standard',
  );
  expect(screen.getByText('Order total: 2000')).toBeInTheDocument();
});
it('never sends a negotiated item with a missing offer reference into standard checkout', async () => {
  const cart = cartWithQuantity(2);
  cart.items[0].isNegotiated = true;
  mocks.validateCart.mockResolvedValue({ cart, issuesCount: 0 });
  renderCart();
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Agreement reference is incomplete',
  );
  expect(
    screen.queryByRole('link', { name: 'Checkout this agreement' }),
  ).toBeNull();
  expect(
    screen.getByRole('link', { name: 'Review in Trade Chat' }),
  ).toHaveAttribute('href', '/negotiations');
});
it('keeps cached items visible after background validation fails and blocks checkout until recovery', async () => {
  mocks.validateCart
    .mockResolvedValueOnce({ cart: cartWithQuantity(2), issuesCount: 0 })
    .mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValue({ cart: cartWithQuantity(2), issuesCount: 0 });
  renderCart();
  await screen.findByText('Kheda Farms: Quantity 2');
  fireEvent.click(screen.getByRole('button', { name: 'Refresh cart' }));
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Saved items are shown',
  );
  expect(screen.getByText('Kheda Farms: Quantity 2')).toBeInTheDocument();
  expect(screen.getByTestId('checkout-state')).toHaveTextContent(
    'Checkout blocked',
  );
  fireEvent.click(screen.getByRole('button', { name: 'Retry loading cart' }));
  await waitFor(() =>
    expect(screen.getByTestId('checkout-state')).toHaveTextContent(
      'Checkout available',
    ),
  );
});
it('rejects a mismatching quantity readback and revalidates instead of assuming the edit saved', async () => {
  mocks.validateCart.mockResolvedValue({
    cart: cartWithQuantity(2),
    issuesCount: 0,
  });
  mocks.updateQuantity.mockResolvedValue(cartWithQuantity(4));
  renderCart();
  fireEvent.click(
    await screen.findByRole('button', { name: 'Increase quantity' }),
  );
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'saved quantity could not be confirmed',
  );
  expect(screen.getByText('Kheda Farms: Quantity 2')).toBeInTheDocument();
  await waitFor(() => expect(mocks.validateCart).toHaveBeenCalledTimes(2));
});

it('synchronously prevents repeated writes while an update is pending', async () => {
  mocks.validateCart.mockResolvedValue({
    cart: cartWithQuantity(2),
    issuesCount: 0,
  });
  let resolve!: (cart: CartState) => void;
  mocks.updateQuantity.mockImplementation(
    () =>
      new Promise<CartState>((done) => {
        resolve = done;
      }),
  );
  renderCart();
  const button = await screen.findByRole('button', {
    name: 'Increase quantity',
  });
  fireEvent.click(button);
  fireEvent.click(button);
  await waitFor(() => expect(mocks.updateQuantity).toHaveBeenCalledTimes(1));
  resolve(cartWithQuantity(3));
  await waitFor(() =>
    expect(screen.getByRole('button', { name: 'Refresh cart' })).toBeEnabled(),
  );
});
