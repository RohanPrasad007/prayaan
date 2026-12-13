import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, expect, it, vi } from 'vitest';
import type { RequestForQuote } from '@/types/negotiation';
import { SubmitBidDialog } from './submit-bid-dialog';

const mocks = vi.hoisted(() => ({ submitQuote: vi.fn() }));
vi.mock('@/features/auth/auth-context', () => ({
  useAuth: () => ({
    user: {
      id: 'actor-1',
      businessName: 'Real Seller',
      business: { id: 'seller-1' },
    },
  }),
}));
vi.mock('@/features/workspace/workspace-context', () => ({
  useWorkspace: () => ({ activeBusinessId: 'seller-1' }),
}));
vi.mock('@/services', () => ({ negotiationService: mocks }));

const rfq = {
  id: 'rfq-1',
  buyerId: 'buyer-1',
  buyerBusinessName: 'Buyer',
  commodity: 'Wheat',
  targetQuantity: 10,
  unit: 'KG',
  deliveryDestination: 'Pune',
  targetFulfillmentDate: '2026-12-20T00:00:00Z',
  submissionDeadline: '2026-12-10T00:00:00Z',
  status: 'open',
  bids: [],
  createdAt: '2026-12-01T00:00:00Z',
} satisfies RequestForQuote;

function renderDialog(onBidSubmitted = vi.fn()) {
  const client = new QueryClient({
    defaultOptions: { mutations: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <SubmitBidDialog rfq={rfq} onBidSubmitted={onBidSubmitted} />
    </QueryClientProvider>,
  );
  fireEvent.click(
    screen.getByRole('button', { name: 'Submit Supplier Quote' }),
  );
  return onBidSubmitted;
}

beforeEach(() => mocks.submitQuote.mockReset());

it('requires a real price and rejects a quantity above the request', async () => {
  renderDialog();
  expect(screen.getByLabelText('Offered Price (₹ / KG)')).toHaveValue(0);
  fireEvent.change(screen.getByLabelText('Offered Price (₹ / KG)'), {
    target: { value: '125' },
  });
  fireEvent.change(screen.getByLabelText('Offered Volume (KG)'), {
    target: { value: '11' },
  });
  fireEvent.click(
    screen.getByRole('button', { name: 'Submit Commercial Quotation' }),
  );
  expect(
    await screen.findByText('Quantity cannot exceed the requested volume.'),
  ).toBeInTheDocument();
  expect(mocks.submitQuote).not.toHaveBeenCalled();
});

it('uses the selected seller business and confirms only a successful API submission', async () => {
  mocks.submitQuote.mockResolvedValue(undefined);
  const onBidSubmitted = renderDialog();
  fireEvent.change(screen.getByLabelText('Offered Price (₹ / KG)'), {
    target: { value: '1048576.09' },
  });
  fireEvent.click(
    screen.getByRole('button', { name: 'Submit Commercial Quotation' }),
  );
  await waitFor(() =>
    expect(
      screen.getByText(/Commercial quotation submitted!/),
    ).toBeInTheDocument(),
  );
  expect(mocks.submitQuote).toHaveBeenCalledWith(
    'rfq-1',
    expect.objectContaining({
      sellerId: 'seller-1',
      sellerBusinessName: 'Real Seller',
      offeredPricePerUnit: 1048576.09,
      offeredQuantity: 10,
      validityDays: 7,
    }),
  );
  expect(onBidSubmitted).toHaveBeenCalledTimes(1);
});
vi.mock('@/features/catalogue/components/trade-mandi-reference', () => ({
  TradeMandiReference: () => null,
}));

vi.mock('@/features/locations/operational-pin', () => ({
  OperationalPin: ({
    onAddressChange,
  }: {
    onAddressChange: (gate: unknown) => void;
  }) => (
    <button
      type="button"
      onClick={() =>
        onAddressChange({
          city: 'Pune',
          address: 'Controlled loading entrance',
          pin: { locationId: 'gate-1', version: 3 },
        })
      }
    >
      Select controlled gate
    </button>
  ),
}));

it('requires confirmation for typed pickup text and passes the confirmed pickup version', async () => {
  mocks.submitQuote.mockResolvedValue(undefined);
  renderDialog();
  fireEvent.change(screen.getByLabelText('Offered Price (₹ / KG)'), {
    target: { value: '10' },
  });
  fireEvent.change(screen.getByLabelText('Pickup gate address'), {
    target: { value: 'Unconfirmed address' },
  });
  fireEvent.click(
    screen.getByRole('button', { name: 'Submit Commercial Quotation' }),
  );
  await screen.findByText(
    'Confirm the pickup gate before including its address in this quotation.',
  );
  expect(mocks.submitQuote).not.toHaveBeenCalled();
  fireEvent.click(screen.getByText('Select controlled gate'));
  fireEvent.click(
    screen.getByRole('button', { name: 'Submit Commercial Quotation' }),
  );
  await waitFor(() =>
    expect(mocks.submitQuote).toHaveBeenCalledWith(
      'rfq-1',
      expect.objectContaining({
        pickupGate: { locationId: 'gate-1', version: 3 },
        originLocation: 'Controlled loading entrance',
      }),
    ),
  );
});
