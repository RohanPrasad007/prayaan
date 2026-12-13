import { expect, it, vi } from 'vitest';
import { readDispatchRecovery } from './dispatch-recovery.js';
import { unfinishedScheduleSchema } from './routes/dispatch-recovery-schema.js';
const requestId = '11111111-1111-4111-8111-111111111111',
  businessId = '22222222-2222-4222-8222-222222222222';
const record = {
  id: '33333333-3333-4333-8333-333333333333',
  public_ref: 'TRIP-test',
  version: 1,
  status: 'PLANNED',
  planned_start_at: new Date('2026-12-12T09:01:12.123Z'),
  planned_end_at: new Date('2026-12-13T09:01:12.123Z'),
  planned_vehicle_id: null,
  route_saved: false,
  assignment_id: null,
  request_ids: [requestId],
};
const db = (status: string, trips: unknown[], owner = businessId) => ({
  query: vi
    .fn()
    .mockResolvedValueOnce({
      rows: [
        {
          id: requestId,
          status,
          owner_business_id: owner,
          consignment_id: 'cargo',
        },
      ],
    })
    .mockResolvedValueOnce({ rows: trips }),
});
it('returns saved seconds, version and request linkage for unfinished claimed dispatch in two queries', async () => {
  const client = db('ASSIGNED', [record]);
  expect(
    await readDispatchRecovery(client as never, requestId, businessId),
  ).toMatchObject({
    mode: 'RESUME',
    trip: {
      id: record.id,
      version: 1,
      plannedStartAt: '2026-12-12T09:01:12.123Z',
      routeSaved: false,
    },
  });
  expect(client.query).toHaveBeenCalledTimes(2);
  expect(client.query.mock.calls[1]![0]).toContain('limit 2');
  expect(client.query.mock.calls[1]![1]).toEqual(['cargo', businessId]);
});
it('allows defaults only for a new claimable request, never missing claimed state', async () => {
  expect(
    (await readDispatchRecovery(db('OPEN', []) as never, requestId, businessId))
      .mode,
  ).toBe('NEW');
  expect(
    (
      await readDispatchRecovery(
        db('ASSIGNED', []) as never,
        requestId,
        businessId,
      )
    ).mode,
  ).toBe('BLOCKED');
});
it('rejects another Fleet and ambiguous active trips', async () => {
  const foreign = db('ASSIGNED', [record], 'foreign');
  await expect(
    readDispatchRecovery(foreign as never, requestId, businessId),
  ).rejects.toMatchObject({ code: 'NOT_FOUND' });
  expect(foreign.query).toHaveBeenCalledTimes(1);
  await expect(
    readDispatchRecovery(
      db('ASSIGNED', [record, { ...record, id: 'other' }]) as never,
      requestId,
      businessId,
    ),
  ).rejects.toMatchObject({ code: 'DISPATCH_AMBIGUOUS' });
});
it.each([
  'AWAITING_ACK',
  'ACKNOWLEDGED',
  'IN_PROGRESS',
  'DELIVERED',
  'CANCELLED',
])('does not restart %s', async (status) => {
  expect(
    (
      await readDispatchRecovery(
        db('ASSIGNED', [
          { ...record, status, assignment_id: 'assignment' },
        ]) as never,
        requestId,
        businessId,
      )
    ).mode,
  ).toBe(['DELIVERED', 'CANCELLED'].includes(status) ? 'CLOSED' : 'ASSIGNED');
});
it('requires explicit bounded schedule input and an audit reason', () => {
  const input = {
    businessId,
    expectedTripVersion: 1,
    plannedStartAt: '2026-12-12T09:01:00Z',
    plannedEndAt: '2026-12-13T09:01:00Z',
    reason: 'Business reviewed this departure time.',
  };
  expect(unfinishedScheduleSchema.safeParse(input).success).toBe(true);
  for (const change of [
    { expectedTripVersion: 0 },
    { reason: '' },
    { plannedEndAt: input.plannedStartAt },
    { plannedEndAt: '2027-12-13T09:01:00Z' },
  ])
    expect(
      unfinishedScheduleSchema.safeParse({ ...input, ...change }).success,
    ).toBe(false);
});
