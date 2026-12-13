import { readyFleetFixture } from '@/tests/fixtures/fleet-identity';
import { authService } from '@/services';
import { localStore, STORAGE_KEYS } from '@/data';
import { apiOwnerRepository } from '@/api/repositories/apiOwner.repository';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router';
import { AuthProvider } from '@/context/AuthContext';
import { subscriptionService } from '@/services/subscription.service';
import type { SimulatedTransaction, Subscription } from '@/models';
import { SubscriptionResultPage } from './view';

const subscription = {
  id: 'sub-one',
  businessId: '550e8400-e29b-41d4-a716-446655440000',
  status: 'ACTIVE',
  validUntilDisplay: '30 Dec 2026',
} as Subscription;
const transaction = {
  id: 'tx-one',
  publicRef: 'SW-PAY-ONE',
  subscriptionId: 'sub-one',
  status: 'CONFIRMED',
  formattedAmount: '₹899',
} as SimulatedTransaction;

function renderPage(path: string) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <AuthProvider>
        <MemoryRouter initialEntries={[path]}>
          <SubscriptionResultPage />
        </MemoryRouter>
      </AuthProvider>
    </QueryClientProvider>,
  );
}

beforeEach(async () => {
  localStorage.clear();
  const validUuid = '550e8400-e29b-41d4-a716-446655440000';
  localStore.set(STORAGE_KEYS.AUTH_SESSION, {
    fleetContext: readyFleetFixture(),
    phone: '+919823044812',
    email: 'owner@prayaan.in',
    userId: 'user-001',
    token: 'token-test',
    active: true,
    signedInAt: new Date().toISOString(),
    user: {
      id: 'user-001',
      userId: 'user-001',
      email: 'owner@prayaan.in',
      businesses: [
        {
          id: validUuid,
          kind: 'FLEET_OWNER',
          capabilities: ['FLEET_OPERATOR'],
        },
      ],
    },
  });
  apiOwnerRepository.setActiveBusinessId(validUuid);
  vi.spyOn(authService, 'resolveSession').mockResolvedValue({
    success: true,
    data: localStore.get<any>(STORAGE_KEYS.AUTH_SESSION, null),
    timestamp: new Date().toISOString(),
  });
  vi.spyOn(subscriptionService, 'getCurrentSubscription').mockResolvedValue(
    subscription,
  );
  vi.spyOn(subscriptionService, 'getAllSubscriptions').mockResolvedValue([
    subscription,
  ]);
  vi.spyOn(subscriptionService, 'getPaymentHistory').mockResolvedValue([
    transaction,
  ]);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.clear();
});

it('shows a demo confirmation only for a matching recorded transaction and subscription', async () => {
  renderPage('/subscription/result?status=CONFIRMED&ref=SW-PAY-ONE');
  expect(await screen.findByTestId('outcome-confirmed')).toBeInTheDocument();
  expect(screen.getByText('₹899 (Demo)')).toBeInTheDocument();
  expect(
    screen.queryByText(/OFFICIAL PAYMENT CONFIRMATION/),
  ).not.toBeInTheDocument();
});

it('rejects a forged confirmation reference', async () => {
  renderPage('/subscription/result?status=CONFIRMED&ref=SW-PAY-OTHER');
  expect(await screen.findByTestId('outcome-unverified')).toBeInTheDocument();
  expect(screen.queryByTestId('outcome-confirmed')).not.toBeInTheDocument();
});

it('does not confirm a transaction if its subscription is inactive', async () => {
  vi.mocked(subscriptionService.getCurrentSubscription).mockResolvedValue({
    ...subscription,
    status: 'LOCKED',
  });
  renderPage('/subscription/result?status=CONFIRMED&ref=SW-PAY-ONE');
  expect(await screen.findByTestId('outcome-unverified')).toBeInTheDocument();
});

it('keeps the result unverified when the history read fails, then retries', async () => {
  vi.mocked(subscriptionService.getPaymentHistory)
    .mockRejectedValueOnce(new Error('Offline'))
    .mockResolvedValueOnce([transaction]);
  renderPage('/subscription/result?status=CONFIRMED&ref=SW-PAY-ONE');
  expect(await screen.findByText(/could not be verified/i)).toBeInTheDocument();
  fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
  expect(await screen.findByTestId('outcome-confirmed')).toBeInTheDocument();
});

it('confirms against the persisted record when current entitlement has no real ID', async () => {
  vi.mocked(subscriptionService.getCurrentSubscription).mockResolvedValue({
    ...subscription,
    id: 'sub-active',
  });
  renderPage('/subscription/result?status=CONFIRMED&ref=SW-PAY-ONE');
  expect(await screen.findByTestId('outcome-confirmed')).toBeInTheDocument();
});
it('does not confirm a record from another business or a different subscription', async () => {
  vi.mocked(subscriptionService.getAllSubscriptions).mockResolvedValue([
    { ...subscription, businessId: 'another-fleet' },
  ]);
  renderPage('/subscription/result?status=CONFIRMED&ref=SW-PAY-ONE');
  expect(await screen.findByTestId('outcome-unverified')).toBeInTheDocument();
});
it('keeps a failed subscription identity read unverified', async () => {
  vi.mocked(subscriptionService.getAllSubscriptions).mockRejectedValue(
    new Error('Unavailable'),
  );
  renderPage('/subscription/result?status=CONFIRMED&ref=SW-PAY-ONE');
  expect(await screen.findByText(/could not be verified/i)).toBeInTheDocument();
});
