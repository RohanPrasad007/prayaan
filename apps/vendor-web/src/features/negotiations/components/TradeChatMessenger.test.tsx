import { beforeEach, expect, it, vi } from 'vitest';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { NegotiationThread } from '@/types/negotiation';
import { TradeChatMessenger } from './TradeChatMessenger';
vi.mock('@/features/checkout/components/negotiated-order-checkout', () => ({
  NegotiatedOrderCheckout: ({
    agreementId,
    open,
  }: {
    agreementId: string;
    open: boolean;
  }) =>
    open ? (
      <output aria-label="Accepted agreement delivery gate">
        {agreementId}
      </output>
    ) : null,
}));

const businessId = '550e8400-e29b-41d4-a716-446655440001';
const sellerId = '550e8400-e29b-41d4-a716-446655440002';
const mocks = vi.hoisted(() => ({
  activeBusinessId: '550e8400-e29b-41d4-a716-446655440001',
  search: '',
  getNegotiations: vi.fn(),
  sendChatMessage: vi.fn(),
  rejectOffer: vi.fn(),
  getNegotiationById: vi.fn(),
  getOrders: vi.fn(),
  submitOffer: vi.fn(),
  acceptOffer: vi.fn(),
  withdrawOffer: vi.fn(),
  publishOffer: vi.fn(),
  convertOfferToCart: vi.fn(),
  push: vi.fn(),
}));

vi.mock('@/features/auth/auth-context', () => ({
  useAuth: () => ({ status: 'authenticated', user: { id: 'user-1' } }),
}));
vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(mocks.search),
  useRouter: () => ({ push: mocks.push }),
}));
vi.mock('@/features/workspace/workspace-context', () => ({
  useWorkspace: () => ({
    activeWorkspace: 'BUYER',
    activeBusinessId: mocks.activeBusinessId,
  }),
}));
vi.mock('@/services', () => ({
  negotiationService: mocks,
  orderService: { getOrderSummaries: mocks.getOrders },
}));

const thread: NegotiationThread = {
  version: 1,
  termsAvailable: true,
  proposerBusinessId: sellerId,
  currentItems: [
    {
      lotId: 'lot-1',
      title: 'Wheat',
      unit: 'MT',
      unitSource: 'snapshot',
      quantity: '2',
      unitPriceMinor: '9000',
      lineTotalMinor: '18000',
    },
  ],
  id: '550e8400-e29b-41d4-a716-446655440003',
  listingId: 'lot-1',
  productTitle: 'Wheat',
  buyerId: businessId,
  buyerName: 'Buyer',
  sellerId,
  sellerName: 'Seller',
  originalListingAskingPrice: 100,
  unit: 'MT',
  status: 'open',
  offers: [],
  messages: [],
  createdAt: '2026-12-01T00:00:00Z',
  updatedAt: '2026-12-01T00:00:00Z',
};

function renderChat() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return {
    ...render(
      <QueryClientProvider client={client}>
        <TradeChatMessenger />
      </QueryClientProvider>,
    ),
    client,
  };
}
async function enabledButton(name: string | RegExp) {
  return waitFor(() => {
    const button = screen.getAllByRole('button', { name })[0];
    expect(button).toBeEnabled();
    return button;
  });
}

beforeEach(() => {
  mocks.search = '';
  mocks.activeBusinessId = businessId;
  for (const mock of Object.values(mocks)) {
    if (typeof mock !== 'string') mock.mockReset();
  }
  mocks.getNegotiations.mockResolvedValue([thread]);
  mocks.getNegotiationById.mockResolvedValue(thread);
  mocks.getOrders.mockResolvedValue([]);
  Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', {
    configurable: true,
    value: vi.fn(),
  });
  vi.stubGlobal('confirm', () => true);
});

