import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { createFleetCorridorSchema } from './fleet-corridor-schema.js';

const input = {
  fleetBusinessId: '550e8400-e29b-41d4-a716-446655440000',
  originCity: ' Jaipur ',
  destinationCity: ' New   Delhi ',
};

describe('fleet corridor contract', () => {
  it('publishes the runtime request body in OpenAPI', () => {
    const document = JSON.parse(
      readFileSync(
        new URL('../../../../docs/api/openapi.yaml', import.meta.url),
        'utf8',
      ),
    );
    const generated = z.toJSONSchema(createFleetCorridorSchema, {
      io: 'input',
    });
    delete generated.$schema;
    expect(
      document.paths['/api/v1/fleet/corridors'].post.requestBody.content[
        'application/json'
      ].schema,
    ).toEqual(generated);
  });

  it('normalizes city names and applies the existing radius default', () => {
    expect(createFleetCorridorSchema.parse(input)).toMatchObject({
      originCity: 'jaipur',
      destinationCity: 'new delhi',
      radiusM: 50000,
    });
  });

  it('requires paired, valid coordinates and a bounded radius', () => {
    const originCoordinate = { latitude: 26.9, longitude: 75.8 };
    const destinationCoordinate = { latitude: 28.6, longitude: 77.2 };
    expect(
      createFleetCorridorSchema.safeParse({ ...input, originCoordinate })
        .success,
    ).toBe(false);
    expect(
      createFleetCorridorSchema.safeParse({
        ...input,
        originCoordinate,
        destinationCoordinate,
      }).success,
    ).toBe(true);
    expect(
      createFleetCorridorSchema.safeParse({
        ...input,
        originCoordinate: { latitude: 91, longitude: 75.8 },
        destinationCoordinate,
      }).success,
    ).toBe(false);
    expect(
      createFleetCorridorSchema.safeParse({ ...input, radiusM: 999 }).success,
    ).toBe(false);
    expect(
      createFleetCorridorSchema.safeParse({ ...input, radiusM: 200001 })
        .success,
    ).toBe(false);
  });
});
