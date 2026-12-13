import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { carrierQuoteSchema } from './carrier-quote-schema.js';

const validQuote = {
  amountMinor: '50000',
  terms: 'Road transport and unloading',
  expiresAt: '2027-01-02T12:00:00+05:30',
};

describe('carrier quote contract', () => {
  it('publishes the runtime request schema in OpenAPI', () => {
    const document = JSON.parse(
      readFileSync(
        new URL('../../../../docs/api/openapi.yaml', import.meta.url),
        'utf8',
      ),
    );
    const published =
      document.paths['/api/v1/freight-quote-invitations/{invitationId}/quotes']
        .post.requestBody.content['application/json'].schema;
    const generated = z.toJSONSchema(carrierQuoteSchema, { io: 'input' });
    delete generated.$schema;
    expect(published).toEqual(generated);
  });

  it('accepts only positive bounded minor units, offset timestamps, and valid reasons', () => {
    expect(carrierQuoteSchema.safeParse(validQuote).success).toBe(true);
    expect(
      carrierQuoteSchema.safeParse({ ...validQuote, amountMinor: '0' }).success,
    ).toBe(false);
    expect(
      carrierQuoteSchema.safeParse({
        ...validQuote,
        amountMinor: '1000000000000',
      }).success,
    ).toBe(false);
    expect(
      carrierQuoteSchema.safeParse({
        ...validQuote,
        expiresAt: '2027-01-02T12:00:00',
      }).success,
    ).toBe(false);
    expect(
      carrierQuoteSchema.safeParse({ ...validQuote, reason: 'tiny' }).success,
    ).toBe(false);
  });
});
