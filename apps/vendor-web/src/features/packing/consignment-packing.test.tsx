import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ConsignmentPacking } from './consignment-packing';
import type { SupplierConsignment } from '@/types/order';
import type { VendorLotPackingProfile } from '@vt/api-contract';
const mocks = vi.hoisted(() => ({ fetch: vi.fn() }));
vi.mock('@/lib/api-client', () => ({ vtFetch: mocks.fetch }));
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});
const profile: VendorLotPackingProfile = {
  profileId: 'profile-a',
  profileVersion: 2,
  name: 'Rice bag',
  saleUnitCode: 'KG',
  isDefault: true,
  archived: false,
  declaration: {
    packageType: 'bag',
    unitsPerPack: '50',
    lengthMm: 800,
    widthMm: 500,
    heightMm: 250,
    grossWeightGrams: 51000,
    stackable: false,
    maxStackHeightMm: null,
  },
};
const cargo: SupplierConsignment = {
  consignmentId: 'cargo-a',
  supplierId: 'seller-a',
  supplierName: 'Seller A',
  version: 7,
  originLocation: 'Fixture seller',
  destinationLocation: 'Fixture buyer',
  goodsSubtotal: 150000,
  allocatedFreight: 1000,
  consignmentTotal: 151000,
  status: 'confirmed',
  items: [
    {
      id: 'item-a',
      listingId: 'lot-a',
      productTitle: 'Rice',
      quantity: 1000,
      unit: 'KG',
      supplierId: 'seller-a',
      supplierName: 'Seller A',
      pricePerUnit: 100,
      subtotal: 100000,
      packingProfiles: [
        profile,
        {
          ...profile,
          profileId: 'rice-small',
          profileVersion: 3,
          name: 'Small rice bag',
          isDefault: false,
        },
      ],
    },
    {
      id: 'item-b',
      listingId: 'lot-b',
      productTitle: 'Wheat',
      quantity: 500,
      unit: 'KG',
      supplierId: 'seller-a',
      supplierName: 'Seller A',
      pricePerUnit: 100,
      subtotal: 50000,
      packingProfiles: [
        { ...profile, profileId: 'wheat-only', name: 'Wheat bag' },
      ],
    },
  ],
};
function show(value = cargo, businessId = 'seller-a') {
  const onSaved = vi.fn().mockResolvedValue(undefined);
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const view = render(
    <QueryClientProvider client={client}>
      <ConsignmentPacking
        cargo={value}
        businessId={businessId}
        onSaved={onSaved}
      />
    </QueryClientProvider>,
  );
  return { onSaved, ...view };
}
it('preselects listing defaults and saves exact quantities and linked versions, never the private profile library', async () => {
  mocks.fetch.mockResolvedValue({
    data: {
      consignment_id: 'cargo-a',
      consignmentVersion: 8,
      status: 'SELLER_DECLARED_PLANNING',
      finalPackedMeasurementRequired: false,
    },
  });
  const { onSaved } = show();
  expect(screen.getByLabelText(/Packing profile for Rice/)).toHaveValue(
    'profile-a',
  );
  expect(screen.getByLabelText(/Packing profile for Wheat/)).toHaveValue(
    'wheat-only',
  );
  expect(
    screen.queryByText(/Create a packing profile/),
  ).not.toBeInTheDocument();
  fireEvent.change(screen.getByLabelText(/Packing profile for Rice/), {
    target: { value: 'rice-small' },
  });
  fireEvent.click(
    screen.getByRole('button', { name: 'Save consignment packing' }),
  );
  await waitFor(() => expect(onSaved).toHaveBeenCalledOnce());
  expect(mocks.fetch).toHaveBeenCalledExactlyOnceWith(
    '/api/v1/consignments/cargo-a/packing-plan',
    {
      method: 'PUT',
      body: JSON.stringify({
        expectedConsignmentVersion: 7,
        lines: [
          {
            orderItemId: 'item-a',
            profileId: 'rice-small',
            profileVersion: 3,
            quantity: '1000',
          },
          {
            orderItemId: 'item-b',
            profileId: 'wheat-only',
            profileVersion: 2,
            quantity: '500',
          },
        ],
      }),
    },
  );
});
it('blocks missing or archived/mismatched-unit listing profiles without inventing a default', () => {
  show({
    ...cargo,
    items: [
      {
        ...cargo.items[0],
        packingProfiles: [
          { ...profile, archived: true },
          { ...profile, profileId: 'wrong-unit', saleUnitCode: 'PIECE' },
        ],
      },
    ],
  });
  expect(
    screen.getByRole('button', { name: 'Save consignment packing' }),
  ).toBeDisabled();
  expect(screen.getByRole('alert')).toHaveTextContent(
    'No available matching-unit',
  );
  expect(screen.queryByText('Rice bag · version 2')).not.toBeInTheDocument();
  expect(mocks.fetch).not.toHaveBeenCalled();
});
it('retains the chosen listing option on a stale-plan failure and reports the server error', async () => {
  mocks.fetch.mockRejectedValue(
    new Error('Consignment changed; refresh packing before saving'),
  );
  const { onSaved } = show();
  fireEvent.change(screen.getByLabelText(/Packing profile for Rice/), {
    target: { value: 'rice-small' },
  });
  fireEvent.click(
    screen.getByRole('button', { name: 'Save consignment packing' }),
  );
  expect(await screen.findByText(/Consignment changed/)).toBeInTheDocument();
  expect(screen.getByLabelText(/Packing profile for Rice/)).toHaveValue(
    'rice-small',
  );
  expect(onSaved).not.toHaveBeenCalled();
});
it('denies another selected business and resets unsaved selections on consignment revision change', () => {
  const { rerender, onSaved } = show();
  fireEvent.change(screen.getByLabelText(/Packing profile for Rice/), {
    target: { value: 'rice-small' },
  });
  rerender(
    <ConsignmentPacking
      cargo={{ ...cargo, version: 8 }}
      businessId="seller-a"
      onSaved={onSaved}
    />,
  );
  expect(screen.getByLabelText(/Packing profile for Rice/)).toHaveValue(
    'profile-a',
  );
  rerender(
    <ConsignmentPacking
      cargo={cargo}
      businessId="other-seller"
      onSaved={onSaved}
    />,
  );
  expect(
    screen.getByRole('button', { name: 'Save consignment packing' }),
  ).toBeDisabled();
  expect(screen.getByRole('alert')).toHaveTextContent(
    'Select this consignment',
  );
  expect(mocks.fetch).not.toHaveBeenCalled();
});

