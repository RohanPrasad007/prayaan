import { afterEach, beforeEach, expect, it, vi } from 'vitest';
vi.mock('@upstash/redis', () => ({
  Redis: class {
    async get() {
      return null;
    }
    async set() {
      return 'OK';
    }
  },
}));
vi.mock('./geoapify-budget.js', () => ({
  reserveGeoapifyCredits: vi.fn(async () => true),
  settleGeoapifyRouteCredits: vi.fn(async () => undefined),
}));
import { config } from './config.js';
import {
  reserveGeoapifyCredits,
  settleGeoapifyRouteCredits,
} from './geoapify-budget.js';
import {
  addressCoordinate,
  geocodeIndia,
  reverseGeocodeIndia,
  roadRoute,
  validatedCachedGeocode,
  validatedCachedRoadRoute,
} from './road-routing.js';

const previousKey = config.ORS_API_KEY;
const previousGeoKey = config.GEOAPIFY_API_KEY;
beforeEach(() => {
  config.GEOAPIFY_API_KEY = undefined;
});
afterEach(() => {
  config.ORS_API_KEY = previousKey;
  config.GEOAPIFY_API_KEY = previousGeoKey;
  vi.unstubAllGlobals();
});

it('rejects invalid coordinates before a provider call', () => {
  expect(addressCoordinate({ latitude: 91, longitude: 77 })).toBeNull();
  expect(addressCoordinate({ latitude: 28.6, longitude: 77.2 })).toEqual({
    latitude: 28.6,
    longitude: 77.2,
  });
  expect(addressCoordinate({ lat: 28.6, lng: 77.2 })).toBeNull();
});
it('refuses corrupt or expired Redis road routes and non-India geocode entries', () => {
  const origin = { latitude: 28.6, longitude: 77.2 };
  const destination = { latitude: 19.1, longitude: 72.8 };
  const cached = {
    distanceM: 1_450_800,
    durationSeconds: 103_700,
    provider: 'OPENROUTESERVICE',
    profile: 'driving-car',
    truckSafe: false,
    observedAt: new Date().toISOString(),
  };
  expect(
    validatedCachedRoadRoute(
      { ...cached, secret: 'do-not-return' },
      origin,
      destination,
    ),
  ).toEqual(cached);
  expect(
    validatedCachedRoadRoute({ ...cached, distanceM: -1 }, origin, destination),
  ).toBeNull();
  expect(
    validatedCachedRoadRoute(
      {
        ...cached,
        observedAt: new Date(Date.now() - 7 * 60 * 60_000).toISOString(),
      },
      origin,
      destination,
    ),
  ).toBeNull();
  expect(
    validatedCachedGeocode([
      {
        label: 'Delhi',
        latitude: 28.6,
        longitude: 77.2,
        confidence: 0.8,
        source: 'ORS_PELIAS',
        addressVerified: false,
        secret: 'do-not-return',
      },
    ]),
  ).toEqual([
    {
      label: 'Delhi',
      latitude: 28.6,
      longitude: 77.2,
      confidence: 0.8,
      source: 'ORS_PELIAS',
      addressVerified: false,
    },
  ]);
  expect(
    validatedCachedGeocode([
      {
        label: 'Outside India',
        latitude: 48.8,
        longitude: 2.3,
        confidence: 0.8,
        source: 'ORS_PELIAS',
        addressVerified: false,
      },
    ]),
  ).toBeNull();
});

