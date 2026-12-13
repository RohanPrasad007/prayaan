import { routingResponseJson } from './routing-response.js';
import { createHash } from 'node:crypto';
import { Redis } from '@upstash/redis';
import { config } from './config.js';
import {
  reserveGeoapifyCredits,
  settleGeoapifyRouteCredits,
} from './geoapify-budget.js';
import { ApiError } from './errors.js';
import {
  requireRoadGeometry,
  validatedRoadGeometry,
  type RoadGeometry,
} from './route-geometry.js';
import {
  geoapifyGeocode,
  geoapifyReverse,
  geoapifyRoadRoute,
} from './geoapify-routing.js';

export type Coordinate = { latitude: number; longitude: number };
export type RoadRoute = {
  distanceM: number;
  durationSeconds: number;
  provider: 'OPENROUTESERVICE' | 'GEOAPIFY';
  profile: 'driving-car' | 'drive';
  observedAt: string;
  truckSafe: false;
  geometry?: RoadGeometry;
  geometryError?: { code: string; message: string };
};
export type GeocodeSuggestion = {
  label: string;
  city?: string;
  latitude: number;
  longitude: number;
  confidence: number | null;
  source: 'ORS_PELIAS' | 'GEOAPIFY';
  addressVerified: false;
};

const redis =
  config.UPSTASH_REDIS_REST_URL && config.UPSTASH_REDIS_REST_TOKEN
    ? new Redis({
        url: config.UPSTASH_REDIS_REST_URL,
        token: config.UPSTASH_REDIS_REST_TOKEN,
      })
    : null;
const cacheDigest = (value: string): string =>
  createHash('sha256').update(value).digest('hex');
function straightLineDistanceM(
  origin: Coordinate,
  destination: Coordinate,
): number {
  const radians = Math.PI / 180;
  const deltaLatitude = (destination.latitude - origin.latitude) * radians;
  const deltaLongitude = (destination.longitude - origin.longitude) * radians;
  const haversine =
    Math.sin(deltaLatitude / 2) ** 2 +
    Math.cos(origin.latitude * radians) *
      Math.cos(destination.latitude * radians) *
      Math.sin(deltaLongitude / 2) ** 2;
  return 2 * 6_371_000 * Math.asin(Math.min(1, Math.sqrt(haversine)));
}

export function addressCoordinate(value: unknown): Coordinate | null {
  if (!value || typeof value !== 'object') return null;
  const address = value as Record<string, unknown>;
  const latitude = address.latitude;
  const longitude = address.longitude;
  if (
    typeof latitude !== 'number' ||
    typeof longitude !== 'number' ||
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude) ||
    Math.abs(latitude) > 90 ||
    Math.abs(longitude) > 180
  )
    return null;
  return { latitude, longitude };
}

export function validatedCachedRoadRoute(
  value: unknown,
  origin: Coordinate,
  destination: Coordinate,
): RoadRoute | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const route = value as Record<string, unknown>;
  const observed =
    typeof route.observedAt === 'string' ? Date.parse(route.observedAt) : NaN;
  if (
    !(
      (route.provider === 'OPENROUTESERVICE' &&
        route.profile === 'driving-car') ||
      (route.provider === 'GEOAPIFY' && route.profile === 'drive')
    ) ||
    route.truckSafe !== false ||
    !Number.isSafeInteger(route.distanceM) ||
    !Number.isSafeInteger(route.durationSeconds) ||
    (route.distanceM as number) < 1 ||
    (route.distanceM as number) > 10_000_000 ||
    (route.durationSeconds as number) < 1 ||
    (route.durationSeconds as number) > 60 * 24 * 60 * 60 ||
    (route.distanceM as number) / (route.durationSeconds as number) > 50 ||
    (route.distanceM as number) <
      straightLineDistanceM(origin, destination) * 0.9 ||
    !Number.isFinite(observed) ||
    observed > Date.now() + 60_000 ||
    Date.now() - observed > 6 * 60 * 60_000
  )
    return null;
  const valid = route as RoadRoute;
  const geometry =
    route.geometry === undefined
      ? undefined
      : validatedRoadGeometry(route.geometry, origin, destination);
  if (route.geometry !== undefined && !geometry) return null;
  return {
    distanceM: valid.distanceM,
    durationSeconds: valid.durationSeconds,
    provider: valid.provider,
    profile: valid.profile,
    observedAt: valid.observedAt,
    truckSafe: false,
    ...(geometry ? { geometry } : {}),
  };
}

