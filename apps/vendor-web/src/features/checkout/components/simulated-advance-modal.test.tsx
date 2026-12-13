import { beforeEach, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type {
  VendorCheckoutFreightPreview,
  VendorPaymentReadiness,
} from '@vt/api-contract';
import type { CartState } from '@/types/cart';
import { SimulatedAdvanceModal } from './simulated-advance-modal';
const mocks = vi.hoisted(() => ({
  create: vi.fn(),
  pay: vi.fn(),
  ready: vi.fn(),
  finish: vi.fn(),
  replace: vi.fn(),
}));
const actor = vi.hoisted(() => ({ id: 'vendor-a', status: 'authenticated' }));
vi.mock('@/features/auth/auth-context', () => ({
  useAuth: () => ({
    status: actor.status,
    user: { id: actor.id, email: `${actor.id}@example.test` },
  }),
}));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: mocks.replace }),
}));
vi.mock('@/services', () => ({
  orderService: { createOrderFromCart: mocks.create },
  paymentService: { simulateOrderAdvancePayment: mocks.pay },
}));
vi.mock('@/services/api/order-api.service', () => ({
  orderApiService: {
    paymentReadiness: mocks.ready,
    finishCheckoutAttempt: mocks.finish,
  },
}));
const cart = {
  items: [
    {
      id: 'item',
      listingId: 'lot',
      sellerId: 'seller',
      sellerBusinessName: 'Seller',
      title: 'Rice',
      commodity: 'Rice',
      originLocation: 'Gate',
      unit: 'KG',
      unitPrice: 500,
      quantity: 2,
      minimumOrderQuantity: 1,
      availableQuantity: 10,
      lineSubtotal: 1000,
    },
  ],
  supplierGroups: [],
  totalGoodsAmount: 1000,
  itemCount: 1,
  updatedAt: 'v1',
} satisfies CartState;
const destination = {
  contactConfirmed: true,
  deliveryContact: {
    contactName: 'Receiver fixture',
    contactPhone: '+919876543210',
  },
  city: 'Delhi',
  address: 'Actual gate address',
  pin: { locationId: 'gate-a', version: 3 },
};
const preview = (): VendorCheckoutFreightPreview => ({
  buyerBusinessId: 'buyer-a',
  priceSource: 'STANDARD_LISTING_PRICES',
  goodsSubtotalMinor: '100000',
  freightTotalMinor: '25000',
  totalMinor: '125000',
  advanceDueMinor: '25000',
  advanceSchedule: 'UPFRONT_20_TOTAL',
  previewOnly: true,
  reservesStock: false,
  reservesVehicle: false,
  observedAt: new Date().toISOString(),
  expiresInSeconds: 300,
  tariffDemo: true,
  consignments: [],
});
const readiness: VendorPaymentReadiness = {
  orderId: 'order-a',
  status: 'PLACED',
  orderVersion: 4,
  advanceSchedule: 'UPFRONT_20_TOTAL',
  goodsSubtotalMinor: '100000',
  freightTotalMinor: '25000',
  totalMinor: '125000',
  advanceDueMinor: '25000',
  requiresCheckoutConsent: true,
  missingFreightConsignmentIds: [],
  freightByConsignment: [
    {
      consignmentId: 'cargo-a',
      state: 'ESTIMATED',
      estimateId: 'quote-a',
      amountMinor: '25000',
    },
  ],
  canPayAdvance: true,
};
beforeEach(() => {
  vi.resetAllMocks();
  actor.id = 'vendor-a';
  actor.status = 'authenticated';
  mocks.create.mockResolvedValue({ orderId: 'order-a' });
  mocks.ready.mockResolvedValue(readiness);
  mocks.pay.mockResolvedValue({
    status: 'simulated_success',
    method: 'neft',
    amountMinor: '25000',
    transactionReference: 'DEMO-NEFT',
  });
});
function show(
  props: Partial<React.ComponentProps<typeof SimulatedAdvanceModal>> = {},
) {
  return render(
    <SimulatedAdvanceModal
      cart={cart}
      businessId="buyer-a"
      destination={destination}
      preview={preview()}
      {...props}
    />,
  );
}
function approve() {
  const method = screen.getByLabelText('Demo payment method');
  if (!(method as HTMLSelectElement).disabled)
    fireEvent.change(method, { target: { value: 'neft' } });
  fireEvent.click(
    screen.getByLabelText(
      'I approve this displayed total, freight and advance using the selected demo method.',
    ),
  );
}
function open() {
  fireEvent.click(
    screen.getByRole('button', { name: 'Pay 20% Advance (Demo)' }),
  );
}
it('blocks an unconfirmed gate, expired preview, foreign buyer or mixed negotiated checkout', () => {
  const view = show({
    destination: { city: 'Delhi', address: 'Actual address' },
  });
  expect(
    screen.getByRole('button', { name: 'Pay 20% Advance (Demo)' }),
  ).toBeDisabled();
  view.rerender(
    <SimulatedAdvanceModal
      cart={cart}
      businessId="buyer-a"
      destination={destination}
      preview={{ ...preview(), observedAt: '2000-01-01T00:00:00Z' }}
    />,
  );
  expect(
    screen.getByRole('button', { name: 'Pay 20% Advance (Demo)' }),
  ).toBeDisabled();
  view.rerender(
    <SimulatedAdvanceModal
      cart={cart}
      businessId="other-buyer"
      destination={destination}
      preview={preview()}
    />,
  );
  expect(
    screen.getByRole('button', { name: 'Pay 20% Advance (Demo)' }),
  ).toBeDisabled();
  view.rerender(
    <SimulatedAdvanceModal
      cart={{ ...cart, items: [{ ...cart.items[0], offerId: 'offer-a' }] }}
      businessId="buyer-a"
      destination={destination}
      preview={preview()}
    />,
  );
  expect(
    screen.getByText(/Checkout each negotiated agreement separately/),
  ).toBeVisible();
  expect(mocks.create).not.toHaveBeenCalled();
});
it('shows goods plus freight and pays one server-confirmed 20%-of-total advance with exact current version/quote consent', async () => {
  show();
  open();
  expect(screen.getByText('₹1,250.00')).toBeInTheDocument();
  expect(screen.getAllByText('₹250.00')).toHaveLength(2);
  const button = screen.getByRole('button', {
    name: /Confirm simulated advance ₹250.00/,
  });
  expect(button).toBeDisabled();
  approve();
  fireEvent.click(button);
  await waitFor(() =>
    expect(mocks.replace).toHaveBeenCalledWith('/orders/order-a'),
  );
  expect(mocks.pay).toHaveBeenCalledExactlyOnceWith({
    orderId: 'order-a',
    method: 'neft',
    simulateFailure: false,
    checkoutConsent: {
      expectedOrderVersion: 4,
      expectedTotalMinor: '125000',
      freightEstimateIds: ['quote-a'],
    },
  });
  expect(mocks.create).toHaveBeenCalledOnce();
  expect(mocks.finish).toHaveBeenCalledOnce();
});
it('requires a new explicit approval when the saved order total changes and reuses the same order', async () => {
  mocks.ready.mockResolvedValue({
    ...readiness,
    orderVersion: 5,
    totalMinor: '130000',
    freightTotalMinor: '30000',
    advanceDueMinor: '26000',
  });
  show();
  open();
  approve();
  fireEvent.click(screen.getByRole('button', { name: /Confirm simulated/ }));
  expect(
    await screen.findByText(/saved order price changed/),
  ).toBeInTheDocument();
  expect(mocks.pay).not.toHaveBeenCalled();
  expect(screen.getByLabelText(/I approve this displayed/)).not.toBeChecked();
  approve();
  fireEvent.click(
    screen.getByRole('button', { name: /Confirm simulated advance ₹260.00/ }),
  );
  await waitFor(() => expect(mocks.replace).toHaveBeenCalled());
  expect(mocks.create).toHaveBeenCalledOnce();
});
it('keeps the created order on an uncertain payment failure and retries without reserving stock twice', async () => {
  mocks.pay
    .mockRejectedValueOnce(new Error('Response unavailable'))
    .mockResolvedValueOnce({
      status: 'simulated_success',
      method: 'neft',
      amountMinor: '25000',
      transactionReference: 'DEMO-NEFT',
    });
  show();
  open();
  approve();
  fireEvent.click(screen.getByRole('button', { name: /Confirm simulated/ }));
  expect(await screen.findByText(/Response unavailable/)).toBeInTheDocument();
  expect(
    screen.getByRole('link', { name: 'Open saved order' }),
  ).toHaveAttribute('href', '/orders/order-a');
  expect(mocks.finish).not.toHaveBeenCalled();
  approve();
  fireEvent.click(
    screen.getByRole('button', { name: /Retry original simulated/ }),
  );
  await waitFor(() => expect(mocks.replace).toHaveBeenCalled());
  expect(mocks.create).toHaveBeenCalledOnce();
  expect(mocks.pay).toHaveBeenCalledTimes(2);
});
it('does not claim success or pay if current freight is missing or the server returned a historical schedule', async () => {
  mocks.ready
    .mockResolvedValueOnce({ ...readiness, canPayAdvance: false })
    .mockResolvedValueOnce({
      ...readiness,
      advanceSchedule: 'LEGACY_GOODS_20_FREIGHT_FULL',
      requiresCheckoutConsent: false,
    });
  show();
  open();
  approve();
  fireEvent.click(screen.getByRole('button', { name: /Confirm simulated/ }));
  expect(
    await screen.findByText(/not ready for an advance/),
  ).toBeInTheDocument();
  approve();
  fireEvent.click(screen.getByRole('button', { name: /Confirm simulated/ }));
  expect(await screen.findByText(/older advance schedule/)).toBeInTheDocument();
  expect(mocks.pay).not.toHaveBeenCalled();
  expect(mocks.replace).not.toHaveBeenCalled();
});
it('does not continue into payment after the checkout unmounts during order creation', async () => {
  let resolve!: (value: { orderId: string }) => void;
  mocks.create.mockImplementation(
    () =>
      new Promise((r) => {
        resolve = r;
      }),
  );
  const view = show();
  open();
  approve();
  fireEvent.click(screen.getByRole('button', { name: /Confirm simulated/ }));
  await waitFor(() => expect(mocks.create).toHaveBeenCalled());
  view.unmount();
  resolve({ orderId: 'order-a' });
  await Promise.resolve();
  expect(mocks.ready).not.toHaveBeenCalled();
  expect(mocks.pay).not.toHaveBeenCalled();
  expect(mocks.replace).not.toHaveBeenCalled();
});

