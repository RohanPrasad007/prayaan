import { createHash } from 'node:crypto';
import { beforeEach, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  captureImmediate: vi.fn(async (_event: unknown) => {}),
  query: vi.fn(async (_sql: string, _params: unknown[]) => ({
    rows: [] as Array<{ business_id: string }>,
  })),
}));
vi.mock('./config.js', () => ({
  config: {
    POSTHOG_PROJECT_KEY: 'test-project',
    POSTHOG_HOST: 'https://example.test',
    NODE_ENV: 'test',
  },
}));
vi.mock('./db.js', () => ({ adminPool: { query: mocks.query } }));
vi.mock('posthog-node', () => ({
  PostHog: class {
    captureImmediate = mocks.captureImmediate;
  },
}));

import { analyticsOnlyKinds, recordBusinessEvent } from './analytics.js';

beforeEach(() => {
  mocks.captureImmediate.mockClear();
  mocks.query.mockClear();
});

it('connects buyer milestones under one pseudonymous business key without passing business payloads', async () => {
  const businessId = '00000000-0000-4000-8000-000000000010';
  await recordBusinessEvent(
    'ORDER_PLACED',
    '00000000-0000-4000-8000-000000000011',
    { buyerBusinessId: businessId, secretMessage: 'never-send-me' },
  );
  await recordBusinessEvent(
    'ORDER_ADVANCE_PAID',
    '00000000-0000-4000-8000-000000000011',
    { businessId, amountMinor: '100000' },
  );
  expect(mocks.captureImmediate).toHaveBeenCalledTimes(2);
  const first = mocks.captureImmediate.mock.calls[0]![0] as Record<
    string,
    unknown
  >;
  const second = mocks.captureImmediate.mock.calls[1]![0] as Record<
    string,
    unknown
  >;
  expect(first.distinctId).toBe(
    createHash('sha256').update(businessId).digest('hex'),
  );
  expect(second.distinctId).toBe(first.distinctId);
  expect(second.event).toBe('prayaan_order_advance_demo_recorded');
  expect(JSON.stringify([first, second])).not.toContain('never-send-me');
  expect(JSON.stringify([first, second])).not.toContain('100000');
  expect(analyticsOnlyKinds.has('OFFER_ACCEPTED')).toBe(true);
});

it('skips unresolvable analytics identities and resolves trip ownership for delivery', async () => {
  await recordBusinessEvent(
    'TRIP_DELIVERED',
    '00000000-0000-4000-8000-000000000020',
  );
  expect(mocks.captureImmediate).not.toHaveBeenCalled();
  mocks.query.mockResolvedValueOnce({
    rows: [{ business_id: '00000000-0000-4000-8000-000000000030' }],
  });
  await recordBusinessEvent(
    'TRIP_DELIVERED',
    '00000000-0000-4000-8000-000000000020',
  );
  expect(mocks.captureImmediate).toHaveBeenCalledTimes(1);
});

it('records seller readiness without sending pickup address or raw identifiers', async () => {
  const sellerId = '00000000-0000-4000-8000-000000000040';
  const consignmentId = '00000000-0000-4000-8000-000000000041';
  mocks.query.mockResolvedValueOnce({ rows: [{ business_id: sellerId }] });
  await recordBusinessEvent('CONSIGNMENT_READY_FOR_PICKUP', consignmentId, {
    origin: { address: 'Private warehouse' },
    tripId: '00000000-0000-4000-8000-000000000042',
  });
  expect(mocks.captureImmediate).toHaveBeenCalledTimes(1);
  const captured = mocks.captureImmediate.mock.calls[0]![0] as Record<
    string,
    unknown
  >;
  expect(captured.event).toBe('prayaan_consignment_ready_for_pickup');
  expect(captured.distinctId).toBe(
    createHash('sha256').update(sellerId).digest('hex'),
  );
  expect(JSON.stringify(captured)).not.toContain('Private warehouse');
  expect(JSON.stringify(captured)).not.toContain(consignmentId);
});

it('records dispute milestones without exposing complaint text or business identifiers', async () => {
  const businessId = '00000000-0000-4000-8000-000000000050';
  const disputeId = '00000000-0000-4000-8000-000000000051';
  await recordBusinessEvent('ORDER_DISPUTE_REPORTED', disputeId, {
    businessId,
    description: 'Private complaint text',
  });
  await recordBusinessEvent('ORDER_DISPUTE_REPLY_SENT', disputeId, {
    businessId,
    message: 'Private reply text',
  });
  expect(analyticsOnlyKinds.has('ORDER_DISPUTE_REPORTED')).toBe(true);
  expect(analyticsOnlyKinds.has('ORDER_DISPUTE_REPLY_SENT')).toBe(true);
  expect(mocks.captureImmediate).toHaveBeenCalledTimes(2);
  const captured = mocks.captureImmediate.mock.calls.map(
    ([event]) => event as Record<string, unknown>,
  );
  expect(captured.map((event) => event.event)).toEqual([
    'prayaan_order_dispute_reported',
    'prayaan_order_dispute_reply_sent',
  ]);
  expect(captured[0]?.distinctId).toBe(
    createHash('sha256').update(businessId).digest('hex'),
  );
  expect(
    (captured[0]?.properties as Record<string, unknown>).aggregate_hash,
  ).toBe((captured[1]?.properties as Record<string, unknown>).aggregate_hash);
  expect(JSON.stringify(captured)).not.toMatch(
    /Private complaint|Private reply|00000000-0000-4000-8000-00000000005/,
  );
});
