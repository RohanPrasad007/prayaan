import { createRepositoryProxy } from './base.repository';
import { apiVehicleRepository } from '@/api/repositories/apiVehicle.repository';

export type { VehicleEligibilityResult } from '@/models';

export type VehicleRepository = typeof apiVehicleRepository;
export const vehicleRepository = createRepositoryProxy(
  () => apiVehicleRepository,
);
