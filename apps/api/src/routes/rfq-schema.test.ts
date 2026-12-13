import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { createRfqSchema, submitRfqBidSchema } from './rfq-schema.js';

const document = JSON.parse(readFileSync(
  new URL('../../../../docs/api/openapi.yaml', import.meta.url), 'utf8',
));

describe('RFQ request contracts', () => {
  it.each([
    ['/api/v1/rfqs', createRfqSchema],
    ['/api/v1/rfqs/{rfqId}/bids', submitRfqBidSchema],
  ])('publishes the runtime schema for %s', (path, schema) => {
    const published = document.paths[path].post.requestBody.content['application/json'].schema;
    expect(published).toEqual(z.toJSONSchema(schema, { io: 'input' }));
  });

  it('rejects an incomplete bid item before database work', () => {
    expect(submitRfqBidSchema.safeParse({
      sellerBusinessId: '11111111-1111-4111-8111-111111111111',
      validUntil: '2026-12-10T00:00:00+05:30',
      items: [{ rfqItemId: '22222222-2222-4222-8222-222222222222', quantity: 0, unitPriceMinor: 12.5 }],
    }).success).toBe(false);
  });
});
