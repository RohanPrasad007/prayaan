import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { reportOrderDisputeSchema, updateOrderDisputeSchema } from './order-dispute-schema.js';

const id = '00000000-0000-4000-8000-000000000001';
const validReport = {
  businessId: id, orderId: id, consignmentId: id,
  category: 'QUALITY_MISMATCH', title: 'Damaged crates',
  description: 'Several crates arrived with visible damage.',
  desiredOutcome: 'INVESTIGATION',
};

describe('order dispute intake contract', () => {
  it('keeps report and update bodies aligned with OpenAPI', () => {
    const document = JSON.parse(readFileSync(
      new URL('../../../../docs/api/openapi.yaml', import.meta.url), 'utf8',
    ));
    for (const [schema, path] of [
      [reportOrderDisputeSchema, '/api/v1/order-disputes'],
      [updateOrderDisputeSchema, '/api/v1/order-disputes/{disputeId}/updates'],
    ] as const) {
      const generated = z.toJSONSchema(schema, { io: 'input' });
      delete generated.$schema;
      expect(document.paths[path].post.requestBody.content['application/json'].schema).toEqual(generated);
    }
  });

  it('requires a linked consignment and bounded description', () => {
    expect(reportOrderDisputeSchema.safeParse(validReport).success).toBe(true);
    expect(reportOrderDisputeSchema.safeParse({ ...validReport, consignmentId: undefined }).success).toBe(false);
    expect(reportOrderDisputeSchema.safeParse({ ...validReport, description: 'short' }).success).toBe(false);
    expect(updateOrderDisputeSchema.safeParse({ businessId: id, message: ' ' }).success).toBe(false);
  });
});
