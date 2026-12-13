import { currentPoolStopLocked } from './pool-route-editor.js';
import { expect, it, vi } from 'vitest';
import {
  planRemainingPool,
  orderedRemainingStops,
  remainingOccupancy,
  allocateRemainingPoolFreight,
  completedPoolPrefix,
  poolFingerprint,
  type RemainingCargo,
  type RemainingStop,
} from './remaining-pool-plan.js';
import { poolStopCompletion, poolPickupState } from './pool-stop-execution.js';
import type { RoadRoute } from './road-routing.js';
import type { PoolVehicle } from './active-pool-plan.js';
const now = Date.parse('2026-12-12T12:00:00Z');
const address = (x: number) => ({
  city: 'Controlled gate',
  address: `Gate ${x}`,
  latitude: 20 + x / 100,
  longitude: 75 + x / 100,
});
const cargo = (
  id: string,
  pickup: number,
  drop: number,
  weight = 1000,
): RemainingCargo => ({
  id,
  origin: address(pickup),
  destination: address(drop),
  weight_kg: weight,
  volume_m3: 2,
  package_count: 20,
  packing_version: 1,
  package_equivalent: null,
  is_hazmat: false,
  requires_refrigeration: false,
  required_body_type: 'CLOSED',
  max_package_length_m: 1,
  is_cargo_ready: true,
});
const vehicle = {
  payload_kg: 3000,
  volume_m3: 20,
  package_capacity: 1000,
  body_type: 'CLOSED',
  max_cargo_length_m: 12,
  refrigerated: false,
  hazmat_permitted: false,
} as PoolVehicle;
const stop = (
  c: RemainingCargo,
  kind: 'PICKUP' | 'DROP',
  complete = false,
  index = 0,
): RemainingStop => ({
  id: `${c.id}-${kind}`,
  sequence: index,
  kind,
  address: kind === 'PICKUP' ? c.origin : c.destination,
  pickupConsignmentIds: kind === 'PICKUP' ? [c.id] : [],
  dropConsignmentIds: kind === 'DROP' ? [c.id] : [],
  completed: complete,
});
const a = cargo('a', 0, 10),
  b = cargo('b', 1, 9),
  c = cargo('c', 2, 8);
