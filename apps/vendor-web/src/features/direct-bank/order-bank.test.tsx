import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { afterEach, expect, it, vi } from 'vitest';
import { OrderBank, toMinor } from './order-bank';
import { BankBeneficiary } from './bank-beneficiary';
import type { AggregateOrder } from '@/types/order';
import type { BankInstruction, BankPrice } from './service';
const mocks = vi.hoisted(() => ({
  price: vi.fn(),
  acceptPrice: vi.fn(),
  read: vi.fn(),
  events: vi.fn(),
  issue: vi.fn(),
  action: vi.fn(),
  beneficiary: vi.fn(),
  save: vi.fn(),
  intent: vi.fn(),
  upload: vi.fn(),
  receipt: vi.fn(),
  release: vi.fn(),
  finish: vi.fn(),
  onSaved: vi.fn(),
  viewer: 'account-a:buyer@example.test',
  business: '20000000-0000-4000-8000-000000000001',
  owner: true,
}));
vi.mock('@/features/contacts/contacts', () => ({
  useContactScope: () => ({
    viewer: mocks.viewer,
    businessId: mocks.business,
    owner: mocks.owner,
  }),
}));
vi.mock('@/services/api/checkout-attempts', () => ({
  finishConfirmedCheckoutOrder: mocks.finish,
}));
vi.mock('./service', async (original) => ({
  ...(await original<typeof import('./service')>()),
  bankService: {
    price: mocks.price,
    acceptPrice: mocks.acceptPrice,
    read: mocks.read,
    events: mocks.events,
    issue: mocks.issue,
    action: mocks.action,
    beneficiary: mocks.beneficiary,
    saveBeneficiary: mocks.save,
    receiptIntent: mocks.intent,
    upload: mocks.upload,
    receipt: mocks.receipt,
    release: mocks.release,
  },
}));
const buyer = '20000000-0000-4000-8000-000000000001',
  seller = '20000000-0000-4000-8000-000000000002',
  cargo = '20000000-0000-4000-8000-000000000003',
  id = '20000000-0000-4000-8000-000000000004',
  orderId = '20000000-0000-4000-8000-000000000005';