it('hides conversations from a different selected business', async () => {
  mocks.activeBusinessId = '550e8400-e29b-41d4-a716-446655440099';
  renderChat();
  expect(
    await screen.findByText('No trade conversations yet.'),
  ).toBeInTheDocument();
  expect(
    screen.queryByRole('button', { name: /Counter/ }),
  ).not.toBeInTheDocument();
  expect(screen.queryByText('Pune Mills')).not.toBeInTheDocument();
});

it('requires the seller to publish a draft before response actions appear', async () => {
  mocks.activeBusinessId = sellerId;
  const draft = { ...thread, status: 'draft' as const };
  mocks.getNegotiations
    .mockResolvedValueOnce([draft])
    .mockResolvedValue([{ ...draft, status: 'open' }]);
  mocks.getNegotiationById.mockResolvedValue(draft);
  mocks.publishOffer.mockResolvedValue({ ...draft, status: 'open' });
  renderChat();
  expect(
    await screen.findByRole('button', { name: 'Publish offer to buyer' }),
  ).toBeInTheDocument();
  expect(
    screen.queryByRole('button', { name: 'Counter' }),
  ).not.toBeInTheDocument();
  fireEvent.click(
    await waitFor(() => {
      const button = screen.getByRole('button', {
        name: 'Publish offer to buyer',
      });
      expect(button).toBeEnabled();
      return button;
    }),
  );
  await waitFor(() =>
    expect(mocks.publishOffer).toHaveBeenCalledWith(thread.id),
  );
  expect(
    await screen.findByRole('button', { name: 'Withdraw Offer' }),
  ).toBeInTheDocument();
});

it('keeps a seller draft unpublished when the server rejects publication', async () => {
  mocks.activeBusinessId = sellerId;
  const draft = { ...thread, status: 'draft' as const };
  mocks.getNegotiations.mockResolvedValue([draft]);
  mocks.getNegotiationById.mockResolvedValue(draft);
  mocks.publishOffer.mockRejectedValue(new Error('Publication unavailable'));
  renderChat();
  fireEvent.click(
    await waitFor(() => {
      const button = screen.getByRole('button', {
        name: 'Publish offer to buyer',
      });
      expect(button).toBeEnabled();
      return button;
    }),
  );
  expect(
    await screen.findByText('Publication unavailable'),
  ).toBeInTheDocument();
  expect(
    screen.getByRole('button', { name: 'Publish offer to buyer' }),
  ).toBeInTheDocument();
});

it('shows canonical counterparty and all product names in the conversation', async () => {
  const named = {
    ...thread,
    buyerName: 'Mumbai Foods',
    sellerName: 'Pune Mills',
    products: [
      { lotId: 'lot-1', title: 'Basmati rice', unit: 'KG' },
      { lotId: 'lot-2', title: 'Mustard oil', unit: 'LITRE' },
    ],
    productTitle: 'Basmati rice',
    unit: 'KG',
    originalListingAskingPrice: 0,
  };
  mocks.getNegotiations.mockResolvedValue([named]);
  mocks.getNegotiationById.mockResolvedValue(named);
  renderChat();
  expect((await screen.findAllByText('Pune Mills')).length).toBeGreaterThan(0);
  expect(screen.getByText('Basmati rice · KG')).toBeInTheDocument();
  expect(screen.getByText('Mustard oil · LITRE')).toBeInTheDocument();
  expect(screen.getByText('+1 products')).toBeInTheDocument();
});

it('keeps counter terms editable when the connected API rejects them', async () => {
  mocks.submitOffer.mockRejectedValue(new Error('Counter terms unavailable'));
  renderChat();
  fireEvent.click(
    await waitFor(() => {
      const button = screen.getByRole('button', { name: 'Counter' });
      expect(button).toBeEnabled();
      return button;
    }),
  );
  fireEvent.click(screen.getByRole('button', { name: 'Send Counter Terms' }));
  expect(await screen.findByRole('alert', { name: '' })).toHaveTextContent(
    'Counter terms unavailable',
  );
  expect(screen.getByRole('dialog')).toBeInTheDocument();
  expect(mocks.submitOffer).toHaveBeenCalledTimes(1);
});