export function validatedCachedGeocode(
  value: unknown,
): GeocodeSuggestion[] | null {
  if (!Array.isArray(value) || value.length > 5) return null;
  for (const suggestion of value) {
    if (
      !suggestion ||
      typeof suggestion !== 'object' ||
      Array.isArray(suggestion)
    )
      return null;
    const row = suggestion as Record<string, unknown>;
    if (
      (row.source !== 'ORS_PELIAS' && row.source !== 'GEOAPIFY') ||
      row.addressVerified !== false ||
      typeof row.label !== 'string' ||
      !row.label.trim() ||
      row.label.length > 200 ||
      typeof row.latitude !== 'number' ||
      typeof row.longitude !== 'number' ||
      !Number.isFinite(row.latitude) ||
      !Number.isFinite(row.longitude) ||
      row.latitude < 5 ||
      row.latitude > 39 ||
      row.longitude < 67 ||
      row.longitude > 99 ||
      (row.confidence !== null &&
        (typeof row.confidence !== 'number' ||
          !Number.isFinite(row.confidence) ||
          row.confidence < 0 ||
          row.confidence > 1))
    )
      return null;
  }
  return (value as GeocodeSuggestion[]).map((row) => ({
    label: row.label,
    ...(typeof row.city === 'string' &&
    row.city.trim().length >= 2 &&
    row.city.length <= 100
      ? { city: row.city.trim() }
      : {}),
    latitude: row.latitude,
    longitude: row.longitude,
    confidence: row.confidence,
    source: row.source,
    addressVerified: false,
  }));
}

const geometryLookups = new Map<
  string,
  {
    expiresAt: number;
    bytes: number;
    pending: boolean;
    promise: Promise<RoadRoute | null>;
  }
>();
export async function roadRoute(
  origin: Coordinate,
  destination: Coordinate,
  options?: { requireGeometry?: boolean },
): Promise<RoadRoute | null> {
  if (!options?.requireGeometry) return lookupRoadRoute(origin, destination);
  const key = cacheDigest(
    JSON.stringify([
      config.GEOAPIFY_API_KEY ? 'geoapify' : 'ors',
      origin.longitude,
      origin.latitude,
      destination.longitude,
      destination.latitude,
    ]),
  );
  const existing = geometryLookups.get(key);
  if (existing && existing.expiresAt > Date.now()) return existing.promise;
  for (const [id, entry] of geometryLookups)
    if (entry.expiresAt <= Date.now()) geometryLookups.delete(id);
  if (
    geometryLookups.size >= 500 ||
    [...geometryLookups.values()].filter((entry) => entry.pending).length >= 8
  )
    throw new ApiError(
      503,
      'ROUTING_PROVIDER_THROTTLED',
      'Routing is busy. Retry later.',
    );
  const entry = {
    expiresAt: Date.now() + 30_000,
    bytes: 0,
    pending: true,
    promise: Promise.resolve(null) as Promise<RoadRoute | null>,
  };
  entry.promise = lookupRoadRoute(origin, destination, true)
    .then((result) => {
      if (!result?.geometry)
        throw new ApiError(
          503,
          'ROUTE_GEOMETRY_UNAVAILABLE',
          'Road geometry is unavailable. Check the booked gates and retry later.',
        );
      entry.expiresAt = Date.now() + 30_000;
      entry.pending = false;
      entry.bytes = JSON.stringify(result).length;
      let retainedBytes = [...geometryLookups.values()].reduce(
        (total, cached) => total + cached.bytes,
        0,
      );
      for (const [id, cached] of geometryLookups) {
        if (retainedBytes <= 8 * 1024 * 1024) break;
        if (!cached.pending && cached !== entry) {
          retainedBytes -= cached.bytes;
          geometryLookups.delete(id);
        }
      }
      return result;
    })
    .catch((error) => {
      entry.pending = false;
      entry.expiresAt = Date.now() + 30_000;
      if (error instanceof ApiError) throw error;
      throw new ApiError(
        503,
        'ROUTING_PROVIDER_UNAVAILABLE',
        'The routing provider could not be reached. Retry later.',
      );
    });
  geometryLookups.set(key, entry);
  return entry.promise;
}

