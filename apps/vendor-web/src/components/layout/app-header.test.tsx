import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AppHeader } from './app-header';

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
afterEach(() => client.clear());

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
