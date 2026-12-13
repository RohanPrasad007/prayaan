import { createRepositoryProxy } from './base.repository';
import { apiDriverRepository } from '@/api/repositories/apiDriver.repository';

export type { DriverEligibilityResult } from '@/models';

export type DriverRepository = typeof apiDriverRepository;
export const driverRepository = createRepositoryProxy(
  () => apiDriverRepository,
);
