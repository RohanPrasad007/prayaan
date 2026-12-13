import { expect, it } from 'vitest';
import {
  pickupSearchSubject,
  pickupProximity,
  requirePickupInRange,
} from './pool-pickup-search.js';
import { assertFreshPoolPosition } from './active-pool-plan.js';
import type { RemainingStop } from './remaining-pool-plan.js';
const stops: RemainingStop[] = [10, 18, 26, 32].map((latitude, i) => ({
  id: `stop-${i}`,
  sequence: i,
  kind: i ? 'DROP' : 'PICKUP',
  address: { latitude, longitude: 72 },
  completed: i < 2,
  pickupConsignmentIds: [],
  dropConsignmentIds: [],
}));
const legs = stops.slice(1).map((s, i) => ({
  id: `leg-${i}`,
  sequence: i,
  from_stop_id: stops[i]!.id,
  to_stop_id: s.id,
  source: 'ROAD_PROVIDER',
  road_provider: 'GEOAPIFY',
  road_profile: 'drive',
  road_observed_at: '2026-12-12T12:00:00Z',
  road_geometry: {
    type: 'LineString',
    coordinates: [
      [72, stops[i]!.address.latitude],
      [72, s.address.latitude],
    ],
  },
}));
it('excludes completed history, clips only the current inbound leg and preserves separate future legs', () => {
  const subject = pickupSearchSubject(
    { latitude: 24, longitude: 72 },
    stops,
    legs,
  );
  expect(subject.lines).toHaveLength(2);
  expect(subject.lines.map((x) => x.trim)).toEqual([true, false]);
  expect(subject.lines[0]!.geometry.coordinates).toEqual([
    [72, 18],
    [72, 26],
  ]);
  expect(subject.routeGeometryStatus).toBe('COMPLETE');
});
it('does not turn missing or reversed geometry into a connecting corridor', () => {
  const subject = pickupSearchSubject({ latitude: 24, longitude: 72 }, stops, [
    legs[0]!,
    { ...legs[1]!, road_geometry: null },
    legs[2]!,
  ]);
  expect(subject.lines).toHaveLength(1);
  expect(subject.routeGeometryStatus).toBe('PARTIAL');
  const reverse = {
    ...legs[2]!,
    road_geometry: {
      type: 'LineString',
      coordinates: [
        [72, 32],
        [72, 26],
      ],
    },
  };
  expect(pickupSearchSubject({}, stops, [reverse]).lines).toHaveLength(0);
});
it('reports uncertainty outside the truck range when the remaining route is incomplete', () => {
  const subject = pickupSearchSubject(
    { latitude: 24, longitude: 72 },
    stops,
    [],
  );
  const missing = pickupProximity(
    {
      pickup_truck_distance_m: 300000,
      pickup_route_distance_m: null,
      pickup_within_range: false,
    },
    subject,
  );
  expect(missing.status).toBe('UNAVAILABLE');
  expect(() => requirePickupInRange(missing)).toThrow(/cannot be established/);
  const near = pickupProximity(
    { pickup_truck_distance_m: 100, pickup_within_range: true },
    subject,
  );
  expect(() => requirePickupInRange(near)).not.toThrow();
});
it.each([null, undefined, '', 201, Infinity, -1])(
  'keeps invalid GPS accuracy blocked: %s',
  (accuracy) => {
    expect(() =>
      assertFreshPoolPosition({
        captured_at: new Date().toISOString(),
        accuracy_m: accuracy as number,
      }),
    ).toThrow(/200 m/);
  },
);
it('keeps the GPS freshness boundary separate from pickup search distance', () => {
  const now = Date.now();
  expect(() =>
    assertFreshPoolPosition(
      { captured_at: new Date(now - 600000), accuracy_m: 200 },
      now,
    ),
  ).not.toThrow();
  expect(() =>
    assertFreshPoolPosition(
      { captured_at: new Date(now - 600001), accuracy_m: 200 },
      now,
    ),
  ).toThrow();
});
