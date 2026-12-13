import { expect, it } from 'vitest';
import { ROAD_GEOMETRY_MAX_POINTS } from '@vt/api-contract/road-geometry-policy';
import { roadSegments } from './road-provenance';
import { routeMapModel, endpointStops, mapPoint } from './road-map-model';
const leg = (sequence = 0) => ({
  id: `leg-${sequence}`,
  sequence,
  source: 'ROAD_PROVIDER',
  distance_m: 1000,
  duration_seconds: 60,
  road_provider: 'GEOAPIFY',
  road_profile: 'drive',
  road_observed_at: '2026-12-12T12:00:00Z',
  road_geometry: {
    type: 'LineString',
    coordinates: [
      [72.8, 19.2],
      [73.1, 20.3],
    ],
  },
});
it('retains more than five saved legs in order and converts GeoJSON without swapping the wrong axes', () => {
  const model = routeMapModel(
    roadSegments(Array.from({ length: 8 }, (_, i) => leg(7 - i))),
    endpointStops(
      { latitude: 19.2, longitude: 72.8 },
      { latitude: 20.3, longitude: 73.1 },
    ),
  );
  expect(model.lines.map((l) => l.sequence)).toEqual([0, 1, 2, 3, 4, 5, 6, 7]);
  expect(model.lines[0].points).toEqual([
    [19.2, 72.8],
    [20.3, 73.1],
  ]);
  expect(model.markers.map((s) => [s.number, s.kind])).toEqual([
    [1, 'PICKUP'],
    [2, 'DROP'],
  ]);
});
it('keeps valid long geometry and rejects aggregate overflow with an explicit status', () => {
  const large = {
    ...leg(),
    road_geometry: {
      type: 'LineString',
      coordinates: Array.from({ length: 4077 }, (_, i) => [
        72 + i / 10000,
        20 + i / 10000,
      ]),
    },
  };
  expect(roadSegments([large])[0].geometry?.coordinates).toHaveLength(4077);
  const full = {
    ...leg(),
    road_geometry: {
      type: 'LineString',
      coordinates: Array.from({ length: ROAD_GEOMETRY_MAX_POINTS }, () => [
        72.8, 19.2,
      ]),
    },
  };
  const model = routeMapModel(roadSegments([full, full, full]), []);
  expect(model.lines).toHaveLength(0);
  expect(model.segments.every((s) => s.geometryStatus === 'OVER_BUDGET')).toBe(
    true,
  );
});
it('never joins a missing middle leg or guesses invalid stop pins', () => {
  const model = routeMapModel(
    roadSegments([leg(0), { ...leg(1), road_geometry: null }, leg(2)]),
    endpointStops({ city: 'No pin' }, { latitude: 19.2, longitude: 72.8 }),
  );
  expect(model.lines.map((l) => l.sequence)).toEqual([0, 2]);
  expect(model.markers.map((s) => s.number)).toEqual([2]);
  expect(model.orderedStops).toHaveLength(2);
});
it.each([
  [19, 72],
  [NaN, 19],
  [72, 90],
  [200, 19],
  [72, Infinity],
  [72, '19'],
])('rejects invalid or reversed point %j', (x, y) => {
  expect(
    roadSegments([
      {
        ...leg(),
        road_geometry: {
          type: 'LineString',
          coordinates: [
            [72.8, 19.2],
            [x, y],
          ],
        },
      },
    ])[0].geometry,
  ).toBeUndefined();
});
it('accepts same-coordinate endpoints and refuses strings/nonfinite/outside pins', () => {
  const p = { latitude: 19.2, longitude: 72.8 };
  expect(routeMapModel([], endpointStops(p, p)).markers).toHaveLength(2);
  for (const p of [
    { latitude: '19', longitude: 72 },
    { latitude: NaN, longitude: 72 },
    { latitude: 19, longitude: 200 },
    {},
  ])
    expect(mapPoint(p)).toBeUndefined();
});

it('preserves actual operating-base labels and street addresses without guessing missing coordinates', () => {
  const stops = endpointStops(
    {
      label: 'North warehouse',
      address_line: 'Gate 12, depot road',
      city: 'Jaipur',
      pin_code: '302001',
    },
    null,
  );
  expect(stops[0].address).toMatchObject({
    locationName: 'North warehouse',
    address: 'Gate 12, depot road',
    city: 'Jaipur',
    pincode: '302001',
  });
  expect(mapPoint(stops[0].address)).toBeUndefined();
});