it('does not lock a deal locally when connected acceptance fails', async () => {
  const pending = {
    id: 'offer-1',
    threadId: thread.id,
    senderId: sellerId,
    senderName: 'Seller',
    senderRole: 'seller' as const,
    proposedPricePerUnit: 90,
    proposedQuantity: 2,
    unit: 'MT',
    paymentTerms: 'Demo',
    validUntil: '2026-12-20T00:00:00Z',
    status: 'pending' as const,
    createdAt: '2026-12-01T00:00:00Z',
  };
  const withOffer = { ...thread, offers: [pending] };
  mocks.getNegotiations.mockResolvedValue([withOffer]);
  mocks.getNegotiationById.mockResolvedValue(withOffer);
  mocks.acceptOffer.mockRejectedValue(new Error('Acceptance unavailable'));
  renderChat();
  fireEvent.click(await enabledButton(/Accept offer/));
  const dialog = await screen.findByRole('dialog');
  fireEvent.click(
    within(dialog).getByRole('button', { name: 'Accept & Lock Deal' }),
  );
  await waitFor(() => expect(mocks.acceptOffer).toHaveBeenCalledTimes(1));
  expect(await screen.findByText('Acceptance unavailable')).toBeInTheDocument();
  expect(screen.queryByText('Terms Locked')).not.toBeInTheDocument();
});

it('does not withdraw a pending offer locally when the connected API fails', async () => {
  const withOffer = {
    ...thread,
    proposerBusinessId: businessId,
    offers: [
      {
        id: 'offer-2',
        threadId: thread.id,
        senderId: businessId,
        senderName: 'Buyer',
        senderRole: 'buyer' as const,
        proposedPricePerUnit: 90,
        proposedQuantity: 2,
        unit: 'MT',
        paymentTerms: 'Demo',
        validUntil: '2026-12-20T00:00:00Z',
        status: 'pending' as const,
        createdAt: '2026-12-01T00:00:00Z',
      },
    ],
  };
  mocks.getNegotiations.mockResolvedValue([withOffer]);
  mocks.getNegotiationById.mockResolvedValue(withOffer);
  mocks.withdrawOffer.mockRejectedValue(new Error('Withdrawal unavailable'));
  renderChat();
  fireEvent.click(await enabledButton('Withdraw Offer'));
  const dialog = await screen.findByRole('dialog');
  fireEvent.click(
    within(dialog).getByRole('button', { name: 'Withdraw Offer' }),
  );
  expect(await screen.findByText('Withdrawal unavailable')).toBeInTheDocument();
  expect(screen.getAllByText(/Offer Sent/).length).toBeGreaterThan(0);
});

it('requires the real delivery gate before converting and never mutates the cart on proceed', async () => {
  const accepted = {
    ...thread,
    status: 'accepted' as const,
    acceptedTermsVersion: {
      items: thread.currentItems,
      versionId: 'accepted-version',
      version: 1,
      totalMinor: '18000',
      agreedPricePerUnit: 90,
      agreedQuantity: 2,
      totalAgreedAmount: 180,
      acceptedAt: '2026-12-01T00:00:00Z',
      offerId: thread.id,
    },
  };
  mocks.getNegotiations.mockResolvedValue([accepted]);
  mocks.getNegotiationById.mockResolvedValue(accepted);
  mocks.convertOfferToCart.mockRejectedValue(
    new Error('Conversion unavailable'),
  );
  renderChat();
  fireEvent.click(await enabledButton(/Create order/));
  expect(
    await screen.findByLabelText('Accepted agreement delivery gate'),
  ).toHaveTextContent(thread.id);
  expect(mocks.convertOfferToCart).not.toHaveBeenCalled();
  expect(mocks.push).not.toHaveBeenCalled();
});

