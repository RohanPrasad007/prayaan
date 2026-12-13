import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { z } from 'zod';
import {
  reportTripExceptionSchema,
  resolveTripExceptionSchema,
  rejectTripChangeSchema,
} from './trip-exception-schema.js';

it('publishes the runtime trip exception and approval request schemas', () => {
  const document = JSON.parse(
    readFileSync(
      new URL('../../../../docs/api/openapi.yaml', import.meta.url),
      'utf8',
    ),
  );
  for (const [schema, path] of [
    [reportTripExceptionSchema, '/api/v1/driver/trips/{tripId}/exceptions'],
    [
      resolveTripExceptionSchema,
      '/api/v1/trips/{tripId}/exceptions/{exceptionId}/resolve',
    ],
    [
      rejectTripChangeSchema,
      '/api/v1/trips/{tripId}/change-approvals/{approvalId}/reject',
    ],
  ] as const) {
    const runtime = z.toJSONSchema(schema, { io: 'input' });
    delete runtime.$schema;
    expect(
      document.paths[path].post.requestBody.content['application/json'].schema,
    ).toEqual(runtime);
  }
});

it('trims valid text and rejects short, oversized, or unknown exception kinds', () => {
  expect(
    reportTripExceptionSchema.parse({
      kind: 'DELAY',
      description: '  Highway closed  ',
    }).description,
  ).toBe('Highway closed');
  expect(
    reportTripExceptionSchema.safeParse({
      kind: 'UNKNOWN',
      description: 'Highway closed',
    }).success,
  ).toBe(false);
  expect(
    reportTripExceptionSchema.safeParse({
      kind: 'DELAY',
      description: ' short ',
    }).success,
  ).toBe(false);
  expect(
    resolveTripExceptionSchema.safeParse({ note: 'x'.repeat(2001) }).success,
  ).toBe(false);
  expect(
    rejectTripChangeSchema.safeParse({ reason: 'x'.repeat(501) }).success,
  ).toBe(false);
  expect(
    rejectTripChangeSchema.parse({ reason: '  Driver unavailable  ' }).reason,
  ).toBe('Driver unavailable');
});
