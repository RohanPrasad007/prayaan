import { MockLocalHelpRepository } from './local';
import { ApiHelpRepository } from '@/src/services/api/ApiHelpRepository';
import { SqliteSyncRepository } from './local/SqliteSyncRepository';

import {
  ApiAuthRepository,
  ApiDriverRepository,
  ApiTripRepository,
  ApiEvidenceRepository,
  ApiShipmentRepository,
  ApiIncidentRepository,
  ApiNotificationRepository,
} from '@/src/services/api';

import type { IAuthRepository } from './interfaces/IAuthRepository';
import type { IDriverRepository } from './interfaces/IDriverRepository';
import type { ITripRepository } from './interfaces/ITripRepository';
import type { IEvidenceRepository } from './interfaces/IEvidenceRepository';
import type { IShipmentRepository } from './interfaces/IShipmentRepository';
import type { IIncidentRepository } from './interfaces/IIncidentRepository';
import type { INotificationRepository } from './interfaces/INotificationRepository';

export * from './interfaces';
export * from './local';

// Singleton repository instances bound to live API adapters
export const authRepository: IAuthRepository = new ApiAuthRepository();
export const driverRepository: IDriverRepository = new ApiDriverRepository();
export const tripRepository: ITripRepository = new ApiTripRepository();
export const evidenceRepository: IEvidenceRepository =
  new ApiEvidenceRepository();
export const shipmentRepository: IShipmentRepository =
  new ApiShipmentRepository();
export const incidentRepository: IIncidentRepository =
  new ApiIncidentRepository();
export const notificationRepository: INotificationRepository =
  new ApiNotificationRepository();

// Supported offline trip mutations use the local SQLite outbox.
export const syncRepository = new SqliteSyncRepository();
export const helpRepository = new ApiHelpRepository(
  new MockLocalHelpRepository(),
);
