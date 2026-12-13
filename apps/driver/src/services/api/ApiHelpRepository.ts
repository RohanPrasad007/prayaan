import AsyncStorage from '@/src/storage/compatible-storage';
import * as Crypto from 'expo-crypto';
import type {
  CreateDriverSupportRequest,
  DriverSupportRequest,
} from '@vt/api-contract';
import type { IHelpRepository } from '@/src/repositories/interfaces/IHelpRepository';
import type { Result } from '@/src/models/common';
import type {
  HelpTopic,
  HelpTopicCategory,
  SupportContact,
  SupportRequest,
} from '@/src/models/help';
import { createError, createSuccess } from '@/src/models/common';
import { ACTIVE_DRIVER_KEY } from '@/src/repositories/local/SqliteSyncRepository';
import { ApiError, mobileApi } from './apiClient';

const endpoint = '/api/v1/driver/support-requests';
const categories = [
  'general',
  'breakdown',
  'weighbridge',
  'documentation',
] as const;
type Category = (typeof categories)[number];
type Attempt = { payload: CreateDriverSupportRequest };

function mapRequest(row: DriverSupportRequest): SupportRequest {
  return {
    requestId: row.id,
    clientRequestId: row.client_request_id,
    driverId: row.driver_id,
    tripId: row.trip_id ?? undefined,
    category: row.category,
    subject: row.subject,
    description: row.description,
    createdAt: row.created_at,
    syncStatus: 'confirmed',
    status: row.status,
  };
}

function errorResult<T>(error: unknown, fallback: string): Result<T> {
  return createError(
    error instanceof ApiError ? error.code : 'SUPPORT_REQUEST_UNAVAILABLE',
    error instanceof Error ? error.message : fallback,
    !(error instanceof ApiError) || error.status >= 500 || error.status === 429,
  );
}

export class ApiHelpRepository implements IHelpRepository {
  constructor(private readonly content: IHelpRepository) {}

  getHelpTopics(category?: HelpTopicCategory): Promise<Result<HelpTopic[]>> {
    return this.content.getHelpTopics(category);
  }

  getHelpTopicById(id: string): Promise<Result<HelpTopic>> {
    return this.content.getHelpTopicById(id);
  }

  getSupportContacts(): Promise<Result<SupportContact[]>> {
    return this.content.getSupportContacts();
  }

  private async activeDriverId(): Promise<string | null> {
    return AsyncStorage.getItem(ACTIVE_DRIVER_KEY);
  }

  async getSupportRequests(): Promise<Result<SupportRequest[]>> {
    try {
      const driverId = await this.activeDriverId();
      if (!driverId) return createSuccess([]);
      const rows =
        await mobileApi.get<readonly DriverSupportRequest[]>(endpoint);
      if (!Array.isArray(rows))
        return createError('INVALID_RESPONSE', 'Support history was invalid.');
      if ((await this.activeDriverId()) !== driverId)
        return createError('DRIVER_CHANGED', 'The signed-in driver changed.');
      if (rows.some((row) => row.driver_id !== driverId))
        return createError(
          'INVALID_RESPONSE',
          'Support history belonged to another driver.',
        );
      return createSuccess(rows.map(mapRequest));
    } catch (error) {
      return errorResult(error, 'Could not load support requests.');
    }
  }

  async submitSupportRequest(
    request: Parameters<IHelpRepository['submitSupportRequest']>[0],
  ): Promise<Result<SupportRequest>> {
    const category = request.category as Category;
    const subject = request.subject.trim();
    const description = request.description.trim();
    if (
      !categories.includes(category) ||
      subject.length < 5 ||
      description.length < 10
    )
      return createError(
        'INVALID_REQUEST',
        'Enter a valid category, subject and description.',
      );
    try {
      const driverId = await this.activeDriverId();
      if (!driverId)
        return createError(
          'DRIVER_SESSION_REQUIRED',
          'Sign in to send a support request.',
        );
      if (request.driverId && request.driverId !== driverId)
        return createError(
          'DRIVER_CHANGED',
          'The signed-in driver changed. Reopen Help.',
        );

      const storageKey = `vt_driver_support_attempt:${driverId}`;
      const details = {
        category,
        subject,
        description,
        tripId: request.tripId,
      };
      const stored = await AsyncStorage.getItem(storageKey);
      let previous: Attempt | null = null;
      if (stored) {
        try {
          previous = JSON.parse(stored) as Attempt;
        } catch {
          previous = null;
        }
      }
      const payload: CreateDriverSupportRequest =
        previous?.payload &&
        JSON.stringify({
          category: previous.payload.category,
          subject: previous.payload.subject,
          description: previous.payload.description,
          tripId: previous.payload.tripId,
        }) === JSON.stringify(details)
          ? previous.payload
          : { ...details, clientRequestId: Crypto.randomUUID() };
      // Persist before sending so a lost response can be retried after restart.
      await AsyncStorage.setItem(storageKey, JSON.stringify({ payload }));

      let row: DriverSupportRequest;
      try {
        row = await mobileApi.post<DriverSupportRequest>(endpoint, payload);
      } catch (error) {
        const readback = await this.getSupportRequests();
        const confirmed = readback.success
          ? readback.data.find(
              (item) => item.clientRequestId === payload.clientRequestId,
            )
          : null;
        if (confirmed) {
          await AsyncStorage.removeItem(storageKey).catch(() => undefined);
          return createSuccess(confirmed);
        }
        return errorResult(
          error,
          'Support request was not confirmed. Retry when connected.',
        );
      }
      if (
        (await this.activeDriverId()) !== driverId ||
        row.driver_id !== driverId
      )
        return createError(
          'DRIVER_CHANGED',
          'The signed-in driver changed. Reopen Help.',
        );
      await AsyncStorage.removeItem(storageKey).catch(() => undefined);
      return createSuccess(mapRequest(row));
    } catch (error) {
      return errorResult(error, 'Could not send support request.');
    }
  }
}
