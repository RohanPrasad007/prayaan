import { beforeEach, afterEach, expect, it, vi } from 'vitest';
import {
  act,
  render,
  screen,
  fireEvent,
  waitFor,
} from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { NotificationsPage } from '@/app/(portal)/notifications/view';
import { FleetLanguageProvider } from '@/app/language-provider';
import { LanguageSelector } from '@vt/ui/components/language-selector';
import { notificationKindKey } from '@/i18n/notifications';

const mocks = vi.hoisted(() => ({
  business: 'fleet-a',
  actor: 'dispatcher',
  getPage: vi.fn(),
  markAll: vi.fn(),
  markRead: vi.fn(),
  navigate: vi.fn(),
  success: vi.fn(),
  error: vi.fn(),
}));
vi.mock('sonner', () => ({
  toast: { success: mocks.success, error: mocks.error },
}));
vi.mock('@/context/AuthContext', () => ({
  useAuth: () => ({ session: { user: { userId: mocks.actor } } }),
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
  mocks.actor = 'dispatcher';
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
  <FleetLanguageProvider>
    <LanguageSelector />
    <QueryClientProvider client={client}>
      <NotificationsPage />
    </QueryClientProvider>
  </FleetLanguageProvider>
);
async function language(value: string) {
  await act(async () => {
    fireEvent.change(screen.getByTestId('vt-language-selector'), {
      target: { value },
    });
  });
}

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

it('keeps original records, cursor, selected scope and cached payload while translating controls without new calls', async () => {
  const record = notice('Original source title', true);
  record.message = 'Original source message_123';
  mocks.getPage.mockImplementation(
    async (_business: string, cursor?: string) => ({
      items: [record],
      unreadCount: 7,
      nextCursor: cursor ? null : 'original-cursor',
    }),
  );
  render(view());
  await screen.findByText(record.title);
  fireEvent.click(screen.getByRole('button', { name: 'Older notifications' }));
  await waitFor(() =>
    expect(mocks.getPage).toHaveBeenCalledWith('fleet-a', 'original-cursor'),
  );
  const before = mocks.getPage.mock.calls.length;
  await language('hi');
  expect(screen.getByRole('heading', { name: 'सूचनाएँ' })).toBeVisible();
  await language('kn');
  expect(screen.getByTestId('notifications-page')).toHaveAttribute(
    'lang',
    'kn-IN',
  );
  expect(screen.getByRole('heading', { name: 'ಅಧಿಸೂಚನೆಗಳು' })).toBeVisible();
  expect(screen.getByText('ಚಾಲಕ ತುರ್ತು ಸೂಚನೆ')).toBeVisible();
  expect(screen.getByText(record.message)).toBeVisible();
  expect(screen.getByText(record.title)).toBeVisible();
  expect(mocks.getPage).toHaveBeenCalledTimes(before);
  expect(mocks.markRead).not.toHaveBeenCalled();
  expect(mocks.markAll).not.toHaveBeenCalled();
  expect(
    client.getQueryData([
      'fleet',
      'notifications',
      'dispatcher',
      'fleet-a',
      'page',
      'original-cursor',
    ]),
  ).toEqual({ items: [record], unreadCount: 7, nextCursor: null });
  expect(record.timestampDisplay).toBe('now');
  expect(document.querySelector('time')).toHaveAttribute(
    'datetime',
    record.createdAt,
  );
  expect(notificationKindKey('toString')).toBeUndefined();
});

it('bounds failed read-one recovery, retains the original target, and permits only explicit retry after language changes', async () => {
  const record = notice('Original notice', true);
  mocks.getPage.mockResolvedValue({
    items: [record],
    unreadCount: 1,
    nextCursor: null,
  });
  mocks.markRead.mockRejectedValueOnce(
    new Error('Private upstream bank and account detail'),
  );
  render(view());
  fireEvent.click(await screen.findByText(record.title));
  await screen.findByRole('alert');
  expect(screen.getByRole('alert')).toHaveTextContent(
    'Could not mark this notification as read',
  );
  expect(screen.queryByText(/Private upstream/)).not.toBeInTheDocument();
  await language('kn');
  expect(screen.getByRole('alert')).toHaveTextContent('ಗುರುತಿಸಲಾಗಲಿಲ್ಲ');
  expect(mocks.markRead).toHaveBeenCalledTimes(1);
  expect(mocks.navigate).not.toHaveBeenCalled();
  mocks.markRead.mockResolvedValue({ ...record, unread: false });
  fireEvent.click(screen.getByText(record.title));
  await waitFor(() =>
    expect(mocks.navigate).toHaveBeenCalledWith('/transport-requests'),
  );
  expect(mocks.markRead).toHaveBeenLastCalledWith(record.id, 'fleet-a');
});

it('holds one explicit Mark All Read through locale changes and suppresses late success after account replacement', async () => {
  let release!: () => void;
  mocks.getPage.mockResolvedValue({
    items: [notice('Source alert', true)],
    unreadCount: 1,
    nextCursor: null,
  });
  mocks.markAll.mockImplementation(
    () =>
      new Promise<void>((r) => {
        release = r;
      }),
  );
  const rendered = render(view());
  await screen.findByText('Source alert');
  const button = screen.getByRole('button', { name: 'Mark All Read' });
  fireEvent.click(button);
  fireEvent.click(button);
  await language('hi');
  expect(
    screen.getByRole('button', { name: 'पढ़ा हुआ चिह्नित हो रहा है...' }),
  ).toBeDisabled();
  expect(mocks.markAll).toHaveBeenCalledTimes(1);
  mocks.actor = 'separate-account';
  rendered.rerender(view());
  await act(async () => {
    release();
  });
  await waitFor(() => expect(client.isMutating()).toBe(0));
  expect(mocks.markAll).toHaveBeenCalledWith('fleet-a');
  expect(mocks.success).not.toHaveBeenCalled();
  expect(mocks.error).not.toHaveBeenCalled();
});

it('does not report caught-up for an empty page with unread elsewhere and shows bounded stale-load recovery', async () => {
  mocks.getPage.mockResolvedValue({
    items: [],
    unreadCount: 5,
    nextCursor: 'older',
  });
  render(view());
  await screen.findByText('No notifications on this page');
  expect(screen.getByText('CURRENT PAGE')).toBeVisible();
  expect(screen.queryByText('ALL CAUGHT UP')).not.toBeInTheDocument();
  mocks.getPage.mockRejectedValue(
    new Error('Private notification database detail'),
  );
  await act(async () => {
    await client.invalidateQueries({ queryKey: ['fleet', 'notifications'] });
  });
  await screen.findByRole('alert');
  expect(screen.getByRole('alert')).toHaveTextContent('last confirmed inbox');
  expect(screen.getByRole('alert')).toHaveTextContent(
    'FLEET_NOTIFICATIONS_UNAVAILABLE',
  );
  await language('kn');
  expect(screen.getByTestId('unread-count')).toHaveTextContent('5');
  expect(screen.queryByText(/Private notification/)).not.toBeInTheDocument();
  const calls = mocks.getPage.mock.calls.length;
  await language('hi');
  expect(mocks.getPage).toHaveBeenCalledTimes(calls);
  mocks.getPage.mockResolvedValue({
    items: [],
    unreadCount: 0,
    nextCursor: null,
  });
  fireEvent.click(screen.getByRole('button', { name: 'फिर प्रयास करें' }));
  await waitFor(() =>
    expect(screen.queryByRole('alert')).not.toBeInTheDocument(),
  );
  expect(screen.getByTestId('unread-count')).toHaveTextContent('0');
});

it('localizes initial failure and unknown unread totals without rendering private server prose or inventing a count', async () => {
  mocks.getPage.mockRejectedValue(
    new Error('Private account notification detail'),
  );
  render(view());
  await screen.findByText('FLEET_NOTIFICATIONS_UNAVAILABLE');
  expect(screen.queryByText(/Private account/)).not.toBeInTheDocument();
  const count = mocks.getPage.mock.calls.length;
  await language('kn');
  expect(mocks.getPage).toHaveBeenCalledTimes(count);
  mocks.getPage.mockResolvedValue({
    items: [],
    unreadCount: null,
    nextCursor: null,
  });
  fireEvent.click(screen.getByRole('button', { name: 'ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ' }));
  await screen.findByText('ಓದದ ಸೂಚನೆಗಳ ಸಂಖ್ಯೆ ಲಭ್ಯವಿಲ್ಲ');
  expect(screen.getByTestId('unread-count')).toHaveTextContent('?');
  expect(screen.queryByText('0')).not.toBeInTheDocument();
});

it('uses the current locale for late same-scope Mark All Read feedback without private exception prose', async () => {
  let reject!: (error: Error) => void;
  mocks.getPage.mockResolvedValue({
    items: [],
    unreadCount: 1,
    nextCursor: null,
  });
  mocks.markAll.mockImplementation(
    () =>
      new Promise<void>((_resolve, fail) => {
        reject = fail;
      }),
  );
  render(view());
  fireEvent.click(await screen.findByRole('button', { name: 'Mark All Read' }));
  await language('kn');
  await act(async () => {
    reject(new Error('Private bank reference'));
  });
  await waitFor(() =>
    expect(mocks.error).toHaveBeenCalledWith(
      'ಅಧಿಸೂಚನೆಗಳನ್ನು ಓದಿರುವುದಾಗಿ ಗುರುತಿಸಲಾಗಲಿಲ್ಲ. ನೀವೇ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.',
    ),
  );
  expect(mocks.success).not.toHaveBeenCalled();
  expect(mocks.markAll).toHaveBeenCalledTimes(1);
});

it('suppresses late read-all feedback when the private inbox unmounts during account replacement', async () => {
  let release!: () => void;
  mocks.getPage.mockResolvedValue({
    items: [],
    unreadCount: 1,
    nextCursor: null,
  });
  mocks.markAll.mockImplementation(
    () =>
      new Promise<void>((r) => {
        release = r;
      }),
  );
  const rendered = render(view());
  fireEvent.click(await screen.findByRole('button', { name: 'Mark All Read' }));
  await waitFor(() => expect(mocks.markAll).toHaveBeenCalledTimes(1));
  rendered.unmount();
  await act(async () => {
    release();
  });
  await waitFor(() => expect(client.isMutating()).toBe(0));
  expect(mocks.success).not.toHaveBeenCalled();
  expect(mocks.error).not.toHaveBeenCalled();
});
