import { subscriptionRepository, SubscriptionRepository } from '@/repositories';
import { Subscription, SimulatedTransaction, PaymentMethod } from '@/models';
import {
  OperationFeedback,
  createErrorFeedback,
  executeSafeOperation,
} from './operationFeedback';

/**
 * Subscription & Billing Service (PRD 0.16)
 *
 * Responsibilities:
 * - Manages fleet owner SaaS tier subscriptions (Monthly/Annual).
 * - Enforces lock state / paywall access permissions.
 * - Handles simulated payments (UPI, Card, Net Banking) and tier renewals.
 * - Retrieves transaction audit history.
 */
export class SubscriptionService {
  constructor(private repo: SubscriptionRepository = subscriptionRepository) {}

  /**
   * Retrieves the current fleet owner subscription.
   */
  async getCurrentSubscription(): Promise<Subscription> {
    return this.repo.getCurrentSubscription();
  }

  /**
   * Retrieves subscription status cue for dashboard (PRD 1.16).
   * Acceptance criteria:
   * - Uses local subscription records.
   * - The demo price is ₹899 per business per month.
   * - No subscription is shown as active unless local simulated payment has succeeded.
   */
  async getSubscriptionSummary(): Promise<{
    status: Subscription['status'];
    isActive: boolean;
    priceDisplay: string;
    validUntilDisplay: string;
    isLocked: boolean;
    subscription: Subscription;
  }> {
    const sub = await this.getCurrentSubscription();
    const isActive = sub.status === 'ACTIVE';
    return {
      status: sub.status,
      isActive,
      priceDisplay: '₹899 / business / month',
      validUntilDisplay:
        sub.validUntilDisplay ||
        (isActive ? 'Date unavailable' : 'Payment required'),
      isLocked: !isActive,
      subscription: sub,
    };
  }

  /**
   * Retrieves subscription for a specific driver (PRD 5.20).
   */
  async getSubscriptionForDriver(
    driverId: string,
  ): Promise<Subscription | null> {
    return this.repo.getSubscriptionForDriver(driverId);
  }

  /**
   * Retrieves all registered subscriptions.
   */
  async getAllSubscriptions(): Promise<Subscription[]> {
    return this.repo.getAllSubscriptions();
  }

  /**
   * Creates a pending payment transaction session (PRD 5.24).
   */
  async createPendingTransaction(params: {
    method: PaymentMethod;
    driverId?: string;
    driverName?: string;
  }): Promise<SimulatedTransaction> {
    return this.repo.createPendingTransaction(params);
  }

  /**
   * Checks whether the current tier is locked or expired.
   */
  async isPaywallLocked(): Promise<boolean> {
    const sub = await this.repo.getCurrentSubscription();
    return !sub || sub.status !== 'ACTIVE';
  }

  /**
   * Processes a simulated payment transaction and activates or renews the tier.
   */
  async processPayment(params: {
    method: PaymentMethod;
    driverId?: string;
    driverName?: string;
    forceStatus?: 'CONFIRMED' | 'FAILED' | 'CANCELLED';
    notes?: string;
  }): Promise<{
    transaction: SimulatedTransaction;
    subscription: Subscription;
  }> {
    return this.repo.processSimulatedPayment(params);
  }

  /**
   * Processes payment with standardized operation feedback (PRD 0.17, 5.25, 5.26).
   */
  async safeProcessPayment(params: {
    method: PaymentMethod;
    driverId?: string;
    driverName?: string;
    forceStatus?: 'CONFIRMED' | 'FAILED' | 'CANCELLED';
    notes?: string;
  }): Promise<
    OperationFeedback<{
      transaction: SimulatedTransaction;
      subscription: Subscription;
    }>
  > {
    if (params.forceStatus === 'FAILED') {
      return createErrorFeedback(
        'Payment authorization failed. Your card or UPI account was not charged.',
        {
          code: 'PAYMENT_FAILED',
        },
      );
    }

    if (params.forceStatus === 'CANCELLED') {
      return createErrorFeedback(
        'Payment session cancelled by user. Subscription remains inactive.',
        {
          code: 'PAYMENT_CANCELLED',
        },
      );
    }

    return executeSafeOperation(
      'Process payment',
      () => this.repo.processSimulatedPayment(params),
      (res) =>
        `Payment of ${res.transaction.formattedAmount} confirmed via ${params.method}. Portal unlocked.`,
    );
  }

  /**
   * Retrieves payment transaction history.
   */
  async getPaymentHistory(): Promise<SimulatedTransaction[]> {
    return this.repo.getPaymentHistory();
  }
}

export const subscriptionService = new SubscriptionService();