function openBank() {
  fireEvent.click(
    screen.getByRole('button', { name: 'Open direct bank checkout' }),
  );
}
function approveBank() {
  fireEvent.click(
    screen.getByLabelText(
      /I approve opening this priced order for direct-bank records/,
    ),
  );
}
function confirmBank() {
  fireEvent.click(
    screen.getByRole('button', {
      name: 'Create or open order for direct bank records',
    }),
  );
}
it('opens one direct-bank order for all cart sellers without recording a simulated payment or clearing its retry receipt', async () => {
  const multiCart = {
    ...cart,
    items: [
      ...cart.items,
      {
        ...cart.items[0],
        cartItemId: 'second-line',
        listingId: 'second-lot',
        supplierId: 'seller-b',
      },
    ],
  };
  show({ cart: multiCart });
  openBank();
  approveBank();
  confirmBank();
  await waitFor(() =>
    expect(mocks.replace).toHaveBeenCalledWith('/orders/order-a'),
  );
  expect(mocks.create).toHaveBeenCalledWith(
    expect.objectContaining({ cart: multiCart, buyerId: 'buyer-a' }),
  );
  expect(mocks.create).toHaveBeenCalledOnce();
  expect(mocks.pay).not.toHaveBeenCalled();
  expect(mocks.finish).not.toHaveBeenCalled();
});
it('requires renewed direct-bank price consent and reuses the saved order after a changed price', async () => {
  mocks.ready.mockResolvedValue({
    ...readiness,
    orderVersion: 5,
    totalMinor: '130000',
    freightTotalMinor: '30000',
    advanceDueMinor: '26000',
  });
  show();
  openBank();
  approveBank();
  confirmBank();
  await screen.findByText(/saved order price changed/);
  expect(mocks.replace).not.toHaveBeenCalled();
  expect(screen.getByLabelText(/I approve opening/)).not.toBeChecked();
  approveBank();
  confirmBank();
  await waitFor(() =>
    expect(mocks.replace).toHaveBeenCalledWith('/orders/order-a'),
  );
  expect(mocks.create).toHaveBeenCalledOnce();
  expect(mocks.pay).not.toHaveBeenCalled();
});
it('retains the same created bank order when readback is unavailable and retries without a duplicate booking', async () => {
  mocks.ready
    .mockRejectedValueOnce(Error('Bank order readback unavailable'))
    .mockResolvedValue(readiness);
  show();
  openBank();
  approveBank();
  confirmBank();
  await screen.findByText(/Bank order readback unavailable/);
  expect(mocks.replace).not.toHaveBeenCalled();
  approveBank();
  confirmBank();
  await waitFor(() => expect(mocks.replace).toHaveBeenCalled());
  expect(mocks.create).toHaveBeenCalledOnce();
  expect(mocks.pay).not.toHaveBeenCalled();
});

