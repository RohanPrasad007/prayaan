import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, expect, it, vi } from 'vitest';
import type { ProductListing } from '@/types/product';
import { EditListingDialog } from './edit-listing-dialog';

const mocks = vi.hoisted(() => ({
  updateAvailableQuantity: vi.fn(),
  getPriceEditAllowance: vi.fn(),
  viewer: 'user-1',
}));
vi.mock('@/services', () => ({
  listingService: { getPriceEditAllowance: mocks.getPriceEditAllowance },
}));
vi.mock('@/features/auth/auth-context', () => ({
  useAuth: () => ({ status: 'authenticated', user: { id: mocks.viewer } }),
}));
vi.mock('@/features/locations/listing-gate-editor', () => ({
  ListingGateEditor: () => <div>Gate editor</div>,
}));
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
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <EditListingDialog
        product={product}
        onListingUpdated={onListingUpdated}
      />
    </QueryClientProvider>,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Edit Listing' }));
  return onListingUpdated;
}

beforeEach(() => {
  mocks.updateAvailableQuantity.mockReset();
  mocks.getPriceEditAllowance.mockReset();
  mocks.viewer = 'user-1';
});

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
  expect(screen.getByRole('dialog')).toBeInTheDocument();
  expect(await screen.findByText('Stock saved: 0 KG.')).toBeInTheDocument();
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

it('keeps dirty stock mounted when navigating sections and cancelling discard', async () => {
  openDialog();
  fireEvent.change(screen.getByLabelText('Available stock (KG)'), {
    target: { value: '75' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Product' }));
  fireEvent.click(screen.getByRole('button', { name: /Stock · Unsaved/ }));
  expect(screen.getByLabelText('Available stock (KG)')).toHaveValue(75);
  fireEvent.click(screen.getByRole('button', { name: 'Done' }));
  expect(
    await screen.findByText('Discard unsaved changes?'),
  ).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Keep editing' }));
  expect(screen.getByLabelText('Available stock (KG)')).toHaveValue(75);
});

it('keeps an ambiguous stock failure blocked until explicit server readback', async () => {
  mocks.updateAvailableQuantity.mockImplementation(async () => {
    throw new Error('Readback lost');
  });
  openDialog();
  fireEvent.change(screen.getByLabelText('Available stock (KG)'), {
    target: { value: '50' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Save stock' }));
  expect(await screen.findByText('Readback lost')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Save stock' })).toBeDisabled();
  expect(
    screen.getByRole('button', { name: /Reload server stock/ }),
  ).toBeInTheDocument();
});

it('does not reuse a previous viewer allowance when another account manages the same business', async () => {
  let finish!: (value: {
    usedToday: number;
    remainingToday: number;
    limit: number;
  }) => void;
  mocks.getPriceEditAllowance
    .mockResolvedValueOnce({ usedToday: 2, remainingToday: 3, limit: 5 })
    .mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: Infinity } },
  });
  const view = () => (
    <QueryClientProvider client={client}>
      <EditListingDialog product={product} onListingUpdated={vi.fn()} />
    </QueryClientProvider>
  );
  const rendered = render(view());
  fireEvent.click(screen.getByRole('button', { name: 'Edit Listing' }));
  fireEvent.click(screen.getByRole('button', { name: 'Price' }));
  expect(
    await screen.findByText(/3 \/ 5 price edits left today/),
  ).toBeInTheDocument();
  mocks.viewer = 'user-2';
  rendered.rerender(view());
  fireEvent.click(screen.getByRole('button', { name: 'Edit Listing' }));
  fireEvent.click(screen.getByRole('button', { name: 'Price' }));
  expect(
    screen.queryByText(/3 \/ 5 price edits left today/),
  ).not.toBeInTheDocument();
  await waitFor(() =>
    expect(mocks.getPriceEditAllowance).toHaveBeenCalledTimes(2),
  );
  finish({ usedToday: 4, remainingToday: 1, limit: 5 });
  expect(
    await screen.findByText(/1 \/ 5 price edits left today/),
  ).toBeInTheDocument();
  rendered.unmount();
  client.clear();
});
