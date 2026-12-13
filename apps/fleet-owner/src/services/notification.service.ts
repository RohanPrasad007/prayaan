import { notificationRepository, NotificationRepository } from '@/repositories';
import {
  FleetNotification,
  NotificationKind,
  NotificationBadgeType,
} from '@/models';
import { OperationFeedback, executeSafeOperation } from './operationFeedback';

/**
 * Operational Notification Service (PRD 0.16 & PRD 5.10).
 *
 * Responsibilities:
 * - Manages operational alerts (overdue acknowledgements, discrepancies, requests).
 * - Tracks read/unread notification states.
 * - Computes unread badge counts for headers and sidebars.
 * - Generates notifications from local demo events with deduplication.
 */
export class NotificationService {
  constructor(private repo: NotificationRepository = notificationRepository) {}

  /**
   * Retrieves all notifications in chronological order.
   */
  async listNotifications(businessId?: string): Promise<FleetNotification[]> {
    return this.repo.getAll(businessId);
  }

  async getInboxPage(businessId?: string, cursor?: string) {
    return this.repo.getInboxPage(businessId, cursor);
  }

  /**
   * Returns current count of unread notifications.
   */
  async getUnreadCount(businessId?: string): Promise<number> {
    return this.repo.getUnreadCount(businessId);
  }

  /**
   * Generates a new operational notification with deduplication (PRD 5.10).
   */
  async generateNotification(params: {
    kind: NotificationKind;
    badgeText: NotificationBadgeType;
    title: string;
    message: string;
    linkUrl: string;
    entityKind?: FleetNotification['entityKind'];
    entityId?: string;
  }): Promise<FleetNotification> {
    return this.repo.generateNotification(params);
  }

  /**
   * Safe notification generation with feedback.
   */
  async safeGenerateNotification(params: {
    kind: NotificationKind;
    badgeText: NotificationBadgeType;
    title: string;
    message: string;
    linkUrl: string;
    entityKind?: FleetNotification['entityKind'];
    entityId?: string;
  }): Promise<OperationFeedback<FleetNotification>> {
    return executeSafeOperation(
      'Generate notification',
      () => this.repo.generateNotification(params),
      (n) => `Notification created: "${n.title}".`,
    );
  }

  /**
   * Marks a single notification as read (PRD 5.11).
   */
  async markAsRead(
    id: string,
    businessId?: string,
  ): Promise<FleetNotification> {
    return this.repo.markAsRead(id, businessId);
  }

  /**
   * Safe mark-as-read with feedback.
   */
  async safeMarkAsRead(
    id: string,
  ): Promise<OperationFeedback<FleetNotification>> {
    return executeSafeOperation(
      'Mark notification as read',
      () => this.repo.markAsRead(id),
      () => 'Notification marked as read.',
    );
  }

  /**
   * Marks all operational notifications as read (PRD 5.11).
   */
  async markAllAsRead(businessId?: string): Promise<void> {
    return this.repo.markAllAsRead(businessId);
  }

  /**
   * Clears all notifications (for testing empty states).
   */
  async clearAll(): Promise<void> {
    return this.repo.clearAll();
  }
}

export const notificationService = new NotificationService();
