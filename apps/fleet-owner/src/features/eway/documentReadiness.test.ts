import { describe, expect, it } from 'vitest';
import {
  assertReviewIdentity,
  reviewState,
  READINESS_MAX_AGE_MS,
  type ReviewDetail,
} from './documentReadiness';
const now = Date.parse('2026-12-08T08:00:00Z');
const detail: ReviewDetail = {
  id: 'driver',
  owner_business_id: 'fleet',
  manualReviewReady: true,
  manualReviewCheckedAt: new Date(now).toISOString(),
  manualReviewBlockers: [],
};
describe('current independent review snapshot', () => {
  it('requires an assigned resource and checks current independent state', () => {
    expect(reviewState(null, now)).toBe('missing');
    expect(reviewState(detail, now)).toBe('reviewed');
    expect(
      reviewState(
        {
          ...detail,
          manualReviewReady: false,
          manualReviewBlockers: ['CURRENT_INDEPENDENT_DRIVER_REVIEW_REQUIRED'],
        },
        now,
      ),
    ).toBe('required');
  });
  it('expires the snapshot at the freshness boundary even without a network refresh', () => {
    expect(reviewState(detail, now + READINESS_MAX_AGE_MS - 1)).toBe(
      'reviewed',
    );
    expect(reviewState(detail, now + READINESS_MAX_AGE_MS)).toBe('stale');
  });
  it.each([
    { manualReviewReady: undefined },
    { manualReviewReady: 'true' },
    { manualReviewCheckedAt: undefined },
    { manualReviewCheckedAt: 'invalid' },
    { manualReviewCheckedAt: new Date(now + 31_000).toISOString() },
    { manualReviewBlockers: undefined },
    { manualReviewBlockers: 'READY' },
    { manualReviewBlockers: [12] },
    { manualReviewBlockers: ['UNKNOWN_BLOCKER'] },
  ])(
    'does not infer review from incomplete or contradictory fields: %j',
    (patch) => {
      expect(reviewState({ ...detail, ...patch } as ReviewDetail, now)).toBe(
        'unavailable',
      );
    },
  );
  it('requires both resource and Fleet identity to match', () => {
    expect(() => assertReviewIdentity(detail, 'driver', 'fleet')).not.toThrow();
    expect(() => assertReviewIdentity(detail, 'replacement', 'fleet')).toThrow(
      'does not match',
    );
    expect(() =>
      assertReviewIdentity(detail, 'driver', 'another-fleet'),
    ).toThrow('does not match');
  });
});
