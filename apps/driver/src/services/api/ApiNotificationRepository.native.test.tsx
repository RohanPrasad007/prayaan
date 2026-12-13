import { ApiNotificationRepository } from './ApiNotificationRepository';
import { ApiError, mobileApi } from './apiClient';

jest.mock('./apiClient', () => {
  class MockApiError extends Error {
    status: number;
    code: string;
    constructor(status: number, code: string, message: string) {
      super(message);
      this.status = status;
      this.code = code;
    }
  }
  return {
    ApiError: MockApiError,
    mobileApi: {
      get: jest.fn(),
      post: jest.fn(),
      getVerifiedDriverId: () => 'driver-a',
    },
  };
});

const api = mobileApi as unknown as { get: jest.Mock; post: jest.Mock };
const id = '550e8400-e29b-41d4-a716-446655440003';

beforeEach(() => {
  jest.resetAllMocks();
});

it('uses the server read timestamp and writes both read actions through the API', async () => {
  api.get.mockResolvedValue([
    {
      id,
      auth_user_id: 'driver-1',
      kind: 'TRIP_ASSIGNED',
      payload: { title: 'New trip', message: 'Trip assigned' },
      created_at: '2026-12-02T10:00:00Z',
      read_at: null,
    },
  ]);
  api.post.mockResolvedValue({});
  const repository = new ApiNotificationRepository();
  const first = await repository.getNotifications();
  expect(first.success && first.data[0].readAt).toBeUndefined();
  expect((await repository.markAsRead(id)).success).toBe(true);
  expect(api.post).toHaveBeenCalledWith(`/api/v1/notifications/${id}/read`);
  expect((await repository.markAllAsRead()).success).toBe(true);
  expect(api.post).toHaveBeenCalledWith('/api/v1/notifications/read-all');
  expect(api.get).toHaveBeenCalledTimes(1);
  api.get.mockResolvedValueOnce([
    {
      id,
      auth_user_id: 'driver-1',
      kind: 'TRIP_ASSIGNED',
      payload: {},
      created_at: '2026-12-02T10:00:00Z',
      read_at: '2026-12-02T10:01:00Z',
    },
  ]);
  const refreshed = await repository.getNotifications();
  expect(refreshed.success && refreshed.data[0].readAt).toBe(
    '2026-12-02T10:01:00Z',
  );
});

it('reports read and mutation failures instead of displaying local success', async () => {
  const repository = new ApiNotificationRepository();
  api.get.mockRejectedValue(new ApiError(503, 'OFFLINE', 'API unavailable'));
  const feed = await repository.getNotifications();
  expect(feed.success).toBe(false);
  if (!feed.success) expect(feed.error.code).toBe('OFFLINE');
  api.post.mockRejectedValue(new ApiError(503, 'OFFLINE', 'API unavailable'));
  expect((await repository.markAsRead(id)).success).toBe(false);
  expect((await repository.markAllAsRead()).success).toBe(false);
});
