import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, expect, it, vi } from 'vitest';
import { ProfileReadiness } from './profile-readiness';
import type { SupplierConsignment } from '@/types/order';
const mocks = vi.hoisted(() => ({ fetch: vi.fn() }));
vi.mock('@/lib/api-client', () => ({ vtFetch: mocks.fetch }));
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
});
const plan = {
  consignmentId: 'cargo',
  consignment_id: 'cargo',
  version: 3,
  status: 'SELLER_DECLARED_PLANNING',
  package_count: 4,
  gross_weight_kg_upper_bound: '120.000',
  volume_m3: '0.9600',
  has_partial_pack: true,
  lines: [
    {
      orderItemId: 'item',
      profileId: 'profile',
      profileVersion: 2,
      quantity: '100',
      saleUnitCode: 'KG',
      unitsPerPack: '30',
      lengthMm: 1000,
      widthMm: 600,
      heightMm: 400,
      grossWeightGrams: 30000,
      stackable: false,
      packageType: 'sack',
    },
  ],
};
const cargo = {
  consignmentId: 'cargo',
  supplierId: 'seller',
  supplierName: 'Seller',
  version: 8,
  packingVersion: 3,
  backendStatus: 'PENDING',
  status: 'confirmed',
  items: [{ id: 'item', productTitle: 'Rice' }],
  cargoRequirements: { requiresRefrigeration: false, isHazmat: false },
} as SupplierConsignment;
function show(
  extra: Partial<React.ComponentProps<typeof ProfileReadiness>> = {},
) {
  const onConfirm = vi.fn().mockResolvedValue(undefined),
    onChangePacking = vi.fn().mockResolvedValue(undefined);
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  mocks.fetch.mockResolvedValue({ data: plan });
  const props = {
    cargo,
    businessId: 'seller',
    blocked: false,
    onConfirm,
    onChangePacking,
    ...extra,
  };
  const tree = (p: typeof props) => (
    <QueryClientProvider client={client}>
      <ProfileReadiness {...p} />
    </QueryClientProvider>
  );
  const view = render(tree(props));
  return {
    ...view,
    onConfirm,
    onChangePacking,
    props,
    rerender: (next: Partial<typeof props>) =>
      view.rerender(tree({ ...props, ...next })),
  };
}
it('confirms exact saved versions and explicit handling without sending calculated totals or changing commercial quantity', async () => {
  const state = show();
  await screen.findByText(/4 full outer packages/);
  expect(screen.queryByLabelText('Measured weight (kg)')).toBeNull();
  expect(screen.getByText(/Partial packs reserve/)).toHaveTextContent(
    'Commercial sale quantities',
  );
  const button = screen.getByRole('button', {
    name: 'Packed as shown · confirm readiness',
  });
  expect(button).toBeDisabled();
  fireEvent.click(screen.getByRole('checkbox'));
  fireEvent.click(button);
  await waitFor(() => expect(state.onConfirm).toHaveBeenCalledOnce());
  expect(state.onConfirm).toHaveBeenCalledWith({
    mode: 'PROFILE',
    expectedConsignmentVersion: 8,
    expectedPackingVersion: 3,
    sellerConfirmed: true,
    requiredBodyType: null,
    requiresRefrigeration: false,
    isHazmat: false,
  });
  expect(state.onChangePacking).not.toHaveBeenCalled();
});
it('unknown handling requires explicit declarations and blocked reads retain disabled accessible guidance', async () => {
  const state = show({ cargo: { ...cargo, cargoRequirements: undefined } });
  await screen.findByText(/4 full outer packages/);
  fireEvent.click(screen.getByRole('checkbox'));
  const button = screen.getByRole('button', {
    name: 'Packed as shown · confirm readiness',
  });
  expect(button).toBeDisabled();
  expect(screen.getByText(/unknown is not No/)).toBeVisible();
  fireEvent.change(screen.getByLabelText('Refrigeration required'), {
    target: { value: 'yes' },
  });
  fireEvent.change(screen.getByLabelText('Hazardous cargo'), {
    target: { value: 'no' },
  });
  fireEvent.click(screen.getByRole('checkbox'));
  state.rerender({ blocked: true });
  expect(button).toBeDisabled();
  expect(button.getAttribute('aria-describedby')).toBeTruthy();
  expect(state.onConfirm).not.toHaveBeenCalled();
});
it('coalesces duplicate confirmation while its parent write is unresolved', async () => {
  let done!: (value: unknown) => void;
  const onConfirm = vi.fn(
    () =>
      new Promise((resolve) => {
        done = resolve;
      }),
  );
  show({ onConfirm });
  await screen.findByText(/4 full outer packages/);
  fireEvent.click(screen.getByRole('checkbox'));
  const button = screen.getByRole('button', {
    name: 'Packed as shown · confirm readiness',
  });
  fireEvent.click(button);
  fireEvent.click(button);
  expect(onConfirm).toHaveBeenCalledOnce();
  await act(async () => done(undefined));
});
it('edits only shipment package details, requires server preview, invalidates it on changes and leaves reusable creation separate', async () => {
  const state = show();
  await screen.findByText(/4 full outer packages/);
  fireEvent.click(
    screen.getByRole('button', { name: 'Packing changed for this shipment' }),
  );
  const save = screen.getByRole('button', {
    name: 'Save shipment-only packing change',
  });
  expect(save).toBeDisabled();
  fireEvent.change(screen.getByLabelText('Width (mm)'), {
    target: { value: '700' },
  });
  mocks.fetch.mockResolvedValue({
    data: {
      packageCount: 4,
      grossWeightKgUpperBound: '120.000',
      volumeM3: '1.1200',
      nonStackableFloorM2: '2.800000',
    },
  });
  fireEvent.click(
    screen.getByRole('button', { name: 'Recalculate shipment packing' }),
  );
  await screen.findByText(/Server preview: 4 packages/);
  expect(save).toBeEnabled();
  fireEvent.change(screen.getByLabelText('Height (mm)'), {
    target: { value: '450' },
  });
  expect(save).toBeDisabled();
  fireEvent.click(
    screen.getByRole('button', { name: 'Recalculate shipment packing' }),
  );
  await waitFor(() => expect(save).toBeEnabled());
  fireEvent.click(save);
  expect(state.onChangePacking).toHaveBeenCalledWith({
    expectedConsignmentVersion: 8,
    lines: [
      {
        orderItemId: 'item',
        profileId: 'profile',
        profileVersion: 2,
        quantity: '100',
        shipmentDeclaration: {
          packageType: 'sack',
          unitsPerPack: '30',
          lengthMm: 1000,
          widthMm: 700,
          heightMm: 450,
          grossWeightGrams: 30000,
          stackable: false,
        },
      },
    ],
  });
  expect(
    mocks.fetch.mock.calls.some(
      ([path]) => path === '/api/v1/packing/profiles',
    ),
  ).toBe(false);
});
