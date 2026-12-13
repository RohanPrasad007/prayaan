import { vtFetch } from '@/lib/api-client';
import type {
  VendorBusinessReviews,
  VendorReviewEligibility,
  VendorReview,
  CreateVendorReview,
  EditVendorReview,
  VendorReviewRevision,
} from '@vt/api-contract';
export const reviewsService = {
  async eligibility(consignmentId: string, reviewerBusinessId: string) {
    const result = (
      await vtFetch<VendorReviewEligibility>(
        `/api/v1/consignments/${consignmentId}/review-eligibility`,
        { params: { reviewerBusinessId }, cache: 'no-store' },
      )
    ).data;
    if (
      !result ||
      result.consignmentId !== consignmentId ||
      result.reviewerBusinessId !== reviewerBusinessId ||
      !Array.isArray(result.targets) ||
      result.targets.some(
        (t) =>
          typeof t.canEdit !== 'boolean' || !Object.hasOwn(t, 'existingReview'),
      )
    )
      throw Error(
        'Current review details for the selected business could not be loaded. Refresh before reviewing.',
      );
    return result;
  },
  async profile(
    businessId: string,
    offset: number,
  ): Promise<VendorBusinessReviews> {
    const response = await vtFetch<VendorBusinessReviews['data']>(
      `/api/v1/businesses/${businessId}/reviews`,
      { params: { offset, limit: 20 }, cache: 'no-store' },
    );
    const full = response as VendorBusinessReviews;
    if (
      !full.metrics ||
      !Number.isInteger(full.metrics.sampleCount) ||
      full.metrics.sampleCount < 0 ||
      !['NO_RATINGS', 'LIMITED_SAMPLE', 'OBSERVED'].includes(
        full.metrics.status,
      ) ||
      !Array.isArray(full.data) ||
      full.data.some((row) => row.status !== 'PUBLISHED')
    )
      throw Error(
        'Business review metrics are unavailable. Retry before interpreting this profile.',
      );
    return full;
  },
  async create(input: CreateVendorReview) {
    return (
      await vtFetch<VendorReview>('/api/v1/reviews', {
        method: 'POST',
        body: JSON.stringify(input),
      })
    ).data;
  },
  async edit(id: string, input: EditVendorReview) {
    return (
      await vtFetch<VendorReview>(`/api/v1/reviews/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(input),
      })
    ).data;
  },
  async history(id: string) {
    const rows = (
      await vtFetch<readonly VendorReviewRevision[]>(
        `/api/v1/reviews/${id}/revisions`,
        { cache: 'no-store' },
      )
    ).data;
    if (!Array.isArray(rows))
      throw Error('Revision history could not be loaded. Refresh this review.');
    return rows;
  },
};