const lookup = vi.fn(async (from: any, to: any): Promise<RoadRoute> => ({
  distanceM: Math.round(Math.abs(from.latitude - to.latitude) * 100000),
  durationSeconds:
    300 + Math.round(Math.abs(from.latitude - to.latitude) * 1000),
  provider: 'GEOAPIFY' as const,
  profile: 'drive' as const,
  observedAt: new Date(now).toISOString(),
  truckSafe: false as const,
  geometry: {
    type: 'LineString' as const,
    coordinates: [
      [from.longitude, from.latitude],
      [to.longitude, to.latitude],
    ],
  },
}));
function input(incoming: RemainingCargo = b) {
  return {
    stops: [stop(a, 'PICKUP', true), stop(a, 'DROP', false, 1)],
    cargo: [a],
    incoming,
    vehicle,
    position: address(0),
    lockedNext: false,
    plannedEndAt: new Date(now + 2 * 86400000).toISOString(),
    now,
  };
}
it('plans an unready declared pickup without inventing physical readiness or unconditional arrival', async () => {
  const plan = await planRemainingPool(
    input({ ...b, is_cargo_ready: false }),
    lookup,
  );
  expect(plan.readinessUncertain).toBe(true);
  expect(plan.deliveryEstimates.some((e) => e.conditionalOnReadiness)).toBe(
    true,
  );
  expect(plan.stops[0]).toEqual(stop(a, 'PICKUP', true));
  expect(
    plan.stops.find((s) => s.pickupConsignmentIds.includes('b'))?.completed,
  ).toBe(false);
  expect(
    plan.legCargo.some((ids) => ids.includes('a') && ids.includes('b')),
  ).toBe(true);
});
it('adds a third whole cargo and preserves the completed pickup identities and addresses', async () => {
  const first = await planRemainingPool(input(), lookup);
  const pickup = first.stops.findIndex((s) =>
    s.pickupConsignmentIds.includes('b'),
  );
  const history = first.stops.map((s, i) => ({ ...s, completed: i <= pickup }));
  const next = await planRemainingPool(
    { ...input(c), stops: history, cargo: [a, b], position: address(1) },
    lookup,
  );
  expect(next.stops.slice(0, pickup + 1)).toEqual(history.slice(0, pickup + 1));
  expect(next.stops.map((s) => s.id)).toEqual(
    expect.arrayContaining(first.stops.map((s) => s.id)),
  );
  expect(
    next.stops.filter((s) => s.pickupConsignmentIds.includes('c')),
  ).toHaveLength(1);
  expect(
    next.stops.filter((s) => s.dropConsignmentIds.includes('c')),
  ).toHaveLength(1);
});
it('uses capacity released at a drop rather than adding every cargo into a trip-wide sum', async () => {
  const plan = await planRemainingPool(
    { ...input(), vehicle: { ...vehicle, payload_kg: 1500 } },
    lookup,
  );
  expect(plan.stops[1]?.id).toBe('a-DROP');
  expect(plan.capacity.weightKg).toBe(1000);
  expect(plan.legCargo).toEqual([['a'], [], ['b']]);
});
it('supports another insertion after a completed drop while preserving its stop history', async () => {
  const state = [
    stop(a, 'PICKUP', true, 0),
    stop(a, 'DROP', true, 1),
    stop(b, 'PICKUP', false, 2),
    stop(b, 'DROP', false, 3),
  ];
  const plan = await planRemainingPool(
    {
      ...input(c),
      stops: state,
      cargo: [a, b],
      position: address(10),
      vehicle: { ...vehicle, payload_kg: 1500 },
    },
    lookup,
  );
  expect(plan.preservedLegCount).toBe(1);
  expect(plan.stops.slice(0, 2)).toEqual(state.slice(0, 2));
  expect(plan.capacity.weightKg).toBe(1000);
});
it('keeps a pickup/drop already undergoing handover first in the pending sequence', async () => {
  const plan = await planRemainingPool(
    { ...input(), lockedNext: true },
    lookup,
  );
  expect(plan.stops[1]?.id).toBe('a-DROP');
});
it('allows exact per-leg limits and refuses excess cargo even when offered in a later slot', async () => {
  await expect(
    planRemainingPool(
      { ...input(), vehicle: { ...vehicle, payload_kg: 1000 } },
      lookup,
    ),
  ).resolves.toBeDefined();
  await expect(
    planRemainingPool(
      {
        ...input({ ...b, weight_kg: 1001 }),
        vehicle: { ...vehicle, payload_kg: 1000 },
      },
      lookup,
    ),
  ).rejects.toMatchObject({ code: 'CAPACITY_EXCEEDED' });
});
it.each([
  { is_hazmat: true },
  { packing_version: null },
  { weight_kg: 0 },
  { volume_m3: null },
])('retains cargo and compatibility gates: %j', async (change) => {
  await expect(
    planRemainingPool(input({ ...b, ...change }), lookup),
  ).rejects.toMatchObject({ status: 409 });
});
it('rejects missing provider geometry and explicit search-budget excess', async () => {
  await expect(
    planRemainingPool(input(), async () => null),
  ).rejects.toMatchObject({ code: 'ROUTE_UNAVAILABLE' });
  const excessive = Array.from({ length: 13 }, (_, i) => ({
    ...stop(a, 'DROP'),
    id: `pending-${i}`,
    sequence: i + 1,
  }));
  await expect(
    planRemainingPool(
      { ...input(), stops: [stop(a, 'PICKUP', true), ...excessive] },
      lookup,
    ),
  ).rejects.toMatchObject({ code: 'POOL_PLANNING_LIMIT' });
});
it('honors booked pickup windows and includes service after the known wait', async () => {
  const later = {
    ...b,
    target_pickup_at: new Date(now + 3600000).toISOString(),
  };
  const plan = await planRemainingPool(input(later), lookup);
  const eta = plan.deliveryEstimates.find((e) => e.consignmentId === 'b')!;
  expect(Date.parse(eta.estimatedDeliveryAt)).toBeGreaterThan(
    now + 3600000 + 30 * 60000,
  );
  await expect(
    planRemainingPool(
      { ...input(), plannedEndAt: new Date(now + 1).toISOString() },
      lookup,
    ),
  ).rejects.toMatchObject({ code: 'DELIVERY_WINDOW_CONFLICT' });
});
it('never completes a first stop just because its index is zero', () => {
  const stops = [stop(a, 'PICKUP'), stop(a, 'DROP')];
  expect(
    poolStopCompletion(stops, [], [{ id: 'a', status: 'ASSIGNED' }], [])[0]
      ?.completed,
  ).toBe(false);
  expect(
    poolStopCompletion(
      stops,
      [],
      [{ id: 'a', status: 'IN_TRANSIT' }],
      [
        {
          consignment_id: 'a',
          kind: 'LOAD',
          status: 'RECORDED',
          evidence_id: 'proof',
        },
      ],
    )[0]?.completed,
  ).toBe(true);
  expect(() =>
    completedPoolPrefix([
      { ...stops[0]!, completed: false },
      { ...stops[1]!, completed: true },
    ]),
  ).toThrow();
});
it('retains completed paise and allocates only the remaining fixed amounts exactly', () => {
  const plan = {
    legs: [{ distanceM: 3 }, { distanceM: 7 }],
    legCargo: [['a', 'b'], ['a']],
  };
  const result = allocateRemainingPoolFreight(
    plan as any,
    [
      { consignmentId: 'a', amountMinor: '1000' },
      { consignmentId: 'b', amountMinor: '99' },
    ],
    [{ consignment_id: 'a', allocated_minor: '251' }],
  );
  expect(result.reduce((n, r) => n + BigInt(r.costMinor), 0n)).toBe(848n);
  expect(result.reduce((n, r) => n + BigInt(r.allocations.a ?? 0), 0n)).toBe(
    749n,
  );
  expect(() =>
    allocateRemainingPoolFreight(
      plan as any,
      [{ consignmentId: 'a', amountMinor: '100' }],
      [{ consignment_id: 'a', allocated_minor: '251' }],
    ),
  ).toThrow();
});
it('compares JSONB planning facts independently of object-key order and catches actual changes', () => {
  expect(poolFingerprint({ a: 1, b: { c: 2, d: 3 } })).toBe(
    poolFingerprint({ b: { d: 3, c: 2 }, a: 1 }),
  );
  expect(poolFingerprint({ a: 1 })).not.toBe(poolFingerprint({ a: 2 }));
});

