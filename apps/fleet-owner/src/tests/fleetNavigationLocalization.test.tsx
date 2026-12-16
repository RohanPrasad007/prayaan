import { act, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router';
import { toast } from 'sonner';
import { renderFleetLanguage as render } from './render-fleet-language';
import { MainLayout } from '@/layouts/MainLayout';
import { Header } from '@/components/navigation/Header';
import { AuthContext, type AuthContextType } from '@/context/AuthContext';
import { readyFleetFixture } from './fixtures/fleet-identity';
import { notificationService } from '@/services/notification.service';
import { subscriptionService } from '@/services/subscription.service';
import { apiOwnerRepository } from '@/api/repositories/apiOwner.repository';
import { fleetNavigationResources } from '@/i18n/navigation';

const business = '11111111-1111-4111-8111-111111111111';
function auth(): AuthContextType {
  const fleetContext = readyFleetFixture('actor', business);
  if (fleetContext.context)
    fleetContext.context.businessName = 'Original_Fleet_123';
  return {
    isInitializing: false,
    isAuthenticated: true,
    isExpired: false,
    session: {
      userId: 'actor',
      user: { userId: 'actor', businesses: [] },
      phone: '',
      active: true,
      token: 'controlled',
      signedInAt: 'controlled',
      fleetContext,
    },
    error: null,
    canRetrySession: false,
    isSigningOut: false,
    signOutError: null,
    resolveSession: vi.fn(async () => true),
    signOut: vi.fn(async () => {}),
    setSession: vi.fn(),
  };
}
async function select(language: string) {
  await act(async () => {
    fireEvent.change(screen.getByTestId('vt-language-selector'), {
      target: { value: language },
    });
  });
}
beforeEach(() => {
  vi.useFakeTimers();
  Object.defineProperty(document, 'visibilityState', {
    configurable: true,
    value: 'visible',
  });
  vi.spyOn(apiOwnerRepository, 'getActiveBusinessId').mockReturnValue(business);
  vi.spyOn(subscriptionService, 'getCurrentSubscription').mockResolvedValue({
    status: 'ACTIVE',
  } as any);
  vi.spyOn(notificationService, 'getInboxPage').mockResolvedValue({
    items: [],
    unreadCount: 0,
    nextCursor: null,
  });
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

it('keeps route, original business, draft, polling and identity stable while changing navigation locale', async () => {
  const state = auth();
  await act(async () => {
    render(
      <AuthContext.Provider value={state}>
        <MemoryRouter initialEntries={['/vehicles']}>
          <MainLayout>
            <input
              aria-label="Original private draft"
              defaultValue="Original draft"
            />
          </MainLayout>
        </MemoryRouter>
      </AuthContext.Provider>,
    );
  });
  const field = screen.getByRole('textbox', { name: 'Original private draft' });
  fireEvent.change(field, { target: { value: 'Preserved_123' } });
  const reads = vi.mocked(notificationService.getInboxPage).mock.calls.length;
  const subscriptions = vi.mocked(subscriptionService.getCurrentSubscription)
    .mock.calls.length;
  await select('hi');
  expect(screen.getByRole('link', { name: 'परिवहन अनुरोध' })).toHaveAttribute(
    'href',
    '/transport-requests',
  );
  expect(screen.getByText('फ़्लीट · Original_Fleet_123')).toBeInTheDocument();
  expect(screen.getByRole('main')).toHaveAttribute('lang', 'hi-IN');
  expect(screen.getByRole('banner')).toHaveAttribute('lang', 'hi-IN');
  await select('kn');
  expect(screen.getByRole('main')).toHaveAttribute('lang', 'kn-IN');
  expect(screen.getByRole('link', { name: 'ಸಾರಿಗೆ ವಿನಂತಿಗಳು' })).toHaveAttribute(
    'href',
    '/transport-requests',
  );
  expect(screen.getByText('ಫ್ಲೀಟ್ · Original_Fleet_123')).toBeInTheDocument();
  expect(field).toHaveValue('Preserved_123');
  expect(notificationService.getInboxPage).toHaveBeenCalledTimes(reads);
  expect(subscriptionService.getCurrentSubscription).toHaveBeenCalledTimes(
    subscriptions,
  );
  expect(state.resolveSession).not.toHaveBeenCalled();
  expect(state.signOut).not.toHaveBeenCalled();
  expect(localStorage.getItem('vt_language')).toBe('kn');
});

it('translates a newly polled SOS title without restarting its timer or changing the original incident message', async () => {
  const alert = vi.spyOn(toast, 'error');
  const inbox = vi.mocked(notificationService.getInboxPage);
  await act(async () => {
    render(
      <AuthContext.Provider value={auth()}>
        <MemoryRouter>
          <MainLayout>
            <p>Original page</p>
          </MainLayout>
        </MemoryRouter>
      </AuthContext.Provider>,
    );
  });
  expect(inbox).toHaveBeenCalledOnce();
  await select('kn');
  expect(inbox).toHaveBeenCalledOnce();
  inbox.mockResolvedValue({
    items: [
      {
        id: 'incident-1',
        kind: 'DRIVER_SOS',
        unread: true,
        message: 'Original driver statement_123',
      },
    ],
    unreadCount: 1,
    nextCursor: null,
  } as any);
  await act(async () => {
    await vi.advanceTimersByTimeAsync(10000);
  });
  expect(inbox).toHaveBeenCalledTimes(2);
  expect(inbox).toHaveBeenLastCalledWith(business);
  expect(alert).toHaveBeenCalledWith('ಚಾಲಕರ ತುರ್ತು ಎಚ್ಚರಿಕೆ', {
    description: 'Original driver statement_123',
    duration: 20000,
  });
  await select('hi');
  expect(alert).toHaveBeenCalledOnce();
  expect(inbox).toHaveBeenCalledTimes(2);
});

it.each([
  ['/service-areas', 'ಕಾರ್ಯಾಚರಣೆ ಪ್ರದೇಶಗಳು'],
  ['/operations/address-changes', 'ಗೇಟ್ ಪರಿಶೀಲನೆಗಳು'],
  ['/freight-payments', 'ಸಾಗಣೆದಾರರ ಬ್ಯಾಂಕ್ ಪಾವತಿಗಳು'],
])(
  'labels the actual operational route instead of claiming Dashboard: %s',
  async (path, title) => {
    await act(async () => {
      render(
        <MemoryRouter initialEntries={[path]}>
          <Header />
        </MemoryRouter>,
      );
    });
    await select('kn');
    expect(screen.getByRole('banner')).toHaveTextContent(title);
    expect(screen.getByRole('banner')).not.toHaveTextContent('ಡ್ಯಾಶ್‌ಬೋರ್ಡ್');
  },
);

it('defines complete same-key navigation catalogues without modifying original-name placeholders', () => {
  for (const language of ['en', 'hi', 'kn'] as const) {
    const messages = fleetNavigationResources[language]
      .vtFleetNavigation as Record<string, string>;
    expect(Object.keys(messages).sort()).toEqual(
      Object.keys(fleetNavigationResources.en.vtFleetNavigation).sort(),
    );
    expect(messages.fleetName).toContain('{{name}}');
    expect(messages.copyright).toContain('{{brand}}');
    for (const value of Object.values(messages))
      expect(value.trim()).not.toBe('');
  }
});
