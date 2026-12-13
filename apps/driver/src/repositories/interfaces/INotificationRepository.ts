import type { Result } from '@/src/models/common';
import type { InAppNotification } from '@/src/models/notification';

export interface INotificationRepository {
  getNotifications(): Promise<Result<InAppNotification[]>>;
  markAsRead(notificationId: string): Promise<Result<void>>;
  markAllAsRead(): Promise<Result<void>>;
}