it('can retire the last unpicked load leaving evidenced completed history only', async () => {
  const result = await planRemainingPool(
    {
      ...input(),
      incoming: undefined,
      cargo: [a],
      stops: [stop(a, 'PICKUP', true, 0), stop(a, 'DROP', true, 1)],
    },
    lookup,
  );
  expect(result.stops.every((s) => s.completed)).toBe(true);
  expect(result.legs).toEqual([]);
  expect(result.preservedLegCount).toBe(1);
  expect(
    allocateRemainingPoolFreight(
      result,
      [{ consignmentId: 'a', amountMinor: '100' }],
      [{ consignment_id: 'a', allocated_minor: '100' }],
    ),
  ).toEqual([]);
});

it('distinguishes upcoming, delayed, arrived and ready pickup states without inventing readiness', () => {
  const c = { status: 'ASSIGNED', is_cargo_ready: false };
  expect(
    poolPickupState({ ...c, target_pickup_at: new Date(now + 60000) }, now),
  ).toBe('SCHEDULED_AWAITING_READINESS');
  expect(
    poolPickupState({ ...c, target_pickup_at: new Date(now - 60000) }, now),
  ).toBe('DELAYED_AWAITING_READINESS');
  expect(
    poolPickupState({ ...c, arrivedAt: new Date(now).toISOString() }, now),
  ).toBe('ARRIVED_WAITING');
  expect(poolPickupState({ ...c, is_cargo_ready: true }, now)).toBe(
    'READY_FOR_PICKUP',
  );
  expect(poolPickupState({ ...c, status: 'IN_TRANSIT' }, now)).toBe(
    'IN_TRANSIT',
  );
});
it('fits an immediate unready pickup today instead of waiting for an invented tomorrow target', async () => {
  const plannedEndAt = new Date(now + 8 * 3600000).toISOString();
  const incoming = {
    ...b,
    is_cargo_ready: false,
    target_pickup_at: null,
    pickup_timing_source: 'UNSCHEDULED',
  };
  const plan = await planRemainingPool(
    { ...input(incoming), plannedEndAt },
    lookup,
  );
  expect(plan.readinessUncertain).toBe(true);
  expect(
    Date.parse(
      plan.deliveryEstimates.find((e) => e.consignmentId === 'b')!
        .estimatedDeliveryAt,
    ),
  ).toBeLessThan(Date.parse(plannedEndAt));
  for (const source of [
    'LEGACY_UNSPECIFIED',
    'AGREED_WINDOW',
    'LISTING_LEAD_TIME',
  ])
    await expect(
      planRemainingPool(
        {
          ...input({
            ...incoming,
            target_pickup_at: new Date(now + 86400000),
            pickup_timing_source: source,
          }),
          plannedEndAt,
        },
        lookup,
      ),
    ).rejects.toMatchObject({
      code: 'DELIVERY_WINDOW_CONFLICT',
      details: { tripFinishAt: plannedEndAt },
    });
});

