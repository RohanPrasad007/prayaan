import { expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import {
  activePoolPreviewSchema,
  activePoolClaimSchema,
  completePoolStopSchema,
} from './active-pooling-schema.js';
const base = {
  fleetBusinessId: randomUUID(),
  tripId: randomUUID(),
  requestId: randomUUID(),
};
it('calculates from IDs only and rejects manual policy overrides', () => {
  expect(activePoolPreviewSchema.safeParse(base).success).toBe(true);
  expect(
    activePoolPreviewSchema.safeParse({ ...base, maxExtraDistanceM: 0 })
      .success,
  ).toBe(false);
  expect(
    activePoolPreviewSchema.safeParse({ ...base, serviceMinutes: 30 }).success,
  ).toBe(false);
});
it('requires a saved route preview, current quote and physical review for a claim', () => {
  const claim = {
    ...base,
    previewId: randomUUID(),
    expectedTripVersion: 2,
    expectedCargoVersion: 3,
    expectedFreightEstimateId: randomUUID(),
    physicalFitConfirmed: true,
  };
  expect(activePoolClaimSchema.safeParse(claim).success).toBe(true);
  expect(
    activePoolClaimSchema.safeParse({ ...claim, operatorReviewNote: 'ok' })
      .success,
  ).toBe(true);
  expect(
    activePoolClaimSchema.safeParse({ ...claim, previewId: undefined }).success,
  ).toBe(false);
  expect(
    activePoolClaimSchema.safeParse({ ...claim, physicalFitConfirmed: false })
      .success,
  ).toBe(false);
});
it('stop completion uses the current trip version, without requiring a Fleet preview', () => {
  expect(
    completePoolStopSchema.safeParse({ expectedTripVersion: 2 }).success,
  ).toBe(true);
  expect(
    completePoolStopSchema.safeParse({ expectedTripVersion: 0 }).success,
  ).toBe(false);
});
