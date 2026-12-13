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
  errorToast: vi.fn(),
  businessId: 'test-business',
}));

vi.mock('@/services', () => ({
  cartService: {
    validateCart: mocks.validateCart,
    updateQuantity: mocks.updateQuantity,
    clearCart: mocks.clearCart,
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
  }: {
    cart: CartState;
    onClearCart: () => void;
    hasIssues?: boolean;
  }) => (
    <div>
      Order total: {cart.totalGoodsAmount}
      <span data-testid="checkout-state">{hasIssues ? 'Checkout blocked' : 'Checkout available'}</span>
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

describe('vendor cart journey', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.businessId = 'test-business';
  });

  it('renders a successful empty read with a labelled route back to catalogue', async () => {
    mocks.validateCart.mockResolvedValue({ cart: emptyCart, issuesCount: 0 });
    renderCart();

    expect(
      await screen.findByText('Your Wholesale Cart is Empty'),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('navigation', { name: 'Breadcrumb' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: /Browse Wholesale Catalogue/ }),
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
    expect(
      screen.queryByText('Your Wholesale Cart is Empty'),
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Retry loading cart' }));
    expect(
      await screen.findByText('Your Wholesale Cart is Empty'),
    ).toBeInTheDocument();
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
    expect(await screen.findByRole('alert')).toHaveTextContent('belong to the selected business');
    expect(screen.getByTestId('checkout-state')).toHaveTextContent('Checkout blocked');
  });

  it('hides negotiated checkout for an offer from the selected business', async () => {
    const ownCart = cartWithQuantity(2);
    ownCart.items[0].sellerId = 'test-business';
    ownCart.items[0].offerId = 'offer-1';
    ownCart.items[0].isNegotiated = true;
    mocks.validateCart.mockResolvedValue({ cart: ownCart, issuesCount: 0 });
    renderCart();
    expect(await screen.findByRole('alert')).toHaveTextContent('belongs to your selected business');
    expect(screen.queryByRole('link', { name: /Checkout this offer/ })).not.toBeInTheDocument();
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
    expect(mocks.validateCart).toHaveBeenCalledTimes(1);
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
