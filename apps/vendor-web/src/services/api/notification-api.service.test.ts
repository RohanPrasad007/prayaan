import { afterAll, afterEach, beforeAll, expect, it } from 'vitest';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { ApiError } from '@/lib/api-client';
import { notificationApiService } from './notification-api.service';

const failure = () =>
  HttpResponse.json(
    {
      error: {
        code: 'DATABASE_UNAVAILABLE',
        message: 'Notifications unavailable',
      },
    },
    { status: 503 },
  );
const server = setupServer(
  http.get('*/api/v1/notifications', failure),
  http.post('*/api/v1/notifications/:id/read', failure),
  http.post('*/api/v1/notifications/read-all', failure),
);
beforeAll(() => server.listen());
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

it('keeps authoritative account unread totals independent from a read page and forwards the opaque cursor', async () => {
  let seen = '';
  server.use(
    http.get('*/api/v1/notifications', ({ request }) => {
      seen = new URL(request.url).searchParams.get('cursor') ?? '';
      return HttpResponse.json({
        data: [],
        unreadCount: 101,
        pageInfo: { nextCursor: 'older-account' },
      });
    }),
  );
  expect(
    await notificationApiService.getInboxPage(
      'business-a',
      'opaque-account-cursor',
    ),
  ).toEqual({ items: [], unreadCount: 101, nextCursor: 'older-account' });
  expect(seen).toBe('opaque-account-cursor');
  expect(await notificationApiService.getUnreadCount('business-b')).toBe(101);
});

it('propagates connected notification read and mutation failures', async () => {
  const expected = {
    status: 503,
    code: 'DATABASE_UNAVAILABLE',
  } satisfies Partial<ApiError>;
  await expect(
    notificationApiService.getNotifications('business-a'),
  ).rejects.toMatchObject(expected);
  await expect(
    notificationApiService.markAsRead('notification-a'),
  ).rejects.toMatchObject(expected);
  await expect(
    notificationApiService.markAllAsRead('business-a'),
  ).rejects.toMatchObject(expected);
});

it('maps backend notification targets to available Vendor screens', async () => {
  server.use(
    http.get('*/api/v1/notifications', () =>
      HttpResponse.json({
        data: [
          {
            id: 'order-notice',
            auth_user_id: 'user-a',
            kind: 'ORDER_PLACED',
            payload: { title: 'Order', actionUrl: '/orders/order-1' },
            read_at: null,
            created_at: '2026-12-06T00:00:00Z',
          },
          {
            id: 'trip-notice',
            auth_user_id: 'user-a',
            kind: 'CONSIGNMENT_DELIVERED',
            payload: {
              title: 'Delivered',
              actionUrl: '/trips/trip-1',
              orderId: 'order-2',
            },
            read_at: null,
            created_at: '2026-12-06T00:00:00Z',
          },
          {
            id: 'offer-notice',
            auth_user_id: 'user-a',
            kind: 'OFFER_MESSAGE_SENT',
            payload: { title: 'Offer', actionUrl: '/offers/offer-1' },
            read_at: null,
            created_at: '2026-12-06T00:00:00Z',
          },
          {
            id: 'unsafe-notice',
            auth_user_id: 'user-a',
            kind: 'SYSTEM',
            payload: { title: 'Unknown', actionUrl: 'https://example.com' },
            read_at: null,
            created_at: '2026-12-06T00:00:00Z',
          },
        ],
      }),
    ),
  );
  const notices = await notificationApiService.getNotifications('business-a');
  expect(notices.map((notice) => notice.deepLink)).toEqual([
    '/orders/order-1',
    '/orders/order-2',
    '/negotiations',
    '/notifications',
  ]);
});
