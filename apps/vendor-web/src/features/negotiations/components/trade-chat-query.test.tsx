import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import {
  focusManager,
  QueryClient,
  QueryClientProvider,
} from '@tanstack/react-query';
import type { NegotiationThread } from '@/types/negotiation';
import { TradeChatMessenger } from './TradeChatMessenger';

const firstBusiness = '550e8400-e29b-41d4-a716-446655440001';
const secondBusiness = '550e8400-e29b-41d4-a716-446655440002';
const mocks = vi.hoisted(() => ({
  businessId: '550e8400-e29b-41d4-a716-446655440001',
  getNegotiations: vi.fn(),
  getNegotiationById: vi.fn(),
  getOrders: vi.fn(),
}));
vi.mock('next/navigation', () => ({
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({ push: vi.fn() }),
}));
vi.mock('@/features/auth/auth-context', () => ({
  useAuth: () => ({
    status: 'authenticated',
    user: { id: 'user-1' },
  }),
}));
vi.mock('@/features/workspace/workspace-context', () => ({
  useWorkspace: () => ({
    activeBusinessId: mocks.businessId,
    activeWorkspace: 'BUYER',
  }),
}));
vi.mock('@/services', () => ({
  negotiationService: mocks,
  orderService: { getOrderSummaries: mocks.getOrders },
}));

function conversation(
  businessId: string,
  sellerName: string,
): NegotiationThread {
  return {
    id: businessId,
    listingId: 'lot-1',
    productTitle: 'Wheat',
    buyerId: businessId,
    buyerName: 'Buyer',
    sellerId: 'seller-1',
    sellerName,
    originalListingAskingPrice: 100,
    unit: 'MT',
    status: 'open',
    offers: [],
    messages: [],
    createdAt: '2026-12-01T00:00:00Z',
    updatedAt: '2026-12-01T00:00:00Z',
  };
}

function renderChat() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return {
    client,
    ...render(
      <QueryClientProvider client={client}>
        <TradeChatMessenger />
      </QueryClientProvider>,
    ),
  };
}

beforeEach(() => {
  focusManager.setFocused(false);
  mocks.businessId = firstBusiness;
  mocks.getNegotiations
    .mockReset()
    .mockResolvedValue([conversation(firstBusiness, 'First Seller')]);
  mocks.getNegotiationById
    .mockReset()
    .mockResolvedValue(conversation(firstBusiness, 'First Seller'));
  mocks.getOrders.mockReset().mockResolvedValue([]);
  Object.defineProperty(HTMLElement.prototype, 'scrollIntoView', {
    configurable: true,
    value: vi.fn(),
  });
});

afterEach(() => focusManager.setFocused(undefined));

it('discovers a new offer when the seller inbox was empty and regains focus', async () => {
  mocks.getNegotiations
    .mockReset()
    .mockResolvedValueOnce([])
    .mockResolvedValue([conversation(firstBusiness, 'New Seller')]);
  renderChat();
  expect(
    await screen.findByText('No trade conversations yet.'),
  ).toBeInTheDocument();
  await act(async () => focusManager.setFocused(true));
  expect((await screen.findAllByText('New Seller')).length).toBeGreaterThan(0);
  expect(mocks.getNegotiations).toHaveBeenCalledTimes(2);
});

it('adds a newly persisted offer without replacing the selected conversation', async () => {
  const another = {
    ...conversation(firstBusiness, 'Another Seller'),
    id: secondBusiness,
  };
  mocks.getNegotiations
    .mockReset()
    .mockResolvedValueOnce([conversation(firstBusiness, 'First Seller')])
    .mockResolvedValue([another, conversation(firstBusiness, 'First Seller')]);
  renderChat();
  expect((await screen.findAllByText('First Seller')).length).toBeGreaterThan(
    0,
  );
  const draft = screen.getByPlaceholderText(
    'Discuss quality, lot dispatch, or logistics terms...',
  );
  fireEvent.change(draft, { target: { value: 'Keep this draft' } });
  await act(async () => focusManager.setFocused(true));
  expect((await screen.findAllByText('Another Seller')).length).toBeGreaterThan(
    0,
  );
  expect((await screen.findAllByText('First Seller')).length).toBeGreaterThan(
    0,
  );
  expect(screen.getByRole('textbox', { name: 'Message' })).toHaveValue(
    'Keep this draft',
  );
  expect(
    screen.getByRole('heading', { name: 'First Seller' }),
  ).toBeInTheDocument();
  expect(mocks.getNegotiations).toHaveBeenCalledTimes(2);
});