const instruction: BankInstruction = {
  id,
  consignmentId: cargo,
  purpose: 'GOODS',
  paymentReference: 'VT-CONTROLLED',
  status: 'INSTRUCTED',
  amountMinor: '100001',
  currency: 'INR',
  payerBusinessId: buyer,
  payeeBusinessId: seller,
  orderVersion: 2,
  freightEstimateId: null,
  beneficiary: {
    version: 3,
    accountHolder: 'Controlled beneficiary holder',
    accountNumber: '123456789012',
    accountLast4: '9012',
    ifsc: 'TEST0123456',
  },
  claimedUtr: null,
  claimedAmountMinor: null,
  confirmedAmountMinor: null,
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};
const order: AggregateOrder = {
  orderId,
  orderReference: 'VT-TEST',
  buyerId: buyer,
  buyerBusinessName: 'Controlled Buyer',
  consignments: [
    {
      consignmentId: cargo,
      supplierId: seller,
      supplierName: 'Controlled Seller',
      originLocation: 'Mumbai',
      destinationLocation: 'Navi Mumbai',
      items: [],
      goodsSubtotal: 1000.01,
      allocatedFreight: 0,
      consignmentTotal: 1000.01,
      status: 'placed',
    },
  ],
  aggregateGoodsAmount: 1000.01,
  aggregateFreightAmount: 0,
  additionalCharges: 0,
  aggregateOrderTotal: 1000.01,
  advanceAmountRequired: 200,
  remainingBalanceAmount: 800.01,
  status: 'placed',
  timeline: [],
  createdAt: new Date().toISOString(),
  updatedAt: new Date().toISOString(),
};
function setup(
  options: {
    instructions?: BankInstruction[];
    beneficiary?: boolean;
    order?: AggregateOrder;
    price?: BankPrice;
  } = {},
) {
  mocks.read.mockImplementation(async (c) =>
    (options.instructions ?? [instruction]).filter(
      (i) => i.consignmentId === c.consignmentId,
    ),
  );
  mocks.price.mockResolvedValue(
    options.price ?? {
      orderId,
      status: 'PLACED',
      orderVersion: 2,
      totalMinor: '100001',
      goodsSubtotalMinor: '75001',
      freightTotalMinor: '25000',
      missingFreightConsignmentIds: [],
      freightByConsignment: (options.order ?? order).consignments.map((c) => ({
        consignmentId: c.consignmentId,
        estimateId: id,
        state: 'ACCEPTED',
        amountMinor: '25000',
      })),
    },
  );
  mocks.events.mockResolvedValue([]);
  mocks.beneficiary.mockResolvedValue({
    businessId: mocks.business,
    version: 3,
    accountHolder: 'Controlled beneficiary holder',
    accountNumber: '123456789012',
    ifsc: 'TEST0123456',
    updatedAt: new Date().toISOString(),
  });
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  });
  const tree = () => (
    <QueryClientProvider client={client}>
      {options.beneficiary ? (
        <BankBeneficiary />
      ) : (
        <OrderBank order={options.order ?? order} onSaved={mocks.onSaved} />
      )}
    </QueryClientProvider>
  );
  return { ...render(tree()), tree, client };
}
afterEach(() => {
  cleanup();
  vi.resetAllMocks();
  mocks.viewer = 'account-a:buyer@example.test';
  mocks.business = buyer;
  mocks.owner = true;
});
function form(name: string) {
  return within(screen.getByRole('form', { name }));
}
function fillTransfer(f: ReturnType<typeof within>, amount = '1000.01') {
  fireEvent.change(f.getByLabelText('Actual bank UTR'), {
    target: { value: 'CONTROLLEDUTR123' },
  });
  fireEvent.change(f.getByLabelText('Actual bank amount in rupees'), {
    target: { value: amount },
  });
  const now = new Date(Date.now() - 3600_000),
    local = new Date(now.getTime() - now.getTimezoneOffset() * 60000)
      .toISOString()
      .slice(0, 16);
  fireEvent.change(f.getByLabelText('Actual bank time (your local timezone)'), {
    target: { value: local },
  });
}
it('distinguishes payer claim from payee credit and never exposes payee confirmation to Buyer', async () => {
  setup({
    instructions: [
      {
        ...instruction,
        status: 'PAYER_CLAIMED',
        claimedUtr: 'CONTROLLEDUTR123',
        claimedAmountMinor: '100001',
      },
    ],
  });
  await screen.findByText(/Payer reported transfer — credit NOT confirmed/);
  expect(
    screen.queryByRole('form', {
      name: 'Confirm actual bank credit — payee attestation',
    }),
  ).toBeNull();
  expect(
    screen.queryByRole('form', { name: 'Report transfer — payer claim only' }),
  ).toBeNull();
  expect(screen.getByText(/Goods go separately to each Seller/)).toBeVisible();
  expect(screen.getByText(/ending 9012/)).toBeVisible();
  expect(screen.queryByText('123456789012')).toBeNull();
});
it('requires independent beneficiary acknowledgement with exact selected instruction and note', async () => {
  setup();
  await screen.findByRole('form', {
    name: 'Acknowledge beneficiary checked outside VT',
  });
  const f = form('Acknowledge beneficiary checked outside VT');
  fireEvent.change(f.getByLabelText('Actual verification method'), {
    target: { value: 'IN_PERSON' },
  });
  fireEvent.change(f.getByLabelText('Action evidence / reason note'), {
    target: { value: 'Checked actual details in person' },
  });
  fireEvent.click(f.getByRole('checkbox'));
  fireEvent.click(f.getByRole('button'));
  await waitFor(() =>
    expect(mocks.action).toHaveBeenCalledWith(
      expect.objectContaining({ businessId: buyer }),
      expect.objectContaining({ id }),
      'acknowledge-beneficiary',
      {
        verificationMethod: 'IN_PERSON',
        note: 'Checked actual details in person',
      },
    ),
  );
});
it('checks decimal money exactly, rejects a wrong amount and records only a payer claim after deliberate consent', async () => {
  expect(toMinor('1000.01')).toBe('100001');
  expect(toMinor('999999999999.99')).toBe('99999999999999');
  expect(() => toMinor('1.001')).toThrow();
  setup({ instructions: [{ ...instruction, status: 'ACKNOWLEDGED' }] });
  await screen.findByRole('form', {
    name: 'Report transfer — payer claim only',
  });
  const f = form('Report transfer — payer claim only');
  fillTransfer(f, '999.99');
  fireEvent.click(f.getByRole('checkbox'));
  fireEvent.click(
    f.getByRole('button', { name: 'Report transfer — payer claim only' }),
  );
  await f.findByText(/actual amount must match/);
  expect(mocks.action).not.toHaveBeenCalled();
  fireEvent.change(f.getByLabelText('Actual bank amount in rupees'), {
    target: { value: '1000.01' },
  });
  expect(f.getByRole('checkbox')).not.toBeChecked();
  fireEvent.click(f.getByRole('checkbox'));
  fireEvent.click(
    f.getByRole('button', { name: 'Report transfer — payer claim only' }),
  );
  await waitFor(() =>
    expect(mocks.action).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ id }),
      'claim',
      expect.objectContaining({
        amountMinor: '100001',
        utr: 'CONTROLLEDUTR123',
      }),
    ),
  );
});
it('requires selected Seller owner actual statement confirmation and blocks mismatched UTR', async () => {
  mocks.business = seller;
  setup({
    instructions: [
      {
        ...instruction,
        status: 'PAYER_CLAIMED',
        claimedUtr: 'CONTROLLEDUTR123',
        claimedAmountMinor: '100001',
      },
    ],
  });
  await screen.findByRole('form', {
    name: 'Confirm actual bank credit — payee attestation',
  });
  const f = form('Confirm actual bank credit — payee attestation');
  fillTransfer(f);
  fireEvent.change(f.getByLabelText('Action evidence / reason note'), {
    target: { value: 'Statement credit compared with bank record' },
  });
  fireEvent.change(f.getByLabelText('Actual bank UTR'), {
    target: { value: 'WRONGUTR123' },
  });
  fireEvent.click(f.getByRole('checkbox'));
  fireEvent.click(f.getByRole('button'));
  await f.findByText(/Statement UTR must match/);
  expect(mocks.action).not.toHaveBeenCalled();
  fireEvent.change(f.getByLabelText('Actual bank UTR'), {
    target: { value: 'CONTROLLEDUTR123' },
  });
  fireEvent.click(f.getByRole('checkbox'));
  fireEvent.click(f.getByRole('button'));
  await waitFor(() =>
    expect(mocks.action).toHaveBeenCalledWith(
      expect.objectContaining({ businessId: seller }),
      expect.anything(),
      'confirm-credit',
      expect.objectContaining({
        statementChecked: true,
        creditedAmountMinor: '100001',
        utr: 'CONTROLLEDUTR123',
      }),
    ),
  );
  expect(
    screen.queryByRole('button', {
      name: 'Check confirmed-credit order release',
    }),
  ).toBeNull();
});
it('retains failed claim drafts, prevents blind resubmission and isolates new account/business scope', async () => {
  mocks.action.mockRejectedValue(Error('Outcome unconfirmed'));
  const view = setup({
    instructions: [{ ...instruction, status: 'ACKNOWLEDGED' }],
  });
  await screen.findByRole('form', {
    name: 'Report transfer — payer claim only',
  });
  const f = form('Report transfer — payer claim only');
  fillTransfer(f);
  fireEvent.click(f.getByRole('checkbox'));
  fireEvent.click(
    f.getByRole('button', { name: 'Report transfer — payer claim only' }),
  );
  await screen.findByText('Outcome unconfirmed');
  expect(f.getByLabelText('Actual bank UTR')).toHaveValue('CONTROLLEDUTR123');
  expect(
    f.getByRole('button', { name: 'Report transfer — payer claim only' }),
  ).toBeDisabled();
  mocks.viewer = 'account-b:another@example.test';
  mocks.business = seller;
  mocks.read.mockResolvedValue([]);
  view.rerender(view.tree());
  await screen.findByText(/No direct-bank instructions recorded/);
  expect(screen.queryByDisplayValue('CONTROLLEDUTR123')).toBeNull();
  expect(screen.queryByText('Outcome unconfirmed')).toBeNull();
});
it('attaches a receipt only after successful transfer, retries the same intent and requires reconfirmed claim', async () => {
  mocks.intent.mockResolvedValue({
    storagePath: `payments/${id}/actor/file.pdf`,
    signedUploadUrl: 'private-memory',
    mimeType: 'application/pdf',
    sizeBytes: 7,
  });
  mocks.upload
    .mockRejectedValueOnce(Error('Receipt transfer interrupted'))
    .mockResolvedValue(undefined);
  setup({ instructions: [{ ...instruction, status: 'ACKNOWLEDGED' }] });
  await screen.findByRole('form', {
    name: 'Report transfer — payer claim only',
  });
  const f = form('Report transfer — payer claim only');
  fillTransfer(f);
  fireEvent.change(f.getByLabelText(/Optional private transfer receipt/), {
    target: {
      files: [
        new File(['fixture'], 'receipt.pdf', { type: 'application/pdf' }),
      ],
    },
  });
  expect(
    f.getByRole('button', { name: 'Report transfer — payer claim only' }),
  ).toBeDisabled();
  fireEvent.click(f.getByRole('button', { name: 'Upload optional receipt' }));
  await f.findByText('Receipt transfer interrupted');
  expect(mocks.action).not.toHaveBeenCalled();
  fireEvent.click(f.getByRole('button', { name: 'Retry same receipt upload' }));
  await f.findByText(/Receipt uploaded privately/);
  expect(mocks.intent).toHaveBeenCalledTimes(1);
  fireEvent.click(f.getByRole('checkbox'));
  fireEvent.click(
    f.getByRole('button', { name: 'Report transfer — payer claim only' }),
  );
  await waitFor(() =>
    expect(mocks.action).toHaveBeenCalledWith(
      expect.anything(),
      expect.anything(),
      'claim',
      expect.objectContaining({
        receiptPath: `payments/${id}/actor/file.pdf`,
        receiptMime: 'application/pdf',
        receiptSizeBytes: 7,
      }),
    ),
  );
});
it('keeps beneficiary owner-only, masks stored digits and pins replacement revision with explicit readback', async () => {
  const view = setup({ beneficiary: true });
  await screen.findByText(/account ending 9012/);
  expect(screen.queryByDisplayValue('123456789012')).toBeNull();
  fireEvent.click(
    screen.getByRole('button', { name: 'Replace bank beneficiary' }),
  );
  const f = form('Save business bank beneficiary');
  fireEvent.change(f.getByLabelText('Bank account number'), {
    target: { value: '123456789099' },
  });
  fireEvent.click(f.getByRole('checkbox'));
  fireEvent.click(
    f.getByRole('button', { name: 'Save and read back bank beneficiary' }),
  );
  await waitFor(() =>
    expect(mocks.save).toHaveBeenCalledWith(
      buyer,
      {
        accountHolder: 'Controlled beneficiary holder',
        accountNumber: '123456789099',
        ifsc: 'TEST0123456',
      },
      3,
      expect.any(Function),
    ),
  );
  mocks.owner = false;
  view.rerender(view.tree());
  expect(screen.getByText(/Only this business owner/)).toBeVisible();
  expect(screen.queryByDisplayValue('123456789099')).toBeNull();
});
it('does not release on a payer claim or label a failed server check as confirmed', async () => {
  mocks.release.mockRejectedValue(Error('PAYMENT_NOT_CONFIRMED'));
  setup({
    instructions: [
      {
        ...instruction,
        status: 'PAYER_CLAIMED',
        claimedUtr: 'CONTROLLEDUTR123',
        claimedAmountMinor: '100001',
      },
    ],
  });
  await screen.findByText(/Payer reported transfer/);
  const button = screen.getByRole('button', {
    name: 'Check confirmed-credit order release',
  });
  expect(button).toBeDisabled();
  fireEvent.click(screen.getByLabelText(/I reviewed this order/));
  fireEvent.click(button);
  await screen.findByText(/PAYMENT_NOT_CONFIRMED/);
  expect(mocks.finish).not.toHaveBeenCalled();
  expect(mocks.onSaved).not.toHaveBeenCalled();
  expect(button).toBeDisabled();
});
it('clears the original checkout attempt only after successful server release and refreshes the order', async () => {
  setup({
    instructions: [
      {
        ...instruction,
        status: 'PAYEE_CONFIRMED',
        confirmedAmountMinor: '100001',
      },
    ],
  });
  await screen.findByText(/Payee confirmed bank credit/);
  fireEvent.click(screen.getByLabelText(/I reviewed this order/));
  fireEvent.click(
    screen.getByRole('button', {
      name: 'Check confirmed-credit order release',
    }),
  );
  await waitFor(() => expect(mocks.onSaved).toHaveBeenCalledTimes(1));
  expect(mocks.release).toHaveBeenCalledWith(
    buyer,
    orderId,
    expect.any(Function),
  );
  expect(mocks.finish).toHaveBeenCalledWith(orderId);
});

