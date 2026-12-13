import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { expect, it, vi, afterEach } from 'vitest';
import type { VendorSubscription } from '@/types/subscription';
import { CreateListingDialog } from './create-listing-dialog';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

import { listingService } from '@/services';
const state = vi.hoisted(() => ({ taxonomy: [] as unknown[] }));
afterEach(() => {
  state.taxonomy = [];
  vi.clearAllMocks();
});

const selectedBusinessId = '550e8400-e29b-41d4-a716-446655440001';
const otherBusinessId = '550e8400-e29b-41d4-a716-446655440002';
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('@/features/workspace/workspace-context', () => ({
  useWorkspace: () => ({ activeBusinessId: selectedBusinessId }),
}));
vi.mock('@/features/auth/auth-context', () => ({
  useAuth: () => ({ user: { business: { id: otherBusinessId } } }),
}));
vi.mock('@/services', () => ({
  listingService: {
    createListing: vi.fn(),
    getListingTaxonomy: async () => state.taxonomy,
  },
}));
vi.mock('@/lib/api-client', async (original) => ({
  ...(await original<typeof import('@/lib/api-client')>()),
  vtFetch: async () => ({
    data: [
      {
        id: 'packing-a',
        seller_business_id: selectedBusinessId,
        sale_unit_code: 'KG',
        name: 'Feed bag',
        current_version: 1,
        units_per_pack: '50',
      },
    ],
  }),
}));
const renderListing = (ui: React.ReactNode) =>
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      {ui}
    </QueryClientProvider>,
  );

const subscription: VendorSubscription = {
  subscriptionId: 'sub-1',
  vendorId: selectedBusinessId,
  planId: 'plan-1',
  status: 'active',
  startDate: '2026-12-01',
  endDate: '2027-01-01',
  entitlementActive: true,
};

it('starts connected listing creation without demo stock, price, origin, or commodity', () => {
  renderListing(
    <CreateListingDialog
      subscription={subscription}
      onListingCreated={vi.fn()}
    />,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Create New Listing' }));
  expect(screen.getByPlaceholderText('Select category')).toHaveValue('');
  expect(screen.getByPlaceholderText('Select subcategory')).toHaveValue('');
  expect(screen.getByPlaceholderText('Select product type')).toHaveValue('');
  expect(screen.getByPlaceholderText('Select unit')).toHaveValue('');
  expect(screen.getByLabelText('Pickup City')).toHaveValue('');
  expect(screen.getByLabelText('Pickup Location Name')).toHaveValue('');
  expect(screen.getByPlaceholderText('e.g. 50kg Jute Gunny Bags')).toHaveValue(
    '',
  );
  expect(
    screen
      .getAllByRole('spinbutton')
      .map((input) => (input as HTMLInputElement).value),
  ).toEqual(['0', '0', '0']);
});

it('submits the product row category ID when display category names are duplicated', async () => {
  state.taxonomy = [
    {
      id: 'other-item',
      category_id: 'category-a',
      category_name: 'Agricultural supplies',
      subcategory_name: 'Seeds',
      name: 'Seeds',
    },
    {
      id: 'fish-item',
      category_id: 'category-b',
      category_name: 'Agricultural supplies',
      subcategory_name: 'Aquaculture',
      name: 'Fish feed',
    },
  ];
  vi.mocked(listingService.createListing).mockRejectedValue(
    new Error('Controlled stop after captured payload'),
  );
  renderListing(
    <CreateListingDialog
      subscription={subscription}
      onListingCreated={vi.fn()}
    />,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Create New Listing' }));
  await screen.findByPlaceholderText('Select category');
  await waitFor(() => expect(state.taxonomy).toHaveLength(2));
  const select = async (placeholder: string, value: string) => {
    const input = screen.getByPlaceholderText(placeholder);
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value } });
    fireEvent.click(await screen.findByText(value, { exact: true }));
  };
  await select('Select category', 'Agricultural supplies');
  await select('Select subcategory', 'Aquaculture');
  await select('Select product type', 'Fish feed');
  await select('Select unit', 'Kilogram');
  fireEvent.change(
    screen.getByPlaceholderText('e.g. Swarna Grade-A Raw Paddy Lot'),
    { target: { value: 'Fish feed test' } },
  );
  fireEvent.change(screen.getByLabelText('Pickup City'), {
    target: { value: 'Mumbai' },
  });
  fireEvent.change(screen.getByLabelText('Pickup Location Name'), {
    target: { value: 'Mumbai loading gate' },
  });
  screen
    .getAllByRole('spinbutton')
    .forEach((input, i) =>
      fireEvent.change(input, { target: { value: [100, 1, 50][i] } }),
    );
  fireEvent.submit(
    screen
      .getByRole('button', { name: 'Publish to Marketplace' })
      .closest('form')!,
  );
  expect(
    await screen.findByText(
      /Attach at least one current matching-unit packing profile/,
    ),
  ).toBeInTheDocument();
  expect(listingService.createListing).not.toHaveBeenCalled();
  fireEvent.click(await screen.findByLabelText(/Feed bag · version 1/));
  fireEvent.submit(
    screen
      .getByRole('button', { name: 'Publish to Marketplace' })
      .closest('form')!,
  );
  await waitFor(() => expect(listingService.createListing).toHaveBeenCalled());
  expect(
    vi.mocked(listingService.createListing).mock.calls[0][0],
  ).toMatchObject({
    commodityId: 'fish-item',
    categoryId: 'category-b',
    subcategoryName: 'Aquaculture',
  });
});

