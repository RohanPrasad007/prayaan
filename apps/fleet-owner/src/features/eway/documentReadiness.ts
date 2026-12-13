import type { FleetDriverDetail, FleetVehicleDetail } from '@vt/api-contract';

export type ReviewDetail = Pick<
  FleetDriverDetail | FleetVehicleDetail,
  | 'id'
  | 'owner_business_id'
  | 'manualReviewReady'
  | 'manualReviewCheckedAt'
  | 'manualReviewBlockers'
>;
export const READINESS_MAX_AGE_MS = 60_000;

export function assertReviewIdentity(
  detail: ReviewDetail,
  id: string,
  businessId: string,
) {
  if (detail.id !== id || detail.owner_business_id !== businessId)
    throw new Error(
      'Document review does not match this Fleet assignment. Refresh before dispatch.',
    );
}

export function reviewState(
  detail: ReviewDetail | null,
  now: number,
): 'missing' | 'unavailable' | 'stale' | 'required' | 'reviewed' {
  if (!detail) return 'missing';
  if (
    typeof detail.manualReviewReady !== 'boolean' ||
    !Array.isArray(detail.manualReviewBlockers) ||
    !detail.manualReviewBlockers.every((b) => typeof b === 'string') ||
    typeof detail.manualReviewCheckedAt !== 'string'
  )
    return 'unavailable';
  const checked = Date.parse(detail.manualReviewCheckedAt);
  if (!Number.isFinite(checked) || checked > now + 30_000) return 'unavailable';
  if (now - checked >= READINESS_MAX_AGE_MS) return 'stale';
  if (!detail.manualReviewReady) return 'required';
  // A contradictory payload cannot establish readiness.
  return detail.manualReviewBlockers.length ? 'unavailable' : 'reviewed';
}
