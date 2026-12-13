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
import { SubscriptionPage } from '../view';
import { SubscriptionBillingPage } from './view';

function renderPage(page: React.ReactNode) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <AuthProvider>
        <MemoryRouter>{page}</MemoryRouter>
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
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.clear();
});

it('does not show a paywall when the subscription read fails', async () => {
  const subscription = {
    id: 'sub-one',
    businessId: '550e8400-e29b-41d4-a716-446655440000',
    status: 'ACTIVE',
    validUntilDisplay: '30 Dec 2026',
  } as any;
  vi.spyOn(subscriptionService, 'getCurrentSubscription')
    .mockRejectedValueOnce(new Error('Offline'))
    .mockResolvedValueOnce(subscription);
  renderPage(<SubscriptionPage />);
  expect(
    await screen.findByText(/Subscription status could not be loaded/i),
  ).toBeInTheDocument();
  expect(screen.queryByTestId('paywall-banner')).not.toBeInTheDocument();
  const retryButtons = screen.getAllByRole('button', { name: 'Retry' });
  fireEvent.click(retryButtons[retryButtons.length - 1]);
  expect(await screen.findByTestId('subscription-page')).toBeInTheDocument();
});

it('does not label billing as payment due when subscription status is unavailable', async () => {
  vi.spyOn(subscriptionService, 'getCurrentSubscription').mockRejectedValue(
    new Error('Offline'),
  );
  renderPage(<SubscriptionBillingPage />);
  expect(
    await screen.findByText(/Subscription status could not be loaded/i),
  ).toBeInTheDocument();
  expect(screen.queryByText('PAYMENT DUE')).not.toBeInTheDocument();
});

it('does not report zero transactions after a failed history read', async () => {
  vi.spyOn(subscriptionService, 'getCurrentSubscription').mockResolvedValue({
    id: 'sub-one',
    businessId: '550e8400-e29b-41d4-a716-446655440000',
    status: 'ACTIVE',
    validUntilDisplay: '30 Dec 2026',
  } as any);
  vi.spyOn(subscriptionService, 'getPaymentHistory')
    .mockRejectedValueOnce(new Error('Offline'))
    .mockResolvedValueOnce([]);
  renderPage(<SubscriptionBillingPage />);
  expect(
    await screen.findByText('Payment history could not be loaded.'),
  ).toBeInTheDocument();
  expect(
    screen.queryByText('No subscription transactions recorded yet.'),
  ).not.toBeInTheDocument();
  const retryButtons = screen.getAllByRole('button', { name: 'Retry' });
  fireEvent.click(retryButtons[retryButtons.length - 1]);
  expect(
    await screen.findByText('No subscription transactions recorded yet.'),
  ).toBeInTheDocument();
});
