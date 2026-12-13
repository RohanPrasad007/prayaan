import { expect, it } from 'vitest';
import {
  ewayDecisionInputSchema,
  ewayBillInputSchema,
} from './party-eway-schema.js';
it('accepts explicit initial decision revision and rejects invalid optimistic guards', () => {
  const input = {
    applicability: 'NOT_REQUIRED',
    reason: 'Responsible seller decision',
    expectedVersion: 0,
  };
  expect(ewayDecisionInputSchema.parse(input).expectedVersion).toBe(0);
  expect(
    ewayDecisionInputSchema.safeParse({ ...input, expectedVersion: -1 })
      .success,
  ).toBe(false);
  expect(
    ewayDecisionInputSchema.safeParse({ ...input, expectedVersion: 0.5 })
      .success,
  ).toBe(false);
  const bill = {
    expectedDecisionVersion: 1,
    billNumber: '123456789012',
    invoiceReference: 'Controlled invoice',
    issuedAt: '2026-12-10T00:00:00Z',
    validUntil: '2026-12-12T00:00:00Z',
    vehicleNumber: 'GJ01AB1234',
    mimeType: 'application/pdf',
    sizeBytes: 20,
  };
  expect(ewayBillInputSchema.parse(bill).expectedDecisionVersion).toBe(1);
  expect(
    ewayBillInputSchema.safeParse({ ...bill, expectedDecisionVersion: 0 })
      .success,
  ).toBe(false);
});