const replanStops = () => [
  stop(a, 'PICKUP', true, 0),
  stop(b, 'PICKUP', false, 1),
  stop(b, 'DROP', false, 2),
  stop(a, 'DROP', false, 3),
];
it('reorders several pending loads without replacing gates, history, or stop identities', async () => {
  const stops = replanStops(),
    ids = ['a-DROP', 'b-PICKUP', 'b-DROP'];
  const plan = await planRemainingPool(
    {
      ...input(),
      incoming: undefined,
      stops,
      cargo: [a, b],
      pendingStopIds: ids,
    },
    lookup,
  );
  expect(plan.stops.map((s) => s.id)).toEqual(['a-PICKUP', ...ids]);
  expect(plan.stops[0]).toEqual(stops[0]);
  expect(plan.stops.slice(1).map((s) => s.address)).toEqual([
    a.destination,
    b.origin,
    b.destination,
  ]);
  expect(plan.legCargo).toEqual([['a'], [], ['b']]);
});
it.each([
  [['a-DROP']],
  [['a-DROP', 'a-DROP', 'b-DROP']],
  [['a-PICKUP', 'b-PICKUP', 'b-DROP']],
  [['foreign', 'b-PICKUP', 'b-DROP']],
])(
  'refuses incomplete, duplicate, completed and foreign stop ids %j',
  (ids) => {
    expect(() => orderedRemainingStops(replanStops(), ids, false)).toThrow(
      /every pending stop/,
    );
  },
);
it('rejects a moved begun stop and invalid cargo order before making road calls', async () => {
  const road = vi.fn(lookup);
  await expect(
    planRemainingPool(
      {
        ...input(),
        incoming: undefined,
        stops: replanStops(),
        cargo: [a, b],
        pendingStopIds: ['a-DROP', 'b-PICKUP', 'b-DROP'],
        lockedNext: true,
      },
      road,
    ),
  ).rejects.toMatchObject({ code: 'CURRENT_STOP_LOCKED' });
  await expect(
    planRemainingPool(
      {
        ...input(),
        incoming: undefined,
        stops: replanStops(),
        cargo: [a, b],
        pendingStopIds: ['b-DROP', 'b-PICKUP', 'a-DROP'],
      },
      road,
    ),
  ).rejects.toMatchObject({ code: 'INVALID_ROUTE' });
  expect(road).not.toHaveBeenCalled();
});
it('rechecks per-leg capacity after changing order', async () => {
  const stops = [
    stop(a, 'PICKUP', true),
    stop(a, 'DROP'),
    stop(b, 'PICKUP'),
    stop(b, 'DROP'),
  ];
  await expect(
    planRemainingPool(
      {
        ...input(),
        incoming: undefined,
        stops,
        cargo: [a, b],
        vehicle: { ...vehicle, payload_kg: 1500 },
        pendingStopIds: ['b-PICKUP', 'b-DROP', 'a-DROP'],
      },
      lookup,
    ),
  ).rejects.toMatchObject({ code: 'CAPACITY_EXCEEDED' });
});
it('keeps split delivery blocks contiguous and in their approved order', () => {
  const stops = replanStops();
  stops[2] = {
    ...stops[2]!,
    id: 'split-1',
    splitDrop: { consignmentId: 'b' } as any,
  };
  stops.push({ ...stops[2]!, id: 'split-2' });
  expect(() =>
    orderedRemainingStops(
      stops,
      ['b-PICKUP', 'split-2', 'split-1', 'a-DROP'],
      false,
    ),
  ).toThrow(/approved order/);
  expect(() =>
    orderedRemainingStops(
      stops,
      ['b-PICKUP', 'split-1', 'a-DROP', 'split-2'],
      false,
    ),
  ).toThrow(/approved order/);
});

