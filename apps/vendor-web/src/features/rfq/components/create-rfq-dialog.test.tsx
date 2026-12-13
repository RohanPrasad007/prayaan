import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { CreateRFQDialog } from './create-rfq-dialog';

const mocks = vi.hoisted(() => ({ createRFQ: vi.fn() }));
vi.mock('@/services', () => ({ negotiationService: mocks }));
vi.mock('@/features/auth/auth-context', () => ({
  useAuth: () => ({
    user: {
      id: 'actor-1',
      businessName: 'Old business',
      business: { id: 'buyer-1', name: 'Old business' },
      businesses: [{ id: 'buyer-2', name: 'Selected buyer' }],
    },
  }),
}));
vi.mock('@/features/workspace/workspace-context', () => ({
  useWorkspace: () => ({
    activeBusinessId: 'buyer-2',
    hasCapability: () => true,
  }),
}));

function renderDialog() {
  const onRFQCreated = vi.fn();
  render(<CreateRFQDialog onRFQCreated={onRFQCreated} />);
  fireEvent.click(
    screen.getByRole('button', { name: 'Create Request for Quote (RFQ)' }),
  );
  return onRFQCreated;
}

function futureDate(days: number) {
  return new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);
}

beforeEach(() => mocks.createRFQ.mockReset());

it('blocks an invalid quantity and a deadline after fulfillment', async () => {
  renderDialog();
  fireEvent.change(screen.getByLabelText('Commodity'), {
    target: { value: 'Wheat' },
  });
  fireEvent.change(screen.getByLabelText('Delivery Destination Hub'), {
    target: { value: 'Pune' },
  });
  fireEvent.change(screen.getByLabelText('Target Volume'), {
    target: { value: '0' },
  });
  fireEvent.change(screen.getByLabelText('Quotation Submission Deadline'), {
    target: { value: futureDate(30) },
  });
  fireEvent.change(screen.getByLabelText('Target Fulfillment Date'), {
    target: { value: futureDate(20) },
  });
  fireEvent.click(
    screen.getByRole('button', { name: 'Publish RFQ to Market' }),
  );
  expect(
    await screen.findByText('Target quantity must be greater than zero.'),
  ).toBeInTheDocument();
  expect(
    screen.getByText('Fulfillment must be after the quotation deadline.'),
  ).toBeInTheDocument();
  expect(mocks.createRFQ).not.toHaveBeenCalled();
});

it('keeps the quotation deadline within the API limit of 90 days', async () => {
  renderDialog();
  fireEvent.change(screen.getByLabelText('Commodity'), {
    target: { value: 'Wheat' },
  });
  fireEvent.change(screen.getByLabelText('Delivery Destination Hub'), {
    target: { value: 'Pune' },
  });
  fireEvent.change(screen.getByLabelText('Quotation Submission Deadline'), {
    target: { value: futureDate(100) },
  });
  fireEvent.change(screen.getByLabelText('Target Fulfillment Date'), {
    target: { value: futureDate(110) },
  });
  fireEvent.click(
    screen.getByRole('button', { name: 'Publish RFQ to Market' }),
  );
  expect(
    await screen.findByText('The quotation deadline must be within 90 days.'),
  ).toBeInTheDocument();
  expect(mocks.createRFQ).not.toHaveBeenCalled();
});

it('publishes for the selected buyer business and confirms only an API success', async () => {
  mocks.createRFQ.mockResolvedValue({ id: 'rfq-1' });
  const onRFQCreated = renderDialog();
  fireEvent.change(screen.getByLabelText('Commodity'), {
    target: { value: 'Wheat' },
  });
  fireEvent.change(screen.getByLabelText('Delivery Destination Hub'), {
    target: { value: 'Pune' },
  });
  fireEvent.click(
    screen.getByRole('button', { name: 'Publish RFQ to Market' }),
  );
  await waitFor(() => expect(onRFQCreated).toHaveBeenCalledTimes(1));
  expect(mocks.createRFQ).toHaveBeenCalledWith(
    expect.objectContaining({
      buyerId: 'buyer-2',
      buyerBusinessName: 'Selected buyer',
      unit: 'Tonne',
      commodity: 'Wheat',
      deliveryDestination: 'Pune',
    }),
  );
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

it('passes a confirmed delivery gate rather than losing its version at RFQ submission', async () => {
  mocks.createRFQ.mockResolvedValue({ id: 'rfq-1' });
  const done = renderDialog();
  fireEvent.change(screen.getByLabelText('Commodity'), {
    target: { value: 'Wheat' },
  });
  fireEvent.click(screen.getByText('Select controlled gate'));
  fireEvent.click(
    screen.getByRole('button', { name: 'Publish RFQ to Market' }),
  );
  await waitFor(() => expect(done).toHaveBeenCalled());
  expect(mocks.createRFQ).toHaveBeenCalledWith(
    expect.objectContaining({
      deliveryGate: { locationId: 'gate-1', version: 3 },
      deliveryDestination: 'Controlled loading entrance',
    }),
  );
});
