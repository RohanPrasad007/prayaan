import { vtFetch, getActiveBusinessId } from '@/lib/api-client';
import { NotificationItem, NotificationCategory } from '@/types/notification';
import type {
  VendorNotificationRecord,
  VendorNotificationReadResult,
  VendorNotificationReadAllResult,
} from '@vt/api-contract';

function payloadText(
  payload: VendorNotificationRecord['payload'],
  key: string,
): string | undefined {
  const value = payload[key];
  return typeof value === 'string' && value.length > 0 ? value : undefined;
}

function mapKindToCategory(kind?: string): NotificationCategory {
  if (!kind) return 'system';
  const lower = kind.toLowerCase();
  if (lower.includes('order')) return 'order_update';
  if (lower.includes('price')) return 'price_rule';
  if (lower.includes('offer') || lower.includes('negotiation'))
    return 'negotiation_offer';
  if (lower.includes('rfq') || lower.includes('bid')) return 'rfq_bid';
  if (lower.includes('subscription')) return 'subscription';
  return 'system';
}

function vendorNotificationLink(
  payload: VendorNotificationRecord['payload'],
): string {
  const target =
    payloadText(payload, 'deepLink') || payloadText(payload, 'actionUrl');
  const orderId = payloadText(payload, 'orderId');
  if (
    target?.startsWith('/trips/') ||
    target?.startsWith('/transport-requests/')
  ) {
    return orderId ? `/orders/${encodeURIComponent(orderId)}` : '/orders';
  }
  if (target === '/operations/address-changes') return target;
  if (target?.startsWith('/offers/')) return '/negotiations';
  if (
    target &&
    /^\/(?:dashboard|orders|negotiations|notifications|subscription|rfqs|catalogue)(?:\/|$|\?)/.test(
      target,
    ) &&
    !target.includes('\\')
  ) {
    return target;
  }
  return '/notifications';
}

function mapNotifications(
  records: readonly VendorNotificationRecord[],
  bizId: string,
): NotificationItem[] {
  return records.map((n) => {
    const payload = n.payload || {};
    const kindTitle =
      n.kind
        .replace(/_/g, ' ')
        .toLowerCase()
        .replace(/\b\w/g, (c: string) => c.toUpperCase()) || 'System Update';

    return {
      id: n.id,
      vendorId: n.auth_user_id || bizId,
      category: mapKindToCategory(n.kind),
      eventKind: n.kind,
      title: payloadText(payload, 'title') || kindTitle,
      message:
        payloadText(payload, 'message') ||
        payloadText(payload, 'summary') ||
        `Update on ${kindTitle.toLowerCase()}`,
      isRead: Boolean(n.read_at),
      deepLink: vendorNotificationLink(payload),
      timestamp: n.created_at || new Date().toISOString(),
    };
  });
}

export const notificationApiService = {
  async getInboxPage(
    vendorId?: string,
    cursor?: string,
  ): Promise<{
    items: NotificationItem[];
    unreadCount: number | null;
    nextCursor: string | null;
  }> {
    const bizId = vendorId || getActiveBusinessId();
    const response = await vtFetch<readonly VendorNotificationRecord[]>(
      '/api/v1/notifications',
      { params: { cursor } },
    );
    return {
      items: mapNotifications(response.data || [], bizId),
      unreadCount:
        typeof response.unreadCount === 'number' ? response.unreadCount : null,
      nextCursor: response.pageInfo?.nextCursor ?? null,
    };
  },
  async getNotifications(vendorId?: string): Promise<NotificationItem[]> {
    const bizId = vendorId || getActiveBusinessId();
    const res = await vtFetch<readonly VendorNotificationRecord[]>(
      '/api/v1/notifications',
    );
    return mapNotifications(res.data || [], bizId);
  },

  async getUnreadCount(vendorId?: string): Promise<number> {
    const page = await this.getInboxPage(vendorId);
    if (page.unreadCount === null)
      throw new Error('Unread count unavailable. Refresh the inbox.');
    return page.unreadCount;
  },

  async markAsRead(notificationId: string): Promise<void> {
    await vtFetch<VendorNotificationReadResult>(
      `/api/v1/notifications/${notificationId}/read`,
      {
        method: 'POST',
      },
    );
  },

  async markAllAsRead(vendorId?: string): Promise<void> {
    await vtFetch<VendorNotificationReadAllResult>(
      '/api/v1/notifications/read-all',
      {
        method: 'POST',
      },
    );
  },
};
