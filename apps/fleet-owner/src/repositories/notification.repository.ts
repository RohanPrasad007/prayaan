import { createRepositoryProxy } from './base.repository';
import { apiNotificationRepository } from '@/api/repositories/apiNotification.repository';

export type NotificationRepository = typeof apiNotificationRepository;
export const notificationRepository = createRepositoryProxy(
  () => apiNotificationRepository,
);