it("opens the accepted offer's own gate confirmation instead of the legacy cart checkout", async () => {
  const accepted = {
    ...thread,
    status: 'accepted' as const,
    acceptedTermsVersion: {
      items: thread.currentItems,
      versionId: 'accepted-version',
      version: 1,
      totalMinor: '18000',
      agreedPricePerUnit: 90,
      agreedQuantity: 2,
      totalAgreedAmount: 180,
      acceptedAt: '2026-12-01T00:00:00Z',
      offerId: thread.id,
    },
  };
  mocks.getNegotiations.mockResolvedValue([accepted]);
  mocks.getNegotiationById.mockResolvedValue(accepted);
  mocks.convertOfferToCart.mockResolvedValue(undefined);
  renderChat();
  fireEvent.click(await enabledButton(/Create order/));
  expect(
    await screen.findByLabelText('Accepted agreement delivery gate'),
  ).toHaveTextContent(thread.id);
  expect(mocks.push).not.toHaveBeenCalled();
  expect(mocks.convertOfferToCart).not.toHaveBeenCalled();
});

it('opens an existing unpaid order instead of adding its agreement to checkout again', async () => {
  const converted = {
    ...thread,
    status: 'accepted' as const,
    orderId: 'existing-order',
    acceptedTermsVersion: {
      items: thread.currentItems,
      versionId: 'accepted-version',
      version: 1,
      totalMinor: '18000',
      agreedPricePerUnit: 90,
      agreedQuantity: 2,
      totalAgreedAmount: 180,
      acceptedAt: '2026-12-01T00:00:00Z',
      offerId: thread.id,
    },
  };
  mocks.getNegotiations.mockResolvedValue([converted]);
  mocks.getNegotiationById.mockResolvedValue(converted);
  renderChat();
  fireEvent.click(
    (await screen.findAllByRole('button', { name: /View existing order/ }))[0],
  );
  expect(mocks.push).toHaveBeenCalledWith('/orders/existing-order');
  expect(mocks.convertOfferToCart).not.toHaveBeenCalled();
});
vi.mock('@/features/catalogue/components/trade-mandi-reference', () => ({
  TradeMandiReference: () => null,
}));