it('keeps each Seller goods instruction and carrier freight separate in a multi-seller order', async () => {
  const sellerB = '20000000-0000-4000-8000-000000000006',
    cargoB = '20000000-0000-4000-8000-000000000007';
  const nextOrder = {
    ...order,
    consignments: [
      ...order.consignments,
      {
        ...order.consignments[0],
        consignmentId: cargoB,
        supplierId: sellerB,
        supplierName: 'Second Seller',
      },
    ],
  };
  setup({
    order: nextOrder,
    instructions: [
      instruction,
      {
        ...instruction,
        id: '20000000-0000-4000-8000-000000000008',
        purpose: 'FREIGHT',
        paymentReference: 'VT-CARRIER',
        payeeBusinessId: '20000000-0000-4000-8000-000000000009',
        amountMinor: '25000',
      },
      {
        ...instruction,
        id: cargoB,
        consignmentId: cargoB,
        payeeBusinessId: sellerB,
        paymentReference: 'VT-SECOND',
      },
    ],
  });
  await screen.findByRole('article', { name: 'GOODS instruction VT-SECOND' });
  const first = within(
    screen.getByRole('region', { name: 'Bank records for Controlled Seller' }),
  );
  const second = within(
    screen.getByRole('region', { name: 'Bank records for Second Seller' }),
  );
  expect(
    first.getByRole('article', { name: 'FREIGHT instruction VT-CARRIER' }),
  ).toBeVisible();
  expect(
    second.queryByRole('article', { name: 'GOODS instruction VT-CONTROLLED' }),
  ).toBeNull();
  expect(mocks.read).toHaveBeenCalledWith(
    expect.objectContaining({
      businessId: buyer,
      consignmentId: cargoB,
      sellerBusinessId: sellerB,
    }),
  );
});
it('makes members read-only and never offers a mutation for voided historical beneficiary details', async () => {
  mocks.owner = false;
  setup({ instructions: [{ ...instruction, status: 'VOIDED' }] });
  await screen.findByText(/Only a participating business owner/);
  expect(mocks.read).not.toHaveBeenCalled();
  expect(screen.queryByRole('form')).toBeNull();
  expect(screen.queryByRole('button', { name: /Get current/ })).toBeNull();
  expect(
    screen.queryByRole('button', {
      name: 'Check confirmed-credit order release',
    }),
  ).toBeNull();
});
it('pins a draft to its original beneficiary revision and requires explicit reload after background replacement', async () => {
  const view = setup({ beneficiary: true });
  await screen.findByText(/account ending 9012/);
  fireEvent.click(
    screen.getByRole('button', { name: 'Replace bank beneficiary' }),
  );
  const f = form('Save business bank beneficiary');
  fireEvent.change(f.getByLabelText('Bank account number'), {
    target: { value: '123456789099' },
  });
  fireEvent.click(f.getByRole('checkbox'));
  act(() =>
    view.client.setQueryData(
      ['vendor', 'bank-beneficiary', mocks.viewer, buyer],
      {
        businessId: buyer,
        version: 4,
        accountHolder: 'Changed beneficiary',
        accountNumber: '999999999999',
        ifsc: 'TEST0123456',
        updatedAt: new Date().toISOString(),
      },
    ),
  );
  fireEvent.click(
    f.getByRole('button', { name: 'Save and read back bank beneficiary' }),
  );
  expect(mocks.save).not.toHaveBeenCalled();
  expect(f.getByLabelText('Bank account number')).toHaveValue('123456789099');
});

