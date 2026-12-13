import { expect, it } from 'vitest';
import { assertWholeTripStartCompatible, projectStopCargoPlan } from './stop-cargo-plan.js';

const addresses = [
  { city: 'Delhi', address: 'Seller A' },
  { city: 'Noida', address: 'Seller B' },
  { city: 'Agra', address: 'Buyer A' },
  { city: 'Jaipur', address: 'Buyer B' },
];
const stops = addresses.map((address, sequence) => ({
  id: `stop-${sequence}`,
  sequence,
  kind: (sequence < 2 ? 'PICKUP' : 'DROP') as 'PICKUP' | 'DROP',
  address,
}));
const legs = [
  {
    id: 'leg-0',
    sequence: 0,
    from_stop_id: 'stop-0',
    to_stop_id: 'stop-1',
    distance_m: 10_000,
    source: 'ROAD_PROVIDER',
    route_version: 2,
  },
  {
    id: 'leg-1',
    sequence: 1,
    from_stop_id: 'stop-1',
    to_stop_id: 'stop-2',
    distance_m: 20_000,
    source: 'ROAD_PROVIDER',
    route_version: 2,
  },
  {
    id: 'leg-2',
    sequence: 2,
    from_stop_id: 'stop-2',
    to_stop_id: 'stop-3',
    distance_m: 30_000,
    source: 'ROAD_PROVIDER',
    route_version: 2,
  },
];
const cargo = [
  {
    id: 'a',
    origin: addresses[0],
    destination: addresses[2],
    weight_kg: '100',
    volume_m3: '2',
    package_equivalent: '3',
  },
  {
    id: 'b',
    origin: addresses[1],
    destination: addresses[3],
    weight_kg: '200',
    volume_m3: '4',
    package_equivalent: '5',
  },
];
const members = [
  { leg_id: 'leg-0', consignment_id: 'a' },
  { leg_id: 'leg-1', consignment_id: 'a' },
  { leg_id: 'leg-1', consignment_id: 'b' },
  { leg_id: 'leg-2', consignment_id: 'b' },
];

it('maps A pickup, B pickup, A drop and B drop to planned onboard cargo', () => {
  const plan = projectStopCargoPlan(stops, legs, cargo, members);
  expect(plan.executionState).toBe('PLANNED_ONLY');
  expect(
    plan.stops.map((stop) => ({
      pickup: stop.pickupConsignmentIds,
      drop: stop.dropConsignmentIds,
      before: stop.onboardBeforeConsignmentIds,
      after: stop.onboardAfterConsignmentIds,
    })),
  ).toEqual([
    { pickup: ['a'], drop: [], before: [], after: ['a'] },
    { pickup: ['b'], drop: [], before: ['a'], after: ['a', 'b'] },
    { pickup: [], drop: ['a'], before: ['a', 'b'], after: ['b'] },
    { pickup: [], drop: ['b'], before: ['b'], after: [] },
  ]);
  expect(plan.legs.map((leg) => leg.plannedWeightKg)).toEqual([100, 300, 200]);
});

it('keeps physical package counts separate from legacy package equivalents', () => {
  const declared = [
    { ...cargo[0]!, package_equivalent: null, package_count: 20, packing_version: 1 },
    { ...cargo[1]!, package_equivalent: null, package_count: 10, packing_version: 2 },
  ];
  const plan = projectStopCargoPlan(stops, legs, declared, members);
  expect(plan.legs.map((leg) => leg.plannedPackageCount)).toEqual([20, 30, 10]);
  expect(plan.legs.every((leg) => leg.plannedPackageEquivalent === null)).toBe(true);
});

it('blocks whole-trip start when another seller is picked up later or cargo drops early', () => {
  expect(() => assertWholeTripStartCompatible(projectStopCargoPlan(stops, legs, cargo, members)))
    .toThrow(/stop-level pickup and delivery/);
});

it('allows common pickup and drop with an intermediate waypoint', () => {
  const commonStops = [stops[0]!, { id: 'waypoint', sequence: 1,
    kind: 'WAYPOINT' as const, address: { city: 'Mathura' } },
  { ...stops[2]!, sequence: 2 }];
  const commonLegs = [
    { ...legs[0]!, id: 'first', to_stop_id: 'waypoint' },
    { ...legs[1]!, id: 'second', from_stop_id: 'waypoint' },
  ];
  expect(() => assertWholeTripStartCompatible(projectStopCargoPlan(
    commonStops, commonLegs, [cargo[0]!],
    [{ leg_id: 'first', consignment_id: 'a' },
      { leg_id: 'second', consignment_id: 'a' }],
  ))).not.toThrow();
});

it('rejects a gap in booked onboard membership', () => {
  expect(() =>
    projectStopCargoPlan(stops, legs, cargo, [
      ...members.filter(
        (member) =>
          !(member.leg_id === 'leg-1' && member.consignment_id === 'a'),
      ),
      { leg_id: 'leg-2', consignment_id: 'a' },
    ]),
  ).toThrow(/consecutive route legs/);
});

it('rejects a stop that differs from the booked delivery location', () => {
  const changed = stops.map((stop) =>
    stop.id === 'stop-2'
      ? { ...stop, address: { city: 'Agra', address: 'Wrong dock' } }
      : stop,
  );
  expect(() => projectStopCargoPlan(changed, legs, cargo, members)).toThrow(
    /booked consignment locations/,
  );
});
