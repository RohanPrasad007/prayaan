import { ApiError } from './errors.js';

/** Translate only the plate uniqueness constraint; all other conflicts retain their source. */
export function vehicleRegistrationError(error: unknown): never {
  const databaseError = error as { code?: string; constraint?: string } | null;
  if (
    databaseError?.code === '23505' &&
    databaseError.constraint === 'vehicles_registration_number_key'
  ) {
    throw new ApiError(
      409,
      'VEHICLE_REGISTRATION_EXISTS',
      'This registration number is already registered. Check the number or contact support.',
      'registrationNumber',
    );
  }
  throw error;
}
