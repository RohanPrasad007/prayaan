import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, expect, it, vi } from 'vitest';
import type { RequestForQuote } from '@/types/negotiation';
import { SubmitBidDialog } from './submit-bid-dialog';
const state = vi.hoisted(() => ({
  submit: vi.fn(),
  businessId: 'seller-a',
  seller: true,
  status: 'authenticated',
}));
vi.mock('@/services', () => ({
  negotiationService: { submitQuote: state.submit },
}));
vi.mock('@/features/auth/auth-context', () => ({
  useAuth: () => ({
    status: state.status,
    user: { id: 'person', business: { id: state.businessId, name: 'Seller' } },
  }),
}));
vi.mock('@/features/workspace/workspace-context', () => ({
  useWorkspace: () => ({
    activeBusinessId: state.businessId,
    hasCapability: () => state.seller,
  }),
}));
vi.mock('@/features/locations/operational-pin', () => ({
  OperationalPin: () => null,
}));
vi.mock('@/features/catalogue/components/trade-mandi-reference', () => ({
  TradeMandiReference: () => null,
}));
const rfq = {
  id: 'rfq',
  buyerId: 'buyer',
  buyerBusinessName: 'Buyer',
  commodity: '2 requested items',
  targetQuantity: 0,
  unit: '',
  status: 'open',
  submissionDeadline: '2099-01-01T00:00:00Z',
  targetFulfillmentDate: '',
  deliveryDestination: 'Pune',
  createdAt: '',
  bids: [],
  items: [
    { id: 'rice', title: 'Rice', quantity: 2.5, unit: 'KG' },
    { id: 'oil', title: 'Oil', quantity: 3, unit: 'LITRE' },
  ],
} satisfies RequestForQuote;
beforeEach(() => {
  vi.clearAllMocks();
  state.businessId = 'seller-a';
  state.seller = true;
  state.status = 'authenticated';
  state.submit.mockResolvedValue(undefined);
});
function show() {
  const client = new QueryClient();
  const onSubmitted = vi.fn();
  const ui = <SubmitBidDialog rfq={rfq} onBidSubmitted={onSubmitted} />;
  const view = render(ui, {
    wrapper: ({ children }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  });
  return { ...view, client, onSubmitted, ui };
}
function openAndPrice() {
  fireEvent.click(
    screen.getByRole('button', { name: 'Submit Supplier Quote' }),
  );
  fireEvent.change(screen.getByLabelText('Offered Price (₹ / KG) · Rice'), {
    target: { value: '1.01' },
  });
  fireEvent.change(screen.getByLabelText('Offered Price (₹ / LITRE) · Oil'), {
    target: { value: '0.10' },
  });
}
it('shows exact per-line totals and submits every original identity and unit through the selected seller', async () => {
  const view = show();
  openAndPrice();
  expect(
    screen.getByText('Calculated Commercial Total: ₹2.83'),
  ).toBeInTheDocument();
  fireEvent.click(
    screen.getByRole('button', { name: 'Submit Commercial Quotation' }),
  );
  await screen.findByText(/All 2 item lines were confirmed/);
  expect(state.submit).toHaveBeenCalledWith(
    'rfq',
    expect.objectContaining({
      sellerId: 'seller-a',
      items: [
        { rfqItemId: 'rice', offeredQuantity: 2.5, offeredPricePerUnit: 1.01 },
        { rfqItemId: 'oil', offeredQuantity: 3, offeredPricePerUnit: 0.1 },
      ],
    }),
  );
  expect(view.onSubmitted).toHaveBeenCalledOnce();
});
it('rejects an over-quantity line and flags genuine partial quantities', async () => {
  show();
  openAndPrice();
  fireEvent.change(screen.getByLabelText('Offered Volume (KG) · Rice'), {
    target: { value: '3' },
  });
  fireEvent.click(
    screen.getByRole('button', { name: 'Submit Commercial Quotation' }),
  );
  await screen.findByText('Quantity cannot exceed the requested volume.');
  expect(state.submit).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText('Offered Volume (KG) · Rice'), {
    target: { value: '2' },
  });
  expect(
    screen.getByText(/Partial quantities — not directly comparable/),
  ).toBeInTheDocument();
});
it('shows server rejection without success or automatic retry, then permits an explicit retry', async () => {
  state.submit.mockRejectedValueOnce(new Error('RFQ changed'));
  const view = show();
  openAndPrice();
  fireEvent.click(
    screen.getByRole('button', { name: 'Submit Commercial Quotation' }),
  );
  expect(await screen.findByRole('alert')).toHaveTextContent('RFQ changed');
  expect(state.submit).toHaveBeenCalledOnce();
  expect(view.onSubmitted).not.toHaveBeenCalled();
  fireEvent.click(
    screen.getByRole('button', { name: 'Submit Commercial Quotation' }),
  );
  await waitFor(() => expect(view.onSubmitted).toHaveBeenCalledOnce());
  expect(state.submit).toHaveBeenCalledTimes(2);
});
it.each(['buyer', 'no-seller', 'signed-out'])(
  'blocks the %s from submitting a supplier quotation',
  (mode) => {
    if (mode === 'buyer') state.businessId = 'buyer';
    if (mode === 'no-seller') state.seller = false;
    if (mode === 'signed-out') state.status = 'unauthenticated';
    show();
    expect(
      screen.getByRole('button', { name: 'Submit Supplier Quote' }),
    ).toBeDisabled();
    expect(state.submit).not.toHaveBeenCalled();
  },
);
it('suppresses duplicate clicks and an old completion after a business change', async () => {
  let finish!: () => void;
  state.submit.mockImplementationOnce(
    () =>
      new Promise<void>((resolve) => {
        finish = resolve;
      }),
  );
  const view = show();
  openAndPrice();
  const button = screen.getByRole('button', {
    name: 'Submit Commercial Quotation',
  });
  fireEvent.click(button);
  fireEvent.click(button);
  await waitFor(() => expect(state.submit).toHaveBeenCalledOnce());
  state.businessId = 'seller-b';
  view.rerender(
    <SubmitBidDialog rfq={rfq} onBidSubmitted={view.onSubmitted} />,
  );
  finish();
  await waitFor(() => expect(view.client.isMutating()).toBe(0));
  expect(view.onSubmitted).not.toHaveBeenCalled();
  expect(screen.queryByText(/confirmed by the server/)).not.toBeInTheDocument();
});
