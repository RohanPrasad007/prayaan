import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { NotificationItem } from '@/types/notification';
import NotificationsPage from './page';

const mocks = vi.hoisted(() => ({
  businessId: 'business-a',
  getNotifications: vi.fn(),
  unreadCount: null as number | null,
  markAsRead: vi.fn(),
  markAllAsRead: vi.fn(),
  push: vi.fn(),
}));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: mocks.push }) }));
vi.mock('@/features/auth/auth-context', () => ({
  useAuth: () => ({
    status: 'authenticated',
    user: { id: 'user-a', business: { id: mocks.businessId } },
  }),
}));
vi.mock('@/features/workspace/workspace-context', () => ({
  useWorkspace: () => ({ activeBusinessId: mocks.businessId }),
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
    markAllAsRead: mocks.markAllAsRead,
  },
}));

const item: NotificationItem = {
  id: 'notice-a',
  vendorId: 'business-a',
  category: 'order_update',
  title: 'Order dispatched',
  message: 'Shipment is moving',
  deepLink: '/orders/order-a',
  isRead: false,
  timestamp: '2026-11-01T00:00:00Z',
};
let client: QueryClient;
beforeEach(() => {
  mocks.unreadCount = null;
  mocks.businessId = 'business-a';
  for (const fn of [
    mocks.getNotifications,
    mocks.markAsRead,
    mocks.markAllAsRead,
    mocks.push,
  ])
    fn.mockReset();
  client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
});
afterEach(() => client.clear());

it('shows a failed read and fetches again for another business', async () => {
  mocks.getNotifications.mockImplementation((businessId: string) =>
    businessId === 'business-a'
      ? Promise.reject(new Error('Unavailable'))
      : Promise.resolve([]),
  );
  const view = render(
    <QueryClientProvider client={client}>
      <NotificationsPage />
    </QueryClientProvider>,
  );
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Notifications could not be loaded',
  );
  expect(
    screen.queryByText('No Notifications in this View'),
  ).not.toBeInTheDocument();
  mocks.businessId = 'business-b';
  view.rerender(
    <QueryClientProvider client={client}>
      <NotificationsPage />
    </QueryClientProvider>,
  );
  await waitFor(() =>
    expect(mocks.getNotifications).toHaveBeenCalledWith('business-b'),
  );
  expect(
    await screen.findByText('No Notifications in this View'),
  ).toBeInTheDocument();
});

it('keeps an unread notification visible when marking it read fails', async () => {
  mocks.getNotifications.mockResolvedValue([item]);
  mocks.markAsRead.mockRejectedValue(new Error('Unavailable'));
  render(
    <QueryClientProvider client={client}>
      <NotificationsPage />
    </QueryClientProvider>,
  );
  fireEvent.click(await screen.findByText('Order dispatched'));
  expect(await screen.findByRole('alert')).toHaveTextContent(
    'Could not mark this notification as read',
  );
  expect(
    screen.getByRole('button', { name: /Mark All as Read \(1\)/i }),
  ).toBeInTheDocument();
  expect(mocks.push).toHaveBeenCalledWith('/orders/order-a');
});

it('retries a failed read and refreshes the list after marking all as read', async () => {
  let read = false;
  mocks.getNotifications
    .mockRejectedValueOnce(new Error('Unavailable'))
    .mockImplementation(async () => [{ ...item, isRead: read }]);
  mocks.markAllAsRead.mockImplementation(async () => {
    read = true;
  });
  render(
    <QueryClientProvider client={client}>
      <NotificationsPage />
    </QueryClientProvider>,
  );
  fireEvent.click(
    await screen.findByRole('button', { name: 'Retry loading notifications' }),
  );
  expect(await screen.findByText('Order dispatched')).toBeInTheDocument();
  fireEvent.click(
    screen.getByRole('button', { name: /Mark All as Read \(1\)/i }),
  );
  await waitFor(() =>
    expect(mocks.markAllAsRead).toHaveBeenCalledWith('business-a'),
  );
  await waitFor(() =>
    expect(
      screen.queryByRole('button', { name: /Mark All as Read/i }),
    ).not.toBeInTheDocument(),
  );
});

it('allows clearing older unread alerts even when the displayed page is read', async () => {
  mocks.unreadCount = 101;
  mocks.getNotifications.mockResolvedValue([{ ...item, isRead: true }]);
  mocks.markAllAsRead.mockResolvedValue(undefined);
  render(
    <QueryClientProvider client={client}>
      <NotificationsPage />
    </QueryClientProvider>,
  );
  const clear = await screen.findByRole('button', {
    name: /Mark All as Read \(101\)/i,
  });
  expect(clear).toBeEnabled();
  fireEvent.click(clear);
  await waitFor(() =>
    expect(mocks.markAllAsRead).toHaveBeenCalledWith('business-a'),
  );
});

it('does not navigate from a delayed notification after switching business', async () => {
  let release!: () => void;
  mocks.getNotifications.mockResolvedValue([item]);
  mocks.markAsRead.mockImplementation(
    () =>
      new Promise<void>((r) => {
        release = r;
      }),
  );
  const view = render(
    <QueryClientProvider client={client}>
      <NotificationsPage />
    </QueryClientProvider>,
  );
  fireEvent.click(await screen.findByText('Order dispatched'));
  await waitFor(() => expect(mocks.markAsRead).toHaveBeenCalled());
  mocks.businessId = 'business-b';
  view.rerender(
    <QueryClientProvider client={client}>
      <NotificationsPage />
    </QueryClientProvider>,
  );
  await waitFor(() =>
    expect(mocks.getNotifications).toHaveBeenCalledWith('business-b'),
  );
  release();
  await waitFor(() => expect(client.isMutating()).toBe(0));
  expect(mocks.push).not.toHaveBeenCalled();
});
