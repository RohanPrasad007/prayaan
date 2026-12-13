import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router';
import { SubscriptionCheckoutPage } from './view';
import { ownerService } from '@/services/owner.service';
import { subscriptionService } from '@/services/subscription.service';
import {
  createErrorFeedback,
  createSuccessFeedback,
} from '@/services/operationFeedback';

const mocks = vi.hoisted(() => ({
  userId: 'user-one',
  businessId: 'biz-one',
  getBusinessWorkspace: vi.fn(),
  getCurrentSubscription: vi.fn(),
  safeProcessPayment: vi.fn(),
  navigate: vi.fn(),
}));

vi.mock('@/context/AuthContext', () => ({
  useAuth: () => ({ session: { user: { userId: mocks.userId } } }),
}));

vi.mock('@/api/repositories/apiOwner.repository', () => ({
  apiOwnerRepository: {
    getActiveBusinessId: () => mocks.businessId,
  },
}));

vi.mock('@/lib/navigation', async () => {
  const actual =
    await vi.importActual<typeof import('@/lib/navigation')>(
      '@/lib/navigation',
    );
  return {
    ...actual,
    useNavigate: () => mocks.navigate,
  };
});

function renderCheckout(client?: QueryClient) {
  const queryClient =
    client ??
    new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
  return {
    queryClient,
    ...render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <SubscriptionCheckoutPage />
        </MemoryRouter>
      </QueryClientProvider>,
    ),
  };
}

describe('SubscriptionCheckoutPage scoped Query & mutation', () => {
  beforeEach(() => {
    mocks.userId = 'user-one';
    mocks.businessId = 'biz-one';
    vi.clearAllMocks();
    vi.spyOn(ownerService, 'getBusinessWorkspace').mockImplementation(
      mocks.getBusinessWorkspace,
    );
    vi.spyOn(subscriptionService, 'getCurrentSubscription').mockImplementation(
      mocks.getCurrentSubscription,
    );
    vi.spyOn(subscriptionService, 'safeProcessPayment').mockImplementation(
      mocks.safeProcessPayment,
    );
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it('shows retryable alert on failed read and recovers on Retry', async () => {
    mocks.getBusinessWorkspace.mockResolvedValue({
      id: 'biz-one',
      name: 'Alpha Fleet',
      primaryPhoneE164: '+919876543210',
    });
    mocks.getCurrentSubscription
      .mockRejectedValueOnce(new Error('Service unavailable'))
      .mockResolvedValueOnce({
        id: 'sub-1',
        businessId: 'biz-one',
        status: 'LOCKED',
      });

    renderCheckout();

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Could not load the fleet workspace or subscription',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));

    await waitFor(() => {
      expect(screen.getByText('Alpha Fleet')).toBeInTheDocument();
      expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });
  });

  it('isolates cached checkout data across business switch', async () => {
    mocks.getBusinessWorkspace
      .mockResolvedValueOnce({ id: 'biz-one', name: 'Alpha Fleet' })
      .mockResolvedValueOnce({ id: 'biz-two', name: 'Beta Logistics' });
    mocks.getCurrentSubscription
      .mockResolvedValueOnce({
        id: 'sub-1',
        businessId: 'biz-one',
        status: 'LOCKED',
      })
      .mockResolvedValueOnce({
        id: 'sub-2',
        businessId: 'biz-two',
        status: 'ACTIVE',
        validUntilDisplay: '05 Jan 2027',
      });

    const { queryClient, rerender } = renderCheckout();
    expect(await screen.findByText('Alpha Fleet')).toBeInTheDocument();

    mocks.businessId = 'biz-two';
    rerender(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <SubscriptionCheckoutPage />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(await screen.findByText('Beta Logistics')).toBeInTheDocument();
    expect(screen.queryByText('Alpha Fleet')).not.toBeInTheDocument();
  });

  it('prevents duplicate payment submits while pending and surfaces rejected write feedback', async () => {
    mocks.getBusinessWorkspace.mockResolvedValue({
      id: 'biz-one',
      name: 'Alpha Fleet',
    });
    mocks.getCurrentSubscription.mockResolvedValue({
      id: 'sub-1',
      businessId: 'biz-one',
      status: 'LOCKED',
    });

    let resolvePayment!: (v: any) => void;
    mocks.safeProcessPayment.mockReturnValueOnce(
      new Promise((resolve) => {
        resolvePayment = resolve;
      }),
    );

    renderCheckout();
    const payBtn = await screen.findByTestId('simulate-pay-btn');
    await waitFor(() => expect(payBtn).toBeEnabled());

    fireEvent.click(payBtn);
    fireEvent.click(payBtn);
    await waitFor(() => {
      expect(mocks.safeProcessPayment).toHaveBeenCalledTimes(1);
    });

    resolvePayment(
      createErrorFeedback('Payment gateway declined demo authorization.'),
    );

    expect(
      await screen.findByText('Payment gateway declined demo authorization.'),
    ).toBeInTheDocument();
    expect(mocks.navigate).not.toHaveBeenCalled();

    mocks.safeProcessPayment.mockResolvedValueOnce(
      createSuccessFeedback(
        {
          transaction: { publicRef: 'TXN-999' } as any,
          subscription: { id: 'sub-1', status: 'ACTIVE' } as any,
        },
        'Confirmed',
      ),
    );
    fireEvent.click(screen.getByTestId('simulate-pay-btn'));
    await waitFor(() => {
      expect(mocks.navigate).toHaveBeenCalledWith(
        expect.stringContaining('status=CONFIRMED&ref=TXN-999'),
      );
    });
  });
});
