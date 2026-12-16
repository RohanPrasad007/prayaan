import {
  render,
  screen,
  fireEvent,
  cleanup,
  waitFor,
} from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, afterEach, it, expect, vi } from 'vitest';
import {
  FleetBankBeneficiary,
  FreightBankInstructions,
} from './FreightBankPayments';
import { httpClient } from '@/api/client/httpClient';
import { bankWriter, formatMinor, toMinor } from './bankPayment';

it('formats large paise amounts without losing precision', () => {
  expect(formatMinor('9007199254740993')).toBe('9,00,71,99,25,47,409.93');
});
const scope = vi.hoisted(() => ({
  user: 'owner',
  business: 'fleet',
  role: 'OWNER',
}));
vi.mock('@/context/AuthContext', () => ({
  useAuth: () => ({ session: { userId: scope.user } }),
}));
vi.mock('@/api/repositories/apiOwner.repository', () => ({
  apiOwnerRepository: { getActiveBusinessId: () => scope.business },
}));
const consignment = '550e8400-e29b-41d4-a716-446655440001';
const instruction = {
  id: 'instruction',
  purpose: 'FREIGHT',
  status: 'PAYER_CLAIMED',
  amountMinor: '123450',
  currency: 'INR',
  payerBusinessId: 'buyer',
  payeeBusinessId: 'fleet',
  orderVersion: 3,
  freightEstimateId: 'quote-2',
  paymentReference: 'BANK-1',
  claimedUtr: 'UTR12345678',
  confirmedAmountMinor: null,
  beneficiary: {
    version: 2,
    accountHolder: 'Carrier Transport',
    accountLast4: '1234',
    ifsc: 'SBIN0001234',
  },
};
function requests(path: string) {
  if (path === '/api/v1/me')
    return {
      userId: scope.user,
      businesses: [{ id: scope.business, role: scope.role }],
    };
  if (path.endsWith('/bank-beneficiary'))
    return {
      businessId: 'fleet',
      version: 2,
      accountHolder: 'Carrier Transport',
      accountNumber: '0000001234',
      ifsc: 'SBIN0001234',
    };
  if (path.endsWith('/events'))
    return [
      {
        id: 'event',
        kind: 'PAYER_CLAIMED',
        created_at: '2026-12-07T00:00:00Z',
      },
    ];
  return [instruction];
}
function mount(ui: React.ReactNode) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, refetchOnWindowFocus: false } },
  });
  const wrap = (node: React.ReactNode) => (
    <QueryClientProvider client={client}>{node}</QueryClientProvider>
  );
  return { ...render(wrap(ui)), wrap };
}
beforeEach(() => {
  scope.user = 'owner';
  scope.business = 'fleet';
  scope.role = 'OWNER';
  vi.spyOn(httpClient, 'get').mockImplementation(
    async (path) => requests(path) as never,
  );
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
async function fillCredit() {
  fireEvent.change(await screen.findByLabelText('Credited UTR'), {
    target: { value: 'UTR12345678' },
  });
  fireEvent.change(screen.getByLabelText('Credited amount (₹)'), {
    target: { value: '1234.50' },
  });
  fireEvent.change(screen.getByLabelText('Credit date and time'), {
    target: { value: '2026-12-01T12:00' },
  });
  fireEvent.change(screen.getByLabelText('Bank check or exception note'), {
    target: { value: 'Matched exact credit in our bank statement' },
  });
}
it('requires independent statement attestation and submits exact matching credit after fresh instruction/owner checks', async () => {
  const post = vi
    .spyOn(httpClient, 'post')
    .mockResolvedValue({ id: 'instruction', status: 'PAYEE_CONFIRMED' });
  mount(<FreightBankInstructions consignmentId={consignment} />);
  await fillCredit();
  expect(
    screen.getByText(/Payer reported transfer — bank credit not confirmed/),
  ).toBeInTheDocument();
  fireEvent.click(
    screen.getByRole('button', { name: 'Confirm matching bank credit' }),
  );
  expect(
    await screen.findByText('Check your own bank statement before confirming.'),
  ).toBeInTheDocument();
  expect(post).not.toHaveBeenCalled();
  fireEvent.click(
    screen.getByLabelText('I checked this credit in our own bank statement'),
  );
  fireEvent.click(
    screen.getByRole('button', { name: 'Confirm matching bank credit' }),
  );
  await waitFor(() =>
    expect(post).toHaveBeenCalledWith(
      '/api/v1/bank-instructions/instruction/confirm-credit',
      expect.objectContaining({
        utr: 'UTR12345678',
        creditedAmountMinor: '123450',
        statementChecked: true,
      }),
      { idempotencyKey: expect.any(String) },
    ),
  );
});
it('blocks confirmation when quote or beneficiary revision changes before submission', async () => {
  const post = vi.spyOn(httpClient, 'post');
  mount(<FreightBankInstructions consignmentId={consignment} />);
  await fillCredit();
  fireEvent.click(
    screen.getByLabelText('I checked this credit in our own bank statement'),
  );
  vi.mocked(httpClient.get).mockImplementation(async (path) =>
    path.endsWith('/bank-instructions')
      ? [
          {
            ...instruction,
            beneficiary: { ...instruction.beneficiary, version: 3 },
            freightEstimateId: 'quote-3',
          },
        ]
      : (requests(path) as never),
  );
  fireEvent.click(
    screen.getByRole('button', { name: 'Confirm matching bank credit' }),
  );
  expect(
    await screen.findByText(/Payment instruction changed/),
  ).toBeInTheDocument();
  expect(post).not.toHaveBeenCalled();
});
it('members cannot view beneficiary details or confirm credit', async () => {
  scope.role = 'MEMBER';
  const post = vi.spyOn(httpClient, 'post'),
    put = vi.spyOn(httpClient, 'put');
  mount(
    <>
      <FleetBankBeneficiary />
      <FreightBankInstructions consignmentId={consignment} />
    </>,
  );
  expect(
    await screen.findByText(/Only the business owner can view or change/),
  ).toBeInTheDocument();
  expect(
    await screen.findByText(/Only the carrier owner can confirm/),
  ).toBeInTheDocument();
  expect(screen.queryByLabelText('Account number')).not.toBeInTheDocument();
  expect(
    screen.queryByRole('button', { name: 'Confirm matching bank credit' }),
  ).not.toBeInTheDocument();
  expect(post).not.toHaveBeenCalled();
  expect(put).not.toHaveBeenCalled();
});
it('saves a new beneficiary without persisting the full account in UI feedback', async () => {
  const put = vi
    .spyOn(httpClient, 'put')
    .mockResolvedValue({ businessId: 'fleet', version: 3 });
  mount(<FleetBankBeneficiary />);
  fireEvent.change(await screen.findByLabelText('Account holder'), {
    target: { value: 'Carrier Transport' },
  });
  fireEvent.change(screen.getByLabelText('Account number'), {
    target: { value: '0000005678' },
  });
  fireEvent.change(screen.getByLabelText('IFSC'), {
    target: { value: 'sbin0001234' },
  });
  fireEvent.click(
    screen.getByRole('button', { name: 'Save carrier beneficiary' }),
  );
  expect(
    await screen.findByText(/Beneficiary version 3 saved/),
  ).toBeInTheDocument();
  expect(put).toHaveBeenCalledWith(
    '/api/v1/businesses/fleet/bank-beneficiary',
    {
      accountHolder: 'Carrier Transport',
      accountNumber: '0000005678',
      ifsc: 'SBIN0001234',
    },
    { idempotencyKey: expect.any(String) },
  );
  expect(screen.getByLabelText('Account number')).toHaveValue('');
});
it('keeps an exact request idempotency key after a lost response and changes it for an edited request', async () => {
  const post = vi
    .spyOn(httpClient, 'post')
    .mockRejectedValueOnce(new TypeError('Lost response'))
    .mockResolvedValue({ id: 'instruction', status: 'PAYEE_CONFIRMED' });
  const write = bankWriter();
  await expect(write('post', '/credit', { utr: 'UTR1' })).rejects.toThrow(
    'Lost response',
  );
  await write('post', '/credit', { utr: 'UTR1' });
  await write('post', '/credit', { utr: 'UTR2' });
  expect(post.mock.calls[0]![2]!.idempotencyKey).toBe(
    post.mock.calls[1]![2]!.idempotencyKey,
  );
  expect(post.mock.calls[2]![2]!.idempotencyKey).not.toBe(
    post.mock.calls[0]![2]!.idempotencyKey,
  );
});
it('shows disputed/reversed states without a paid indication and exposes event history', async () => {
  vi.mocked(httpClient.get).mockImplementation(async (path) =>
    path.endsWith('/bank-instructions')
      ? [{ ...instruction, status: 'REVERSED' }]
      : (requests(path) as never),
  );
  mount(<FreightBankInstructions consignmentId={consignment} />);
  expect(
    await screen.findByText('Payee reported reversed credit'),
  ).toBeInTheDocument();
  expect(
    screen.queryByRole('button', { name: 'Confirm matching bank credit' }),
  ).not.toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'View payment history' }));
  expect(await screen.findByText(/PAYER CLAIMED ·/)).toBeInTheDocument();
});
it('sends explicit dispute/reversal notes and does not confirm bank credit from them', async () => {
  vi.mocked(httpClient.get).mockImplementation(async (path) =>
    path.endsWith('/bank-instructions')
      ? [
          {
            ...instruction,
            status: 'PAYEE_CONFIRMED',
            confirmedAmountMinor: '123450',
          },
        ]
      : (requests(path) as never),
  );
  const post = vi
    .spyOn(httpClient, 'post')
    .mockResolvedValue({ id: 'instruction', status: 'REVERSED' });
  mount(<FreightBankInstructions consignmentId={consignment} />);
  fireEvent.change(
    await screen.findByLabelText('Bank check or exception note'),
    { target: { value: 'Bank statement shows reversal of the credit' } },
  );
  fireEvent.click(
    screen.getByRole('button', { name: 'Record bank credit reversal' }),
  );
  await waitFor(() =>
    expect(post).toHaveBeenCalledWith(
      '/api/v1/bank-instructions/instruction/record-reversal',
      { note: 'Bank statement shows reversal of the credit' },
      { idempotencyKey: expect.any(String) },
    ),
  );
});
it('converts rupees exactly and rejects fractional paise', () => {
  expect(toMinor('1234.50')).toBe('123450');
  expect(toMinor('0.01')).toBe('1');
  expect(() => toMinor('1.001')).toThrow('two decimal');
});