it('edits the second mixed-unit product while preserving the entire pinned counteroffer', async () => {
  const multi = {
    ...thread,
    currentItems: [
      ...thread.currentItems!,
      {
        lotId: 'lot-2',
        title: 'Oil',
        unit: 'LITRE',
        unitSource: 'snapshot' as const,
        quantity: '3',
        unitPriceMinor: '200',
        lineTotalMinor: '600',
      },
    ],
  };
  mocks.getNegotiations.mockResolvedValue([multi]);
  mocks.getNegotiationById.mockResolvedValue(multi);
  mocks.submitOffer.mockResolvedValue({
    ...multi,
    version: 2,
    status: 'countered',
    proposerBusinessId: businessId,
  });
  renderChat();
  fireEvent.click(await enabledButton('Counter'));
  fireEvent.change(screen.getByLabelText('Unit price · Oil (₹/LITRE)'), {
    target: { value: '2.25' },
  });
  fireEvent.change(screen.getByLabelText('Quantity · Oil (LITRE)'), {
    target: { value: '4' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Send Counter Terms' }));
  await waitFor(() => expect(mocks.submitOffer).toHaveBeenCalledOnce());
  expect(mocks.submitOffer).toHaveBeenCalledWith(
    thread.id,
    expect.objectContaining({
      expectedVersion: 1,
      items: [
        expect.objectContaining({
          lotId: 'lot-1',
          unitPriceMinor: '9000',
          quantity: '2',
        }),
        expect.objectContaining({
          lotId: 'lot-2',
          unit: 'LITRE',
          unitPriceMinor: '225',
          quantity: '4',
          lineTotalMinor: '900',
        }),
      ],
    }),
    businessId,
  );
});
it('retains an unsaved counter draft and blocks it when a background revision changes', async () => {
  const view = renderChat();
  fireEvent.click(await enabledButton('Counter'));
  const input = screen.getByLabelText('Unit price · Wheat (₹/MT)');
  fireEvent.change(input, { target: { value: '77.45' } });
  await act(async () => {
    view.client.setQueryData(
      ['vendor', 'offer-detail', 'user-1', businessId, thread.id],
      { ...thread, version: 2 },
    );
  });
  expect(
    await screen.findByText(/Offer changed while editing/),
  ).toBeInTheDocument();
  expect(input).toHaveValue('77.45');
  expect(
    screen.getByRole('button', { name: 'Send Counter Terms' }),
  ).toBeDisabled();
  expect(mocks.submitOffer).not.toHaveBeenCalled();
});
it('shows failed or cancelled simulated receipts without claiming escrow protection or settlement', async () => {
  const accepted = {
    ...thread,
    status: 'accepted' as const,
    orderId: 'existing-order',
    orderStatus: 'CANCELLED',
    paymentStatus: 'ORDER_CANCELLED',
    advancePaymentRecord: {
      id: 'receipt',
      status: 'FAILED_DEMO',
      amountMinor: '3600',
      simulated: true,
      reference: 'SIMULATED',
    },
  };
  mocks.getNegotiations.mockResolvedValue([accepted]);
  mocks.getNegotiationById.mockResolvedValue(accepted);
  renderChat();
  await screen.findByText('Terms Locked');
  fireEvent.click(screen.getByRole('button', { name: 'Trade details' }));
  fireEvent.click(screen.getByText('Payment record and technical details'));
  expect(
    await screen.findByText(/Simulated payment receipt/),
  ).toHaveTextContent('FAILED_DEMO');
  expect(
    within(screen.getByRole('dialog')).getByText(/Payment state:/),
  ).toHaveTextContent('ORDER_CANCELLED');
  expect(
    screen.queryByText(/Escrow Confirmed|Trust Account|Escrow Guarantee/),
  ).not.toBeInTheDocument();
});

it('preserves unsent message drafts per conversation and on normal revalidation, then clears them on a business boundary', async () => {
  const second = {
    ...thread,
    id: '550e8400-e29b-41d4-a716-446655440004',
    sellerName: 'Second Seller',
    productTitle: 'Barley',
  };
  mocks.getNegotiations.mockResolvedValue([thread, second]);
  mocks.getNegotiationById.mockImplementation(async (id: string) =>
    id === thread.id ? thread : second,
  );
  const view = renderChat();
  await screen.findByRole('button', { name: /Second Seller/ });
  fireEvent.change(screen.getByLabelText('Message', { exact: true }), {
    target: { value: 'Unsent wheat terms' },
  });
  fireEvent.click(screen.getByRole('button', { name: /Second Seller/ }));
  await waitFor(() =>
    expect(screen.getByLabelText('Message', { exact: true })).toHaveValue(''),
  );
  fireEvent.change(screen.getByLabelText('Message', { exact: true }), {
    target: { value: 'Unsent barley terms' },
  });
  fireEvent.click(
    within(screen.getByRole('region', { name: 'Conversation list' })).getByRole(
      'button',
      { name: /Wheat/ },
    ),
  );
  expect(screen.getByLabelText('Message', { exact: true })).toHaveValue(
    'Unsent wheat terms',
  );
  fireEvent.click(screen.getByRole('button', { name: 'Refresh conversation' }));
  await waitFor(() =>
    expect(
      screen.getByRole('button', { name: 'Refresh conversation' }),
    ).toBeEnabled(),
  );
  expect(screen.getByLabelText('Message', { exact: true })).toHaveValue(
    'Unsent wheat terms',
  );
  mocks.activeBusinessId = sellerId;
  view.rerender(
    <QueryClientProvider client={view.client}>
      <TradeChatMessenger />
    </QueryClientProvider>,
  );
  await waitFor(() =>
    expect(screen.getByLabelText('Message', { exact: true })).toHaveValue(''),
  );
});

it('new replies do not yank older history and the composer/actions remain outside the scrolling log', async () => {
  const initial = {
    ...thread,
    messages: [
      {
        id: 'message-one',
        threadId: thread.id,
        senderId: sellerId,
        senderRole: 'seller' as const,
        senderName: 'Seller',
        text: 'Earlier counterparty message',
        createdAt: '2026-12-11T10:00:00Z',
      },
    ],
  };
  mocks.getNegotiations.mockResolvedValue([initial]);
  mocks.getNegotiationById.mockResolvedValue(initial);
  const view = renderChat();
  await screen.findByText('Earlier counterparty message');
  const log = screen.getByRole('log', { name: 'Trade messages' });
  Object.defineProperty(log, 'scrollHeight', {
    configurable: true,
    value: 1000,
  });
  Object.defineProperty(log, 'clientHeight', {
    configurable: true,
    value: 300,
  });
  log.scrollTop = 100;
  fireEvent.scroll(log);
  const updated = {
    ...initial,
    messages: [
      ...initial.messages,
      {
        id: 'message-two',
        threadId: thread.id,
        senderId: businessId,
        senderRole: 'buyer' as const,
        senderName: 'Buyer',
        text: 'Latest buyer reply',
        createdAt: '2026-12-11T10:05:00Z',
      },
    ],
  };
  act(() =>
    view.client.setQueryData(
      ['vendor', 'offer-detail', 'user-1', businessId, thread.id],
      updated,
    ),
  );
  await screen.findByText('Latest buyer reply');
  expect(log.scrollTop).toBe(100);
  expect(
    within(log).queryByRole('form', { name: 'Message composer' }),
  ).toBeNull();
  expect(
    within(log).queryByRole('group', { name: 'Current trade actions' }),
  ).toBeNull();
  expect(
    screen.getByText('Latest buyer reply').closest('article'),
  ).toHaveAttribute('data-sender', 'own');
  expect(
    screen.getByText('Earlier counterparty message').closest('article'),
  ).toHaveAttribute('data-sender', 'counterparty');
  fireEvent.click(
    screen.getByRole('button', { name: 'New messages · Jump to latest' }),
  );
  expect(log.scrollTop).toBe(1000);
  expect(
    screen.queryByRole('button', { name: 'New messages · Jump to latest' }),
  ).toBeNull();
});

it('sends a message once and clears only the confirmed conversation draft', async () => {
  const updated = {
    ...thread,
    messages: [
      {
        id: 'sent',
        threadId: thread.id,
        senderId: businessId,
        senderRole: 'buyer' as const,
        senderName: 'Buyer',
        text: 'Confirm loading gate',
        createdAt: '2026-12-11T10:00:00Z',
      },
    ],
  };
  mocks.sendChatMessage.mockResolvedValue(updated);
  renderChat();
  await enabledButton('Counter');
  fireEvent.change(screen.getByLabelText('Message', { exact: true }), {
    target: { value: 'Confirm loading gate' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Send message' }));
  await screen.findByText('Confirm loading gate');
  expect(screen.getByLabelText('Message', { exact: true })).toHaveValue('');
  expect(mocks.sendChatMessage).toHaveBeenCalledOnce();
});

for (const status of ['rejected', 'withdrawn', 'expired', 'unknown'] as const) {
  it(`keeps ${status} history readable while preventing messages the server cannot accept`, async () => {
    const closed = { ...thread, status };
    mocks.getNegotiations.mockResolvedValue([closed]);
    mocks.getNegotiationById.mockResolvedValue(closed);
    renderChat();
    await screen.findByText(/this state does not accept new messages/);
    expect(screen.getByLabelText('Message', { exact: true })).toHaveAttribute(
      'readonly',
    );
    expect(screen.getByRole('button', { name: 'Send message' })).toBeDisabled();
    expect(mocks.sendChatMessage).not.toHaveBeenCalled();
  });
}

it('opens the requested authorized conversation instead of the first row', async () => {
  const second = {
    ...thread,
    id: '550e8400-e29b-41d4-a716-446655440004',
    productTitle: 'Rice',
  };
  mocks.search = `offer=${second.id}`;
  mocks.getNegotiations.mockResolvedValue([thread, second]);
  mocks.getNegotiationById.mockResolvedValue(second);
  renderChat();
  await waitFor(() =>
    expect(mocks.getNegotiationById).toHaveBeenCalledWith(second.id),
  );
  expect(mocks.getNegotiationById).not.toHaveBeenCalledWith(thread.id);
});
it('does not resolve an unauthorized deep link to a different first conversation', async () => {
  mocks.search = 'offer=not-in-this-business';
  renderChat();
  await screen.findByRole('button', { name: /Wheat/ });
  expect(mocks.getNegotiationById).not.toHaveBeenCalled();
});

it('retains text typed while an earlier message is being sent', async () => {
  let resolve!: (value: NegotiationThread) => void;
  mocks.sendChatMessage.mockImplementation(
    () =>
      new Promise<NegotiationThread>((done) => {
        resolve = done;
      }),
  );
  renderChat();
  await enabledButton('Counter');
  const input = screen.getByRole('textbox', { name: 'Message' });
  fireEvent.change(input, { target: { value: 'First message' } });
  fireEvent.click(screen.getByRole('button', { name: 'Send message' }));
  await waitFor(() => expect(mocks.sendChatMessage).toHaveBeenCalledOnce());
  fireEvent.change(input, { target: { value: 'Next message being drafted' } });
  await act(async () => resolve(thread));
  expect(input).toHaveValue('Next message being drafted');
});

it('does not jump on the first incoming message while reading terms and drafting', async () => {
  const view = renderChat();
  await enabledButton('Counter');
  const log = screen.getByRole('log', { name: 'Trade messages' });
  Object.defineProperty(log, 'scrollHeight', {
    configurable: true,
    value: 1000,
  });
  Object.defineProperty(log, 'clientHeight', {
    configurable: true,
    value: 300,
  });
  log.scrollTop = 100;
  fireEvent.scroll(log);
  fireEvent.change(screen.getByRole('textbox', { name: 'Message' }), {
    target: { value: 'My draft' },
  });
  act(() =>
    view.client.setQueryData(
      ['vendor', 'offer-detail', 'user-1', businessId, thread.id],
      {
        ...thread,
        messages: [
          {
            id: 'first',
            threadId: thread.id,
            senderId: sellerId,
            senderRole: 'seller',
            senderName: 'Seller',
            text: 'First incoming reply',
            createdAt: '2026-12-14T00:00:00Z',
          },
        ],
      },
    ),
  );
  await screen.findByText('First incoming reply');
  expect(log.scrollTop).toBe(100);
  expect(screen.getByRole('textbox', { name: 'Message' })).toHaveValue(
    'My draft',
  );
  expect(
    screen.getByRole('button', { name: 'New messages · Jump to latest' }),
  ).toBeInTheDocument();
});

it('keeps a counter draft mounted when only the background inbox refresh fails', async () => {
  const view = renderChat();
  fireEvent.click(await enabledButton('Counter'));
  const price = screen.getByLabelText('Unit price · Wheat (₹/MT)');
  fireEvent.change(price, { target: { value: '77.45' } });
  mocks.getNegotiations.mockRejectedValue(
    new Error('Inbox temporarily unavailable'),
  );
  await act(async () => {
    await view.client.refetchQueries({
      queryKey: ['vendor', 'trade-conversations'],
    });
  });
  expect(price).toBeInTheDocument();
  expect(price).toHaveValue('77.45');
});

it('does not offer accept or counter when the current proposer is unknown', async () => {
  const unknown = { ...thread, proposerBusinessId: undefined };
  mocks.getNegotiations.mockResolvedValue([unknown]);
  mocks.getNegotiationById.mockResolvedValue(unknown);
  renderChat();
  await screen.findByText('Response status unavailable');
  expect(screen.queryByRole('button', { name: 'Accept offer' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Counter' })).toBeNull();
});