it.each([
  ['missing buyer', { businessId: '' }, /Select an authorized buyer business/],
  [
    'empty city',
    { destination: { ...destination, city: '' } },
    /at least two characters/,
  ],
  [
    'four-character address',
    { destination: { ...destination, address: 'Gate' } },
    /at least five characters/,
  ],
  [
    'unconfirmed gate',
    { destination: { ...destination, pin: undefined } },
    /select and confirm the actual saved delivery gate/,
  ],
  [
    'unconfirmed receiver',
    { destination: { ...destination, contactConfirmed: false } },
    /confirm the named delivery receiver/,
  ],
  ['missing preview', { preview: null }, /calculate a current freight preview/],
  [
    'expired preview',
    { preview: { ...preview(), observedAt: '2000-01-01T00:00:00Z' } },
    /freight preview expired/,
  ],
  [
    'foreign preview',
    { preview: { ...preview(), buyerBusinessId: 'other-business' } },
    /belongs to another buyer/,
  ],
  [
    'opaque disabled parent',
    { disabled: true },
    /Refresh the cart and current freight preview/,
  ],
  [
    'freight being fetched',
    {
      disabled: true,
      disabledReasons: [
        'Freight is being calculated. Wait for the current preview.',
      ],
    },
    /Freight is being calculated/,
  ],
] as const)(
  'describes both disabled checkout paths for %s',
  (_name, props, expected) => {
    show(props);
    for (const name of [
      'Pay 20% Advance (Demo)',
      'Open direct bank checkout',
    ]) {
      const button = screen.getByRole('button', { name });
      expect(button).toBeDisabled();
      expect(button).toHaveAccessibleDescription(expected);
    }
    expect(mocks.create).not.toHaveBeenCalled();
  },
);
it('keeps explicit consent guidance associated with the final dialog action and clears it after approval', () => {
  show();
  open();
  const action = screen.getByRole('button', {
    name: /Confirm simulated advance/,
  });
  expect(action).toBeDisabled();
  expect(action).toHaveAccessibleDescription(/tick the explicit consent/);
  approve();
  expect(action).toBeEnabled();
  expect(action).not.toHaveAccessibleDescription(/tick the explicit consent/);
});
it.each([401, 403, 422])(
  'explains actual server %i without recreating an order or losing its retry link',
  async (status) => {
    mocks.ready.mockRejectedValueOnce(
      Object.assign(new Error('Controlled server refusal'), { status }),
    );
    show();
    open();
    approve();
    fireEvent.click(
      screen.getByRole('button', { name: /Confirm simulated advance/ }),
    );
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(
      status === 401
        ? /Sign in again/
        : status === 403
          ? /not authorized/
          : /Review the entered values/,
    );
    expect(
      screen.getByRole('link', { name: 'Open saved order' }),
    ).toHaveAttribute('href', '/orders/order-a');
    expect(mocks.create).toHaveBeenCalledOnce();
    expect(mocks.pay).not.toHaveBeenCalled();
  },
);