it('retries a lost confirmation response with the same key and prevents concurrent duplicate clicks', async () => {
  const post = vi
    .spyOn(httpClient, 'post')
    .mockRejectedValueOnce(new TypeError('Lost response'))
    .mockResolvedValue({ id: 'instruction', status: 'PAYEE_CONFIRMED' });
  mount(<FreightBankInstructions consignmentId={consignment} />);
  await fillCredit();
  fireEvent.click(
    screen.getByLabelText('I checked this credit in our own bank statement'),
  );
  fireEvent.click(
    screen.getByRole('button', { name: 'Confirm matching bank credit' }),
  );
  fireEvent.click(
    screen.getByRole('button', { name: 'Confirm matching bank credit' }),
  );
  expect(await screen.findByText('Lost response')).toBeInTheDocument();
  expect(post).toHaveBeenCalledTimes(1);
  fireEvent.click(
    screen.getByRole('button', { name: 'Confirm matching bank credit' }),
  );
  await waitFor(() => expect(post).toHaveBeenCalledTimes(2));
  expect(post.mock.calls[0]![2]!.idempotencyKey).toBe(
    post.mock.calls[1]![2]!.idempotencyKey,
  );
});

it('keeps beneficiary drafts after a failed save and never reports the write confirmed', async () => {
  vi.mocked(httpClient.get).mockImplementation(async (path) => {
    if (path.endsWith('/bank-beneficiary'))
      throw Object.assign(new Error('Missing'), {
        code: 'BANK_BENEFICIARY_MISSING',
      });
    return requests(path) as never;
  });
  const put = vi
    .spyOn(httpClient, 'put')
    .mockRejectedValue(new TypeError('Lost response'));
  mount(<FleetBankBeneficiary />);
  fireEvent.change(await screen.findByLabelText('Account holder'), {
    target: { value: 'New Carrier' },
  });
  fireEvent.change(screen.getByLabelText('Account number'), {
    target: { value: '0000005678' },
  });
  fireEvent.change(screen.getByLabelText('IFSC'), {
    target: { value: 'SBIN0001234' },
  });
  fireEvent.click(
    screen.getByRole('button', { name: 'Save carrier beneficiary' }),
  );
  expect(await screen.findByText('Lost response')).toBeInTheDocument();
  expect(put).toHaveBeenCalledTimes(1);
  expect(screen.getByLabelText('Account holder')).toHaveValue('New Carrier');
  expect(screen.getByLabelText('Account number')).toHaveValue('0000005678');
  expect(
    screen.queryByText(/Beneficiary version .* saved/),
  ).not.toBeInTheDocument();
});
it('masks saved accounts and clears drafts when the selected Fleet business changes', async () => {
  const view = mount(<FleetBankBeneficiary />);
  const holder = await screen.findByLabelText('Account holder');
  expect(screen.getByText('•••• 1234')).toBeInTheDocument();
  expect(screen.queryByText('0000001234')).not.toBeInTheDocument();
  fireEvent.change(holder, { target: { value: 'Unsaved Fleet one draft' } });
  scope.business = 'fleet-two';
  vi.mocked(httpClient.get).mockImplementation(async (path) =>
    path.endsWith('/bank-beneficiary')
      ? ({
          businessId: scope.business,
          version: 1,
          accountHolder: 'Fleet Two',
          accountNumber: '1234567890',
          ifsc: 'SBIN0001234',
        } as never)
      : (requests(path) as never),
  );
  view.rerender(view.wrap(<FleetBankBeneficiary />));
  expect(await screen.findByText('Fleet Two')).toBeInTheDocument();
  expect(screen.getByLabelText('Account holder')).toHaveValue('');
  expect(screen.queryByText('Carrier Transport')).not.toBeInTheDocument();
  expect(screen.queryByText('•••• 1234')).not.toBeInTheDocument();
});
