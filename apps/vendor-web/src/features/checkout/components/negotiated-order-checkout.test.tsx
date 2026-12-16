import {
  fireEvent,
  render as rtlRender,
  screen,
  waitFor,
} from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, expect, it, vi } from 'vitest';
import { NegotiatedOrderCheckout } from './negotiated-order-checkout';
function render(ui: React.ReactNode) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return rtlRender(ui, {
    wrapper: ({ children }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  });
}
vi.mock('@/features/auth/auth-context', () => ({
  useAuth: () => ({
    status: 'authenticated',
    user: { id: 'account', email: 'owner@example.test' },
  }),
}));
const mocks = vi.hoisted(() => ({
  find: vi.fn(),
  convert: vi.fn(),
  replace: vi.fn(),
}));
vi.mock('next/navigation', () => ({
  useRouter: () => ({ replace: mocks.replace }),
}));
vi.mock('@/services/api/order-api.service', () => ({
  orderApiService: {
    findNegotiatedOrder: mocks.find,
    convertAgreementToOrder: mocks.convert,
  },
}));
vi.mock('./destination-selector', () => ({
  DestinationSelector: ({
    businessId,
    onDestinationChange,
  }: {
    businessId: string;
    onDestinationChange: (v: unknown) => void;
  }) => (
    <button
      data-business={businessId}
      onClick={() =>
        onDestinationChange({
          city: 'Delhi',
          address: 'Actual delivery gate',
          pin: { locationId: 'gate-a', version: 2 },
          contactConfirmed: true,
          deliveryContact: {
            contactName: 'Receiver fixture',
            contactPhone: '+919876543210',
          },
        })
      }
    >
      Confirm actual gate
    </button>
  ),
}));
beforeEach(() => {
  vi.resetAllMocks();
  mocks.find.mockResolvedValue(null);
  mocks.convert.mockResolvedValue('order-a');
});
function show(
  props: Partial<React.ComponentProps<typeof NegotiatedOrderCheckout>> = {},
) {
  return render(
    <NegotiatedOrderCheckout
      agreementId="offer-a"
      businessId="buyer-a"
      open
      onOpenChange={vi.fn()}
      {...props}
    />,
  );
}
it('converts accepted terms using the confirmed actual gate and navigates straight to the priced order without a cart or payment step', async () => {
  show();
  expect(
    screen.getByRole('button', { name: 'Confirm actual gate' }),
  ).toHaveAttribute('data-business', 'buyer-a');
  expect(
    screen.getByRole('button', { name: 'Open order with freight calculated' }),
  ).toBeDisabled();
  fireEvent.click(screen.getByRole('button', { name: 'Confirm actual gate' }));
  fireEvent.click(
    screen.getByRole('button', { name: 'Open order with freight calculated' }),
  );
  await waitFor(() =>
    expect(mocks.replace).toHaveBeenCalledWith('/orders/order-a'),
  );
  expect(mocks.convert).toHaveBeenCalledExactlyOnceWith(
    'offer-a',
    {
      locationId: 'gate-a',
      version: 2,
    },
    { contactName: 'Receiver fixture', contactPhone: '+919876543210' },
  );
});
it('reuses an existing durable order and surfaces provider/packing failures without claiming conversion', async () => {
  mocks.convert.mockRejectedValueOnce(new Error('Listing packing is required'));
  const view = show();
  fireEvent.click(screen.getByRole('button', { name: 'Confirm actual gate' }));
  fireEvent.click(
    screen.getByRole('button', { name: 'Open order with freight calculated' }),
  );
  expect(
    await screen.findByText(/Listing packing is required/),
  ).toBeInTheDocument();
  expect(mocks.replace).not.toHaveBeenCalled();
  mocks.find.mockResolvedValue({ orderId: 'existing-order' });
  fireEvent.click(
    screen.getByRole('button', { name: 'Open order with freight calculated' }),
  );
  await waitFor(() =>
    expect(mocks.replace).toHaveBeenCalledWith('/orders/existing-order'),
  );
  expect(mocks.convert).toHaveBeenCalledOnce();
  view.unmount();
});
it('does not convert or redirect after the selected business/consumer unmounts while lookup is pending', async () => {
  let resolve!: (value: null) => void;
  mocks.find.mockImplementation(
    () =>
      new Promise((r) => {
        resolve = r;
      }),
  );
  const view = show();
  fireEvent.click(screen.getByRole('button', { name: 'Confirm actual gate' }));
  fireEvent.click(
    screen.getByRole('button', { name: 'Open order with freight calculated' }),
  );
  await waitFor(() => expect(mocks.find).toHaveBeenCalled());
  view.unmount();
  resolve(null);
  await Promise.resolve();
  expect(mocks.convert).not.toHaveBeenCalled();
  expect(mocks.replace).not.toHaveBeenCalled();
});

it('describes every missing accepted-order prerequisite and clears the help after selection', () => {
  show();
  const button = screen.getByRole('button', {
    name: 'Open order with freight calculated',
  });
  expect(button).toHaveAccessibleDescription(/at least two characters/);
  expect(button).toHaveAccessibleDescription(/at least five characters/);
  expect(button).toHaveAccessibleDescription(/saved delivery gate/);
  expect(button).toHaveAccessibleDescription(/named delivery receiver/);
  fireEvent.click(screen.getByText('Confirm actual gate'));
  expect(button).toBeEnabled();
  expect(button).not.toHaveAccessibleDescription(/at least two characters/);
});

it('explains a missing buyer business even after gate and receiver confirmation', () => {
  show({ businessId: '' });
  fireEvent.click(screen.getByText('Confirm actual gate'));
  const action = screen.getByRole('button', {
    name: 'Open order with freight calculated',
  });
  expect(action).toBeDisabled();
  expect(action).toHaveAccessibleDescription(
    /Select the authorized buyer business/,
  );
  expect(mocks.find).not.toHaveBeenCalled();
  expect(mocks.convert).not.toHaveBeenCalled();
});

it('reuses the checkout-confirmed gate and receiver without asking for them a second time', async () => {
  const destination = {
    city: 'Vadodara',
    address: 'Makarpura warehouse gate',
    pin: { locationId: 'gate-checkout', version: 4 },
    contactConfirmed: true,
    deliveryContact: {
      contactName: 'Warehouse receiver',
      contactPhone: '+919876543210',
    },
  };
  show({ confirmedDestination: destination });
  expect(
    screen.queryByRole('button', { name: 'Confirm actual gate' }),
  ).toBeNull();
  expect(
    screen.getByRole('region', { name: 'Confirmed checkout delivery' }),
  ).toHaveTextContent('Makarpura warehouse gate');
  fireEvent.click(
    screen.getByRole('button', { name: 'Open order with freight calculated' }),
  );
  await waitFor(() =>
    expect(mocks.replace).toHaveBeenCalledWith('/orders/order-a'),
  );
  expect(mocks.convert).toHaveBeenCalledExactlyOnceWith(
    'offer-a',
    destination.pin,
    destination.deliveryContact,
  );
});
it('validates a provided checkout destination instead of assuming the prop means it is confirmed', () => {
  show({ confirmedDestination: { city: 'Vadodara', address: 'Warehouse' } });
  expect(
    screen.getByRole('button', { name: 'Open order with freight calculated' }),
  ).toBeDisabled();
  expect(mocks.convert).not.toHaveBeenCalled();
});
