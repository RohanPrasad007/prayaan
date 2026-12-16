import { fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ProductListing } from '@/types/product';
import { listingService } from '@/services';
import { PriceEditDialog } from './price-edit-dialog';

vi.mock('@/features/workspace/workspace-context', () => ({
  useWorkspace: () => ({ activeBusinessId: 'business-a' }),
}));
vi.mock('@/services', () => ({
  listingService: { updateListingPrice: vi.fn() },
}));

const product: ProductListing = {
  id: 'lot-a',
  sellerId: 'business-a',
  sellerBusinessName: 'Seller',
  title: 'Wheat',
  commodity: 'Wheat',
  originLocation: 'Jaipur',
  unit: 'kg',
  availableQuantity: 100,
  minimumOrderQuantity: 10,
  sellerAskingPricePerUnit: 100,
  status: 'active',
  packagingType: 'Bag',
  images: [],
  createdAt: '2026-01-01T00:00:00Z',
};

describe('price edit mutation', () => {
  beforeEach(() => vi.mocked(listingService.updateListingPrice).mockReset());

  it('sends a price change for the active business and refreshes listings', async () => {
    vi.mocked(listingService.updateListingPrice).mockResolvedValue({
      ...product,
      sellerAskingPricePerUnit: 125,
    });
    const onPriceUpdated = vi.fn();
    render(
      <QueryClientProvider
        client={
          new QueryClient({ defaultOptions: { mutations: { retry: false } } })
        }
      >
        <PriceEditDialog
          product={product}
          allowance={{ usedToday: 0, remainingToday: 2, limit: 2 }}
          onPriceUpdated={onPriceUpdated}
        />
      </QueryClientProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: /Edit Price/i }));
    fireEvent.change(screen.getByRole('spinbutton'), {
      target: { value: '125' },
    });
    fireEvent.click(
      screen.getByRole('button', { name: /Confirm Price Update/i }),
    );

    expect(
      await screen.findByText(/Updated asking price to/),
    ).toBeInTheDocument();
    expect(onPriceUpdated).toHaveBeenCalledTimes(1);
    expect(listingService.updateListingPrice).toHaveBeenCalledWith(
      'lot-a',
      125,
      'business-a',
    );
  });
});
