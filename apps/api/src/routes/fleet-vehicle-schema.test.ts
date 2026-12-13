import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import {
  createFleetVehicleSchema,
  updateFleetVehicleSchema,
  fleetVehicleAvailabilitySchema,
} from './fleet-vehicle-schema.js';

const validVehicle = {
  ownerBusinessId: '00000000-0000-4000-8000-000000000001',
  registrationNumber: 'RJ14AB1234',
  bodyType: 'CLOSED_CONTAINER',
  payloadKg: 19000,
  volumeM3: 58,
  packageCapacity: 600,
  maxCargoLengthM: 5.5,
};

describe('fleet vehicle creation contract', () => {
  it('accepts specialized body and fuel codes without changing legacy body text', () => {
    for (const bodyTypeCode of [
      'TANKER',
      'TIPPER',
      'CAR_CARRIER',
      'LOW_BED',
      'LIVESTOCK',
      'THREE_WHEELER',
      'TWO_WHEELER',
    ]) {
      expect(
        createFleetVehicleSchema.safeParse({
          ...validVehicle,
          bodyTypeCode,
          fuelType: 'PETROL',
        }).success,
      ).toBe(true);
    }
    expect(
      createFleetVehicleSchema.safeParse({
        ...validVehicle,
        bodyTypeCode: 'TANKER',
        fuelType: 'MANUAL',
      }).success,
    ).toBe(true);
    expect(
      createFleetVehicleSchema.safeParse({
        ...validVehicle,
        fuelType: 'WATER',
      }).success,
    ).toBe(false);
  });
  it('uses the same Zod schema for runtime validation and OpenAPI', () => {
    expect(createFleetVehicleSchema.parse(validVehicle)).toMatchObject({
      ...validVehicle,
      refrigerated: false,
      hazmatPermitted: false,
    });
    expect(
      createFleetVehicleSchema.safeParse({
        ...validVehicle,
        packageCapacity: 0,
      }).success,
    ).toBe(false);

    const document = JSON.parse(
      readFileSync(
        new URL('../../../../docs/api/openapi.yaml', import.meta.url),
        'utf8',
      ),
    );
    const documented =
      document.paths['/api/v1/vehicles'].post.requestBody.content[
        'application/json'
      ].schema;
    const generated = z.toJSONSchema(createFleetVehicleSchema, { io: 'input' });
    delete generated.$schema;
    expect(documented).toEqual(generated);
  });
});

describe('fleet vehicle update contracts', () => {
  const document = JSON.parse(
    readFileSync(
      new URL('../../../../docs/api/openapi.yaml', import.meta.url),
      'utf8',
    ),
  );

  it('keeps update validation and OpenAPI shape aligned', () => {
    expect(updateFleetVehicleSchema.safeParse({}).success).toBe(false);
    expect(updateFleetVehicleSchema.safeParse({ payloadKg: 0 }).success).toBe(
      false,
    );
    expect(updateFleetVehicleSchema.parse({ payloadKg: 22000 })).toEqual({
      payloadKg: 22000,
    });
    const generated = z.toJSONSchema(updateFleetVehicleSchema, { io: 'input' });
    delete generated.$schema;
    expect(
      document.paths['/api/v1/vehicles/{vehicleId}'].patch.requestBody.content[
        'application/json'
      ].schema,
    ).toEqual({ ...generated, minProperties: 1 });
  });

  it('keeps availability values aligned with the generated request', () => {
    expect(
      fleetVehicleAvailabilitySchema.safeParse({ status: 'ON_ASSIGNMENT' })
        .success,
    ).toBe(false);
    expect(
      fleetVehicleAvailabilitySchema.parse({ status: 'MAINTENANCE' }),
    ).toEqual({ status: 'MAINTENANCE' });
    const generated = z.toJSONSchema(fleetVehicleAvailabilitySchema, {
      io: 'input',
    });
    delete generated.$schema;
    expect(
      document.paths['/api/v1/vehicles/{vehicleId}/availability'].patch
        .requestBody.content['application/json'].schema,
    ).toEqual(generated);
  });
});

it.each([undefined, null, 0, -1, 0.805])(
  'requires an explicit valid creation length: %s',
  (value) => {
    expect(
      createFleetVehicleSchema.safeParse({
        ...validVehicle,
        maxCargoLengthM: value,
      }).success,
    ).toBe(false);
  },
);

it('keeps completion strictly limited to a declared length, audit note and measured consent', async () => {
  const { completeVehicleLengthSchema: schema } =
    await import('./fleet-vehicle-schema.js');
  const valid = {
    maxCargoLengthM: 5.5,
    auditNote: 'Measured cargo bay and checked all the assigned packages.',
    measuredAndReviewed: true,
  };
  expect(schema.safeParse(valid).success).toBe(true);
  for (const value of [
    { ...valid, measuredAndReviewed: false },
    { ...valid, auditNote: 'short' },
    { ...valid, bodyType: 'OPEN' },
    { ...valid, payloadKg: 99999 },
  ])
    expect(schema.safeParse(value).success).toBe(false);
});