it('shows a retryable API failure instead of an empty conversation list', async () => {
  mocks.getNegotiations.mockRejectedValueOnce(
    new Error('Trade API unavailable'),
  );
  renderChat();
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Could not load trade conversations',
  );
  fireEvent.click(screen.getByRole('button', { name: 'Retry conversations' }));
  expect((await screen.findAllByText('First Seller')).length).toBeGreaterThan(
    0,
  );
  expect(mocks.getNegotiations).toHaveBeenCalledTimes(2);
});

it('keeps conversations usable when optional order status fails and recovers on retry', async () => {
  mocks.getOrders.mockRejectedValueOnce(new Error('Orders unavailable'));
  renderChat();
  expect((await screen.findAllByText('First Seller')).length).toBeGreaterThan(
    0,
  );
  expect(screen.getByRole('alert')).toHaveTextContent(
    'order status could not be loaded',
  );
  fireEvent.click(screen.getByRole('button', { name: 'Retry order status' }));
  await waitFor(() =>
    expect(screen.queryByRole('alert')).not.toBeInTheDocument(),
  );
  expect(mocks.getOrders).toHaveBeenCalledTimes(2);
});

it('does not show another business conversation while switching workspace', async () => {
  const view = renderChat();
  expect((await screen.findAllByText('First Seller')).length).toBeGreaterThan(
    0,
  );
  let resolveSecond!: (threads: NegotiationThread[]) => void;
  mocks.getNegotiations.mockImplementation((businessId: string) =>
    businessId === secondBusiness
      ? new Promise<NegotiationThread[]>((resolve) => {
          resolveSecond = resolve;
        })
      : Promise.resolve([conversation(firstBusiness, 'First Seller')]),
  );
  mocks.businessId = secondBusiness;
  view.rerender(
    <QueryClientProvider client={view.client}>
      <TradeChatMessenger />
    </QueryClientProvider>,
  );
  await waitFor(() =>
    expect(mocks.getNegotiations).toHaveBeenCalledWith(secondBusiness),
  );
  expect(screen.queryByText('First Seller')).not.toBeInTheDocument();
  resolveSecond([conversation(secondBusiness, 'Second Seller')]);
  expect((await screen.findAllByText('Second Seller')).length).toBeGreaterThan(
    0,
  );
  expect(mocks.getOrders).toHaveBeenCalledWith(secondBusiness);
});
vi.mock('@/features/catalogue/components/trade-mandi-reference', () => ({
  TradeMandiReference: () => null,
}));

it('ignores a late old-business inbox response after the selected workspace changes', async () => {
  let resolveOld!: (threads: NegotiationThread[]) => void;
  mocks.getNegotiations.mockImplementation((businessId: string) =>
    businessId === firstBusiness
      ? new Promise<NegotiationThread[]>((resolve) => {
          resolveOld = resolve;
        })
      : Promise.resolve([conversation(secondBusiness, 'Current Seller')]),
  );
  mocks.getNegotiationById.mockResolvedValue(
    conversation(secondBusiness, 'Current Seller'),
  );
  const view = renderChat();
  await waitFor(() =>
    expect(mocks.getNegotiations).toHaveBeenCalledWith(firstBusiness),
  );
  mocks.businessId = secondBusiness;
  view.rerender(
    <QueryClientProvider client={view.client}>
      <TradeChatMessenger />
    </QueryClientProvider>,
  );
  expect((await screen.findAllByText('Current Seller')).length).toBeGreaterThan(
    0,
  );
  await act(async () => {
    resolveOld([conversation(firstBusiness, 'Obsolete Seller')]);
  });
  expect(screen.queryByText('Obsolete Seller')).not.toBeInTheDocument();
  expect((await screen.findAllByText('Current Seller')).length).toBeGreaterThan(
    0,
  );
});
