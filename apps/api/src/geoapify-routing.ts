import { validRoadMetrics } from './road-route-metrics.js';
import { routingResponseJson } from './routing-response.js';
import type {
  Coordinate,
  GeocodeSuggestion,
  RoadRoute,
} from './road-routing.js';
import { ApiError } from './errors.js';
import {
  requireRoadGeometry,
  validatedRoadGeometry,
} from './route-geometry.js';

const BASE = 'https://api.geoapify.com/v1';

function indiaPoint(value: Coordinate): boolean {
  return (
    Number.isFinite(value.latitude) &&
    Number.isFinite(value.longitude) &&
    value.latitude >= 5 &&
    value.latitude <= 39 &&
    value.longitude >= 67 &&
    value.longitude <= 99
  );
}

function snapDistanceM(point: Coordinate, location: unknown): number {
  if (
    !Array.isArray(location) ||
    location.length !== 2 ||
    typeof location[0] !== 'number' ||
    typeof location[1] !== 'number' ||
    !indiaPoint({ latitude: location[1], longitude: location[0] })
  )
    return Infinity;
  const radians = Math.PI / 180;
  const dLat = (location[1] - point.latitude) * radians;
  const dLon = (location[0] - point.longitude) * radians;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(point.latitude * radians) *
      Math.cos(location[1] * radians) *
      Math.sin(dLon / 2) ** 2;
  return 2 * 6_371_000 * Math.asin(Math.min(1, Math.sqrt(a)));
}

function suggestions(data: unknown): GeocodeSuggestion[] | null {
  if (
    !data ||
    typeof data !== 'object' ||
    !Array.isArray((data as { features?: unknown }).features)
  )
    return null;
  return (data as { features: unknown[] }).features
    .flatMap((feature): GeocodeSuggestion[] => {
      if (!feature || typeof feature !== 'object') return [];
      const properties = (feature as { properties?: Record<string, unknown> })
        .properties;
      if (!properties || properties.country_code !== 'in') return [];
      const latitude = properties.lat;
      const longitude = properties.lon;
      const label =
        typeof properties.formatted === 'string'
          ? properties.formatted.trim()
          : '';
      if (
        typeof latitude !== 'number' ||
        typeof longitude !== 'number' ||
        !indiaPoint({ latitude, longitude }) ||
        !label ||
        label.length > 200
      )
        return [];
      const confidence =
        properties.rank && typeof properties.rank === 'object'
          ? (properties.rank as { confidence?: unknown }).confidence
          : null;
      return [
        {
          label,
          ...(typeof properties.city === 'string' &&
          properties.city.trim().length >= 2 &&
          properties.city.length <= 100
            ? { city: properties.city.trim() }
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
          source: 'GEOAPIFY',
          addressVerified: false,
        },
      ];
    })
    .slice(0, 5);
}

export async function geoapifyGeocode(
  query: string,
  key: string,
): Promise<GeocodeSuggestion[] | null> {
  const url = new URL(`${BASE}/geocode/search`);
  url.searchParams.set('text', query);
  url.searchParams.set('filter', 'countrycode:in');
  url.searchParams.set('limit', '5');
  url.searchParams.set('apiKey', key);
  const response = await fetch(url, { signal: AbortSignal.timeout(6_000) });
  return response.ok ? suggestions(await response.json()) : null;
}

export async function geoapifyReverse(
  point: Coordinate,
  key: string,
): Promise<GeocodeSuggestion[] | null> {
  if (!indiaPoint(point)) return null;
  const url = new URL(`${BASE}/geocode/reverse`);
  url.searchParams.set('lat', String(point.latitude));
  url.searchParams.set('lon', String(point.longitude));
  url.searchParams.set('limit', '5');
  url.searchParams.set('apiKey', key);
  const response = await fetch(url, { signal: AbortSignal.timeout(6_000) });
  return response.ok ? suggestions(await response.json()) : null;
}

export async function geoapifyRoadRoute(
  origin: Coordinate,
  destination: Coordinate,
  key: string,
): Promise<RoadRoute | null> {
  if (!indiaPoint(origin) || !indiaPoint(destination)) return null;
  const url = new URL(`${BASE}/routing`);
  url.searchParams.set(
    'waypoints',
    `${origin.latitude},${origin.longitude}|${destination.latitude},${destination.longitude}`,
  );
  url.searchParams.set('mode', 'drive');
  url.searchParams.set('apiKey', key);
  const response = await fetch(url, { signal: AbortSignal.timeout(7_000) });
  if (!response.ok)
    throw new ApiError(
      503,
      response.status === 429
        ? 'ROUTING_PROVIDER_THROTTLED'
        : 'ROUTING_PROVIDER_UNAVAILABLE',
      'The road routing provider is temporarily unavailable. Retry later.',
    );
  const data = (await routingResponseJson(response)) as {
    features?: Array<{
      geometry?: unknown;
      properties?: {
        distance?: unknown;
        time?: unknown;
        mode?: unknown;
        units?: unknown;
        waypoints?: Array<{ location?: unknown; original_index?: unknown }>;
      };
    }>;
  };
  const route = data.features?.[0]?.properties;
  if (
    !route ||
    route.mode !== 'drive' ||
    route.units !== 'metric' ||
    typeof route.distance !== 'number' ||
    typeof route.time !== 'number' ||
    !Number.isFinite(route.distance) ||
    !Number.isFinite(route.time) ||
    route.distance < 0 ||
    route.distance > 10_000_000 ||
    route.time < 0 ||
    route.time > 60 * 24 * 60 * 60 ||
    !Array.isArray(route.waypoints) ||
    route.waypoints.length !== 2 ||
    route.waypoints[0]?.original_index !== 0 ||
    route.waypoints[1]?.original_index !== 1 ||
    snapDistanceM(origin, route.waypoints[0]?.location) > 1_000 ||
    snapDistanceM(destination, route.waypoints[1]?.location) > 1_000
  )
    return null;
  const geometry = validatedRoadGeometry(
    data.features?.[0]?.geometry,
    origin,
    destination,
  );
  if (
    !validRoadMetrics(
      origin,
      destination,
      route.distance,
      route.time,
      geometry ?? undefined,
    )
  )
    return null;
  let geometryError: RoadRoute['geometryError'];
  if (!geometry) {
    try {
      requireRoadGeometry(data.features?.[0]?.geometry, origin, destination);
    } catch (error) {
      if (error instanceof ApiError)
        geometryError = { code: error.code, message: error.message };
    }
  }
  return {
    ...(geometryError ? { geometryError } : {}),
    distanceM: Math.round(route.distance),
    durationSeconds: Math.round(route.time),
    provider: 'GEOAPIFY',
    profile: 'drive',
    observedAt: new Date().toISOString(),
    truckSafe: false,
    ...(geometry ? { geometry } : {}),
  };
}