it('does not invent a mandatory receiver phone when the current contract permits explicit no-phone confirmation', () => {
  show({
    destination: {
      ...destination,
      deliveryContact: { contactName: 'Declared receiver', contactPhone: null },
    },
  });
  expect(
    screen.getByRole('button', { name: 'Open direct bank checkout' }),
  ).toBeEnabled();
  expect(
    screen.getByRole('button', { name: 'Pay 20% Advance (Demo)' }),
  ).toBeEnabled();
});

it.each(['upi', 'rtgs'])(
  'submits the explicitly selected %s without an implicit NEFT fallback',
  async (method) => {
    show();
    open();
    expect(mocks.create).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText('Demo payment method'), {
      target: { value: method },
    });
    fireEvent.click(screen.getByLabelText(/I approve this displayed/));
    const button = screen.getByRole('button', { name: /Confirm simulated/ });
    fireEvent.click(button);
    fireEvent.click(button);
    await waitFor(() => expect(mocks.replace).toHaveBeenCalled());
    expect(mocks.create).toHaveBeenCalledOnce();
    expect(mocks.pay).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ method }),
    );
  },
);

it('does not resubmit a confirmed advance when checkout cleanup fails', async () => {
  mocks.finish
    .mockRejectedValueOnce(Error('Cleanup readback unavailable'))
    .mockResolvedValueOnce(undefined);
  show();
  open();
  approve();
  fireEvent.click(screen.getByRole('button', { name: /Confirm simulated/ }));
  await screen.findByText(/Cleanup readback unavailable/);
  expect(screen.getByText(/Advance confirmed by the API:/)).toBeVisible();
  fireEvent.click(
    screen.getByRole('button', { name: 'Refresh confirmed advance status' }),
  );
  await waitFor(() => expect(mocks.replace).toHaveBeenCalled());
  expect(mocks.create).toHaveBeenCalledOnce();
  expect(mocks.pay).toHaveBeenCalledOnce();
  expect(mocks.finish).toHaveBeenCalledTimes(2);
});