async function lookupRoadRoute(
  origin: Coordinate,
  destination: Coordinate,
  requireGeometry = false,
): Promise<RoadRoute | null> {
  if (!config.GEOAPIFY_API_KEY && !config.ORS_API_KEY) return null;
  if (
    ![
      origin.latitude,
      origin.longitude,
      destination.latitude,
      destination.longitude,
    ].every(Number.isFinite) ||
    Math.abs(origin.latitude) > 90 ||
    Math.abs(destination.latitude) > 90 ||
    Math.abs(origin.longitude) > 180 ||
    Math.abs(destination.longitude) > 180
  )
    return null;
  // Exact coordinates prevent nearby pickup points sharing a route. The digest
  // also keeps location coordinates out of Redis keys and operational key lists.
  const key = `vt:road:${config.GEOAPIFY_API_KEY ? 'geoapify:v2' : 'ors:v4'}:${cacheDigest(
    JSON.stringify([
      origin.longitude,
      origin.latitude,
      destination.longitude,
      destination.latitude,
    ]),
  )}`;
  if (redis) {
    try {
      const cached = validatedCachedRoadRoute(
        await redis.get(key),
        origin,
        destination,
      );
      if (cached && (!requireGeometry || cached.geometry)) return cached;
    } catch {
      /* Cache failure must not prevent a route lookup. */
    }
  }
  let budgetExhausted = false;
  let providerError: unknown;
  if (config.GEOAPIFY_API_KEY) {
    try {
      const reservedAt = new Date();
      if (!(await reserveGeoapifyCredits(21))) {
        budgetExhausted = true;
        throw new Error('GEOAPIFY_BUDGET_EXHAUSTED');
      }
      const result = await geoapifyRoadRoute(
        origin,
        destination,
        config.GEOAPIFY_API_KEY,
      );
      if (result) {
        try {
          await settleGeoapifyRouteCredits(result.distanceM, reservedAt);
        } catch {
          /* Retain conservative reservation if accounting is unavailable. */
        }
      }
      if (
        result &&
        result.distanceM / result.durationSeconds <= 50 &&
        result.distanceM >= straightLineDistanceM(origin, destination) * 0.9
      ) {
        if (redis) {
          try {
            await redis.set(key, result, { ex: 60 * 60 * 6 });
          } catch {
            /* Optional cache. */
          }
        }
        if (requireGeometry && result.geometryError)
          throw new ApiError(
            503,
            result.geometryError.code,
            result.geometryError.message,
          );
        if (requireGeometry)
          requireRoadGeometry(result.geometry, origin, destination);
        return result;
      }
    } catch (error) {
      providerError = error;
      /* Use ORS when Geoapify is unavailable. */
    }
  }
  if (!config.ORS_API_KEY) {
    if (budgetExhausted)
      throw new ApiError(
        503,
        'ROUTING_BUDGET_EXHAUSTED',
        `${config.APP_NAME} routing allowance is exhausted for today. Route calculation was blocked. The allowance resets at 05:30 IST; an administrator can configure an alternative routing provider.`,
      );
    if (requireGeometry && providerError) {
      if (providerError instanceof ApiError) throw providerError;
      throw new ApiError(
        503,
        'ROUTING_PROVIDER_UNAVAILABLE',
        'The routing provider could not be reached. Retry later.',
      );
    }
    return null;
  }
  const response = await fetch(
    `${config.ORS_BASE_URL.replace(/\/$/, '')}/v2/directions/driving-car/geojson`,
    {
      method: 'POST',
      headers: {
        Authorization: config.ORS_API_KEY!,
        'Content-Type': 'application/json',
        Accept: 'application/geo+json',
      },
      body: JSON.stringify({
        coordinates: [
          [origin.longitude, origin.latitude],
          [destination.longitude, destination.latitude],
        ],
        instructions: false,
      }),
      signal: AbortSignal.timeout(7_000),
    },
  );
  if (!response.ok) {
    if (requireGeometry)
      throw new ApiError(
        503,
        response.status === 429
          ? 'ROUTING_PROVIDER_THROTTLED'
          : 'ROUTING_PROVIDER_UNAVAILABLE',
        'The road routing provider is temporarily unavailable. Retry later.',
      );
    return null;
  }
  const data = (await routingResponseJson(response)) as {
    features?: Array<{
      properties?: { summary?: { distance?: number; duration?: number } };
      geometry?: unknown;
    }>;
  };
  const summary = data.features?.[0]?.properties?.summary;
  if (
    !summary ||
    !Number.isFinite(summary.distance) ||
    !Number.isFinite(summary.duration) ||
    !summary.distance ||
    !summary.duration ||
    summary.distance <= 0 ||
    summary.duration <= 0 ||
    summary.distance > 10_000_000 ||
    summary.duration > 60 * 24 * 60 * 60 ||
    summary.distance / summary.duration > 50 ||
    summary.distance < straightLineDistanceM(origin, destination) * 0.9
  )
    return null;
  const distanceM = Math.round(summary.distance),
    durationSeconds = Math.round(summary.duration);
  if (distanceM < 1 || durationSeconds < 1) return null;
  const geometry = (
    requireGeometry ? requireRoadGeometry : validatedRoadGeometry
  )(data.features?.[0]?.geometry, origin, destination);
  const result: RoadRoute = {
    distanceM,
    durationSeconds,
    provider: 'OPENROUTESERVICE',
    profile: 'driving-car',
    observedAt: new Date().toISOString(),
    truckSafe: false,
    ...(geometry ? { geometry } : {}),
  };
  if (redis) {
    try {
      await redis.set(key, result, { ex: 60 * 60 * 6 });
    } catch {
      /* Optional cache. */
    }
  }
  return result;
}

