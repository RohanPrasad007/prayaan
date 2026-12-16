import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AppHeader } from './app-header';
import { VendorLanguageProvider } from '@/app/language-provider';
import { VtLanguageProvider } from '@vt/i18n/react';
import { preferenceKeys } from '@vt/i18n';
import { PublicHomeHeader } from '@/components/home/PublicHomeHeader';
import { renderToString } from 'react-dom/server';

const mocks = vi.hoisted(() => ({
  pathname: '/orders',
  getNotifications: vi.fn(),
  unreadCount: null as number | null,
  getCart: vi.fn(),
  markAsRead: vi.fn(),
  push: vi.fn(),
}));
vi.mock('next/navigation', () => ({
  usePathname: () => mocks.pathname,
  useRouter: () => ({ push: mocks.push }),
}));
vi.mock('@/features/auth/auth-context', () => ({
  useAuth: () => ({
    status: 'authenticated',
    user: {
      id: 'user-a',
      business: { id: '550e8400-e29b-41d4-a716-446655440001' },
    },
    signOut: vi.fn(),
  }),
}));
vi.mock('@/features/workspace/workspace-context', () => ({
  useWorkspace: () => ({
    activeBusinessId: '550e8400-e29b-41d4-a716-446655440001',
  }),
}));
vi.mock('@/services', () => ({
  notificationService: {
    getNotifications: mocks.getNotifications,
    getInboxPage: async (businessId: string, cursor?: string) => {
      const items = await (cursor
        ? mocks.getNotifications(businessId, cursor)
        : mocks.getNotifications(businessId));
      return {
        items,
        unreadCount:
          mocks.unreadCount ??
          items.filter((n: { isRead: boolean }) => !n.isRead).length,
        nextCursor: null,
      };
    },
    markAsRead: mocks.markAsRead,
  },
  cartService: { getCart: mocks.getCart },
}));
vi.mock('./mobile-nav', () => ({ MobileNav: () => null }));

let client: QueryClient;
beforeEach(() => {
  window.localStorage.clear();
  document.documentElement.lang = 'en';
  mocks.unreadCount = null;
  mocks.pathname = '/orders';
  mocks.getNotifications.mockReset().mockResolvedValue([]);
  mocks.getCart.mockReset().mockResolvedValue({ itemCount: 0 });
  mocks.markAsRead.mockReset().mockResolvedValue(undefined);
  mocks.push.mockReset();
  client = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: 30_000 } },
  });
});

it('opens the target screen when a header notification is selected', async () => {
  mocks.getNotifications.mockResolvedValueOnce([
    {
      id: 'notice-1',
      title: 'Order update',
      message: 'Ready to review',
      deepLink: '/orders/order-1',
      isRead: false,
      timestamp: '2026-12-06T00:00:00Z',
    },
  ]);
  render(
    <QueryClientProvider client={client}>
      <AppHeader />
    </QueryClientProvider>,
  );
  fireEvent.pointerDown(
    await screen.findByRole('button', { name: /Notifications, 1 unread/i }),
    { button: 0, ctrlKey: false, pointerType: 'mouse' },
  );
  fireEvent.click(await screen.findByRole('button', { name: /Order update/i }));
  expect(mocks.push).toHaveBeenCalledWith('/orders/order-1');
  await waitFor(() =>
    expect(mocks.markAsRead).toHaveBeenCalledWith('notice-1'),
  );
});
afterEach(() => {
  client.clear();
  vi.restoreAllMocks();
});

it('refreshes the persistent notification header on client-side navigation', async () => {
  const view = render(
    <QueryClientProvider client={client}>
      <AppHeader />
    </QueryClientProvider>,
  );
  await waitFor(() => expect(mocks.getNotifications).toHaveBeenCalledTimes(1));
  mocks.pathname = '/listings';
  view.rerender(
    <QueryClientProvider client={client}>
      <AppHeader />
    </QueryClientProvider>,
  );
  await waitFor(() => expect(mocks.getNotifications).toHaveBeenCalledTimes(2));
});

it('uses the full inbox count when the current page contains no unread items', async () => {
  mocks.unreadCount = 101;
  render(
    <QueryClientProvider client={client}>
      <AppHeader />
    </QueryClientProvider>,
  );
  expect(
    await screen.findByRole('button', { name: /Notifications, 101 unread/i }),
  ).toBeInTheDocument();
});

