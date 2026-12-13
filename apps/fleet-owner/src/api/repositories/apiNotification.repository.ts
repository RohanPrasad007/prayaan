import { httpClient } from '../client/httpClient';
import { FleetNotification } from '@/models';
import {
  mapNotificationFromDb,
  mapNotificationToDb,
} from '../mappers/notification.mapper';
import { EntityNotFoundError } from '@/repositories/errors';
import { apiOwnerRepository } from './apiOwner.repository';
import { ValidationError } from '@/repositories/errors';

export class ApiNotificationRepository {
  private fleetBusinessId(selectedBusinessId?: string): string {
    const businessId =
      selectedBusinessId ?? apiOwnerRepository.getActiveBusinessId();
    if (!businessId)
      throw new ValidationError(
        'FleetNotification',
        'Active fleet business is required.',
      );
    return businessId;
  }

  async getAll(selectedBusinessId?: string): Promise<FleetNotification[]> {
    const businessId = this.fleetBusinessId(selectedBusinessId);
    const list = await httpClient.get<any[]>(
      `/api/v1/fleet-businesses/${encodeURIComponent(businessId)}/notifications`,
    );
    if (!Array.isArray(list))
      throw new Error('Invalid notification list response.');
    return list.map(mapNotificationFromDb);
  }

  async getUnreadCount(selectedBusinessId?: string): Promise<number> {
    const page = await this.getInboxPage(selectedBusinessId);
    if (page.unreadCount === null)
      throw new Error('Unread count unavailable. Refresh the inbox.');
    return page.unreadCount;
  }

  async getInboxPage(
    selectedBusinessId?: string,
    cursor?: string,
  ): Promise<{
    items: FleetNotification[];
    unreadCount: number | null;
    nextCursor: string | null;
  }> {
    const businessId = this.fleetBusinessId(selectedBusinessId);
    const page = await httpClient.get<{
      data: any[];
      unreadCount?: number;
      pageInfo?: { nextCursor: string | null };
    }>(
      `/api/v1/fleet-businesses/${encodeURIComponent(businessId)}/notifications`,
      { preserveEnvelope: true, params: { cursor } },
    );
    if (!Array.isArray(page.data))
      throw new Error('Invalid notification page response.');
    return {
      items: page.data.map(mapNotificationFromDb),
      unreadCount:
        typeof page.unreadCount === 'number' ? page.unreadCount : null,
      nextCursor: page.pageInfo?.nextCursor ?? null,
    };
  }

  async getById(id: string): Promise<FleetNotification | null> {
    const notifications = await this.getAll();
    return notifications.find((notification) => notification.id === id) || null;
  }

  async getByIdOrFail(id: string): Promise<FleetNotification> {
    const item = await this.getById(id);
    if (!item) {
      throw new EntityNotFoundError('FleetNotification', id);
    }
    return item;
  }

  async query(
    filter: (item: FleetNotification) => boolean,
  ): Promise<FleetNotification[]> {
    const all = await this.getAll();
    return all.filter(filter);
  }

  async create(data: Partial<FleetNotification>): Promise<FleetNotification> {
    const payload = mapNotificationToDb(data);
    const created = await httpClient.post<any>(
      '/api/v1/notifications',
      payload,
    );
    return mapNotificationFromDb(created);
  }

  async update(
    id: string,
    data: Partial<FleetNotification>,
  ): Promise<FleetNotification> {
    const payload = mapNotificationToDb(data);
    const updated = await httpClient.patch<any>(
      `/api/v1/notifications/${encodeURIComponent(id)}`,
      payload,
    );
    return mapNotificationFromDb(updated);
  }

  async delete(id: string): Promise<boolean> {
    await httpClient.delete(`/api/v1/notifications/${encodeURIComponent(id)}`);
    return true;
  }

  async generateNotification(params: {
    kind: FleetNotification['kind'];
    badgeText: FleetNotification['badgeText'];
    title: string;
    message: string;
    linkUrl: string;
    entityKind?: FleetNotification['entityKind'];
    entityId?: string;
  }): Promise<FleetNotification> {
    const all = await this.getAll();
    const existing = all.find(
      (n) =>
        n.unread && n.kind === params.kind && n.entityId === params.entityId,
    );
    if (existing) {
      return existing;
    }

    const now = new Date();
    const timestampDisplay = now.toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });

    const newNotification: FleetNotification = {
      id: `notif-${Date.now()}`,
      authUserId: 'user-001',
      unread: true,
      kind: params.kind,
      badgeText: params.badgeText,
      title: params.title,
      message: params.message,
      timestampDisplay,
      linkUrl: params.linkUrl,
      entityKind: params.entityKind,
      entityId: params.entityId,
      createdAt: now.toISOString(),
    };

    return this.create(newNotification);
  }

  async markAsRead(
    id: string,
    selectedBusinessId?: string,
  ): Promise<FleetNotification> {
    const businessId = this.fleetBusinessId(selectedBusinessId);
    const res = await httpClient.patch<any>(
      `/api/v1/fleet-businesses/${encodeURIComponent(businessId)}/notifications/${encodeURIComponent(id)}/read`,
      { read: true },
    );
    return mapNotificationFromDb(res);
  }

  async markAllAsRead(selectedBusinessId?: string): Promise<void> {
    const businessId = this.fleetBusinessId(selectedBusinessId);
    await httpClient.post(
      `/api/v1/fleet-businesses/${encodeURIComponent(businessId)}/notifications/read-all`,
      {},
    );
  }

  async clearAll(): Promise<void> {
    await httpClient.delete('/api/v1/notifications');
  }
}

export const apiNotificationRepository = new ApiNotificationRepository();