it('sends longitude before latitude and labels a road estimate as not truck certified', async () => {
  config.ORS_API_KEY = 'test-key';
  const fetchMock = vi.fn(async (_url: string, init: RequestInit) => {
    expect(JSON.parse(String(init.body)).coordinates).toEqual([
      [77.2, 28.6],
      [72.8, 19.1],
    ]);
    return new Response(
      JSON.stringify({
        features: [
          {
            properties: { summary: { distance: 1_450_800, duration: 103_700 } },
            geometry: {
              type: 'LineString',
              coordinates: [
                [77.2, 28.6],
                [72.8, 19.1],
              ],
            },
          },
        ],
      }),
      { status: 200 },
    );
  });
  vi.stubGlobal('fetch', fetchMock);
  const result = await roadRoute(
    { latitude: 28.6, longitude: 77.2 },
    { latitude: 19.1, longitude: 72.8 },
  );
  expect(result).toMatchObject({
    distanceM: 1_450_800,
    durationSeconds: 103_700,
    truckSafe: false,
    provider: 'OPENROUTESERVICE',
    geometry: {
      type: 'LineString',
      coordinates: [
        [77.2, 28.6],
        [72.8, 19.1],
      ],
    },
  });
  expect(fetchMock).toHaveBeenCalledTimes(1);
});

it('maps geocoding suggestions to explicit latitude and longitude', async () => {
  config.ORS_API_KEY = 'test-key';
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: URL) => {
      expect(input.searchParams.get('boundary.country')).toBe('IND');
      return new Response(
        JSON.stringify({
          features: [
            {
              geometry: { coordinates: [77.2, 28.6] },
              properties: { label: 'Delhi, India', confidence: 0.8 },
            },
          ],
        }),
        { status: 200 },
      );
    }),
  );
  expect(await geocodeIndia('Delhi, India')).toEqual([
    {
      label: 'Delhi, India',
      longitude: 77.2,
      latitude: 28.6,
      confidence: 0.8,
      source: 'ORS_PELIAS',
      addressVerified: false,
    },
  ]);
});

it('reverse geocodes the selected pin without claiming the suggested address is verified', async () => {
  config.ORS_API_KEY = 'test-key';
  const fetchMock = vi.fn(async (input: URL) => {
    expect(input.pathname).toBe('/pelias/v1/reverse');
    expect(input.searchParams.get('point.lat')).toBe('28.6');
    expect(input.searchParams.get('point.lon')).toBe('77.2');
    expect(input.searchParams.get('boundary.country')).toBe('IND');
    return new Response(
      JSON.stringify({
        features: [
          {
            geometry: { coordinates: [77.21, 28.61] },
            properties: { label: 'Nearby Delhi address' },
          },
          {
            geometry: { coordinates: [2.3, 48.8] },
            properties: { label: 'Outside India' },
          },
        ],
      }),
      { status: 200 },
    );
  });
  vi.stubGlobal('fetch', fetchMock);
  expect(
    await reverseGeocodeIndia({ latitude: 28.6, longitude: 77.2 }),
  ).toEqual([
    {
      label: 'Nearby Delhi address',
      latitude: 28.61,
      longitude: 77.21,
      confidence: null,
      source: 'ORS_PELIAS',
      addressVerified: false,
    },
  ]);
  expect(fetchMock).toHaveBeenCalledTimes(1);
  expect(
    await reverseGeocodeIndia({ latitude: 48.8, longitude: 2.3 }),
  ).toBeNull();
  expect(fetchMock).toHaveBeenCalledTimes(1);
});

it('rejects implausible provider routes before freight uses their distances', async () => {
  config.ORS_API_KEY = 'test-key';
  vi.stubGlobal(
    'fetch',
    vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            features: [
              {
                properties: {
                  summary: { distance: 20_000_000, duration: 3600 },
                },
              },
            ],
          }),
          { status: 200 },
        ),
    ),
  );
  expect(
    await roadRoute(
      { latitude: 28.6, longitude: 77.2 },
      { latitude: 19.1, longitude: 72.8 },
    ),
  ).toBeNull();
});

it('rejects a provider distance shorter than the straight line between cities', async () => {
  config.ORS_API_KEY = 'test-key';
  vi.stubGlobal(
    'fetch',
    vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            features: [
              {
                properties: { summary: { distance: 1_450.8, duration: 103.7 } },
              },
            ],
          }),
          { status: 200 },
        ),
    ),
  );
  expect(
    await roadRoute(
      { latitude: 28.6, longitude: 77.2 },
      { latitude: 19.1, longitude: 72.8 },
    ),
  ).toBeNull();
});

