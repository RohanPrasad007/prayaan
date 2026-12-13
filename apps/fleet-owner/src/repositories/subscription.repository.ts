import { createRepositoryProxy } from './base.repository';
import { apiSubscriptionRepository } from '@/api/repositories/apiSubscription.repository';

export type SubscriptionRepository = typeof apiSubscriptionRepository;
export const subscriptionRepository = createRepositoryProxy(
  () => apiSubscriptionRepository,
);
