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
import {
  declaredPack,
  packEquivalent,
  quantityText,
  quantityUnits,
} from '@/lib/sale-units';
import { SalePackEditor } from './sale-pack-editor';
import { LandedCost } from './landed-cost';
import { UnitConversion, convertedQuantity } from './unit-conversion';
import { SafeReorder } from './safe-reorder';
import type { AggregateOrder } from '@/types/order';
import type { ProductListing } from '@/types/product';
const mocks = vi.hoisted(() => ({
  fetch: vi.fn(),
  product: vi.fn(),
  preview: vi.fn(),
  apply: vi.fn(),
  push: vi.fn(),
  business: 'buyer',
  workspace: 'BUYER',
  viewer: 'user',
}));
vi.mock('@/lib/api-client', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/lib/api-client')>()),
  vtFetch: mocks.fetch,
}));
vi.mock('@/features/auth/auth-context', () => ({
  useAuth: () => ({
    status: mocks.viewer ? 'authenticated' : 'unauthenticated',
    user: { id: mocks.viewer },
  }),
}));
vi.mock('@/features/workspace/workspace-context', () => ({
  useWorkspace: () => ({
    activeBusinessId: mocks.business,
    activeWorkspace: mocks.workspace,
  }),
}));
vi.mock('@/services/api/catalogue-api.service', () => ({
  catalogueApiService: { getProductById: mocks.product },
}));
vi.mock('./reorder-service', () => ({
  reorderService: { preview: mocks.preview, apply: mocks.apply },
}));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: mocks.push }) }));
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
  mocks.business = 'buyer';
  mocks.workspace = 'BUYER';
  mocks.viewer = 'user';
});
function show(child: React.ReactNode) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const view = render(
    <QueryClientProvider client={client}>{child}</QueryClientProvider>,
  );
  return { ...view, client };
}
it('keeps partial pack equivalents exact, labels approximations and never invents undeclared pack metadata', () => {
  expect(declaredPack(null)).toBeNull();
  expect(declaredPack('')).toBeNull();
  expect(() => declaredPack('0')).toThrow();
  expect(() => quantityUnits('1.00001')).toThrow();
  expect(packEquivalent('12.5', '25')).toBe('0.5');
  expect(packEquivalent('1', '3')).toBe('≈0.3333');
  expect(quantityText(quantityUnits('0.1') + quantityUnits('0.2'))).toBe('0.3');
  expect(convertedQuantity('100', '1', '1000')).toBe('0.1');
});
it('loads canonical same-dimension conversions only on request and forbids package-count inference', async () => {
  mocks.fetch.mockResolvedValue({
    data: [
      { code: 'KG', dimension: 'MASS', to_base_factor: '1' },
      { code: 'TONNE', dimension: 'MASS', to_base_factor: '1000' },
      { code: 'BOX', dimension: 'COUNT', to_base_factor: '1' },
    ],
  });
  const view = show(
    <UnitConversion unit="kg" quantity="100" userId="u" businessId="b" />,
  );
  expect(mocks.fetch).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button'));
  fireEvent.change(await screen.findByLabelText('Comparison unit'), {
    target: { value: 'TONNE' },
  });
  expect(await screen.findByRole('status')).toHaveTextContent(
    '100 kg → 0.1 TONNE',
  );
  expect(screen.queryByRole('option', { name: 'BOX' })).not.toBeInTheDocument();
  view.unmount();
  show(<UnitConversion unit="box" quantity="1" userId="u" businessId="b" />);
  fireEvent.click(screen.getByRole('button'));
  expect(
    await screen.findByText(/No automatic conversion exists/),
  ).toBeInTheDocument();
});
const listing = {
  id: 'lot',
  sellerId: 'buyer',
  version: 7,
  unit: 'kg',
  unitsPerPack: '25',
} as ProductListing;
it('pins pack writes to the original version, allows clearing unknown and prevents stale drafts from silently rebasing', async () => {
  mocks.product.mockResolvedValue(listing);
  mocks.fetch.mockResolvedValue({ data: { id: 'lot', version: 8 } });
  const saved = vi.fn();
  const { client } = show(<SalePackEditor product={listing} onSaved={saved} />);
  const input = await screen.findByLabelText(/Sale units per pack/);
  fireEvent.change(input, { target: { value: '' } });
  mocks.product.mockResolvedValue({
    ...listing,
    version: 8,
    unitsPerPack: null,
  });
  fireEvent.click(
    screen.getByRole('button', { name: 'Save sale-pack declaration' }),
  );
  await waitFor(() => expect(saved).toHaveBeenCalledOnce());
  expect(mocks.fetch).toHaveBeenCalledWith('/api/v1/lots/lot/pack-size', {
    method: 'PUT',
    body: JSON.stringify({ unitsPerPack: null, expectedVersion: 7 }),
  });
  await act(async () => {
    client.setQueryData(['sale-pack-edit', 'user', 'buyer', 'lot'], {
      ...listing,
      version: 9,
    });
  });
  expect(
    await screen.findByText(/Listing changed while editing/),
  ).toBeInTheDocument();
  expect(
    screen.getByRole('button', { name: 'Save sale-pack declaration' }),
  ).toBeDisabled();
});
it('does not apply a late pack save to another business', async () => {
  mocks.product.mockResolvedValue(listing);
  let finish!: (value: unknown) => void;
  mocks.fetch.mockReturnValue(
    new Promise((resolve) => {
      finish = resolve;
    }),
  );
  const saved = vi.fn(),
    client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const ui = () => (
    <QueryClientProvider client={client}>
      <SalePackEditor product={listing} onSaved={saved} />
    </QueryClientProvider>
  );
  const view = render(ui());
  await screen.findByLabelText(/Sale units per pack/);
  fireEvent.click(
    screen.getByRole('button', { name: 'Save sale-pack declaration' }),
  );
  await waitFor(() => expect(mocks.fetch).toHaveBeenCalledOnce());
  mocks.business = 'other';
  view.rerender(ui());
  await act(async () => finish({ data: { id: 'lot', version: 8 } }));
  expect(saved).not.toHaveBeenCalled();
  expect(
    screen.getByText(/Select the listing’s Seller business/),
  ).toBeInTheDocument();
});
const order = {
  orderId: 'order',
  buyerId: 'buyer',
  totalMinor: '12000',
  chargesMinor: '0',
  consignments: [{ consignmentId: 'cargo', status: 'placed' }],
} as AggregateOrder;
it.each(['UNKNOWN', 'ESTIMATED', 'ACCEPTED'])(
  'keeps %s freight separate from historical and accepted landed totals',
  async (state) => {
    mocks.fetch.mockResolvedValue({
      data: {
        orderId: 'order',
        goodsSubtotalMinor: '10000',
        freightTotalMinor: '2000',
        totalMinor: '12000',
        freightByConsignment: [
          {
            consignmentId: 'cargo',
            state,
            estimateId: state === 'UNKNOWN' ? null : 'quote',
            amountMinor: state === 'UNKNOWN' ? null : '2000',
          },
        ],
      },
    });
    show(<LandedCost order={order} />);
    await screen.findByText(/Server goods subtotal/);
    if (state === 'ACCEPTED')
      expect(
        screen.getByText(/All required freight components are accepted/),
      ).toBeInTheDocument();
    else
      expect(
        screen.getByText(/A complete current landed total is unavailable/),
      ).toBeInTheDocument();
    if (state === 'UNKNOWN')
      expect(screen.getByText(/Freight unknown/)).toBeInTheDocument();
  },
);
it('rejects mismatched cargo/readiness and hides the previous Buyer view after a switch', async () => {
  mocks.fetch.mockResolvedValue({
    data: {
      orderId: 'order',
      freightByConsignment: [
        {
          consignmentId: 'other',
          state: 'UNKNOWN',
          estimateId: null,
          amountMinor: null,
        },
      ],
    },
  });
  const view = show(<LandedCost order={order} />);
  expect(await screen.findByRole('alert')).toHaveTextContent('do not match');
  view.unmount();
  mocks.business = 'other';
  show(<LandedCost order={order} />);
  expect(screen.queryByRole('region')).not.toBeInTheDocument();
  expect(mocks.fetch).toHaveBeenCalledOnce();
});
const preview = {
  orderId: 'order',
  buyerBusinessId: 'buyer',
  fingerprint: 'version-1',
  lines: [
    {
      lotId: 'lot',
      title: 'Wheat',
      sellerId: 'seller',
      quantity: '2',
      unit: 'KG',
      previousPrice: '100',
      currentPrice: '100',
      previousPack: null,
      currentPack: null,
      version: 2,
      issues: [],
    },
  ],
};
it('requires a reviewed fingerprint, prevents duplicate submits and navigates only after verified cart readback', async () => {
  mocks.preview.mockResolvedValue(preview);
  let finish!: (value: unknown) => void;
  mocks.apply.mockReturnValue(
    new Promise((resolve) => {
      finish = resolve;
    }),
  );
  show(<SafeReorder orderId="order" buyerBusinessId="buyer" />);
  fireEvent.click(screen.getByRole('button', { name: 'Review reorder' }));
  const consent = await screen.findByRole('checkbox');
  await waitFor(() => expect(consent).toBeEnabled());
  expect(
    screen.getByRole('button', { name: 'Create reviewed cart intent' }),
  ).toBeDisabled();
  fireEvent.click(consent);
  const button = screen.getByRole('button', {
    name: 'Create reviewed cart intent',
  });
  fireEvent.click(button);
  fireEvent.click(button);
  expect(mocks.apply).toHaveBeenCalledOnce();
  expect(mocks.push).not.toHaveBeenCalled();
  await act(async () => finish({ items: [] }));
  expect(mocks.push).toHaveBeenCalledWith('/cart');
});
it('blocks changed lines and makes uncertain outcomes explicit without automatic POST retries', async () => {
  mocks.preview.mockResolvedValue({
    ...preview,
    lines: [{ ...preview.lines[0], issues: ['Current price changed'] }],
  });
  const view = show(<SafeReorder orderId="order" buyerBusinessId="buyer" />);
  fireEvent.click(screen.getByRole('button', { name: 'Review reorder' }));
  await screen.findByText('Current price changed');
  expect(screen.getByRole('checkbox')).toBeDisabled();
  expect(mocks.apply).not.toHaveBeenCalled();
  view.unmount();
  mocks.preview.mockResolvedValue(preview);
  mocks.apply.mockRejectedValue(Error('Readback unavailable'));
  show(<SafeReorder orderId="order" buyerBusinessId="buyer" />);
  fireEvent.click(screen.getByRole('button', { name: 'Review reorder' }));
  const consent = await screen.findByRole('checkbox');
  await waitFor(() => expect(consent).toBeEnabled());
  fireEvent.click(consent);
  fireEvent.click(
    screen.getByRole('button', { name: 'Create reviewed cart intent' }),
  );
  expect(
    await screen.findByRole('link', { name: /Open and review the cart/ }),
  ).toHaveAttribute('href', '/cart');
  expect(mocks.apply).toHaveBeenCalledOnce();
  expect(mocks.push).not.toHaveBeenCalled();
});