it('rejects an impossible road ETA', async () => {
  config.ORS_API_KEY = 'test-key';
  vi.stubGlobal(
    'fetch',
    vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            features: [
              {
                properties: {
                  summary: { distance: 1_450_800, duration: 103.7 },
                },
              },
            ],
          }),
          { status: 200 },
        ),
    ),
  );
  expect(
    await roadRoute(
      { latitude: 28.6, longitude: 77.2 },
      { latitude: 19.1, longitude: 72.8 },
    ),
  ).toBeNull();
});

it('drops malformed geocoder suggestions without losing valid ones', async () => {
  config.ORS_API_KEY = 'test-key';
  vi.stubGlobal(
    'fetch',
    vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            features: [
              null,
              {
                geometry: { coordinates: [null, 28.6] },
                properties: { label: 'Bad' },
              },
              {
                geometry: { coordinates: [77.2, 28.6] },
                properties: { label: '  Delhi  ', confidence: 9 },
              },
            ],
          }),
          { status: 200 },
        ),
    ),
  );
  expect(await geocodeIndia('Delhi, India')).toEqual([
    {
      label: 'Delhi',
      longitude: 77.2,
      latitude: 28.6,
      confidence: null,
      source: 'ORS_PELIAS',
      addressVerified: false,
    },
  ]);
});

it('uses Geoapify with India filtering, provider attribution, and no verification claim', async () => {
  config.GEOAPIFY_API_KEY = 'test-key';
  const fetchMock = vi.fn(async (input: URL) => {
    expect(input.pathname).toBe('/v1/geocode/search');
    expect(input.searchParams.get('filter')).toBe('countrycode:in');
    expect(input.searchParams.get('apiKey')).toBe('test-key');
    return new Response(
      JSON.stringify({
        features: [
          {
            properties: {
              formatted: 'Connaught Place, Delhi, India',
              city: 'Delhi',
              country_code: 'in',
              lat: 28.63,
              lon: 77.22,
              rank: { confidence: 0.9 },
            },
          },
          {
            properties: {
              formatted: 'Paris',
              country_code: 'fr',
              lat: 48.8,
              lon: 2.3,
            },
          },
        ],
      }),
      { status: 200 },
    );
  });
  vi.stubGlobal('fetch', fetchMock);
  expect(await geocodeIndia('Connaught Place')).toEqual([
    {
      label: 'Connaught Place, Delhi, India',
      city: 'Delhi',
      latitude: 28.63,
      longitude: 77.22,
      confidence: 0.9,
      source: 'GEOAPIFY',
      addressVerified: false,
    },
  ]);
  expect(fetchMock).toHaveBeenCalledTimes(1);
});

it('uses latitude-first Geoapify waypoints and rejects implausible road distances', async () => {
  config.GEOAPIFY_API_KEY = 'test-key';
  const origin = { latitude: 28.6328, longitude: 77.2197 };
  const destination = { latitude: 28.6562, longitude: 77.241 };
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: URL) => {
      expect(input.searchParams.get('waypoints')).toBe(
        '28.6328,77.2197|28.6562,77.241',
      );
      return new Response(
        JSON.stringify({
          features: [
            {
              geometry: {
                type: 'MultiLineString',
                coordinates: [
                  [
                    [77.2197, 28.6328],
                    [77.23, 28.64],
                    [77.241, 28.6562],
                  ],
                ],
              },
              properties: {
                distance: 5370,
                time: 369,
                mode: 'drive',
                units: 'metric',
                waypoints: [
                  { original_index: 0, location: [77.2197, 28.6328] },
                  { original_index: 1, location: [77.241, 28.6562] },
                ],
              },
            },
          ],
        }),
        { status: 200 },
      );
    }),
  );
  expect(await roadRoute(origin, destination)).toMatchObject({
    distanceM: 5370,
    provider: 'GEOAPIFY',
    profile: 'drive',
    truckSafe: false,
    geometry: {
      type: 'LineString',
      coordinates: [
        [77.2197, 28.6328],
        [77.23, 28.64],
        [77.241, 28.6562],
      ],
    },
  });
  expect(settleGeoapifyRouteCredits).toHaveBeenCalledWith(
    5370,
    expect.any(Date),
  );
  vi.stubGlobal(
    'fetch',
    vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            features: [
              {
                properties: {
                  distance: 5,
                  time: 369,
                  mode: 'drive',
                  units: 'metric',
                  waypoints: [
                    { original_index: 0, location: [77.2197, 28.6328] },
                    { original_index: 1, location: [77.241, 28.6562] },
                  ],
                },
              },
            ],
          }),
          { status: 200 },
        ),
    ),
  );
  expect(await roadRoute(origin, destination)).toBeNull();
});

