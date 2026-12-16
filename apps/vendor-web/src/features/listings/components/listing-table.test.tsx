import { beforeEach, expect, it, vi } from 'vitest';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import type { ProductListing } from '@/types/product';
import { ListingTable } from './listing-table';
const mocks = vi.hoisted(() => ({ publish: vi.fn(), packing: vi.fn() }));
vi.mock('@/services', () => ({
  listingService: { publishListing: mocks.publish },
}));
vi.mock('./edit-listing-dialog', () => ({
  EditListingDialog: ({ trigger }: { trigger: React.ReactNode }) => trigger,
}));
vi.mock('./connected-stock-dialog', () => ({
  ConnectedStockDialog: ({ trigger }: { trigger: React.ReactNode }) => trigger,
}));
vi.mock('./price-edit-dialog', () => ({
  PriceEditDialog: ({ trigger }: { trigger: React.ReactNode }) => trigger,
}));
vi.mock('@/features/packing/listing-packing-editor', () => ({
  ListingPackingEditor: ({ product }: { product: ProductListing }) => {
    mocks.packing(product.id);
    return <p>Packing editor for {product.title}</p>;
  },
}));
const lot: ProductListing = {
  id: 'lot',
  sellerId: 'seller',
  sellerBusinessName: 'Seller',
  title: 'Rice',
  commodity: 'Rice',
  originLocation: 'Surat',
  unit: 'KG',
  availableQuantity: 1000,
  minimumOrderQuantity: 100,
  sellerAskingPricePerUnit: 10,
  status: 'draft',
  publicationStatus: 'DRAFT',
  images: [],
  packagingType: '',
  createdAt: '2026-12-14',
};
const allowance = { usedToday: 0, remainingToday: 4, limit: 5 };
beforeEach(() => {
  vi.resetAllMocks();
});
it('distinguishes filtered emptiness from first use', () => {
  const clear = vi.fn(),
    create = vi.fn();
  const view = render(
    <ListingTable
      listings={[]}
      allowance={allowance}
      onRefresh={vi.fn()}
      inventoryEmpty={false}
      onClearFilters={clear}
      onCreateNewClick={create}
    />,
  );
  expect(
    screen.getByRole('heading', { name: 'No listings match these filters' }),
  ).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Clear filters' }));
  expect(clear).toHaveBeenCalledOnce();
  expect(create).not.toHaveBeenCalled();
  view.rerender(
    <ListingTable
      listings={[]}
      onRefresh={vi.fn()}
      inventoryEmpty
      onCreateNewClick={create}
    />,
  );
  expect(
    screen.getByRole('heading', { name: 'Create your first listing' }),
  ).toBeInTheDocument();
});
it('locks publishing across desktop/mobile duplicates and waits for confirmed readback and refresh', async () => {
  let finish!: (value: ProductListing) => void;
  mocks.publish.mockImplementation(
    () =>
      new Promise((done) => {
        finish = done;
      }),
  );
  const refresh = vi.fn(async () => {});
  render(
    <ListingTable
      listings={[lot]}
      allowance={allowance}
      onRefresh={refresh}
      canManage
      canPublish
    />,
  );
  const buttons = screen.getAllByRole('button', { name: 'Publish listing' });
  fireEvent.click(buttons[0]);
  fireEvent.click(buttons[1]);
  expect(mocks.publish).toHaveBeenCalledOnce();
  expect(
    screen
      .getAllByRole('button', { name: 'Publishing…' })
      .every((button) => button.hasAttribute('disabled')),
  ).toBe(true);
  await act(async () =>
    finish({ ...lot, status: 'active', publicationStatus: 'PUBLISHED' }),
  );
  await waitFor(() => expect(refresh).toHaveBeenCalledOnce());
  expect(screen.getAllByText('Listing published.')).toHaveLength(2);
});
it('requires refresh after a lost publish reply, retains the blocker and does not blindly publish again', async () => {
  mocks.publish.mockRejectedValue(
    Error('Packing declaration changed. Review linked version.'),
  );
  const refresh = vi.fn(async () => {});
  render(
    <ListingTable
      listings={[lot]}
      allowance={allowance}
      onRefresh={refresh}
      canManage
      canPublish
    />,
  );
  fireEvent.click(
    screen.getAllByRole('button', { name: 'Publish listing' })[0],
  );
  await screen.findAllByText(
    'Packing declaration changed. Review linked version.',
  );
  expect(
    screen
      .getAllByRole('button', { name: 'Publish listing' })
      .every((button) => button.hasAttribute('disabled')),
  ).toBe(true);
  fireEvent.click(
    screen.getAllByRole('button', { name: 'Refresh listing state' })[0],
  );
  await waitFor(() => expect(refresh).toHaveBeenCalledOnce());
  expect(mocks.publish).toHaveBeenCalledOnce();
});
it('does not fetch packing for every row and opens the correct listing only on demand', async () => {
  render(
    <ListingTable
      listings={[lot]}
      allowance={allowance}
      onRefresh={vi.fn()}
      canManage
    />,
  );
  expect(mocks.packing).not.toHaveBeenCalled();
  fireEvent.click(
    screen.getAllByRole('button', {
      name: 'Review packing',
      hidden: true,
    })[0],
  );
  expect(await screen.findByRole('dialog')).toHaveTextContent(
    'Packing for Rice',
  );
  expect(mocks.packing).toHaveBeenCalledWith('lot');
});
it('keeps previews available while unknown allowance and stale reads block affected writes', () => {
  render(
    <ListingTable
      listings={[lot]}
      onRefresh={vi.fn()}
      canManage={false}
      canPublish={false}
    />,
  );
  expect(
    screen.getAllByRole('link', { name: 'Preview Rice as Buyer' }),
  ).toHaveLength(2);
  expect(
    screen
      .getAllByRole('button', { name: 'Manage listing' })
      .every((button) => button.hasAttribute('disabled')),
  ).toBe(true);
  expect(
    screen
      .getAllByRole('button', {
        name: 'Price allowance unavailable',
        hidden: true,
      })
      .every((button) => button.hasAttribute('disabled')),
  ).toBe(true);
});