it('does not claim success for a malformed or wrong-consignment save response', async () => {
  mocks.fetch.mockResolvedValue({
    data: {
      consignment_id: 'other-cargo',
      consignmentVersion: 8,
      status: 'SELLER_DECLARED_PLANNING',
      finalPackedMeasurementRequired: false,
    },
  });
  const { onSaved } = show();
  fireEvent.click(
    screen.getByRole('button', { name: 'Save consignment packing' }),
  );
  await screen.findByText(/Packing response could not be confirmed/);
  expect(onSaved).not.toHaveBeenCalled();
});

it('suppresses duplicate saves and a late completion after switching business', async () => {
  let resolve!: (result: unknown) => void;
  mocks.fetch.mockImplementation(
    () =>
      new Promise((done) => {
        resolve = done;
      }),
  );
  const { onSaved, rerender } = show();
  const button = screen.getByRole('button', {
    name: 'Save consignment packing',
  });
  fireEvent.click(button);
  fireEvent.click(button);
  await waitFor(() => expect(mocks.fetch).toHaveBeenCalledOnce());
  rerender(
    <ConsignmentPacking
      cargo={cargo}
      businessId="other-seller"
      onSaved={onSaved}
    />,
  );
  await act(async () =>
    resolve({
      data: {
        consignment_id: 'cargo-a',
        consignmentVersion: 8,
        status: 'SELLER_DECLARED_PLANNING',
        finalPackedMeasurementRequired: false,
      },
    }),
  );
  expect(onSaved).not.toHaveBeenCalled();
  expect(
    screen.queryByText(/Packing declaration saved/),
  ).not.toBeInTheDocument();
});

it('reads the pinned saved declaration, retries mismatched data and distinguishes planning from measurement', async () => {
  const plan = {
    consignmentId: 'cargo-a',
    consignment_id: 'cargo-a',
    version: 2,
    status: 'SELLER_DECLARED_PLANNING',
    package_count: 20,
    gross_weight_kg_upper_bound: '1020.000',
    volume_m3: '2.0000',
    has_partial_pack: true,
    lines: [
      {
        orderItemId: 'item-a',
        profileId: 'profile-a',
        profileVersion: 2,
        quantity: '1000',
        saleUnitCode: 'KG',
        ...profile.declaration,
      },
    ],
  };
  mocks.fetch
    .mockResolvedValueOnce({ data: { ...plan, consignmentId: 'other-cargo' } })
    .mockResolvedValue({ data: plan });
  show({ ...cargo, packingVersion: 2 });
  await screen.findByText(/Saved declaration unavailable/);
  fireEvent.click(screen.getByRole('button', { name: 'Retry saved packing' }));
  await screen.findByText(/20 outer packages/);
  expect(screen.getByText(/1000 KG · profile version 2/)).toBeInTheDocument();
  expect(
    screen.getByText(/Includes a partial pack counted as a whole/),
  ).toHaveTextContent(
    'Final packed measurements, staging and actual pickup weights remain separate',
  );
  expect(mocks.fetch).toHaveBeenCalledWith(
    '/api/v1/consignments/cargo-a/packing-plan',
    { cache: 'no-store' },
  );
});

it('preserves selected profiles but prohibits a packing mutation while order state is unresolved', () => {
  const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    }),
    onSaved = vi.fn();
  const tree = (disabled: boolean) => (
    <QueryClientProvider client={client}>
      <ConsignmentPacking
        cargo={cargo}
        businessId="seller-a"
        onSaved={onSaved}
        disabled={disabled}
      />
    </QueryClientProvider>
  );
  const view = render(tree(false));
  const select = screen.getByLabelText(/Packing profile for Rice/);
  fireEvent.change(select, { target: { value: 'rice-small' } });
  view.rerender(tree(true));
  const save = screen.getByRole('button', { name: 'Save consignment packing' });
  expect(save).toBeDisabled();
  expect(save).toHaveAccessibleDescription(/earlier operation is unresolved/);
  expect(select).toHaveValue('rice-small');
  expect(select).toBeDisabled();
  fireEvent.click(save);
  expect(mocks.fetch).not.toHaveBeenCalled();
  view.rerender(tree(false));
  expect(select).toHaveValue('rice-small');
  expect(save).toBeEnabled();
});
