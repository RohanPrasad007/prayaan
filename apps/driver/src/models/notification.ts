/**
 * In-App Notification and Telematics Alerts Models
 */

export type NotificationType =
  'trip' | 'document' | 'fastag' | 'emergency' | 'general';

export type NotificationPriority = 'low' | 'normal' | 'high' | 'urgent';

export type DriverNotificationTarget =
  | {
      kind: 'trip' | 'document' | 'incident' | 'assignment';
      id: string;
      consignmentId?: string;
    }
  | { kind: 'sos' | 'kyc' | 'help' };

export interface InAppNotification {
  notificationId: string;
  /** Stable API event kind; stored notice text remains verbatim. */
  eventKind?: string;
  driverId: string;
  type: NotificationType;
  title: string;
  body: string;
  relatedResourceId?: string;
  target?: DriverNotificationTarget;
  priority: NotificationPriority;
  createdAt: string;
  readAt?: string;
}
