import { afterAll, afterEach, beforeAll, expect, it } from 'vitest';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { weightService } from './service';
const server = setupServer();
beforeAll(() => server.listen());
afterEach(() => server.resetHandlers());
afterAll(() => server.close());
const policy = {
  id: 'p',
  consignment_id: 'cargo',
  commodity_id: 'c',
  version: 2,
  ordered_to_loaded_bp: 150,
  loaded_to_unloaded_bp: 75,
  status: 'ACTIVE',
  buyer_approved_by: 'buyer-user',
  seller_approved_by: 'seller-user',
  proposed_at: 'today',
  accepted_at: 'today',
};
function reads() {
  server.use(
    http.get('*/api/v1/consignments/cargo/weight-policies', () =>
      HttpResponse.json({ data: [policy], activePolicyId: 'p' }),
    ),
    http.get('*/api/v1/consignments/cargo/load-events', () =>
      HttpResponse.json({ data: [] }),
    ),
    http.get('*/api/v1/consignments/cargo/weight-adjustments', () =>
      HttpResponse.json({ data: [] }),
    ),
  );
}
it('retains the active policy envelope rather than interpreting a published history as active by default', async () => {
  reads();
  expect(await weightService.read('cargo')).toMatchObject({
    activePolicyId: 'p',
    policies: [policy],
    measurements: [],
    agreements: [],
  });
});
it('fails closed on missing policy metadata, mixed consignment rows and unavailable active versions', async () => {
  reads();
  server.use(
    http.get('*/api/v1/consignments/cargo/weight-policies', () =>
      HttpResponse.json({ data: [] }),
    ),
  );
  await expect(weightService.read('cargo')).rejects.toThrow(
    'Complete weight records',
  );
  server.use(
    http.get('*/api/v1/consignments/cargo/weight-policies', () =>
      HttpResponse.json({
        data: [{ ...policy, consignment_id: 'other' }],
        activePolicyId: 'p',
      }),
    ),
  );
  await expect(weightService.read('cargo')).rejects.toThrow('do not match');
  server.use(
    http.get('*/api/v1/consignments/cargo/weight-policies', () =>
      HttpResponse.json({ data: [], activePolicyId: 'missing' }),
    ),
  );
  await expect(weightService.read('cargo')).rejects.toThrow('do not match');
});
it('preserves unauthorized measurement errors instead of replacing them with empty data', async () => {
  reads();
  server.use(
    http.get('*/api/v1/consignments/cargo/load-events', () =>
      HttpResponse.json(
        {
          error: { code: 'FORBIDDEN', message: 'Participant access required' },
        },
        { status: 403 },
      ),
    ),
  );
  await expect(weightService.read('cargo')).rejects.toThrow(
    'Participant access',
  );
});
it('sends the exact signed amount, measured event and selected business and uses immutable approval IDs', async () => {
  server.use(
    http.post(
      '*/api/v1/consignments/cargo/weight-adjustments',
      async ({ request }) => {
        expect(await request.json()).toEqual({
          businessId: 'seller',
          loadEventId: 'event',
          amountMinor: '-900719925474099',
          reason: 'Explicit measured shortage',
        });
        return HttpResponse.json({ data: { id: 'proposal' } }, { status: 201 });
      },
    ),
    http.post(
      '*/api/v1/consignments/cargo/weight-adjustments/proposal/approve',
      async ({ request }) => {
        expect(await request.json()).toEqual({ businessId: 'buyer' });
        return HttpResponse.json({
          data: { id: 'proposal', status: 'CONFIRMED' },
        });
      },
    ),
  );
  await weightService.proposeAdjustment('cargo', {
    businessId: 'seller',
    loadEventId: 'event',
    amountMinor: '-900719925474099',
    reason: 'Explicit measured shortage',
  });
  expect(
    await weightService.approveAdjustment('cargo', 'proposal', 'buyer'),
  ).toMatchObject({ status: 'CONFIRMED' });
});
