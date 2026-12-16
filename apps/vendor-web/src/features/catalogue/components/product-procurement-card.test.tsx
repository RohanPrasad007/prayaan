import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import type { ProductListing } from '@/types/product';
import { ProductProcurementCard } from './product-procurement-card';
const state = vi.hoisted(() => ({
  business: 'buyer',
  canBuy: true,
  add: vi.fn(),
}));
vi.mock('@/features/workspace/workspace-context', () => ({
  useWorkspace: () => ({
    activeBusinessId: state.business,
    hasCapability: () => state.canBuy,
  }),
}));
vi.mock('@/features/auth/auth-context', () => ({
  useAuth: () => ({ status: 'authenticated', user: { id: 'user' } }),
}));
vi.mock('@/features/query/use-cart-addition', () => ({
  useCartAddition: () => ({ mutateAsync: state.add }),
}));
vi.mock('./negotiation-modal', () => ({
  NegotiationModal: ({ trigger }: any) => trigger,
}));
const product = {
  id: 'rice',
  sellerId: 'seller',
  title: 'Rice',
  unit: 'KG',
  minimumOrderQuantity: 100,
  availableQuantity: 2000,
  sellerAskingPricePerUnit: 10,
  status: 'active',
} as ProductListing;
const cart = {
  itemCount: 1,
  items: [
    { listingId: 'rice', sellerId: 'seller', unit: 'KG', quantity: 1000 },
  ],
};
beforeEach(() => {
  state.business = 'buyer';
  state.canBuy = true;
  state.add.mockReset();
  state.add.mockResolvedValue(cart);
});
it('labels sale-unit quantity and keeps decimals/limits visible before purchase', async () => {
  render(<ProductProcurementCard product={product} />);
  const input = screen.getByLabelText('Order quantity (KG)');
  fireEvent.change(input, { target: { value: '10' } });
  expect(screen.getByText('Minimum order is 100 KG.')).toBeInTheDocument();
  expect(
    screen.getByRole('button', { name: 'Add to cart at asking price' }),
  ).toBeDisabled();
  fireEvent.change(input, { target: { value: '1000.5' } });
  fireEvent.click(
    screen.getByRole('button', { name: 'Add to cart at asking price' }),
  );
  await waitFor(() =>
    expect(state.add).toHaveBeenCalledWith({
      productId: 'rice',
      quantity: 1000.5,
    }),
  );
  expect(
    await screen.findByText(/Cart update could not be confirmed/),
  ).toBeInTheDocument();
});
it('locks repeated taps and shows success only from the selected listing in returned cart', async () => {
  let resolve!: (value: any) => void;
  state.add.mockImplementation(
    () =>
      new Promise((r) => {
        resolve = r;
      }),
  );
  render(<ProductProcurementCard product={product} />);
  fireEvent.change(screen.getByLabelText('Order quantity (KG)'), {
    target: { value: '1000' },
  });
  const button = screen.getByRole('button', {
    name: 'Add to cart at asking price',
  });
  fireEvent.click(button);
  fireEvent.submit(button.closest('form')!);
  expect(state.add).toHaveBeenCalledTimes(1);
  await act(async () => resolve(cart));
  expect(
    await screen.findByText(/Your cart contains 1000 KG/),
  ).toBeInTheDocument();
  expect(
    screen.getByRole('link', { name: 'View cart & checkout' }),
  ).toHaveAttribute('href', '/cart');
});
it('retains quantity and pauses another add after an ambiguous network failure', async () => {
  state.add.mockRejectedValue(new Error('Offline'));
  render(<ProductProcurementCard product={product} />);
  fireEvent.change(screen.getByLabelText('Order quantity (KG)'), {
    target: { value: '1000' },
  });
  fireEvent.click(
    screen.getByRole('button', { name: 'Add to cart at asking price' }),
  );
  expect(await screen.findByText('Offline')).toBeInTheDocument();
  expect(screen.getByLabelText('Order quantity (KG)')).toHaveValue(1000);
  expect(
    screen.getByRole('button', { name: 'Add to cart at asking price' }),
  ).toBeDisabled();
  expect(
    screen.getByRole('link', { name: 'Check current cart' }),
  ).toBeInTheDocument();
});
it('blocks own/unpublished/stale products and retires quantity on business change', () => {
  const { rerender } = render(
    <ProductProcurementCard product={product} fresh={false} />,
  );
  expect(
    screen.getByRole('button', { name: 'Add to cart at asking price' }),
  ).toBeDisabled();
  rerender(
    <ProductProcurementCard product={{ ...product, status: 'draft' }} />,
  );
  expect(
    screen.getByRole('button', { name: 'Add to cart at asking price' }),
  ).toBeDisabled();
  state.business = 'seller';
  rerender(<ProductProcurementCard product={product} />);
  expect(
    screen.queryByLabelText('Order quantity (KG)'),
  ).not.toBeInTheDocument();
  expect(
    screen.getByRole('link', { name: 'Manage listing' }),
  ).toBeInTheDocument();
});