it('places exactly one language selector in the app header and retains language/document persistence', async () => {
  const view = render(
    <VendorLanguageProvider>
      <QueryClientProvider client={client}>
        <AppHeader />
      </QueryClientProvider>
    </VendorLanguageProvider>,
  );
  const selector = await screen.findByRole('combobox', {
    name: 'App language',
  });
  expect(within(screen.getByRole('banner')).getByRole('combobox')).toBe(
    selector,
  );
  expect(view.container.firstElementChild?.tagName).toBe('HEADER');
  expect(screen.getAllByTestId('vt-language-selector')).toHaveLength(1);
  fireEvent.change(selector, { target: { value: 'hi' } });
  await waitFor(() => expect(document.documentElement.lang).toBe('hi-IN'));
  await waitFor(() =>
    expect(window.localStorage.getItem(preferenceKeys.web)).toBe('hi'),
  );
  expect(selector).toHaveValue('hi');
  expect(screen.getByRole('link', { name: /Orders|माल|ऑर्डर/ })).toHaveAttribute(
    'href',
    '/orders',
  );
  fireEvent.change(selector, { target: { value: 'kn' } });
  await waitFor(() => expect(document.documentElement.lang).toBe('kn-IN'));
  expect(mocks.getNotifications).toHaveBeenCalledTimes(1);
  expect(mocks.getCart).toHaveBeenCalledTimes(1);
  expect(screen.getAllByTestId('vt-language-selector')).toHaveLength(1);
});

it.each(['/login', '/onboarding', '/register'])(
  'preserves one header language control on %s without signed-in navigation',
  async (pathname) => {
    mocks.pathname = pathname;
    render(
      <VendorLanguageProvider>
        <QueryClientProvider client={client}>
          <AppHeader />
        </QueryClientProvider>
      </VendorLanguageProvider>,
    );
    const header = screen.getByRole('banner');
    expect(
      await within(header).findByRole('combobox', { name: 'App language' }),
    ).toBeInTheDocument();
    expect(screen.getAllByTestId('vt-language-selector')).toHaveLength(1);
    expect(
      screen.queryByRole('link', { name: 'Orders & Freight' }),
    ).not.toBeInTheDocument();
  },
);

it('uses the public home header without a second global language strip', async () => {
  mocks.pathname = '/';
  const view = render(
    <VendorLanguageProvider>
      <QueryClientProvider client={client}>
        <AppHeader />
        <PublicHomeHeader
          searchQuery=""
          setSearchQuery={vi.fn()}
          onSearchSubmit={vi.fn()}
        />
      </QueryClientProvider>
    </VendorLanguageProvider>,
  );
  expect(
    await screen.findByRole('combobox', { name: 'App language' }),
  ).toBeInTheDocument();
  expect(screen.getAllByRole('banner')).toHaveLength(1);
  expect(screen.getAllByTestId('vt-language-selector')).toHaveLength(1);
  expect(view.container.firstElementChild?.tagName).toBe('HEADER');
});

it('keeps the selector hydration safe and restores the saved language', async () => {
  window.localStorage.setItem(preferenceKeys.web, 'hi');
  const tree = (
    <VendorLanguageProvider>
      <QueryClientProvider client={client}>
        <AppHeader />
      </QueryClientProvider>
    </VendorLanguageProvider>
  );
  expect(renderToString(tree)).not.toContain('vt-language-selector');
  render(tree);
  expect(await screen.findByTestId('vt-language-selector')).toHaveValue('hi');
  expect(document.documentElement.lang).toBe('hi-IN');
});

it('retains accessible preference-save failure feedback inside the header', async () => {
  render(
    <VtLanguageProvider
      storage={{
        getItem: async () => null,
        setItem: async () => {
          throw Error('Storage denied');
        },
      }}
    >
      <QueryClientProvider client={client}>
        <AppHeader />
      </QueryClientProvider>
    </VtLanguageProvider>,
  );
  const selector = await screen.findByRole('combobox', {
    name: 'App language',
  });
  fireEvent.change(selector, { target: { value: 'hi' } });
  const error = await screen.findByRole('alert');
  expect(selector).toHaveAttribute('aria-describedby', error.id);
  expect(within(screen.getByRole('banner')).getByRole('alert')).toBe(error);
});
