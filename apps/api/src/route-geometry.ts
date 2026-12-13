import {
  ROAD_GEOMETRY_MAX_POINTS,
  ROAD_GEOMETRY_MAX_BYTES,
  ROAD_ROUTE_MAX_POINTS,
  ROAD_ROUTE_MAX_BYTES,
} from '@vt/api-contract/road-geometry-policy';
import { ApiError } from './errors.js';
import type { Coordinate } from './road-routing.js';

export type RoadGeometry = {
  type: 'LineString';
  coordinates: [number, number][];
};

function distanceM(a: Coordinate, b: [number, number]): number {
  const radians = Math.PI / 180;
  const dLat = (b[1] - a.latitude) * radians;
  const dLon = (b[0] - a.longitude) * radians;
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(a.latitude * radians) *
      Math.cos(b[1] * radians) *
      Math.sin(dLon / 2) ** 2;
  return 2 * 6_371_000 * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Accept only a bounded, ordered route close to the booked endpoints. */
export function validatedRoadGeometry(
  raw: unknown,
  origin: Coordinate,
  destination: Coordinate,
): RoadGeometry | null {
  if (!raw || typeof raw !== 'object') return null;
  const geometry = raw as { type?: unknown; coordinates?: unknown };
  const lines =
    geometry.type === 'LineString'
      ? [geometry.coordinates]
      : geometry.type === 'MultiLineString'
        ? geometry.coordinates
        : null;
  if (!Array.isArray(lines) || lines.length !== 1 || !Array.isArray(lines[0]))
    return null;
  const points = lines[0] as unknown[];
  if (points.length < 2 || points.length > ROAD_GEOMETRY_MAX_POINTS)
    return null;
  const coordinates: [number, number][] = [];
  for (const point of points) {
    if (
      !Array.isArray(point) ||
      point.length !== 2 ||
      typeof point[0] !== 'number' ||
      typeof point[1] !== 'number' ||
      !Number.isFinite(point[0]) ||
      !Number.isFinite(point[1]) ||
      point[0] < 67 ||
      point[0] > 99 ||
      point[1] < 5 ||
      point[1] > 39
    )
      return null;
    coordinates.push([point[0], point[1]]);
  }
  if (
    distanceM(origin, coordinates[0]!) > 1_000 ||
    distanceM(destination, coordinates.at(-1)!) > 1_000
  )
    return null;
  const result: RoadGeometry = { type: 'LineString', coordinates };
  return JSON.stringify(result).length <= ROAD_GEOMETRY_MAX_BYTES
    ? result
    : null;
}

/** No thinning: reject oversized routes before any transaction writes. */
export function assertRoadRouteGeometryBudget(
  legs: readonly { geometry?: RoadGeometry }[],
): void {
  const shapes = legs.flatMap((leg) => (leg.geometry ? [leg.geometry] : []));
  if (
    shapes.reduce((n, shape) => n + shape.coordinates.length, 0) >
      ROAD_ROUTE_MAX_POINTS ||
    JSON.stringify(shapes).length > ROAD_ROUTE_MAX_BYTES
  )
    throw new ApiError(
      503,
      'ROUTE_GEOMETRY_TOO_LARGE',
      'Road geometry exceeds the safe route size. An administrator must review this route; retrying unchanged will not help.',
    );
}

export function requireRoadGeometry(
  raw: unknown,
  origin: Coordinate,
  destination: Coordinate,
): RoadGeometry {
  const result = validatedRoadGeometry(raw, origin, destination);
  if (result) return result;
  const value = raw as { type?: string; coordinates?: unknown[] } | undefined;
  const points =
    value?.type === 'MultiLineString'
      ? value.coordinates?.[0]
      : value?.coordinates;
  const oversized =
    Array.isArray(points) &&
    (points.length > ROAD_GEOMETRY_MAX_POINTS ||
      JSON.stringify(points).length > ROAD_GEOMETRY_MAX_BYTES);
  throw new ApiError(
    503,
    oversized
      ? 'ROUTE_GEOMETRY_TOO_LARGE'
      : raw
        ? 'ROUTE_GEOMETRY_INVALID'
        : 'ROUTE_GEOMETRY_UNAVAILABLE',
    oversized
      ? 'The provider road geometry exceeds the safe leg size. An administrator must review this route.'
      : raw
        ? 'The routing provider returned invalid road geometry. Check the booked gates and contact support.'
        : 'The routing provider did not return road geometry. Retry later or contact support.',
  );
}
