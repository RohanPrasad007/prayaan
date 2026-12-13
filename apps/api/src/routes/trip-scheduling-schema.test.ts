import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import {
  createTripSchema,
  attachTripConsignmentSchema,
  assignTripSchema,
  reassignTripSchema,
} from './trip-scheduling-schema.js';

const uuid = '550e8400-e29b-41d4-a716-446655440000';

describe('trip scheduling contract', () => {
  it.each([
    ['/api/v1/trips', createTripSchema],
    ['/api/v1/trips/{tripId}/consignments', attachTripConsignmentSchema],
    ['/api/v1/trips/{tripId}/assign', assignTripSchema],
    ['/api/v1/trips/{tripId}/reassign', reassignTripSchema],
  ])('publishes the runtime request body for %s', (path, schema) => {
    const document = JSON.parse(
      readFileSync(
        new URL('../../../../docs/api/openapi.yaml', import.meta.url),
        'utf8',
      ),
    );
    const generated = z.toJSONSchema(schema, { io: 'input' });
    delete generated.$schema;
    expect(
      document.paths[path].post.requestBody.content['application/json'].schema,
    ).toEqual(generated);
  });

  it('requires offset timestamps, and leaves fleet selection optional', () => {
    const input = {
      requestId: uuid,
      plannedStartAt: '2026-12-04T10:00:00+05:30',
      plannedEndAt: '2026-12-04T12:00:00+05:30',
    };
    expect(createTripSchema.safeParse(input).success).toBe(true);
    expect(
      createTripSchema.safeParse({
        ...input,
        plannedEndAt: '2026-12-04T12:00:00',
      }).success,
    ).toBe(false);
    expect(
      createTripSchema.safeParse({ ...input, fleetBusinessId: 'invalid' })
        .success,
    ).toBe(false);
  });

  it('keeps reassignment reason optional and trims a supplied reason', () => {
    const input = {
      currentAssignmentId: uuid,
      driverId: uuid,
      vehicleId: uuid,
    };
    expect(reassignTripSchema.safeParse(input).success).toBe(true);
    expect(
      reassignTripSchema.parse({ ...input, reason: '  Changed vehicle  ' })
        .reason,
    ).toBe('Changed vehicle');
    expect(
      reassignTripSchema.safeParse({ ...input, reason: ' x ' }).success,
    ).toBe(false);
  });
});