it('requires exact freight approval before instructions, then reloads accepted prices without simulating payment', async () => {
  const price = {
    orderId,
    status: 'PLACED',
    orderVersion: 2,
    totalMinor: '100001',
    goodsSubtotalMinor: '75001',
    freightTotalMinor: '25000',
    missingFreightConsignmentIds: [],
    freightByConsignment: [
      {
        consignmentId: cargo,
        estimateId: id,
        state: 'ESTIMATED' as const,
        amountMinor: '25000',
      },
    ],
  };
  setup({ instructions: [], price });
  await screen.findByText(/Order version 2/);
  await screen.findByRole('button', {
    name: 'Accept freight for direct-bank records',
  });
  await waitFor(() =>
    expect(
      screen.queryByRole('button', {
        name: 'Get current goods bank instruction',
      }),
    ).toBeNull(),
  );
  expect(
    screen.getByRole('button', {
      name: 'Accept freight for direct-bank records',
    }),
  ).toBeDisabled();
  fireEvent.click(screen.getByLabelText(/I approve this exact order version/));
  mocks.acceptPrice.mockImplementation(async () => {
    mocks.price.mockResolvedValue({
      ...price,
      orderVersion: 3,
      freightByConsignment: [
        { ...price.freightByConsignment[0], state: 'ACCEPTED' },
      ],
    });
  });
  fireEvent.click(
    screen.getByRole('button', {
      name: 'Accept freight for direct-bank records',
    }),
  );
  await screen.findByRole('button', {
    name: 'Get current goods bank instruction',
  });
  expect(mocks.acceptPrice).toHaveBeenCalledWith(
    buyer,
    price,
    expect.any(Function),
  );
  expect(mocks.onSaved).toHaveBeenCalledOnce();
});
it('offers only bound-carrier freight instructions after bank release and leaves goods immutable', async () => {
  const changingOrder = { ...order };
  const view = setup({
    order: changingOrder,
    instructions: [
      {
        ...instruction,
        status: 'PAYEE_CONFIRMED',
        confirmedAmountMinor: '100001',
      },
    ],
  });
  await screen.findByRole('button', {
    name: 'Get current goods bank instruction',
  });
  changingOrder.status = 'confirmed';
  view.rerender(view.tree());
  await screen.findByRole('button', {
    name: 'Get current freight bank instruction',
  });
  expect(screen.queryByRole('option', { name: /This Seller/ })).toBeNull();
  fireEvent.click(
    screen.getByLabelText(/Request the server’s current instruction/),
  );
  fireEvent.click(
    screen.getByRole('button', {
      name: 'Get current freight bank instruction',
    }),
  );
  await waitFor(() =>
    expect(mocks.issue).toHaveBeenCalledWith(
      expect.objectContaining({ businessId: buyer }),
      'FREIGHT',
    ),
  );
});
