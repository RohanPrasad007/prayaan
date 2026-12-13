import {
  ROAD_GEOMETRY_MAX_POINTS,
  ROAD_GEOMETRY_MAX_BYTES,
  ROAD_ROUTE_MAX_POINTS,
  ROAD_ROUTE_MAX_BYTES,
} from '@vt/api-contract/road-geometry-policy';
export interface RoadSegment {
  id: string;
  sequence: number;
  source: string;
  distanceM?: number;
  durationSeconds?: number;
  provider?: string;
  profile?: string;
  observedAt?: string;
  routeVersion?: number;
  geometry?: { type: 'LineString'; coordinates: [number, number][] };
  geometryStatus?: 'AVAILABLE' | 'MISSING' | 'INVALID' | 'OVER_BUDGET';
}
export function roadSegments(rows: Record<string, unknown>[]): RoadSegment[] {
  const segments = rows
    .map((r, index) => {
      const points = (r.road_geometry ?? r.geometry) as
        { type?: string; coordinates?: unknown[] } | undefined;
      const valid =
        points?.type === 'LineString' &&
        Array.isArray(points.coordinates) &&
        points.coordinates.length >= 2 &&
        points.coordinates.length <= ROAD_GEOMETRY_MAX_POINTS &&
        points.coordinates.every(
          (p) =>
            Array.isArray(p) &&
            p.length === 2 &&
            typeof p[0] === 'number' &&
            Number.isFinite(p[0]) &&
            p[0] >= 67 &&
            p[0] <= 99 &&
            typeof p[1] === 'number' &&
            Number.isFinite(p[1]) &&
            p[1] >= 5 &&
            p[1] <= 39,
        ) &&
        JSON.stringify({ type: 'LineString', coordinates: points.coordinates })
          .length <= ROAD_GEOMETRY_MAX_BYTES;
      const distance = r.distance_m ?? r.distanceM,
        duration = r.duration_seconds ?? r.durationSeconds;
      return {
        id: typeof r.id === 'string' ? r.id : `leg-${index}`,
        sequence: typeof r.sequence === 'number' ? r.sequence : index,
        source: typeof r.source === 'string' ? r.source : 'UNKNOWN',
        distanceM:
          typeof distance === 'number' &&
          Number.isFinite(distance) &&
          distance >= 0
            ? distance
            : undefined,
        durationSeconds:
          typeof duration === 'number' &&
          Number.isFinite(duration) &&
          duration > 0
            ? duration
            : undefined,
        provider:
          typeof (r.road_provider ?? r.provider) === 'string'
            ? String(r.road_provider ?? r.provider)
            : undefined,
        profile:
          typeof (r.road_profile ?? r.profile) === 'string'
            ? String(r.road_profile ?? r.profile)
            : undefined,
        observedAt:
          typeof (r.road_observed_at ?? r.observedAt) === 'string'
            ? String(r.road_observed_at ?? r.observedAt)
            : undefined,
        routeVersion:
          typeof r.route_version === 'number'
            ? r.route_version
            : typeof r.routeVersion === 'number'
              ? r.routeVersion
              : undefined,
        geometry: valid ? (points as RoadSegment['geometry']) : undefined,
        geometryStatus: (valid
          ? 'AVAILABLE'
          : points
            ? 'INVALID'
            : r.geometryStatus === 'OVER_BUDGET'
              ? 'OVER_BUDGET'
              : 'MISSING') as RoadSegment['geometryStatus'],
      };
    })
    .sort((a, b) => a.sequence - b.sequence);
  const shapes = segments.flatMap((segment) =>
    segment.geometry ? [segment.geometry] : [],
  );
  if (
    shapes.reduce((count, shape) => count + shape!.coordinates.length, 0) >
      ROAD_ROUTE_MAX_POINTS ||
    JSON.stringify(shapes).length > ROAD_ROUTE_MAX_BYTES
  )
    return segments.map((segment) => ({
      ...segment,
      geometry: undefined,
      geometryStatus: 'OVER_BUDGET',
    }));
  return segments;
}
export function authoritativeRoad(s: RoadSegment) {
  return (
    s.source === 'ROAD_PROVIDER' &&
    ['GEOAPIFY', 'OPENROUTESERVICE'].includes(s.provider ?? '') &&
    ['drive', 'driving-car'].includes(s.profile ?? '') &&
    s.distanceM != null &&
    s.durationSeconds != null &&
    s.observedAt != null &&
    Number.isFinite(Date.parse(s.observedAt))
  );
}