export async function geocodeIndia(
  query: string,
): Promise<GeocodeSuggestion[] | null> {
  if (!config.GEOAPIFY_API_KEY && !config.ORS_API_KEY) return null;
  const normalized = query.trim().replace(/\s+/g, ' ');
  if (normalized.length < 4 || normalized.length > 160) return null;
  const key = `vt:geocode:${config.GEOAPIFY_API_KEY ? 'geoapify:v1' : 'ors:v2'}:${cacheDigest(normalized.toLowerCase())}`;
  if (redis) {
    try {
      const cached = validatedCachedGeocode(await redis.get(key));
      if (cached) return cached;
    } catch {
      /* Optional cache. */
    }
  }
  if (config.GEOAPIFY_API_KEY) {
    try {
      if (!(await reserveGeoapifyCredits(1)))
        throw new Error('GEOAPIFY_BUDGET_EXHAUSTED');
      const result = await geoapifyGeocode(normalized, config.GEOAPIFY_API_KEY);
      if (result) {
        if (redis) {
          try {
            await redis.set(key, result, { ex: 60 * 60 * 6 });
          } catch {
            /* Optional cache. */
          }
        }
        return result;
      }
    } catch {
      /* Use ORS when Geoapify is unavailable. */
    }
  }
  if (!config.ORS_API_KEY) return null;
  const url = new URL(config.ORS_GEOCODE_URL);
  url.searchParams.set('text', normalized);
  url.searchParams.set('boundary.country', 'IND');
  url.searchParams.set('size', '5');
  const response = await fetch(url, {
    headers: { Authorization: config.ORS_API_KEY! },
    signal: AbortSignal.timeout(6_000),
  });
  if (!response.ok) return null;
  const data = (await response.json()) as {
    features?: Array<{
      geometry?: { coordinates?: unknown[] };
      properties?: {
        label?: unknown;
        confidence?: unknown;
        locality?: unknown;
      };
    }>;
  };
  if (!Array.isArray(data.features)) return null;
  const suggestions = data.features
    .flatMap((feature): GeocodeSuggestion[] => {
      if (!feature || typeof feature !== 'object') return [];
      const [longitude, latitude] = feature.geometry?.coordinates ?? [];
      const label =
        typeof feature.properties?.label === 'string'
          ? feature.properties.label.trim()
          : '';
      if (
        typeof latitude !== 'number' ||
        typeof longitude !== 'number' ||
        !Number.isFinite(latitude) ||
        !Number.isFinite(longitude) ||
        latitude < 5 ||
        latitude > 39 ||
        longitude < 67 ||
        longitude > 99 ||
        !label ||
        label.length > 200
      )
        return [];
      const confidence = feature.properties?.confidence;
      return [
        {
          label,
          ...(typeof feature.properties?.locality === 'string' &&
          feature.properties.locality.trim().length >= 2 &&
          feature.properties.locality.length <= 100
            ? { city: feature.properties.locality.trim() }
            : {}),
          latitude,
          longitude,
          confidence:
            typeof confidence === 'number' &&
            Number.isFinite(confidence) &&
            confidence >= 0 &&
            confidence <= 1
              ? confidence
              : null,
          source: 'ORS_PELIAS',
          addressVerified: false,
        },
      ];
    })
    .slice(0, 5);
  if (redis) {
    try {
      await redis.set(key, suggestions, { ex: 60 * 60 * 6 });
    } catch {
      /* Optional cache. */
    }
  }
  return suggestions;
}

