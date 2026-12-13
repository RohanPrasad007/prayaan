import { createRepositoryProxy } from './base.repository';
import { apiOwnerRepository } from '@/api/repositories/apiOwner.repository';

export {
  type CreateFleetBusinessInput,
  type FleetMetricsData,
} from '@/api/repositories/apiOwner.repository';

export type OwnerRepository = typeof apiOwnerRepository;
export const ownerRepository = createRepositoryProxy(() => apiOwnerRepository);
