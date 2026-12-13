import type { INotificationRepository } from '@/src/repositories/interfaces/INotificationRepository';
import { type Result, createError, createSuccess } from '@/src/models/common';
import type {
  InAppNotification,
  NotificationType,
  NotificationPriority,
} from '@/src/models/notification';

import { ApiError, mobileApi } from './apiClient';
import { notificationTarget } from '../notificationTarget';
import type {
  DriverNotificationRecord,
  DriverNotificationReadResult,
  DriverNotificationReadAllResult,
} from '@vt/api-contract';

function payloadText(
  payload: DriverNotificationRecord['payload'],
  key: string,
): string | undefined {
  const value = payload[key];
  return typeof value === 'string' && value.length > 0 ? value : undefined;
}

export class ApiNotificationRepository implements INotificationRepository {
  async getNotifications(): Promise<Result<InAppNotification[]>> {
    try {
      const res = await mobileApi.get<readonly DriverNotificationRecord[]>(
        '/api/v1/notifications',
      );
      if (!Array.isArray(res))
        return createError(
          'INVALID_RESPONSE',
          'Notification feed was invalid.',
          true,
        );
      const rows = res;
      const driverId = mobileApi.getVerifiedDriverId();
      if (!driverId)
        return createError(
          'DRIVER_SESSION_REQUIRED',
          'Restore your enrolled Driver identity before reading notifications.',
          true,
        );

      const mapped: InAppNotification[] = rows.map((r) => {
        const payload = r.payload || {};
        const kind = String(r.kind || '').toLowerCase();

        const type: NotificationType = kind.includes('trip')
          ? 'trip'
          : kind.includes('emergency') || kind.includes('sos')
            ? 'emergency'
            : kind.includes('fastag') || kind.includes('toll')
              ? 'fastag'
              : kind.includes('doc') || kind.includes('eway')
                ? 'document'
                : 'general';

        const priority: NotificationPriority = kind.includes('emergency')
          ? 'urgent'
          : kind.includes('variance') || kind.includes('review')
            ? 'high'
            : 'normal';

        const title =
          payloadText(payload, 'title') ||
          kind.replace(/_/g, ' ').toUpperCase() ||
          'Operational Notification';

        const body =
          payloadText(payload, 'message') ||
          payloadText(payload, 'description') ||
          `System alert for event ${kind}`;

        return {
          notificationId: r.id,
          eventKind: r.kind,
          driverId,
          type,
          title,
          body,
          relatedResourceId:
            payloadText(payload, 'aggregateId') ||
            payloadText(payload, 'tripId'),
          target: notificationTarget(String(r.kind || ''), payload),
          priority,
          createdAt: r.created_at || new Date().toISOString(),
          readAt: r.read_at || undefined,
        };
      });

      return createSuccess(mapped);
    } catch (error) {
      return createError(
        error instanceof ApiError ? error.code : 'NOTIFICATIONS_UNAVAILABLE',
        error instanceof Error
          ? error.message
          : 'Could not load notifications.',
        true,
      );
    }
  }

  async markAsRead(notificationId: string): Promise<Result<void>> {
    try {
      await mobileApi.post<DriverNotificationReadResult>(
        `/api/v1/notifications/${encodeURIComponent(notificationId)}/read`,
      );
      return createSuccess(undefined);
    } catch (error) {
      return createError(
        error instanceof ApiError ? error.code : 'NOTIFICATION_READ_FAILED',
        error instanceof Error
          ? error.message
          : 'Could not mark notification as read.',
        true,
      );
    }
  }

  async markAllAsRead(): Promise<Result<void>> {
    try {
      await mobileApi.post<DriverNotificationReadAllResult>(
        '/api/v1/notifications/read-all',
      );
      return createSuccess(undefined);
    } catch (error) {
      return createError(
        error instanceof ApiError ? error.code : 'NOTIFICATIONS_READ_FAILED',
        error instanceof Error
          ? error.message
          : 'Could not mark notifications as read.',
        true,
      );
    }
  }
}
