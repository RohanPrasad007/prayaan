import { beforeEach, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ProductListing } from '@/types/product';
import { NegotiationModal } from './negotiation-modal';

const buyerId = '550e8400-e29b-41d4-a716-446655440001';
const sellerId = '550e8400-e29b-41d4-a716-446655440002';
const mocks = vi.hoisted(() => ({
  activeBusinessId: '',
  createThread: vi.fn(),
}));

vi.mock('@/features/workspace/workspace-context', () => ({
  useWorkspace: () => ({ activeBusinessId: mocks.activeBusinessId }),
}));
vi.mock('@/services', () => ({
  negotiationService: { createThread: mocks.createThread },
}));

const product = {
  id: 'lot-1',
  title: 'Wheat',
  sellerId,
  sellerBusinessName: 'Seller Business',
  sellerAskingPricePerUnit: 100,
  unit: 'MT',
  minimumOrderQuantity: 2,
  availableQuantity: 10,
  status: 'active',
} as ProductListing;

beforeEach(() => {
  mocks.activeBusinessId = buyerId;
  mocks.createThread.mockReset();
  mocks.createThread.mockResolvedValue({ id: 'offer-1' });
});

it('blocks a selected business from offering on its own listing', () => {
  mocks.activeBusinessId = sellerId;
  render(<NegotiationModal product={product} />);
  expect(
    screen.getByRole('button', { name: /Start Commercial Counteroffer/ }),
  ).toBeDisabled();
  expect(mocks.createThread).not.toHaveBeenCalled();
});

it('sends the selected buyer business explicitly', async () => {
  render(<NegotiationModal product={product} />);
  fireEvent.click(
    screen.getByRole('button', { name: /Start Commercial Counteroffer/ }),
  );
  fireEvent.click(
    screen.getByRole('button', { name: 'Transmit Counteroffer' }),
  );
  await waitFor(() =>
    expect(mocks.createThread).toHaveBeenCalledWith(
      expect.objectContaining({ listingId: 'lot-1', buyerId, sellerId }),
    ),
  );
});
vi.mock('./trade-mandi-reference', () => ({
  TradeMandiReference: () => <div>Informational mandi reference</div>,
}));
it('keeps a user-entered price unchanged when benchmark props refresh and never seeds an invented discount or benchmark price', async () => {
  const { rerender } = render(
    <NegotiationModal
      product={{
        ...product,
        marketBenchmark: {
          pricePerUnit: 42,
        } as ProductListing['marketBenchmark'],
      }}
    />,
  );
  fireEvent.click(
    screen.getByRole('button', { name: /Start Commercial Counteroffer/ }),
  );
  const price = screen.getAllByRole('spinbutton')[0];
  expect(price).toHaveValue(100);
  fireEvent.change(price, { target: { value: '123' } });
  rerender(
    <NegotiationModal
      product={{
        ...product,
        marketBenchmark: {
          pricePerUnit: 55,
        } as ProductListing['marketBenchmark'],
      }}
    />,
  );
  expect(screen.getAllByRole('spinbutton')[0]).toHaveValue(123);
  fireEvent.click(
    screen.getByRole('button', { name: 'Transmit Counteroffer' }),
  );
  await waitFor(() =>
    expect(mocks.createThread).toHaveBeenCalledWith(
      expect.objectContaining({ proposedPricePerUnit: 123 }),
    ),
  );
});