/** Reverse Pelias results are nearby labels, never confirmation of the supplied gate. */
export async function reverseGeocodeIndia(
  point: Coordinate,
): Promise<GeocodeSuggestion[] | null> {
  if (!config.GEOAPIFY_API_KEY && !config.ORS_API_KEY) return null;
  if (
    !Number.isFinite(point.latitude) ||
    !Number.isFinite(point.longitude) ||
    point.latitude < 5 ||
    point.latitude > 39 ||
    point.longitude < 67 ||
    point.longitude > 99
  )
    return null;
  const key = `vt:reverse-geocode:${config.GEOAPIFY_API_KEY ? 'geoapify:v1' : 'ors:v1'}:${cacheDigest(JSON.stringify([point.longitude, point.latitude]))}`;
  if (redis) {
    try {
      const cached = validatedCachedGeocode(await redis.get(key));
      if (cached) return cached;
    } catch {
      /* Cache failure must not prevent a lookup. */
    }
  }
  if (config.GEOAPIFY_API_KEY) {
    try {
      if (!(await reserveGeoapifyCredits(1)))
        throw new Error('GEOAPIFY_BUDGET_EXHAUSTED');
      const result = await geoapifyReverse(point, config.GEOAPIFY_API_KEY);
      if (result) {
        if (redis) {
          try {
            await redis.set(key, result, { ex: 60 * 60 * 6 });
          } catch {
            /* Optional cache. */
          }
        }
        return result;
      }
    } catch {
      /* Use ORS when Geoapify is unavailable. */
    }
  }
  if (!config.ORS_API_KEY) return null;
  const url = new URL(config.ORS_REVERSE_GEOCODE_URL);
  url.searchParams.set('point.lat', String(point.latitude));
  url.searchParams.set('point.lon', String(point.longitude));
  url.searchParams.set('boundary.country', 'IND');
  url.searchParams.set('size', '5');
  const response = await fetch(url, {
    headers: { Authorization: config.ORS_API_KEY! },
    signal: AbortSignal.timeout(6_000),
  });
  if (!response.ok) return null;
  const data = (await response.json()) as {
    features?: Array<{
      geometry?: { coordinates?: unknown[] };
      properties?: {
        label?: unknown;
        confidence?: unknown;
        locality?: unknown;
      };
    }>;
  };
  if (!Array.isArray(data.features)) return null;
  const suggestions = data.features
    .flatMap((feature): GeocodeSuggestion[] => {
      if (!feature || typeof feature !== 'object') return [];
      const [longitude, latitude] = feature.geometry?.coordinates ?? [];
      const label =
        typeof feature.properties?.label === 'string'
          ? feature.properties.label.trim()
          : '';
      if (
        typeof latitude !== 'number' ||
        typeof longitude !== 'number' ||
        !Number.isFinite(latitude) ||
        !Number.isFinite(longitude) ||
        latitude < 5 ||
        latitude > 39 ||
        longitude < 67 ||
        longitude > 99 ||
        !label ||
        label.length > 200
      )
        return [];
      const confidence = feature.properties?.confidence;
      return [
        {
          label,
          ...(typeof feature.properties?.locality === 'string' &&
          feature.properties.locality.trim().length >= 2 &&
          feature.properties.locality.length <= 100
            ? { city: feature.properties.locality.trim() }
            : {}),
          latitude,
          longitude,
          confidence:
            typeof confidence === 'number' &&
            Number.isFinite(confidence) &&
            confidence >= 0 &&
            confidence <= 1
              ? confidence
              : null,
          source: 'ORS_PELIAS',
          addressVerified: false,
        },
      ];
    })
    .slice(0, 5);
  if (redis) {
    try {
      await redis.set(key, suggestions, { ex: 60 * 60 * 6 });
    } catch {
      /* Optional cache. */
    }
  }
  return suggestions;
}
