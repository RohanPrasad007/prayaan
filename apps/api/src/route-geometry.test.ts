import { describe, expect, it } from 'vitest';
import {
  validatedRoadGeometry,
  requireRoadGeometry,
  assertRoadRouteGeometryBudget,
} from './route-geometry.js';

const origin = { latitude: 28.6328, longitude: 77.2197 };
const destination = { latitude: 28.6562, longitude: 77.241 };
const line = [
  [77.2197, 28.6328],
  [77.23, 28.64],
  [77.241, 28.6562],
];

describe('road geometry', () => {
  it('normalizes a single Geoapify leg without changing direction', () => {
    expect(
      validatedRoadGeometry(
        { type: 'MultiLineString', coordinates: [line] },
        origin,
        destination,
      ),
    ).toEqual({ type: 'LineString', coordinates: line });
  });

  it('rejects reversed, foreign, multi-leg and unbounded geometry', () => {
    expect(
      validatedRoadGeometry(
        { type: 'LineString', coordinates: [...line].reverse() },
        origin,
        destination,
      ),
    ).toBeNull();
    expect(
      validatedRoadGeometry(
        {
          type: 'LineString',
          coordinates: [
            [77.2197, 28.6328],
            [2.3, 48.8],
          ],
        },
        origin,
        destination,
      ),
    ).toBeNull();
    expect(
      validatedRoadGeometry(
        { type: 'MultiLineString', coordinates: [line, line] },
        origin,
        destination,
      ),
    ).toBeNull();
    expect(
      validatedRoadGeometry(
        { type: 'LineString', coordinates: Array(20_001).fill(line[0]) },
        origin,
        destination,
      ),
    ).toBeNull();
  });
});

// Synthetic curved route, not a captured or billable provider response.
function longLine(count: number): [number, number][] {
  return Array.from({ length: count }, (_, i) => {
    const t = i / (count - 1);
    return [
      73.059007 +
        (72.456879 - 73.059007) * t +
        Math.sin(t * Math.PI * 8) * 0.03,
      19.302518 + (22.940101 - 19.302518) * t,
    ];
  });
}
const longOrigin = { latitude: 19.302556, longitude: 73.058807 };
const longDestination = { latitude: 22.940221, longitude: 72.456713 };
it('preserves all 4077 points of a long curved single provider line through JSONB-compatible serialization', () => {
  const points = longLine(4077);
  const geometry = requireRoadGeometry(
    { type: 'MultiLineString', coordinates: [points] },
    longOrigin,
    longDestination,
  );
  expect(geometry.coordinates).toEqual(points);
  expect(JSON.parse(JSON.stringify(geometry))).toEqual({
    type: 'LineString',
    coordinates: points,
  });
});
it('accepts the reviewed 20000-point boundary and distinguishes rejected geometry', () => {
  expect(
    requireRoadGeometry(
      { type: 'LineString', coordinates: longLine(20000) },
      longOrigin,
      longDestination,
    ).coordinates,
  ).toHaveLength(20000);
  expect(() =>
    requireRoadGeometry(
      { type: 'LineString', coordinates: longLine(20001) },
      longOrigin,
      longDestination,
    ),
  ).toThrow(expect.objectContaining({ code: 'ROUTE_GEOMETRY_TOO_LARGE' }));
  expect(() =>
    requireRoadGeometry(undefined, longOrigin, longDestination),
  ).toThrow(expect.objectContaining({ code: 'ROUTE_GEOMETRY_UNAVAILABLE' }));
  for (const coordinates of [
    [...longLine(3)].reverse(),
    [
      [NaN, 19],
      [72, 22],
    ],
    [
      [Infinity, 19],
      [72, 22],
    ],
    [
      [73, 19, 7],
      [72, 22],
    ],
  ])
    expect(() =>
      requireRoadGeometry(
        { type: 'LineString', coordinates },
        longOrigin,
        longDestination,
      ),
    ).toThrow(expect.objectContaining({ code: 'ROUTE_GEOMETRY_INVALID' }));
});
it('bounds aggregate geometry before route writes without discarding points', () => {
  const shape = requireRoadGeometry(
    { type: 'LineString', coordinates: longLine(17000) },
    longOrigin,
    longDestination,
  );
  expect(() =>
    assertRoadRouteGeometryBudget([
      { geometry: shape },
      { geometry: shape },
      { geometry: shape },
    ]),
  ).toThrow(expect.objectContaining({ code: 'ROUTE_GEOMETRY_TOO_LARGE' }));
});