it('reverse geocodes only India results and preserves the selected pin separately', async () => {
  config.GEOAPIFY_API_KEY = 'test-key';
  const fetchMock = vi.fn(async (input: URL) => {
    expect(input.pathname).toBe('/v1/geocode/reverse');
    expect(input.searchParams.get('lat')).toBe('28.6328');
    expect(input.searchParams.get('lon')).toBe('77.2197');
    return new Response(
      JSON.stringify({
        features: [
          {
            properties: {
              formatted: 'Nearby New Delhi address',
              country_code: 'in',
              lat: 28.6329,
              lon: 77.2198,
            },
          },
          {
            properties: {
              formatted: 'Wrong country',
              country_code: 'np',
              lat: 28.6,
              lon: 77.2,
            },
          },
        ],
      }),
      { status: 200 },
    );
  });
  vi.stubGlobal('fetch', fetchMock);
  expect(
    await reverseGeocodeIndia({ latitude: 28.6328, longitude: 77.2197 }),
  ).toEqual([
    {
      label: 'Nearby New Delhi address',
      latitude: 28.6329,
      longitude: 77.2198,
      confidence: null,
      source: 'GEOAPIFY',
      addressVerified: false,
    },
  ]);
  expect(
    await reverseGeocodeIndia({ latitude: 48.8, longitude: 2.3 }),
  ).toBeNull();
  expect(fetchMock).toHaveBeenCalledTimes(1);
});

it('rejects a provider route that snaps a gate to a distant road', async () => {
  config.GEOAPIFY_API_KEY = 'test-key';
  vi.stubGlobal(
    'fetch',
    vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            features: [
              {
                properties: {
                  distance: 5370,
                  time: 369,
                  mode: 'drive',
                  units: 'metric',
                  waypoints: [
                    { original_index: 0, location: [77.2197, 28.6328] },
                    { original_index: 1, location: [77.3, 28.7] },
                  ],
                },
              },
            ],
          }),
          { status: 200 },
        ),
    ),
  );
  expect(
    await roadRoute(
      { latitude: 28.6328, longitude: 77.2197 },
      { latitude: 28.6562, longitude: 77.241 },
    ),
  ).toBeNull();
});

