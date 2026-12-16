import { UUID, ISODateString } from './common';

export type NotificationKind =
  | 'ACK_OVERDUE'
  | 'DISCREPANCY'
  | 'NEW_REQUEST'
  | 'DOCUMENT_REVIEW'
  | 'TRIP_UPDATE'
  | 'DRIVER_SOS'
  | 'PAYMENT_CONFIRMED';

export type NotificationBadgeType =
  | 'ACK OVERDUE'
  | 'DISCREPANCY'
  | 'NEW REQUEST'
  | 'DOCUMENT'
  | 'TRIP'
  | 'SOS'
  | 'PAYMENT';

export interface FleetNotification {
  id: UUID;
  authUserId: string;
  unread: boolean;
  kind: NotificationKind;
  eventKind?: string; // Original server event identity, separate from UI grouping.
  badgeText: NotificationBadgeType;
  title: string; // e.g. "Acknowledgement overdue"
  message: string; // e.g. "TR-0131 not acknowledged within 1 hour"
  timestampDisplay: string; // e.g. "09:41"
  linkUrl: string; // e.g. "/assignments/TR-2026-0131"

  // Contextual target identifiers
  entityKind?: 'ASSIGNMENT' | 'REQUEST' | 'VEHICLE' | 'DRIVER' | 'SUBSCRIPTION';
  entityId?: UUID | string;

  readAt?: ISODateString | null;
  createdAt: ISODateString;
}
