import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import type { ProductListing } from '@/types/product';
import { EditListingDialog } from './edit-listing-dialog';

const mocks = vi.hoisted(() => ({ updateAvailableQuantity: vi.fn() }));
vi.mock('@/services', () => ({ listingService: {} }));
vi.mock('@/features/packing/listing-packing-editor', () => ({
  ListingPackingEditor: () => <div>Listing packing editor</div>,
}));
vi.mock('@/services/api/listing-api.service', () => ({
  listingApiService: mocks,
}));
vi.mock('@/features/workspace/workspace-context', () => ({
  useWorkspace: () => ({ activeBusinessId: 'business-1' }),
}));

const product: ProductListing = {
  id: 'lot-1',
  sellerId: 'business-1',
  sellerBusinessName: '',
  title: 'Wheat',
  commodity: 'Wheat',
  originLocation: '',
  unit: 'KG',
  availableQuantity: 100,
  minimumOrderQuantity: 10,
  sellerAskingPricePerUnit: 125,
  status: 'active',
  packagingType: '',
  images: [],
  createdAt: '2026-12-01T00:00:00Z',
};

function openDialog() {
  const onListingUpdated = vi.fn();
  render(
    <EditListingDialog product={product} onListingUpdated={onListingUpdated} />,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Edit Listing' }));
  return onListingUpdated;
}

beforeEach(() => mocks.updateAvailableQuantity.mockReset());

it('shows only supported stock editing and permits zero stock', async () => {
  mocks.updateAvailableQuantity.mockResolvedValue({
    ...product,
    availableQuantity: 0,
  });
  const onListingUpdated = openDialog();
  expect(screen.queryByLabelText('Listing Title')).not.toBeInTheDocument();
  fireEvent.change(screen.getByLabelText('Available stock (KG)'), {
    target: { value: '0' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Save stock' }));
  await waitFor(() => expect(onListingUpdated).toHaveBeenCalledTimes(1));
  expect(mocks.updateAvailableQuantity).toHaveBeenCalledWith(
    'lot-1',
    0,
    'business-1',
  );
});

it('rejects unchanged stock without contacting the API', async () => {
  openDialog();
  fireEvent.click(screen.getByRole('button', { name: 'Save stock' }));
  expect(
    await screen.findByText('Enter a changed stock quantity.'),
  ).toBeInTheDocument();
  expect(mocks.updateAvailableQuantity).not.toHaveBeenCalled();
});

it('rejects negative stock before contacting the API', async () => {
  openDialog();
  fireEvent.change(screen.getByLabelText('Available stock (KG)'), {
    target: { value: '-1' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Save stock' }));
  expect(
    await screen.findByText('Stock cannot be negative.'),
  ).toBeInTheDocument();
  expect(mocks.updateAvailableQuantity).not.toHaveBeenCalled();
});
vi.mock('@/features/wholesale/sale-pack-editor', () => ({
  SalePackEditor: () => null,
}));
