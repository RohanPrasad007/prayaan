import { createRepositoryProxy } from './base.repository';
import { apiTransportRequestRepository } from '@/api/repositories/apiTransportRequest.repository';

export type TransportRequestRepository = typeof apiTransportRequestRepository;
export const transportRequestRepository = createRepositoryProxy(
  () => apiTransportRequestRepository,
);
