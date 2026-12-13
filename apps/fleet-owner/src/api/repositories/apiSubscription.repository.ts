import { httpClient, generateIdempotencyKey } from '../client/httpClient';
import { Subscription, SimulatedTransaction, PaymentMethod } from '@/models';
import {
  mapSubscriptionFromDb,
  mapTransactionFromDb,
} from '../mappers/subscription.mapper';
import { apiOwnerRepository } from './apiOwner.repository';
import { ValidationError } from '@/repositories/errors';

export class ApiSubscriptionRepository {
  async getAllSubscriptions(): Promise<Subscription[]> {
    return this.getAll();
  }

  async getAll(): Promise<Subscription[]> {
    const businessId = apiOwnerRepository.getActiveBusinessId();
    if (!businessId) return [];

    const res = await httpClient.get<any>('/api/v1/subscriptions', {
      params: { businessId },
    });
    if (Array.isArray(res)) {
      return res.map(mapSubscriptionFromDb);
    }
    if (
      res &&
      typeof res === 'object' &&
      !Array.isArray(res) &&
      (res.id || res.businessId || res.hasActiveSubscription !== undefined)
    ) {
      return [mapSubscriptionFromDb(res)];
    }
    throw new Error('Invalid subscription response.');
  }

  async getById(_id: string): Promise<Subscription | null> {
    throw new ValidationError(
      'Subscription',
      'Subscription ID lookup is unavailable in connected mode.',
    );
  }

  async getCurrentSubscription(): Promise<Subscription> {
    const businessId = apiOwnerRepository.getActiveBusinessId();
    if (!businessId) {
      throw new ValidationError(
        'Subscription',
        'Select a fleet business first.',
      );
    }
    const data = await httpClient.get<any>('/api/v1/subscriptions/current', {
      params: { businessId },
    });
    if (
      data &&
      (data.id || data.hasActiveSubscription !== undefined || data.status)
    ) {
      return mapSubscriptionFromDb({
        ...data,
        business_id: data.business_id || data.businessId || businessId,
      });
    }
    throw new Error('Invalid current subscription response.');
  }

  async getSubscriptionForDriver(
    _driverId: string,
  ): Promise<Subscription | null> {
    throw new ValidationError(
      'Subscription',
      'Driver subscription lookup is unavailable in connected mode.',
    );
  }

  async getPaymentHistory(): Promise<SimulatedTransaction[]> {
    const businessId = apiOwnerRepository.getActiveBusinessId();
    if (!businessId) return [];

    const list = await httpClient.get<any[]>(
      '/api/v1/subscriptions/transactions',
      {
        params: { businessId },
      },
    );
    if (Array.isArray(list)) {
      return list.map(mapTransactionFromDb);
    }
    throw new Error('Invalid subscription transaction response.');
  }

  async createPendingTransaction(_params: {
    method: PaymentMethod;
    driverId?: string;
    driverName?: string;
  }): Promise<SimulatedTransaction> {
    throw new ValidationError(
      'Subscription',
      'Pending payment sessions are unavailable in connected mode.',
    );
  }

  /**
   * Connects simulated payments to POST /api/v1/subscriptions/demo
   * with payload { businessId, method: 'UPI_SIMULATED' | 'NEFT_SIMULATED' | 'RTGS_SIMULATED' }
   * The API receipt is the only connected-mode source of success.
   */
  async processSimulatedPayment(params: {
    method: PaymentMethod;
    driverId?: string;
    driverName?: string;
    forceStatus?: 'CONFIRMED' | 'FAILED' | 'CANCELLED';
    notes?: string;
  }): Promise<{
    transaction: SimulatedTransaction;
    subscription: Subscription;
  }> {
    const businessId = apiOwnerRepository.getActiveBusinessId();
    const finalStatus = params.forceStatus || 'CONFIRMED';
    if (!businessId)
      throw new ValidationError(
        'Subscription',
        'Select a fleet business first.',
      );
    if (finalStatus !== 'CONFIRMED') {
      throw new ValidationError(
        'Subscription',
        'Failure and cancellation simulations are available only in local demo mode.',
      );
    }

    const methodMap: Record<
      PaymentMethod,
      'UPI_SIMULATED' | 'NEFT_SIMULATED' | 'RTGS_SIMULATED'
    > = {
      UPI: 'UPI_SIMULATED',
      CARD: 'NEFT_SIMULATED',
      NET_BANKING: 'RTGS_SIMULATED',
    };
    const backendMethod = methodMap[params.method] || 'UPI_SIMULATED';

    const res = await httpClient.post<any>(
      '/api/v1/subscriptions/demo',
      { businessId, method: backendMethod },
      { idempotencyKey: generateIdempotencyKey('sub') },
    );
    if (
      !res?.subscription?.id ||
      !res?.payment?.id ||
      res.payment.status !== 'SUCCEEDED_DEMO'
    ) {
      throw new Error('Invalid demo subscription receipt.');
    }
    return {
      transaction: mapTransactionFromDb({
        ...res.payment,
        business_id: businessId,
      }),
      subscription: mapSubscriptionFromDb({
        ...res.subscription,
        business_id: businessId,
      }),
    };
  }
}

export const apiSubscriptionRepository = new ApiSubscriptionRepository();
