import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiNotificationRepository } from '@/api/repositories/apiNotification.repository';
import { apiOwnerRepository } from '@/api/repositories/apiOwner.repository';
import { httpClient } from '@/api/client/httpClient';

afterEach(() => vi.restoreAllMocks());

describe('connected fleet notifications', () => {
  it('finds a notification in the scoped API feed and propagates feed failures', async () => {
    const repository = new ApiNotificationRepository();
    vi.spyOn(apiOwnerRepository, 'getActiveBusinessId').mockReturnValue(
      'business-1',
    );
    const get = vi
      .spyOn(httpClient, 'get')
      .mockResolvedValueOnce([{ id: 'notification-1', title: 'Trip update' }])
      .mockRejectedValueOnce(new Error('feed unavailable'));

    await expect(repository.getById('notification-1')).resolves.toMatchObject({
      id: 'notification-1',
    });
    await expect(repository.getById('notification-1')).rejects.toThrow(
      'feed unavailable',
    );
    expect(get).toHaveBeenCalledWith(
      '/api/v1/fleet-businesses/business-1/notifications',
    );
  });

  it('binds read actions to the starting business even after selection changes', async () => {
    const repository = new ApiNotificationRepository();
    vi.spyOn(apiOwnerRepository, 'getActiveBusinessId').mockReturnValue(
      'business-b',
    );
    const patch = vi.spyOn(httpClient, 'patch').mockResolvedValue({
      id: 'notification-1',
      read_at: '2026-12-04T00:00:00Z',
    });
    const post = vi.spyOn(httpClient, 'post').mockResolvedValue({
      updatedCount: 1,
    });

    await repository.markAsRead('notification-1', 'business-a');
    await repository.markAllAsRead('business-a');
    expect(patch).toHaveBeenCalledWith(
      '/api/v1/fleet-businesses/business-a/notifications/notification-1/read',
      { read: true },
    );
    expect(post).toHaveBeenCalledWith(
      '/api/v1/fleet-businesses/business-a/notifications/read-all',
      {},
    );
  });

  it('counts only unread rows from the requested Fleet business', async () => {
    const repository = new ApiNotificationRepository();
    const get = vi.spyOn(httpClient, 'get').mockResolvedValue({
      data: [
        { id: 'notice-a', read_at: null },
        { id: 'notice-b', read_at: '2026-12-04T00:00:00Z' },
      ],
      unreadCount: 101,
      pageInfo: { nextCursor: 'older' },
    });
    await expect(repository.getUnreadCount('business-a')).resolves.toBe(101);
    expect(get).toHaveBeenCalledWith(
      '/api/v1/fleet-businesses/business-a/notifications',
      { preserveEnvelope: true, params: { cursor: undefined } },
    );
  });
});
