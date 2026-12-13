import { afterAll, afterEach, beforeAll, expect, it } from 'vitest';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { ApiError } from '@/lib/api-client';
import { dispute, disputeBusinessId, disputeDetail, disputeHandlers, disputeId } from '@/test/msw/dispute-handlers';
import { orderDisputeApiService } from './order-dispute-api.service';

const server = setupServer(...disputeHandlers);
beforeAll(() => server.listen());
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

it('uses the API contract for a scoped dispute list and detail messages', async () => {
  expect(await orderDisputeApiService.list(disputeBusinessId)).toEqual([dispute]);
  const detail = await orderDisputeApiService.detail(disputeId);
  expect(detail).toEqual(disputeDetail);
  expect(detail.updates[0]?.dispute_id).toBe(disputeId);
});

it('reports and replies through the API without a browser success fallback', async () => {
  const reported = await orderDisputeApiService.report({
    businessId: disputeBusinessId, orderId: dispute.order_id,
    consignmentId: dispute.consignment_id, category: 'TRANSIT_DAMAGE',
    title: dispute.title, description: dispute.description, desiredOutcome: 'INVESTIGATION',
  });
  expect(reported.id).toBe(disputeId);
  await expect(orderDisputeApiService.reply(disputeId, {
    businessId: disputeBusinessId, message: 'Please share photos.',
  })).resolves.toBeUndefined();
});

it('propagates a connected dispute API outage', async () => {
  server.use(http.get('*/api/v1/order-disputes', () => HttpResponse.json({
    error: { code: 'DATABASE_UNAVAILABLE', message: 'Disputes unavailable' },
  }, { status: 503 })));
  await expect(orderDisputeApiService.list(disputeBusinessId))
    .rejects.toMatchObject({ status: 503, code: 'DATABASE_UNAVAILABLE' } satisfies Partial<ApiError>);
});

it('propagates a closed-dispute reply rejection', async () => {
  server.use(http.post('*/api/v1/order-disputes/:id/updates', () => HttpResponse.json({
    error: { code: 'DISPUTE_CLOSED', message: 'This dispute no longer accepts updates' },
  }, { status: 409 })));
  await expect(orderDisputeApiService.reply(disputeId, {
    businessId: disputeBusinessId, message: 'Please reopen this case.',
  })).rejects.toMatchObject({ status: 409, code: 'DISPUTE_CLOSED' } satisfies Partial<ApiError>);
});
