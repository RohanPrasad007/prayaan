import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { z } from 'zod';
import {
  createBusinessSchema,
  selfDispatchSettingsSchema,
} from './business-schema.js';

const document = JSON.parse(
  readFileSync(
    new URL('../../../../docs/api/openapi.yaml', import.meta.url),
    'utf8',
  ),
);

it('publishes the business creation request accepted by the API', () => {
  const published =
    document.paths['/api/v1/businesses'].post.requestBody.content[
      'application/json'
    ].schema;
  const runtime = z.toJSONSchema(createBusinessSchema, { io: 'input' });
  delete runtime.$schema;
  expect(published).toEqual(runtime);
  expect(
    createBusinessSchema.parse({
      name: '  VT Freight  ',
      kind: 'FLEET_OWNER',
      capabilities: ['FLEET_OPERATOR'],
    }).name,
  ).toBe('VT Freight');
  for (const capabilities of [[], ['UNKNOWN']]) {
    expect(
      createBusinessSchema.safeParse({
        name: 'VT Freight',
        kind: 'FLEET_OWNER',
        capabilities,
      }).success,
    ).toBe(false);
  }
});

it('publishes the self-dispatch settings request accepted by the API', () => {
  const published =
    document.paths['/api/v1/businesses/{businessId}/self-dispatch-settings']
      .post.requestBody.content['application/json'].schema;
  const runtime = z.toJSONSchema(selfDispatchSettingsSchema, { io: 'input' });
  delete runtime.$schema;
  expect(published).toEqual(runtime);
  expect(selfDispatchSettingsSchema.parse({ enabled: false })).toEqual({
    enabled: false,
  });
  expect(
    selfDispatchSettingsSchema.safeParse({ enabled: 'false' }).success,
  ).toBe(false);
});
