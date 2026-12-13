import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { z } from 'zod';
import { driverLocationBatchSchema } from './location-schema.js';

const validEvent = {
  clientEventId: 'baf5db12-5f0f-4a0b-b862-6519d4791ad3',
  latitude: 28.6139,
  longitude: 77.209,
  accuracyM: 10,
  capturedAt: '2026-12-04T12:00:00+05:30',
};

it('publishes the location batch request used at runtime', () => {
  const document = JSON.parse(readFileSync(
    new URL('../../../../docs/api/openapi.yaml', import.meta.url), 'utf8',
  ));
  const runtime = z.toJSONSchema(driverLocationBatchSchema, { io: 'input' });
  delete runtime.$schema;
  expect(document.paths['/api/v1/driver/trips/{tripId}/location/batch']
    .post.requestBody.content['application/json'].schema).toEqual(runtime);
});

it('bounds location batch size and coordinates', () => {
  expect(driverLocationBatchSchema.safeParse({ events: [validEvent] }).success).toBe(true);
  expect(driverLocationBatchSchema.safeParse({ events: [] }).success).toBe(false);
  expect(driverLocationBatchSchema.safeParse({ events: Array(51).fill(validEvent) }).success).toBe(false);
  expect(driverLocationBatchSchema.safeParse({ events: [{ ...validEvent, latitude: 91 }] }).success).toBe(false);
  expect(driverLocationBatchSchema.safeParse({ events: [{ ...validEvent, capturedAt: '2026-12-04' }] }).success).toBe(false);
});