it('loads the whole reviewed goods hierarchy, supports deep search and clears descendants and custom fallback', async () => {
  const { fullTaxonomy, sourceTaxonomy } =
    await import('@/test/fixtures/full-taxonomy');
  expect(sourceTaxonomy).toHaveLength(1509);
  expect(new Set(sourceTaxonomy.map((r) => r.category)).size).toBe(37);
  expect(
    new Set(sourceTaxonomy.map((r) => r.category + ':' + r.subcategory)).size,
  ).toBe(356);
  expect(fullTaxonomy).toHaveLength(1464);
  expect(
    new Set(fullTaxonomy.map((r) => r.category_name + ':' + r.subcategory_name))
      .size,
  ).toBe(352);
  state.taxonomy = fullTaxonomy;
  renderListing(
    <CreateListingDialog
      subscription={subscription}
      onListingCreated={vi.fn()}
    />,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Create New Listing' }));
  const category = screen.getByRole('combobox', { name: 'Select category' });
  await waitFor(() => expect(category).toBeEnabled());
  expect(
    screen.getByRole('combobox', { name: 'Select subcategory' }),
  ).toBeDisabled();
  fireEvent.focus(category);
  await waitFor(() =>
    expect(
      within(
        screen.getByRole('listbox', { name: 'Select category' }),
      ).getAllByRole('option'),
    ).toHaveLength(37),
  ); // 36 goods categories + Other.
  expect(
    screen.queryByRole('option', { name: 'Business services (non-physical)' }),
  ).not.toBeInTheDocument();
  const select = async (placeholder: string, value: string) => {
    const input = screen.getByPlaceholderText(placeholder);
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(input).toHaveValue(value);
  };
  await select('Select category', 'Agricultural supplies');
  await select('Select subcategory', 'Aquaculture');
  await select('Select product type', 'Fish feed');
  await select('Select category', 'Other');
  expect(screen.getByPlaceholderText('Select subcategory')).toHaveValue('');
  expect(screen.getByPlaceholderText('Select product type')).toHaveValue('');
  fireEvent.change(screen.getByLabelText('Custom category'), {
    target: { value: 'Special goods' },
  });
  await select('Select subcategory', 'Other');
  fireEvent.change(screen.getByLabelText('Custom subcategory'), {
    target: { value: 'Custom batch' },
  });
  await select('Select product type', 'Other');
  fireEvent.change(screen.getByLabelText('Custom product type'), {
    target: { value: 'Custom part' },
  });
  expect(listingService.createListing).not.toHaveBeenCalled();
  await select('Select category', 'Mobile accessories');
  expect(screen.queryByLabelText('Custom category')).not.toBeInTheDocument();
  expect(screen.queryByLabelText('Custom subcategory')).not.toBeInTheDocument();
  expect(
    screen.queryByLabelText('Custom product type'),
  ).not.toBeInTheDocument();
  expect(screen.getByPlaceholderText('Select subcategory')).toHaveValue('');
  expect(screen.getByPlaceholderText('Select product type')).toHaveValue('');
});
