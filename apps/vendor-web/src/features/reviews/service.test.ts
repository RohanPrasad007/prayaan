import { afterAll, afterEach, beforeAll, expect, it } from 'vitest';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { reviewsService } from './service';
const server = setupServer();
beforeAll(() => server.listen());
afterEach(() => server.resetHandlers());
afterAll(() => server.close());
const business = '550e8400-e29b-41d4-a716-446655440001',
  cargo = '550e8400-e29b-41d4-a716-446655440002';
it('retains the complete public metrics envelope and rejects missing metrics rather than manufacturing a zero history', async () => {
  const metrics = {
    sampleCount: 0,
    overallMean: null,
    communicationMean: null,
    timelinessMean: null,
    status: 'NO_RATINGS',
    notice: 'Unrated is not positive',
  };
  server.use(
    http.get('*/api/v1/businesses/:id/reviews', ({ request }) => {
      const url = new URL(request.url);
      expect(url.searchParams.get('offset')).toBe('20');
      expect(url.searchParams.get('limit')).toBe('20');
      return HttpResponse.json({ data: [], metrics, offset: 20, limit: 20 });
    }),
  );
  expect(await reviewsService.profile(business, 20)).toMatchObject({
    data: [],
    metrics,
  });
  server.use(
    http.get('*/api/v1/businesses/:id/reviews', () =>
      HttpResponse.json({ data: [] }),
    ),
  );
  await expect(reviewsService.profile(business, 0)).rejects.toThrow(
    'metrics are unavailable',
  );
});
it('uses the selected business eligibility and preserves an actual hidden owner projection', async () => {
  server.use(
    http.get('*/api/v1/consignments/:id/review-eligibility', ({ request }) => {
      expect(new URL(request.url).searchParams.get('reviewerBusinessId')).toBe(
        business,
      );
      return HttpResponse.json({
        data: {
          consignmentId: cargo,
          reviewerBusinessId: business,
          targets: [
            {
              businessId: 'counterparty',
              businessName: 'Counterparty',
              alreadyReviewed: true,
              canEdit: false,
              existingReview: { id: 'review-a', status: 'HIDDEN', version: 3 },
            },
          ],
        },
      });
    }),
  );
  expect(
    (await reviewsService.eligibility(cargo, business)).targets[0],
  ).toMatchObject({
    canEdit: false,
    existingReview: { status: 'HIDDEN', version: 3 },
  });
});
it('refuses a mismatched reviewer or older incomplete owner projection rather than exposing another scope or permitting duplicate creation', async () => {
  server.use(
    http.get('*/api/v1/consignments/:id/review-eligibility', () =>
      HttpResponse.json({
        data: {
          consignmentId: cargo,
          reviewerBusinessId: 'another-business',
          targets: [],
        },
      }),
    ),
  );
  await expect(reviewsService.eligibility(cargo, business)).rejects.toThrow(
    'selected business',
  );
  server.use(
    http.get('*/api/v1/consignments/:id/review-eligibility', () =>
      HttpResponse.json({
        data: {
          consignmentId: cargo,
          reviewerBusinessId: business,
          targets: [{ businessId: 'counterparty', alreadyReviewed: false }],
        },
      }),
    ),
  );
  await expect(reviewsService.eligibility(cargo, business)).rejects.toThrow(
    'Current review details',
  );
});
it('submits the full versioned edit and propagates private-history authorization denial', async () => {
  let body: unknown;
  server.use(
    http.patch('*/api/v1/reviews/:id', async ({ request }) => {
      body = await request.json();
      return HttpResponse.json({
        data: { id: 'review-a', version: 3, status: 'PUBLISHED' },
      });
    }),
    http.get('*/api/v1/reviews/:id/revisions', () =>
      HttpResponse.json(
        { error: { code: 'FORBIDDEN', message: 'Private review history' } },
        { status: 403 },
      ),
    ),
  );
  await reviewsService.edit('review-a', {
    expectedVersion: 2,
    overall: 4,
    communication: 3,
    timeliness: 5,
    comment: 'Controlled edit',
  });
  expect(body).toEqual({
    expectedVersion: 2,
    overall: 4,
    communication: 3,
    timeliness: 5,
    comment: 'Controlled edit',
  });
  await expect(reviewsService.history('review-a')).rejects.toMatchObject({
    status: 403,
    code: 'FORBIDDEN',
  });
});
