import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { z } from 'zod';
import { putCartItemSchema } from './cart-schema.js';

const businessId = '550e8400-e29b-41d4-a716-446655440001';

it('publishes the same cart item request schema enforced by the API', () => {
  const document = JSON.parse(readFileSync(
    new URL('../../../../docs/api/openapi.yaml', import.meta.url), 'utf8',
  ));
  const published = z.toJSONSchema(putCartItemSchema, { io: 'input' });
  delete published.$schema;
  expect(document.paths['/api/v1/cart/items/{lotId}'].put.requestBody.content['application/json'].schema)
    .toEqual(published);
});

it('rejects invalid cart quantities before database work', () => {
  expect(putCartItemSchema.safeParse({ buyerBusinessId: businessId, quantity: 1.0001 }).success).toBe(true);
  for (const quantity of [0, -1, 0.00001, '1', Number.POSITIVE_INFINITY]) {
    expect(putCartItemSchema.safeParse({ buyerBusinessId: businessId, quantity }).success).toBe(false);
  }
  expect(putCartItemSchema.safeParse({ buyerBusinessId: 'invalid', quantity: 1 }).success).toBe(false);
  expect(putCartItemSchema.safeParse({ buyerBusinessId: businessId, quantity: 1, extra: true }).success).toBe(false);
});
