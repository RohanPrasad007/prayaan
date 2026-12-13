import { afterAll, expect, it, vi } from 'vitest';
import { randomUUID } from 'node:crypto';
import {
  receiptReviewSchema,
  reconciliationExclusion,
} from './delivery-pin-reconcile.js';
import { finalizeDeliveryPin } from './delivery-pin-receipt.js';
import { pool, adminPool, authPool } from './db.js';
afterAll(async () => {
  await Promise.all([pool.end(), adminPool.end(), authPool.end()]);
});
const review = {
  tripId: randomUUID(),
  consignmentId: randomUUID(),
  handoffId: randomUUID(),
  expectedTripVersion: 2,
  expectedCargoVersion: 3,
  expectedEvidenceId: randomUUID(),
  reason: 'Reviewed this exact historical receipt and physical delivery.',
  reviewEvidence: 'Controlled review evidence reference',
  reviewed: true,
  disputed: false,
};
it('requires an explicit bounded review list and rejects disputed or unreviewed records', () => {
  const m = {
    actorUserId: 'staff',
    excludeConsignmentIds: [],
    reviews: [review],
  };
  expect(receiptReviewSchema.safeParse(m).success).toBe(true);
  for (const r of [
    { ...review, disputed: true },
    { ...review, reviewed: false },
    { ...review, reviewEvidence: '' },
    { ...review, expectedEvidenceId: 'not-an-id' },
  ])
    expect(receiptReviewSchema.safeParse({ ...m, reviews: [r] }).success).toBe(
      false,
    );
  expect(receiptReviewSchema.safeParse({ ...m, reviews: [] }).success).toBe(
    false,
  );
  expect(
    receiptReviewSchema.safeParse({ ...m, reviews: Array(51).fill(review) })
      .success,
  ).toBe(false);
});
it('withholds reported destination, explicit exclusions and open exceptions from the apply path', () => {
  expect(
    reconciliationExclusion({ destination_city: 'Changodar' }, false),
  ).toBe('REPORTED_DESTINATION_REVIEW');
  expect(reconciliationExclusion({ destination_city: 'Vadodara' }, true)).toBe(
    'EXPLICITLY_EXCLUDED',
  );
  expect(reconciliationExclusion({ open_exceptions: 1 }, false)).toBe(
    'OPEN_TRIP_EXCEPTION',
  );
  expect(
    reconciliationExclusion(
      { destination_city: 'Vadodara', open_exceptions: 0 },
      false,
    ),
  ).toBeNull();
});
it('maps reviewed database refusals without masking unexpected database failures', async () => {
  const q = {
    query: vi
      .fn()
      .mockRejectedValueOnce(
        new Error('LEGACY_RECEIPT_RECONCILIATION_REQUIRED'),
      )
      .mockRejectedValueOnce(new Error('unexpected-db-error')),
  };
  await expect(
    finalizeDeliveryPin(q as never, 'trip', 'cargo', 'receipt'),
  ).rejects.toMatchObject({
    status: 409,
    code: 'LEGACY_RECEIPT_RECONCILIATION_REQUIRED',
  });
  await expect(
    finalizeDeliveryPin(q as never, 'trip', 'cargo', 'receipt'),
  ).rejects.toThrow('unexpected-db-error');
});
