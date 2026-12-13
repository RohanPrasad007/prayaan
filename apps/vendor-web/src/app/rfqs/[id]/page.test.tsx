import { Suspense } from 'react';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { beforeEach, expect, it, vi } from 'vitest';
import RFQDetailPage from './page';
vi.mock('@/features/checkout/components/negotiated-order-checkout', () => ({
  NegotiatedOrderCheckout: ({
    agreementId,
    open,
  }: {
    agreementId: string;
    open: boolean;
  }) =>
    open ? (
      <output aria-label="Awarded RFQ delivery gate">{agreementId}</output>
    ) : null,
}));

const businessId = '550e8400-e29b-41d4-a716-446655440001';
const rfqId = '550e8400-e29b-41d4-a716-446655440002';
const mocks = vi.hoisted(() => ({
  getRFQById: vi.fn(),
  acceptQuote: vi.fn(),
  convertQuoteToCart: vi.fn(),
  authStatus: 'authenticated',
}));
vi.mock('@/features/auth/auth-context', () => ({
  useAuth: () => ({
    status: mocks.authStatus,
    user:
      mocks.authStatus === 'authenticated'
        ? { id: 'user-1', business: { id: businessId } }
        : null,
  }),
}));
vi.mock('@/features/workspace/workspace-context', () => ({
  useWorkspace: () => ({ activeBusinessId: businessId }),
}));
vi.mock('@/services', () => ({ negotiationService: mocks }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock('@/features/rfq/components/submit-bid-dialog', () => ({
  SubmitBidDialog: () => null,
}));
vi.mock('@/features/rfq/components/bid-comparison-matrix', () => ({
  BidComparisonMatrix: ({
    onAcceptBid,
    onConvertToCart,
    rfq: value,
  }: {
    onAcceptBid?: (id: string) => void;
    onConvertToCart?: (id: string) => void;
    rfq: { status: string };
  }) => (
    <>
      <span>Matrix status: {value.status}</span>
      <button onClick={() => onAcceptBid?.('bid-1')}>Accept quote</button>
      <button onClick={() => onConvertToCart?.('bid-1')}>
        Open awarded order
      </button>
    </>
  ),
}));

const rfq = {
  id: rfqId,
  buyerId: businessId,
  status: 'open',
  commodity: 'Wheat',
  variety: '',
  bids: [],
  targetQuantity: 10,
  unit: 'tonnes',
  submissionDeadline: '2026-12-10T00:00:00Z',
  deliveryDestination: 'Pune',
};

function renderDetail() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return act(async () => {
    render(
      <QueryClientProvider client={client}>
        <Suspense fallback={<p>Loading route</p>}>
          <RFQDetailPage params={Promise.resolve({ id: rfqId })} />
        </Suspense>
      </QueryClientProvider>,
    );
  });
}

beforeEach(() => {
  mocks.authStatus = 'authenticated';
  mocks.getRFQById.mockReset();
  mocks.acceptQuote.mockReset();
  mocks.convertQuoteToCart.mockReset();
});

it('offers sign-in instead of an endless skeleton without a session', async () => {
  mocks.authStatus = 'unauthenticated';
  await renderDetail();
  expect(screen.getByText('Sign in to view this RFQ.')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: 'Go to sign in' })).toHaveAttribute(
    'href',
    '/login',
  );
  expect(mocks.getRFQById).not.toHaveBeenCalled();
});

it('retries a connected read failure and keeps the RFQ detail visible', async () => {
  mocks.getRFQById
    .mockRejectedValueOnce(new Error('Offline'))
    .mockResolvedValue(rfq);
  await renderDetail();
  expect(
    await screen.findByRole('heading', { name: 'RFQ unavailable' }),
  ).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  expect(
    await screen.findByRole('heading', { name: 'Wheat' }),
  ).toBeInTheDocument();
  expect(mocks.getRFQById).toHaveBeenCalledWith(rfqId);
});

it('preserves the not-found state for an API 404', async () => {
  mocks.getRFQById.mockRejectedValue(
    Object.assign(new Error('Missing'), { status: 404 }),
  );
  await renderDetail();
  expect(
    await screen.findByRole('heading', { name: 'RFQ Not Found' }),
  ).toBeInTheDocument();
  expect(
    screen.queryByRole('button', { name: 'Retry' }),
  ).not.toBeInTheDocument();
});

it('surfaces an award failure without reporting a successful quote', async () => {
  mocks.getRFQById.mockResolvedValue(rfq);
  mocks.acceptQuote.mockRejectedValue(new Error('Award rejected'));
  await renderDetail();
  await screen.findByRole('heading', { name: 'Wheat' });
  fireEvent.click(screen.getByRole('button', { name: 'Accept quote' }));
  await waitFor(() =>
    expect(screen.getByRole('alert')).toHaveTextContent('Award rejected'),
  );
  expect(mocks.acceptQuote).toHaveBeenCalledWith(rfqId, 'bid-1');
});

it('refreshes the awarded RFQ after a confirmed server mutation', async () => {
  mocks.getRFQById
    .mockResolvedValueOnce(rfq)
    .mockResolvedValue({ ...rfq, status: 'awarded' });
  mocks.acceptQuote.mockResolvedValue(undefined);
  await renderDetail();
  await screen.findByText('Matrix status: open');
  fireEvent.click(screen.getByRole('button', { name: 'Accept quote' }));
  expect(await screen.findByText('Matrix status: awarded')).toBeInTheDocument();
  expect(mocks.acceptQuote).toHaveBeenCalledWith(rfqId, 'bid-1');
  expect(mocks.getRFQById).toHaveBeenCalledTimes(2);
});
it('opens real-gate confirmation for only the awarded RFQ bid, preserving agreed prices instead of creating a standard cart order', async () => {
  mocks.getRFQById.mockResolvedValue({
    ...rfq,
    status: 'awarded',
    awardedBidId: 'bid-1',
    canConvertToOrder: true,
  });
  await renderDetail();
  fireEvent.click(
    await screen.findByRole('button', { name: 'Open awarded order' }),
  );
  expect(screen.getByLabelText('Awarded RFQ delivery gate')).toHaveTextContent(
    rfqId,
  );
  expect(mocks.convertQuoteToCart).not.toHaveBeenCalled();
});
vi.mock('@/features/catalogue/components/trade-mandi-reference', () => ({
  TradeMandiReference: () => null,
}));