it('only locks current-stop evidence and does not confuse historical loading with a begun drop', () => {
  const next = stop(a, 'DROP');
  expect(
    currentPoolStopLocked(next, {
      events: [{ kind: 'LOAD', consignment_id: 'a' }],
      completions: [],
      handovers: [],
    }),
  ).toBe(false);
  expect(
    currentPoolStopLocked(next, {
      events: [{ kind: 'UNLOAD', consignment_id: 'a' }],
      completions: [],
      handovers: [],
    }),
  ).toBe(true);
  expect(
    currentPoolStopLocked(stop(b, 'PICKUP'), {
      events: [],
      completions: [
        { kind: 'DRIVER_ARRIVED', details: { consignmentId: 'b' } },
      ],
      handovers: [],
    }),
  ).toBe(true);
  expect(
    currentPoolStopLocked(
      { ...next, splitDropId: 'gate-2' },
      {
        events: [
          { kind: 'UNLOAD', consignment_id: 'a', split_drop_id: 'gate-1' },
        ],
        completions: [],
        handovers: [],
      },
    ),
  ).toBe(false);
});

it('does not bypass delivery deadlines or required road geometry on an explicit order', async () => {
  const candidate = {
    ...input(),
    incoming: undefined,
    stops: replanStops(),
    cargo: [
      { ...a, scheduled_delivery_at: new Date(now + 1).toISOString() },
      b,
    ],
    pendingStopIds: ['a-DROP', 'b-PICKUP', 'b-DROP'],
  };
  await expect(planRemainingPool(candidate, lookup)).rejects.toMatchObject({
    code: 'DELIVERY_WINDOW_CONFLICT',
  });
  await expect(
    planRemainingPool({ ...candidate, cargo: [a, b] }, async () => ({
      ...(await lookup(address(0), address(1))),
      geometry: undefined,
    })),
  ).rejects.toMatchObject({ code: 'ROUTE_UNAVAILABLE' });
});
it('retains pickup/service/capacity checks when the truck is already at the incoming gate', async () => {
  const atGate = async (from: any, to: any) =>
    from.latitude === to.latitude && from.longitude === to.longitude
      ? { ...(await lookup(from, to)), distanceM: 0, durationSeconds: 0 }
      : lookup(from, to);
  const params = {
    ...input({ ...b, is_cargo_ready: false }),
    position: b.origin,
  };
  const result = await planRemainingPool(params, atGate);
  expect(result.legs[0]).toMatchObject({ distanceM: 0, durationSeconds: 0 });
  expect(
    result.stops.find((s) => s.pickupConsignmentIds.includes(b.id)),
  ).toMatchObject({ completed: false });
  expect(result.readinessUncertain).toBe(true);
  const freight = allocateRemainingPoolFreight(
    result,
    [
      { consignmentId: 'a', amountMinor: '1000' },
      { consignmentId: 'b', amountMinor: '99' },
    ],
    [],
  );
  expect(freight[0]?.costMinor).toBe('0');
  expect(freight.reduce((sum, leg) => sum + BigInt(leg.costMinor), 0n)).toBe(
    1099n,
  );
  expect(
    new Date(result.deliveryEstimates[0]!.estimatedDeliveryAt).getTime(),
  ).toBeGreaterThan(now);
  await expect(
    planRemainingPool(
      {
        ...params,
        incoming: { ...params.incoming, weight_kg: 2000 },
        vehicle: { ...vehicle, payload_kg: 1500 },
      },
      atGate,
    ),
  ).rejects.toMatchObject({ code: 'CAPACITY_EXCEEDED' });
  await expect(
    planRemainingPool(
      { ...params, plannedEndAt: new Date(now + 1000).toISOString() },
      atGate,
    ),
  ).rejects.toMatchObject({ code: 'DELIVERY_WINDOW_CONFLICT' });
});
