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
const state = vi.hoisted(() => ({
  taxonomy: [] as unknown[],
  businessId: '550e8400-e29b-41d4-a716-446655440001',
}));
afterEach(() => {
  state.taxonomy = [];
  state.businessId = selectedBusinessId;
  vi.clearAllMocks();
});

const selectedBusinessId = '550e8400-e29b-41d4-a716-446655440001';
const otherBusinessId = '550e8400-e29b-41d4-a716-446655440002';
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('@/features/workspace/workspace-context', () => ({
  useWorkspace: () => ({ activeBusinessId: state.businessId }),
}));
vi.mock('@/features/auth/auth-context', () => ({
  useAuth: () => ({
    status: 'authenticated',
    user: { id: 'user-1', business: { id: otherBusinessId } },
  }),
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

vi.mock('@/features/locations/operational-pin', () => ({
  OperationalPin: ({ onAddressChange, value }: any) => (
    <div>
      <button
        type="button"
        onClick={() =>
          onAddressChange({
            city: 'Mumbai',
            address: 'Mumbai loading gate',
            pin: { locationId: 'gate-1', version: 2 },
          })
        }
      >
        Choose saved pickup gate
      </button>
      {value && <p>Confirmed QA gate</p>}
    </div>
  ),
}));
async function choose(placeholder: string, value: string) {
  const input = screen.getByPlaceholderText(placeholder);
  await waitFor(() => expect(input).toBeEnabled());
  fireEvent.focus(input);
  fireEvent.change(input, { target: { value } });
  fireEvent.click(await screen.findByRole('option', { name: value }));
}
async function fillProduct() {
  await choose('Select category', 'Agricultural supplies');
  await choose('Select subcategory', 'Aquaculture');
  await choose('Select product type', 'Fish feed');
  fireEvent.change(screen.getByLabelText('Listing Title'), {
    target: { value: 'Fish feed test' },
  });
  fireEvent.click(
    screen.getByRole('button', { name: 'Continue to Price & stock' }),
  );
  await waitFor(() =>
    expect(
      screen.getByRole('heading', { name: 'Price & stock' }),
    ).toHaveFocus(),
  );
  await choose('Select unit', 'Kilogram');
  fireEvent.change(screen.getByLabelText('Asking price (₹ per KG)'), {
    target: { value: '10.25' },
  });
  fireEvent.change(screen.getByLabelText('Available stock (KG)'), {
    target: { value: '1000.5' },
  });
  fireEvent.change(screen.getByLabelText('Minimum order (KG)'), {
    target: { value: '0.5' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Continue to Packing' }));
}
async function readyToCreate() {
  await fillProduct();
  fireEvent.click(await screen.findByLabelText(/Feed bag · version 1/));
  fireEvent.click(screen.getByRole('button', { name: 'Continue to Pickup' }));
  fireEvent.click(
    screen.getByRole('button', { name: 'Choose saved pickup gate' }),
  );
  fireEvent.click(screen.getByRole('button', { name: 'Continue to Review' }));
}
function openCreate() {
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
  renderListing(
    <CreateListingDialog
      subscription={subscription}
      onListingCreated={vi.fn()}
    />,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Create New Listing' }));
}
const created = {
  id: 'new-lot',
  sellerId: selectedBusinessId,
  title: 'Fish feed test',
  unit: 'KG',
  availableQuantity: 1000.5,
  minimumOrderQuantity: 0.5,
  sellerAskingPricePerUnit: 10.25,
  status: 'active',
} as any;
it('starts with product only, focuses actionable field errors and retains a draft when closing is cancelled', async () => {
  openCreate();
  expect(screen.getByPlaceholderText('Select category')).toHaveValue('');
  expect(screen.queryByRole('spinbutton')).not.toBeInTheDocument();
  await waitFor(() =>
    expect(
      screen.getByRole('button', { name: 'Continue to Price & stock' }),
    ).toBeEnabled(),
  );
  fireEvent.click(
    screen.getByRole('button', { name: 'Continue to Price & stock' }),
  );
  expect(
    await screen.findByText('Check the highlighted fields before continuing.'),
  ).toBeInTheDocument();
  await waitFor(() =>
    expect(screen.getByPlaceholderText('Select category')).toBeEnabled(),
  );
  await waitFor(() =>
    expect(screen.getByPlaceholderText('Select category')).toHaveFocus(),
  );
  fireEvent.change(screen.getByLabelText('Listing Title'), {
    target: { value: 'Keep this draft' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
  fireEvent.click(screen.getByRole('button', { name: 'Keep editing' }));
  expect(screen.getByLabelText('Listing Title')).toHaveValue('Keep this draft');
});
it('validates each step, preserves dependent taxonomy IDs, accepts decimals and requires a confirmed gate', async () => {
  openCreate();
  await fillProduct();
  fireEvent.click(screen.getByRole('button', { name: 'Continue to Pickup' }));
  expect(
    await screen.findByText(
      /Attach at least one current matching-unit packing profile/,
    ),
  ).toBeInTheDocument();
  fireEvent.click(await screen.findByLabelText(/Feed bag · version 1/));
  fireEvent.click(screen.getByRole('button', { name: 'Continue to Pickup' }));
  fireEvent.click(screen.getByRole('button', { name: 'Continue to Review' }));
  expect(
    await screen.findByText(/Choose and confirm a pickup gate/),
  ).toBeInTheDocument();
  fireEvent.click(
    screen.getByRole('button', { name: 'Choose saved pickup gate' }),
  );
  fireEvent.click(screen.getByRole('button', { name: 'Continue to Review' }));
  vi.mocked(listingService.createListing).mockResolvedValue(created);
  fireEvent.click(
    screen.getByRole('button', { name: 'Publish to Marketplace' }),
  );
  expect(
    await screen.findByText('Your listing is published.'),
  ).toBeInTheDocument();
  expect(vi.mocked(listingService.createListing).mock.calls[0]).toEqual([
    expect.objectContaining({
      commodityId: 'fish-item',
      categoryId: 'category-b',
      subcategoryName: 'Aquaculture',
      availableQuantity: 1000.5,
      minimumOrderQuantity: 0.5,
      originPin: { locationId: 'gate-1', version: 2 },
    }),
    selectedBusinessId,
  ]);
  fireEvent.click(screen.getByRole('button', { name: 'Create another' }));
  expect(screen.getByLabelText('Listing Title')).toHaveValue('');
  expect(screen.getByPlaceholderText('Select category')).toHaveValue('');
});
it('locks duplicate creation and retains explicit success until the Seller decides what to do next', async () => {
  let resolve!: (value: any) => void;
  vi.mocked(listingService.createListing).mockImplementation(
    () =>
      new Promise((r) => {
        resolve = r;
      }),
  );
  openCreate();
  await readyToCreate();
  const submit = screen.getByRole('button', { name: 'Publish to Marketplace' });
  fireEvent.click(submit);
  fireEvent.submit(submit.closest('form')!);
  expect(listingService.createListing).toHaveBeenCalledTimes(1);
  resolve(created);
  expect(
    await screen.findByText('Your listing is published.'),
  ).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'View listing' })).toHaveAttribute(
    'href',
    '/catalogue/new-lot',
  );
});
it('blocks blind retry after an ambiguous create failure and retains a known server rejection for correction', async () => {
  vi.mocked(listingService.createListing).mockRejectedValue(
    new Error('Response lost'),
  );
  openCreate();
  await readyToCreate();
  fireEvent.click(
    screen.getByRole('button', { name: 'Publish to Marketplace' }),
  );
  expect(
    await screen.findByText('Check My listings before creating again'),
  ).toBeInTheDocument();
  expect(
    screen.getByRole('button', { name: 'Publish to Marketplace' }),
  ).toBeDisabled();
  expect(listingService.createListing).toHaveBeenCalledTimes(1);
});
it('retires unfinished input when the active Seller business changes', () => {
  const { rerender } = renderListing(
    <CreateListingDialog
      subscription={subscription}
      onListingCreated={vi.fn()}
    />,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Create New Listing' }));
  fireEvent.change(screen.getByLabelText('Listing Title'), {
    target: { value: 'Other business draft' },
  });
  state.businessId = otherBusinessId;
  rerender(
    <QueryClientProvider client={new QueryClient()}>
      <CreateListingDialog
        subscription={subscription}
        onListingCreated={vi.fn()}
      />
    </QueryClientProvider>,
  );
  fireEvent.click(screen.getByRole('button', { name: 'Create New Listing' }));
  expect(screen.getByLabelText('Listing Title')).toHaveValue('');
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
