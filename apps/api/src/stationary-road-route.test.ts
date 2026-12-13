import { afterEach, expect, it, vi } from 'vitest';
import { geoapifyRoadRoute } from './geoapify-routing.js';
import { validRoadMetrics } from './road-route-metrics.js';
import { validatedCachedRoadRoute } from './road-routing.js';
const a = { latitude: 21.077877, longitude: 72.874463 },
  b = { latitude: 21.077878, longitude: 72.874464 };
const geometry = {
  type: 'LineString' as const,
  coordinates: [
    [72.874299, 21.077835],
    [72.874299, 21.077836],
  ] as [number, number][],
};
const response = () => ({
  features: [
    {
      properties: {
        mode: 'drive',
        units: 'metric',
        distance: 0,
        time: 0.008,
        waypoints: [
          { location: [a.longitude, a.latitude], original_index: 0 },
          { location: [b.longitude, b.latitude], original_index: 1 },
        ],
      },
      geometry: {
        type: 'MultiLineString',
        coordinates: [geometry.coordinates],
      },
    },
  ],
});
afterEach(() => vi.unstubAllGlobals());
it('accepts the actual provider zero-metre/subsecond response, preserving supplied geometry', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(
      async () => new Response(JSON.stringify(response()), { status: 200 }),
    ),
  );
  const route = await geoapifyRoadRoute(a, b, 'test-key');
  expect(route).toMatchObject({
    distanceM: 0,
    durationSeconds: 0,
    geometry,
    truckSafe: false,
  });
  expect(validatedCachedRoadRoute(route, a, b)).toEqual(route);
});
it('requires provider geometry and coincident coordinates for zero-travel', () => {
  expect(validRoadMetrics(a, b, 0, 0, geometry)).toBe(true);
  expect(validRoadMetrics(a, b, 0, 0)).toBe(false);
  expect(
    validRoadMetrics(a, { latitude: 21.08, longitude: 72.87 }, 0, 0, geometry),
  ).toBe(false);
  expect(
    validRoadMetrics(a, b, 0, 0, {
      ...geometry,
      coordinates: [geometry.coordinates[0]!, [73, 22]],
    }),
  ).toBe(false);
  expect(validRoadMetrics(a, b, 100, 0, geometry)).toBe(false);
  expect(validRoadMetrics(a, b, -1, 0, geometry)).toBe(false);
});
it('rejects distant zero routes and missing shape instead of converting them to invented travel', async () => {
  const raw = response();
  raw.features[0]!.properties.waypoints[1]!.location = [72.87, 21.08];
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response(JSON.stringify(raw), { status: 200 })),
  );
  expect(
    await geoapifyRoadRoute(
      a,
      { latitude: 21.08, longitude: 72.87 },
      'test-key',
    ),
  ).toBeNull();
  vi.stubGlobal(
    'fetch',
    vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            features: [{ ...response().features[0], geometry: null }],
          }),
          { status: 200 },
        ),
    ),
  );
  expect(await geoapifyRoadRoute(a, b, 'test-key')).toBeNull();
});
