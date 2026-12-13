import { config } from './config.js';
import type { PoolClient } from 'pg';
import { ApiError } from './errors.js';

type PoolVehicle = {
  id: string;
  owner_business_id: string;
  accepting_pool_loads: boolean;
  status: string;
  archived_at: unknown;
  manual_ready: boolean;
  verification_status: string;
};

/** Pool insertion uses the same document policy as the original dispatch. */
export async function assertPoolVehicleEligible(
  client: Pick<PoolClient, 'query'>,
  vehicle: PoolVehicle | undefined,
  businessId: string,
) {
  if (
    !vehicle ||
    vehicle.owner_business_id !== businessId ||
    vehicle.archived_at
  )
    throw new ApiError(
      409,
      'VEHICLE_INELIGIBLE',
      'Truck is unavailable or archived',
    );
  if (!vehicle.accepting_pool_loads)
    throw new ApiError(
      409,
      'TRUCK_NOT_ACCEPTING',
      'Pooling is turned off for this truck. Enable accepting pooled loads before retrying.',
    );
  if (vehicle.status !== 'AVAILABLE')
    throw new ApiError(
      409,
      'VEHICLE_INELIGIBLE',
      `Truck availability is ${vehicle.status}; it must be AVAILABLE before adding a pickup`,
    );
  if (vehicle.manual_ready && vehicle.verification_status === 'VERIFIED')
    return;

  throw new ApiError(
    409,
    'VEHICLE_DOCUMENTS_REQUIRED',
    `Truck document review is required before adding a pickup. Ask an Admin to review its RC, fitness, insurance and PUC in ${config.APP_NAME} Admin.`,
  );
}