it('falls back to ORS when Geoapify is rate limited', async () => {
  config.GEOAPIFY_API_KEY = 'geo-key';
  config.ORS_API_KEY = 'ors-key';
  const fetchMock = vi.fn(async (input: URL | string) => {
    const url = String(input);
    if (url.includes('geoapify.com')) return new Response('', { status: 429 });
    if (url.includes('/v2/directions/driving-car'))
      return new Response(
        JSON.stringify({
          features: [
            {
              properties: { summary: { distance: 5370, duration: 369 } },
              geometry: {
                type: 'LineString',
                coordinates: [
                  [77.2197, 28.6328],
                  [77.241, 28.6562],
                ],
              },
            },
          ],
        }),
        { status: 200 },
      );
    if (url.includes('/pelias/v1/search'))
      return new Response(
        JSON.stringify({
          features: [
            {
              geometry: { coordinates: [77.22, 28.63] },
              properties: { label: 'Delhi' },
            },
          ],
        }),
        { status: 200 },
      );
    if (url.includes('/pelias/v1/reverse'))
      return new Response(
        JSON.stringify({
          features: [
            {
              geometry: { coordinates: [77.22, 28.63] },
              properties: { label: 'Delhi' },
            },
          ],
        }),
        { status: 200 },
      );
    throw new Error(`Unexpected URL: ${url}`);
  });
  vi.stubGlobal('fetch', fetchMock);
  const origin = { latitude: 28.6328, longitude: 77.2197 };
  expect(
    await roadRoute(origin, { latitude: 28.6562, longitude: 77.241 }),
  ).toMatchObject({ provider: 'OPENROUTESERVICE' });
  expect(await geocodeIndia('Connaught Place')).toMatchObject([
    { source: 'ORS_PELIAS' },
  ]);
  expect(await reverseGeocodeIndia(origin)).toMatchObject([
    { source: 'ORS_PELIAS' },
  ]);
  expect(fetchMock).toHaveBeenCalledTimes(6);
});

it('does not call Geoapify after the shared budget rejects a request', async () => {
  config.GEOAPIFY_API_KEY = 'geo-key';
  config.ORS_API_KEY = undefined;
  vi.mocked(reserveGeoapifyCredits).mockResolvedValueOnce(false);
  const fetchMock = vi.fn();
  vi.stubGlobal('fetch', fetchMock);
  expect(await geocodeIndia('Jaipur, Rajasthan, India')).toBeNull();
  expect(fetchMock).not.toHaveBeenCalled();
});

it('reports internal budget exhaustion rather than pretending geometry is invalid', async () => {
  config.GEOAPIFY_API_KEY = 'test-key';
  config.ORS_API_KEY = undefined;
  vi.mocked(reserveGeoapifyCredits).mockResolvedValueOnce(false);
  const fetchMock = vi.fn();
  vi.stubGlobal('fetch', fetchMock);
  await expect(
    roadRoute(
      { latitude: 20.389298, longitude: 72.9106 },
      { latitude: 22.9676, longitude: 72.5937 },
    ),
  ).rejects.toMatchObject({ code: 'ROUTING_BUDGET_EXHAUSTED' });
  expect(fetchMock).not.toHaveBeenCalled();
});
it('routes and reuses provider-confirmed stationary geometry without dividing zero by zero', async () => {
  config.GEOAPIFY_API_KEY = 'test-key';
  const origin = { latitude: 21.077877, longitude: 72.874463 },
    destination = { latitude: 21.077878, longitude: 72.874464 };
  const shape = {
    type: 'MultiLineString',
    coordinates: [
      [
        [72.874299, 21.077835],
        [72.874299, 21.077836],
      ],
    ],
  };
  const fetcher = vi.fn(
    async () =>
      new Response(
        JSON.stringify({
          features: [
            {
              geometry: shape,
              properties: {
                mode: 'drive',
                units: 'metric',
                distance: 0,
                time: 0.008,
                waypoints: [
                  {
                    location: [origin.longitude, origin.latitude],
                    original_index: 0,
                  },
                  {
                    location: [destination.longitude, destination.latitude],
                    original_index: 1,
                  },
                ],
              },
            },
          ],
        }),
        { status: 200 },
      ),
  );
  vi.stubGlobal('fetch', fetcher);
  expect(
    await roadRoute(origin, destination, { requireGeometry: true }),
  ).toMatchObject({
    distanceM: 0,
    durationSeconds: 0,
    geometry: { type: 'LineString' },
  });
  expect(
    await roadRoute(origin, destination, { requireGeometry: true }),
  ).toMatchObject({ distanceM: 0, durationSeconds: 0 });
  expect(fetcher).toHaveBeenCalledTimes(1);
});
