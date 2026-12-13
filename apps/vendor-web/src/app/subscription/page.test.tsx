import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import SubscriptionPage from './page';

const mocks = vi.hoisted(() => ({
  businessId: '550e8400-e29b-41d4-a716-446655440001',
  activeBusinessId: '',
  getPlans: vi.fn(),
  getCurrentSubscription: vi.fn(),
  getSubscriptionPayments: vi.fn(),
}));
vi.mock('@/features/auth/auth-context', () => ({
  useAuth: () => ({
    status: 'authenticated',
    user: { id: 'test-user', business: { id: mocks.businessId } },
  }),
}));
vi.mock('@/features/workspace/workspace-context', () => ({
  useWorkspace: () => ({ activeBusinessId: mocks.activeBusinessId }),
}));
vi.mock('@/services', () => ({
  subscriptionService: {
    getPlans: mocks.getPlans,
    getCurrentSubscription: mocks.getCurrentSubscription,
  },
  paymentService: { getSubscriptionPayments: mocks.getSubscriptionPayments },
}));

let client: QueryClient;
beforeEach(() => {
  mocks.activeBusinessId = mocks.businessId;
  mocks.getPlans.mockReset().mockResolvedValue([]);
  mocks.getCurrentSubscription
    .mockReset()
    .mockRejectedValue(new Error('API unavailable'));
  mocks.getSubscriptionPayments.mockReset().mockResolvedValue([]);
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
});
afterEach(() => client.clear());

it('shows a retryable error when connected subscription data is unavailable', async () => {
  render(
    <QueryClientProvider client={client}>
      <SubscriptionPage />
    </QueryClientProvider>,
  );
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Could not load subscription details',
  );
  expect(mocks.getCurrentSubscription).toHaveBeenCalledWith(mocks.businessId);
  mocks.getCurrentSubscription.mockResolvedValue({
    subscriptionId: 'sub-none',
    vendorId: mocks.businessId,
    planId: 'BUSINESS_MONTHLY_DEMO',
    status: 'none',
    startDate: '',
    endDate: '',
    entitlementActive: false,
  });
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  await waitFor(() =>
    expect(screen.queryByRole('alert')).not.toBeInTheDocument(),
  );
  expect(screen.getByText('No Active Subscription')).toBeInTheDocument();
});

it('keeps entitlement visible when payment history is owner-only', async () => {
  mocks.getCurrentSubscription.mockResolvedValue({
    subscriptionId: 'sub-none',
    vendorId: mocks.businessId,
    planId: 'BUSINESS_MONTHLY_DEMO',
    status: 'none',
    startDate: '',
    endDate: '',
    entitlementActive: false,
  });
  mocks.getSubscriptionPayments.mockRejectedValue({ status: 403 });
  render(
    <QueryClientProvider client={client}>
      <SubscriptionPage />
    </QueryClientProvider>,
  );
  expect(await screen.findByText('No Active Subscription')).toBeInTheDocument();
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Payment history is available to business owners.',
  );
});

it('reads the selected workspace subscription and history when the primary business differs', async () => {
  const selectedBusiness = '550e8400-e29b-41d4-a716-446655440002';
  mocks.activeBusinessId = selectedBusiness;
  render(
    <QueryClientProvider client={client}>
      <SubscriptionPage />
    </QueryClientProvider>,
  );
  await waitFor(() =>
    expect(mocks.getCurrentSubscription).toHaveBeenCalledWith(selectedBusiness),
  );
  expect(mocks.getSubscriptionPayments).toHaveBeenCalledWith(selectedBusiness);
});