it('requires renewed consent after a 409 and reuses the saved order', async () => {
  mocks.pay
    .mockRejectedValueOnce(
      Object.assign(Error('Price approval stale'), { status: 409 }),
    )
    .mockResolvedValueOnce({
      status: 'simulated_success',
      method: 'neft',
      amountMinor: '25000',
      transactionReference: 'DEMO-NEFT',
    });
  show();
  open();
  approve();
  fireEvent.click(screen.getByRole('button', { name: /Confirm simulated/ }));
  await screen.findByRole('alert');
  expect(screen.getByLabelText(/I approve this displayed/)).not.toBeChecked();
  expect(screen.getByLabelText('Demo payment method')).toBeEnabled();
  approve();
  fireEvent.click(screen.getByRole('button', { name: /Confirm simulated/ }));
  await waitFor(() => expect(mocks.replace).toHaveBeenCalled());
  expect(mocks.create).toHaveBeenCalledOnce();
  expect(mocks.pay).toHaveBeenCalledTimes(2);
});

it('retires an account-switched checkout while its readiness response is pending', async () => {
  let resolve!: (value: VendorPaymentReadiness) => void;
  mocks.ready.mockImplementation(
    () =>
      new Promise((r) => {
        resolve = r;
      }),
  );
  const view = show();
  open();
  approve();
  fireEvent.click(screen.getByRole('button', { name: /Confirm simulated/ }));
  await waitFor(() => expect(mocks.ready).toHaveBeenCalledOnce());
  actor.id = 'vendor-b';
  view.rerender(
    <SimulatedAdvanceModal
      cart={cart}
      businessId="buyer-a"
      destination={destination}
      preview={preview()}
    />,
  );
  resolve(readiness);
  await Promise.resolve();
  await Promise.resolve();
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(mocks.pay).not.toHaveBeenCalled();
  expect(mocks.finish).not.toHaveBeenCalled();
  expect(mocks.replace).not.toHaveBeenCalled();
});
