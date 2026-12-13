import { afterEach, beforeEach, expect, it, vi } from 'vitest';
const cache = vi.hoisted(() => new Map<string, unknown>());
vi.mock('@upstash/redis', () => ({
  Redis: class {
    async get(key: string) {
      return cache.get(key) ?? null;
    }
    async set(key: string, value: unknown) {
      cache.set(key, value);
      return 'OK';
    }
  },
}));
vi.mock('./config.js', async (original) => {
  const actual = await original<typeof import('./config.js')>();
  return {
    ...actual,
    config: {
      ...actual.config,
      GEOAPIFY_API_KEY: 'fixture-only',
      ORS_API_KEY: undefined,
      UPSTASH_REDIS_REST_URL: 'https://fixture.invalid',
      UPSTASH_REDIS_REST_TOKEN: 'fixture-only',
    },
  };
});
vi.mock('./geoapify-budget.js', () => ({
  reserveGeoapifyCredits: vi.fn(async () => true),
  settleGeoapifyRouteCredits: vi.fn(async () => undefined),
}));
import { roadRoute } from './road-routing.js';
import {
  reserveGeoapifyCredits,
  settleGeoapifyRouteCredits,
} from './geoapify-budget.js';
import { config } from './config.js';
const from = { latitude: 19.302556, longitude: 73.058807 };
const to = { latitude: 22.940221, longitude: 72.456713 };
const points = Array.from({ length: 4077 }, (_, i) => {
  const t = i / 4076;
  return [
    73.059007 + (72.456879 - 73.059007) * t + 0.03 * Math.sin(t * 8 * Math.PI),
    19.302518 + (22.940101 - 19.302518) * t,
  ];
});
function body(coordinates: unknown = [points]) {
  return {
    features: [
      {
        geometry: { type: 'MultiLineString', coordinates },
        properties: {
          distance: 498506,
          time: 22623.537,
          mode: 'drive',
          units: 'metric',
          waypoints: [
            { original_index: 0, location: points[0] },
            { original_index: 1, location: points.at(-1) },
          ],
        },
      },
    ],
  };
}
beforeEach(() => {
  cache.clear();
  vi.clearAllMocks();
  config.GEOAPIFY_API_KEY = 'fixture-only';
  config.ORS_API_KEY = undefined;
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});
it('upgrades a summary cache exactly once, preserves 4077 points and accounts credits', async () => {
  const fetchMock = vi
    .fn()
    .mockResolvedValueOnce(new Response(JSON.stringify(body([]))))
    .mockResolvedValue(new Response(JSON.stringify(body())));
  vi.stubGlobal('fetch', fetchMock);
  expect((await roadRoute(from, to))?.geometry).toBeUndefined();
  const routes = await Promise.all(
    Array.from({ length: 8 }, () =>
      roadRoute(from, to, { requireGeometry: true }),
    ),
  );
  expect(routes[0]?.geometry?.coordinates).toEqual(points);
  expect(
    routes.every((route) => route?.geometry?.coordinates.length === 4077),
  ).toBe(true);
  expect(fetchMock).toHaveBeenCalledTimes(2);
  expect(reserveGeoapifyCredits).toHaveBeenCalledTimes(2);
  expect(settleGeoapifyRouteCredits).toHaveBeenCalledTimes(2);
  await roadRoute(from, to);
  expect(fetchMock).toHaveBeenCalledTimes(2);
});
it('returns a valid full Redis cache without fetching or reserving budget', async () => {
  const shifted = { ...from, latitude: from.latitude + 0.00001 };
  const summary = {
    distanceM: 498506,
    durationSeconds: 22624,
    provider: 'GEOAPIFY',
    profile: 'drive',
    truckSafe: false,
    observedAt: new Date().toISOString(),
    geometry: { type: 'LineString', coordinates: points },
  };
  // Discover the exact hashed cache key by a summary lookup, then replace fixture value.
  const fetchMock = vi
    .fn()
    .mockResolvedValue(new Response(JSON.stringify(body())));
  vi.stubGlobal('fetch', fetchMock);
  await roadRoute(shifted, to);
  for (const key of cache.keys()) cache.set(key, summary);
  vi.clearAllMocks();
  expect(
    (await roadRoute(shifted, to, { requireGeometry: true }))?.geometry
      ?.coordinates,
  ).toEqual(points);
  expect(fetchMock).not.toHaveBeenCalled();
  expect(reserveGeoapifyCredits).not.toHaveBeenCalled();
});
it.each([
  [429, 'ROUTING_PROVIDER_THROTTLED'],
  [503, 'ROUTING_PROVIDER_UNAVAILABLE'],
] as const)(
  'classifies provider %s and backs off repeated geometry requests',
  async (status, code) => {
    const shifted = { ...from, latitude: from.latitude + status / 100000 };
    const fetchMock = vi.fn().mockResolvedValue(new Response('{}', { status }));
    vi.stubGlobal('fetch', fetchMock);
    for (let i = 0; i < 3; i++)
      await expect(
        roadRoute(shifted, to, { requireGeometry: true }),
      ).rejects.toMatchObject({ code });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  },
);
it('classifies oversized provider geometry after settling the measured route', async () => {
  const shifted = { ...from, latitude: from.latitude + 0.00002 };
  vi.stubGlobal(
    'fetch',
    vi
      .fn()
      .mockResolvedValue(
        new Response(JSON.stringify(body([Array(20001).fill(points[0])]))),
      ),
  );
  await expect(
    roadRoute(shifted, to, { requireGeometry: true }),
  ).rejects.toMatchObject({ code: 'ROUTE_GEOMETRY_TOO_LARGE' });
  expect(settleGeoapifyRouteCredits).toHaveBeenCalledWith(
    498506,
    expect.any(Date),
  );
});

it('caps distinct in-flight required lookups without extra provider spending', async () => {
  let release!: () => void;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const fetchMock = vi.fn(async () => {
    await gate;
    return new Response(JSON.stringify(body()));
  });
  vi.stubGlobal('fetch', fetchMock);
  const pending = Array.from({ length: 8 }, (_, i) =>
    roadRoute({ ...from, latitude: from.latitude + 0.0001 + i * 0.00001 }, to, {
      requireGeometry: true,
    }),
  );
  await expect(
    roadRoute({ ...from, latitude: from.latitude + 0.0005 }, to, {
      requireGeometry: true,
    }),
  ).rejects.toMatchObject({ code: 'ROUTING_PROVIDER_THROTTLED' });
  release();
  await Promise.all(pending);
  expect(fetchMock).toHaveBeenCalledTimes(8);
  expect(reserveGeoapifyCredits).toHaveBeenCalledTimes(8);
});
it('permits a deliberate retry after failure backoff expires', async () => {
  const shifted = { ...from, latitude: from.latitude + 0.0006 };
  const fetchMock = vi
    .fn()
    .mockImplementation(async () => new Response('{}', { status: 429 }));
  vi.stubGlobal('fetch', fetchMock);
  await expect(
    roadRoute(shifted, to, { requireGeometry: true }),
  ).rejects.toMatchObject({ code: 'ROUTING_PROVIDER_THROTTLED' });
  const now = Date.now();
  vi.spyOn(Date, 'now').mockReturnValue(now + 31000);
  await expect(
    roadRoute(shifted, to, { requireGeometry: true }),
  ).rejects.toMatchObject({ code: 'ROUTING_PROVIDER_THROTTLED' });
  expect(fetchMock).toHaveBeenCalledTimes(2);
});
