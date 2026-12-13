import { beforeEach, afterEach, expect, it, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { NotificationsPage } from '@/app/(portal)/notifications/view';

const mocks = vi.hoisted(() => ({
  business: 'fleet-a',
  getPage: vi.fn(),
  markAll: vi.fn(),
  markRead: vi.fn(),
  navigate: vi.fn(),
}));
vi.mock('@/context/AuthContext', () => ({
  useAuth: () => ({ session: { user: { userId: 'dispatcher' } } }),
}));
vi.mock('@/api/repositories/apiOwner.repository', () => ({
  apiOwnerRepository: { getActiveBusinessId: () => mocks.business },
}));
vi.mock('@/lib/navigation', () => ({ useNavigate: () => mocks.navigate }));
vi.mock('@/services/notification.service', () => ({
  notificationService: {
    getInboxPage: mocks.getPage,
    markAllAsRead: mocks.markAll,
    markAsRead: mocks.markRead,
  },
}));
let client: QueryClient;
beforeEach(() => {
  mocks.business = 'fleet-a';
  vi.clearAllMocks();
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
});
afterEach(() => client.clear());
const notice = (title: string, unread = false) => ({
  id: title,
  authUserId: 'dispatcher',
  unread,
  kind: 'DRIVER_SOS',
  badgeText: 'SOS',
  title,
  message: 'controlled alert',
  timestampDisplay: 'now',
  linkUrl: '/transport-requests',
  createdAt: '2026-12-13T00:00:00Z',
});
const view = () => (
  <QueryClientProvider client={client}>
    <NotificationsPage />
  </QueryClientProvider>
);

it('uses the full count when this page is read, exposes the older SOS and clears only the starting scope', async () => {
  let cleared = false;
  mocks.getPage.mockImplementation(
    async (_business: string, cursor?: string) => ({
      items: [
        notice(
          cursor ? 'Older SOS' : 'Newest read alert',
          !!cursor && !cleared,
        ),
      ],
      unreadCount: cleared ? 0 : 1,
      nextCursor: cursor ? null : 'older-a',
    }),
  );
  mocks.markAll.mockImplementation(async () => {
    cleared = true;
  });
  render(view());
  await screen.findByText('Newest read alert');
  expect(screen.getByTestId('unread-count')).toHaveTextContent('1');
  expect(screen.getByRole('button', { name: 'Mark All Read' })).toBeEnabled();
  fireEvent.click(screen.getByRole('button', { name: 'Older notifications' }));
  await screen.findByText('Older SOS');
  expect(mocks.getPage).toHaveBeenCalledWith('fleet-a', 'older-a');
  fireEvent.click(screen.getByRole('button', { name: 'Mark All Read' }));
  await waitFor(() => expect(mocks.markAll).toHaveBeenCalledWith('fleet-a'));
  await waitFor(() =>
    expect(screen.getByTestId('unread-count')).toHaveTextContent('0'),
  );
});

it('drops another business cursor and never shows its late page after switching scope', async () => {
  let release!: (value: unknown) => void;
  mocks.getPage.mockImplementation((business: string, cursor?: string) =>
    business === 'fleet-b'
      ? Promise.resolve({
          items: [notice('Business B only')],
          unreadCount: 2,
          nextCursor: null,
        })
      : cursor
        ? new Promise((r) => {
            release = r;
          })
        : Promise.resolve({
            items: [notice('Business A')],
            unreadCount: 1,
            nextCursor: 'older-a',
          }),
  );
  const rendered = render(view());
  await screen.findByText('Business A');
  fireEvent.click(screen.getByRole('button', { name: 'Older notifications' }));
  await waitFor(() =>
    expect(mocks.getPage).toHaveBeenCalledWith('fleet-a', 'older-a'),
  );
  mocks.business = 'fleet-b';
  rendered.rerender(view());
  await screen.findByText('Business B only');
  release({
    items: [notice('Private A late')],
    unreadCount: 99,
    nextCursor: null,
  });
  await waitFor(() =>
    expect(screen.getByTestId('unread-count')).toHaveTextContent('2'),
  );
  expect(screen.queryByText('Private A late')).not.toBeInTheDocument();
  expect(mocks.getPage).toHaveBeenCalledWith('fleet-b', undefined);
});

it('does not navigate using the old business after a delayed read-one response', async () => {
  let release!: (value: unknown) => void;
  mocks.getPage.mockImplementation(async (business: string) => ({
    items: [notice(business, true)],
    unreadCount: 1,
    nextCursor: null,
  }));
  mocks.markRead.mockImplementation(
    () =>
      new Promise((r) => {
        release = r;
      }),
  );
  const rendered = render(view());
  fireEvent.click(await screen.findByText('fleet-a'));
  await waitFor(() => expect(mocks.markRead).toHaveBeenCalled());
  mocks.business = 'fleet-b';
  rendered.rerender(view());
  await screen.findByText('fleet-b');
  release(notice('fleet-a'));
  await waitFor(() => expect(client.isMutating()).toBe(0));
  expect(mocks.navigate).not.toHaveBeenCalled();
});
