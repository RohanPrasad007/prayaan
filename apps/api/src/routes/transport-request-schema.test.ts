import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import {
  createTransportRequestSchema,
  acceptTransportRequestSchema,
  rejectTransportRequestSchema,
  transportFitWindowQuerySchema,
} from './transport-request-schema.js';

const consignmentId = 'a41af5ca-e9a8-4d49-9390-d12823686aa1';
const fleetBusinessId = '56e6e310-c9dc-4394-87b9-f95420e54ec4';

describe('transport request contract', () => {
  it('publishes all three runtime request bodies in OpenAPI', () => {
    const document = JSON.parse(
      readFileSync(
        new URL('../../../../docs/api/openapi.yaml', import.meta.url),
        'utf8',
      ),
    );
    for (const [schema, path] of [
      [createTransportRequestSchema, '/api/v1/transport-requests'],
      [
        acceptTransportRequestSchema,
        '/api/v1/transport-requests/{requestId}/accept',
      ],
      [
        rejectTransportRequestSchema,
        '/api/v1/transport-requests/{requestId}/reject',
      ],
    ] as const) {
      const generated = z.toJSONSchema(schema, { io: 'input' });
      delete generated.$schema;
      expect(
        document.paths[path].post.requestBody.content['application/json']
          .schema,
      ).toEqual(generated);
    }
  });

  it('requires UUIDs for creation and permits an omitted fleet on pool acceptance', () => {
    expect(
      createTransportRequestSchema.safeParse({ consignmentId, fleetBusinessId })
        .success,
    ).toBe(true);
    expect(
      createTransportRequestSchema.safeParse({
        consignmentId: 'wrong',
        fleetBusinessId,
      }).success,
    ).toBe(false);
    expect(acceptTransportRequestSchema.safeParse({}).success).toBe(true);
    expect(
      acceptTransportRequestSchema.safeParse({ fleetBusinessId: 'wrong' })
        .success,
    ).toBe(false);
  });

  it('trims rejection reasons and enforces the API length limits', () => {
    expect(
      rejectTransportRequestSchema.parse({ reason: '  Not available  ' })
        .reason,
    ).toBe('Not available');
    expect(
      rejectTransportRequestSchema.safeParse({ reason: '  no  ' }).success,
    ).toBe(false);
    expect(
      rejectTransportRequestSchema.safeParse({ reason: 'a'.repeat(501) })
        .success,
    ).toBe(false);
  });

  it('requires a complete positive planning window of at most 90 days', () => {
    const start = '2026-12-10T10:00:00+05:30';
    const end = '2026-12-10T18:00:00+05:30';
    expect(transportFitWindowQuerySchema.safeParse({}).success).toBe(true);
    expect(
      transportFitWindowQuerySchema.safeParse({ plannedStartAt: start })
        .success,
    ).toBe(false);
    expect(
      transportFitWindowQuerySchema.safeParse({
        plannedStartAt: start,
        plannedEndAt: end,
      }).success,
    ).toBe(true);
    expect(
      transportFitWindowQuerySchema.safeParse({
        plannedStartAt: end,
        plannedEndAt: start,
      }).success,
    ).toBe(false);
  });
});
