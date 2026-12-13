import { expect, it, vi } from 'vitest';
import { resolveConsignmentTrip } from '@vt/api-contract/consignment-trip';
import { readOrderJourney } from './order-journey.js';
const id = (n: number) =>
  `550e8400-e29b-41d4-a716-${String(n).padStart(12, '0')}`;
const order = id(1),
  cargo = id(2),
  old = id(3),
  current = id(4),
  other = id(5);
const candidate = (trip: string, status = 'IN_PROGRESS') => ({
  id: trip,
  status,
  orderId: order,
  consignmentId: cargo,
});
const resolve = (
  candidates: ReturnType<typeof candidate>[],
  consignmentStatus = 'DELIVERY_PENDING_CONFIRMATION',
) =>
  resolveConsignmentTrip({
    orderId: order,
    consignmentId: cargo,
    consignmentStatus,
    candidates,
  });
it('selects a unique live exact-cargo link irrespective of historical row order', () => {
  for (const links of [
    [candidate(old, 'CANCELLED'), candidate(current)],
    [candidate(current), candidate(old, 'COMPLETED')],
  ])
    expect(resolve(links)).toEqual({ state: 'RESOLVED', tripId: current });
});
it('deduplicates request-join rows but never chooses between distinct live associations', () => {
  expect(resolve([candidate(current), candidate(current)])).toEqual({
    state: 'RESOLVED',
    tripId: current,
  });
  expect(resolve([candidate(current), candidate(other)])).toEqual({
    state: 'AMBIGUOUS',
  });
});
it('keeps terminal history non-current until this cargo is actually delivered', () => {
  expect(
    resolve([candidate(old, 'CANCELLED'), candidate(current, 'COMPLETED')]),
  ).toEqual({ state: 'MISSING' });
  expect(resolve([candidate(current, 'COMPLETED')], 'DELIVERED')).toEqual({
    state: 'RESOLVED',
    tripId: current,
  });
  expect(
    resolve(
      [candidate(old, 'COMPLETED'), candidate(current, 'DELIVERED')],
      'DELIVERED',
    ),
  ).toEqual({ state: 'AMBIGUOUS' });
});
it('rejects wrong resource, unknown state, invalid identity and inconsistent duplicate state', () => {
  for (const c of [
    { ...candidate(current), orderId: other },
    { ...candidate(current), consignmentId: other },
    candidate('guessed'),
    candidate(current, 'UNRECOGNIZED'),
  ])
    expect(resolve([c])).toEqual({ state: 'INVALID' });
  expect(
    resolve([candidate(current), candidate(current, 'CANCELLED')]),
  ).toEqual({ state: 'INVALID' });
  expect(
    resolveConsignmentTrip({
      orderId: order,
      consignmentId: cargo,
      candidates: [],
      sellerManaged: true,
    }),
  ).toEqual({ state: 'SELLER_MANAGED' });
});
it('projects one row with separate history and exact trip/cargo evidence instead of a cross-product', async () => {
  const base = {
    consignment_id: cargo,
    order_id: order,
    consignment_status: 'DELIVERY_PENDING_CONFIRMATION',
    trip_fleet_id: id(6),
    request_id: id(7),
    request_status: 'ASSIGNED',
    fleet_business_id: id(6),
  };
  const rows = [
    { ...base, trip_id: old, trip_status: 'CANCELLED' },
    { ...base, trip_id: current, trip_status: 'IN_PROGRESS' },
    { ...base, trip_id: current, trip_status: 'IN_PROGRESS' },
  ];
  const query = vi
    .fn()
    .mockResolvedValueOnce({ rows })
    .mockResolvedValueOnce({ rows: [] })
    .mockResolvedValueOnce({
      rows: [
        { trip_id: old, consignment_id: cargo, kind: 'LOAD' },
        { trip_id: current, consignment_id: cargo, kind: 'UNLOAD' },
        { trip_id: current, consignment_id: other, kind: 'LOAD' },
      ],
    })
    .mockResolvedValueOnce({ rows: [] });
  const result = await readOrderJourney({ query } as any, [cargo]);
  expect(result).toHaveLength(1);
  expect(result[0]?.trip?.id).toBe(current);
  expect(result[0]?.tripHistory).toHaveLength(2);
  expect(result[0]?.trip?.loadEvents).toEqual([
    { trip_id: current, consignment_id: cargo, kind: 'UNLOAD' },
  ]);
  expect(result[0]?.tripHistory.find((t) => t.id === old)?.loadEvents).toEqual([
    { trip_id: old, consignment_id: cargo, kind: 'LOAD' },
  ]);
  expect(result[0]?.transportRequestHistory).toHaveLength(1);
  expect(query.mock.calls[0]?.[1]).toEqual([[cargo]]);
});
it('returns ambiguity rather than first row and keeps tracking reads free of historical evidence queries', async () => {
  const query = vi.fn().mockResolvedValue({
    rows: [
      {
        consignment_id: cargo,
        order_id: order,
        consignment_status: 'IN_TRANSIT',
        trip_id: current,
        trip_status: 'IN_PROGRESS',
      },
      {
        consignment_id: cargo,
        order_id: order,
        consignment_status: 'IN_TRANSIT',
        trip_id: other,
        trip_status: 'ACKNOWLEDGED',
      },
    ],
  });
  const result = await readOrderJourney({ query } as any, [cargo], false);
  expect(result[0]?.trip).toBeNull();
  expect(result[0]?.tripResolution).toEqual({ state: 'AMBIGUOUS' });
  expect(query).toHaveBeenCalledTimes(1);
});
