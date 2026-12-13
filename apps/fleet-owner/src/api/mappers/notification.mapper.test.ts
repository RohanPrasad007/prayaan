import { describe, expect, it } from 'vitest';
import { mapNotificationFromDb } from './notification.mapper';

describe('fleet SOS notification mapping', () => {
  it('keeps the urgent badge and assignment target from a driver alert', () => {
    const notice = mapNotificationFromDb({
      id: '00000000-0000-4000-8000-000000000001',
      auth_user_id: 'fleet-user',
      kind: 'DRIVER_SOS',
      payload: {
        title: 'Driver emergency alert',
        message: 'Call the driver immediately.',
        actionUrl: '/assignments/00000000-0000-4000-8000-000000000002',
      },
      read_at: null,
      created_at: '2026-12-03T10:00:00.000Z',
    });
    expect(notice).toMatchObject({
      kind: 'DRIVER_SOS',
      badgeText: 'SOS',
      unread: true,
      title: 'Driver emergency alert',
      linkUrl: '/assignments/00000000-0000-4000-8000-000000000002',
    });
  });
});
