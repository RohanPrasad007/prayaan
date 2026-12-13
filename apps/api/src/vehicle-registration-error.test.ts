import { describe, expect, it } from 'vitest';
import { errorHandler } from './http.js';
import { vehicleRegistrationError } from './vehicle-registration-error.js';

describe('vehicle registration conflict', () => {
  it('identifies the plate field without exposing another fleet', () => {
    expect(() =>
      vehicleRegistrationError({
        code: '23505',
        constraint: 'vehicles_registration_number_key',
        detail: 'Key (registration_number)=(RJ14AB1234) already exists.',
      }),
    ).toThrowError(
      expect.objectContaining({
        status: 409,
        code: 'VEHICLE_REGISTRATION_EXISTS',
        field: 'registrationNumber',
        message:
          'This registration number is already registered. Check the number or contact support.',
      }),
    );
  });

  it('preserves other unique and exclusion conflicts', () => {
    for (const error of [
      { code: '23505', constraint: 'vehicles_public_ref_key' },
      { code: '23P01', constraint: 'vehicle_reservation_exclusion' },
      { code: '23505' },
    ])
      expect(() => vehicleRegistrationError(error)).toThrow(error);
  });

  it('returns the documented field error without database detail', () => {
    const databaseError = {
      code: '23505',
      constraint: 'vehicles_registration_number_key',
      detail: 'Private registration and owner data',
    };
    let mapped: unknown;
    try {
      vehicleRegistrationError(databaseError);
    } catch (error) {
      mapped = error;
    }
    let status = 0;
    let body: unknown;
    const response = {
      status(code: number) {
        status = code;
        return this;
      },
      json(value: unknown) {
        body = value;
        return this;
      },
    };
    errorHandler(
      mapped,
      {} as never,
      response as never,
      (() => undefined) as never,
    );
    expect(status).toBe(409);
    expect(body).toEqual({
      error: {
        code: 'VEHICLE_REGISTRATION_EXISTS',
        message:
          'This registration number is already registered. Check the number or contact support.',
        field: 'registrationNumber',
      },
    });
    expect(JSON.stringify(body)).not.toContain(databaseError.detail);
  });
});
