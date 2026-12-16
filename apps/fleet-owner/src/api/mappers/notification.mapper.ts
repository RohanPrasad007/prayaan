import {
  FleetNotification,
  NotificationKind,
  NotificationBadgeType,
} from '@/models';

function normalizeKind(rawKind: string): NotificationKind {
  switch (rawKind) {
    case 'POOL_MATCH_INVITED':
    case 'TRANSPORT_REQUEST_CREATED':
    case 'TRANSPORT_REQUEST_AVAILABLE':
    case 'NEW_REQUEST':
      return 'NEW_REQUEST';
    case 'ACK_OVERDUE':
      return 'ACK_OVERDUE';
    case 'DRIVER_SOS':
      return 'DRIVER_SOS';
    case 'DISCREPANCY':
      return 'DISCREPANCY';
    case 'DOCUMENT_REVIEW':
    case 'DRIVER_KYC_SUBMITTED':
      return 'DOCUMENT_REVIEW';
    case 'PAYMENT_CONFIRMED':
      return 'PAYMENT_CONFIRMED';
    default:
      return 'TRIP_UPDATE';
  }
}

function deriveBadge(kind: NotificationKind): NotificationBadgeType {
  switch (kind) {
    case 'ACK_OVERDUE':
      return 'ACK OVERDUE';
    case 'DRIVER_SOS':
      return 'SOS';
    case 'DISCREPANCY':
      return 'DISCREPANCY';
    case 'NEW_REQUEST':
      return 'NEW REQUEST';
    case 'DOCUMENT_REVIEW':
      return 'DOCUMENT';
    case 'TRIP_UPDATE':
      return 'TRIP';
    case 'PAYMENT_CONFIRMED':
      return 'PAYMENT';
    default:
      return 'TRIP';
  }
}

export function mapNotificationFromDb(row: any): FleetNotification {
  const rawPayload = row.payload || row.payload_json || {};
  const payload =
    typeof rawPayload === 'string'
      ? JSON.parse(rawPayload || '{}')
      : rawPayload || {};

  const rawKind = row.kind || row.type || payload.kind || 'TRIP_UPDATE';
  const kind: NotificationKind = normalizeKind(rawKind);
  const createdAt = row.created_at || row.createdAt || new Date().toISOString();
  const dateObj = new Date(createdAt);
  const timestampDisplay =
    row.timestamp_display ||
    row.timestampDisplay ||
    (!isNaN(dateObj.getTime())
      ? dateObj.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
      : '09:00');

  const unread =
    row.status !== undefined
      ? row.status === 'UNREAD'
      : row.unread !== undefined
        ? Boolean(row.unread)
        : row.read_at
          ? false
          : true;

  return {
    id: row.id,
    authUserId: row.auth_user_id || row.user_id || row.authUserId || 'user-001',
    unread,
    kind,
    eventKind: typeof rawKind === 'string' ? rawKind : undefined,
    badgeText: row.badge_text || row.badgeText || deriveBadge(kind),
    title:
      row.title ||
      payload.title ||
      (kind === 'NEW_REQUEST' ? 'New Transport Request' : 'Fleet Notification'),
    message: row.message || row.body || payload.message || '',
    timestampDisplay,
    linkUrl:
      row.link_url ||
      row.action_url ||
      payload.actionUrl ||
      payload.linkUrl ||
      '/transport-requests',
    entityKind:
      row.entity_kind ||
      payload.entityKind ||
      (kind === 'NEW_REQUEST' ? 'REQUEST' : 'ASSIGNMENT'),
    entityId:
      row.entity_id || payload.aggregateId || payload.entityId || row.entityId,
    readAt: row.read_at || row.readAt || null,
    createdAt,
  };
}

export function mapNotificationToDb(notif: Partial<FleetNotification>): any {
  return {
    id: notif.id,
    user_id: notif.authUserId,
    type: notif.kind,
    title: notif.title,
    body: notif.message,
    status: notif.unread ? 'UNREAD' : 'READ',
    action_url: notif.linkUrl,
    read_at: notif.readAt,
    payload_json: JSON.stringify({
      entityKind: notif.entityKind,
      entityId: notif.entityId,
      badgeText: notif.badgeText,
    }),
  };
}
