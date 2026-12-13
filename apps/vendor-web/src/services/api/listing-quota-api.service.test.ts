import { afterAll, afterEach, beforeAll, expect, it } from 'vitest';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { ApiError } from '@/lib/api-client';
import { listingApiService } from './listing-api.service';

const businessId = '550e8400-e29b-41d4-a716-446655440001';
const server = setupServer(
  http.get('*/api/v1/price-change-quota', () => HttpResponse.json({
    error: { code: 'DATABASE_UNAVAILABLE', message: 'Quota unavailable' },
  }, { status: 503 })),
);

beforeAll(() => server.listen());
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

it('does not invent a price-edit allowance when the connected API fails', async () => {
  await expect(listingApiService.getPriceEditAllowance(businessId)).rejects.toMatchObject({
    status: 503, code: 'DATABASE_UNAVAILABLE',
  } satisfies Partial<ApiError>);
});

it('uses the confirmed quota for the selected business', async () => {
  server.use(http.get('*/api/v1/price-change-quota', ({ request }) => {
    expect(new URL(request.url).searchParams.get('businessId')).toBe(businessId);
    return HttpResponse.json({ data: { istDay: '2026-12-03', used: 1, remaining: 2, limit: 3 } });
  }));
  await expect(listingApiService.getPriceEditAllowance(businessId)).resolves.toEqual({
    usedToday: 1, remainingToday: 2, limit: 3,
  });
});

it('rejects a missing business instead of returning a made-up quota', async () => {
  await expect(listingApiService.getPriceEditAllowance('not-a-uuid')).rejects.toThrow(
    'Select a business',
  );
});
