import type { PoolClient } from 'pg';
import { ApiError } from './errors.js';
import { config } from './config.js';
import { addressCoordinate } from './road-routing.js';
import {
  validatedRoadGeometry,
  assertRoadRouteGeometryBudget,
  type RoadGeometry,
} from './route-geometry.js';
import type { RemainingStop } from './remaining-pool-plan.js';

export const PICKUP_SEARCH_METRIC =
  'WGS84_GEODESIC_TO_TRUCK_OR_REMAINING_ROAD_V1';
export type PickupSearchSubject = {
  position: Record<string, unknown>;
  lines: { geometry: RoadGeometry; trim: boolean }[];
  routeGeometryStatus: 'COMPLETE' | 'PARTIAL' | 'UNAVAILABLE';
};
export function pickupSearchSubject(
  position: Record<string, unknown>,
  stops: RemainingStop[],
  legs: Record<string, any>[],
): PickupSearchSubject {
  const next = stops.find((s) => !s.completed);
  const future = next
    ? legs.filter((l) => Number(l.sequence) >= Math.max(0, next.sequence - 1))
    : [];
  const lines: PickupSearchSubject['lines'] = [];
  for (const leg of future) {
    const from = stops.find((s) => s.id === leg.from_stop_id);
    const to = stops.find((s) => s.id === leg.to_stop_id);
    const origin = addressCoordinate(from?.address),
      destination = addressCoordinate(to?.address);
    if (
      !from ||
      !to ||
      to.completed ||
      !origin ||
      !destination ||
      leg.source !== 'ROAD_PROVIDER' ||
      !['GEOAPIFY', 'OPENROUTESERVICE'].includes(leg.road_provider) ||
      !['drive', 'driving-car'].includes(leg.road_profile) ||
      !Number.isFinite(Date.parse(String(leg.road_observed_at)))
    )
      continue;
    const geometry = validatedRoadGeometry(
      leg.road_geometry,
      origin,
      destination,
    );
    if (geometry) lines.push({ geometry, trim: to.id === next?.id });
  }
  let safe = lines;
  try {
    assertRoadRouteGeometryBudget(lines);
  } catch {
    safe = [];
  }
  return {
    position,
    lines: safe,
    routeGeometryStatus:
      safe.length && safe.length === future.length
        ? 'COMPLETE'
        : safe.length
          ? 'PARTIAL'
          : 'UNAVAILABLE',
  };
}
/** Parameters1–3 are GPS JSON, independently validated saved legs and metres.
 * Clip only the current inbound leg at its closest GPS projection. Never join gaps.
 * Geography distance/filtering uses WGS84 metres, not degrees or road kilometres. */
export const pickupSearchCte = `with pickup_origin as (
 select app.address_geog($1::jsonb)::extensions.geometry as gps
), pickup_lines as materialized (
 select extensions.ST_SetSRID(extensions.ST_GeomFromGeoJSON((entry->'geometry')::text),4326) as line,
 (entry->>'trim')::boolean as trim from jsonb_array_elements($2::jsonb) entry
), pickup_route as (
 select extensions.ST_Collect(case when l.trim and extensions.ST_Length(l.line)>0 then extensions.ST_LineSubstring(l.line,
   extensions.ST_LineLocatePoint(l.line,o.gps),1) else l.line end) as route
 from pickup_lines l cross join pickup_origin o
), pickup_search as (
 select o.gps::extensions.geography as truck, r.route::extensions.geography as route,
 extensions.ST_Collect(o.gps,r.route)::extensions.geography as area
 from pickup_origin o cross join pickup_route r
)`;
export function pickupSearchParams(subject?: PickupSearchSubject) {
  return [
    JSON.stringify(subject?.position ?? null),
    JSON.stringify(subject?.lines ?? []),
    config.VT_POOL_PICKUP_SEARCH_RADIUS_KM * 1000,
  ];
}
export type PickupProximity = {
  radiusM: number;
  metric: typeof PICKUP_SEARCH_METRIC;
  truckDistanceM: number | null;
  remainingRouteDistanceM: number | null;
  withinRange: boolean;
  routeGeometryStatus: PickupSearchSubject['routeGeometryStatus'];
  status: 'WITHIN_RANGE' | 'OUTSIDE_RANGE' | 'UNAVAILABLE';
};
export function pickupProximity(
  row: Record<string, unknown>,
  subject: PickupSearchSubject,
): PickupProximity {
  const number = (value: unknown) =>
    value != null && Number.isFinite(Number(value)) ? Number(value) : null;
  const truckDistanceM = number(row.pickup_truck_distance_m),
    remainingRouteDistanceM = number(row.pickup_route_distance_m);
  const withinRange = row.pickup_within_range === true;
  return {
    radiusM: config.VT_POOL_PICKUP_SEARCH_RADIUS_KM * 1000,
    metric: PICKUP_SEARCH_METRIC,
    truckDistanceM,
    remainingRouteDistanceM,
    withinRange,
    routeGeometryStatus: subject.routeGeometryStatus,
    status: withinRange
      ? 'WITHIN_RANGE'
      : truckDistanceM === null || subject.routeGeometryStatus !== 'COMPLETE'
        ? 'UNAVAILABLE'
        : 'OUTSIDE_RANGE',
  };
}
export function requirePickupInRange(value: PickupProximity) {
  if (value.withinRange) return;
  throw new ApiError(
    409,
    value.status === 'UNAVAILABLE'
      ? 'PICKUP_SEARCH_UNAVAILABLE'
      : 'PICKUP_OUTSIDE_SEARCH_RANGE',
    value.status === 'UNAVAILABLE'
      ? 'Pickup proximity cannot be established from available GPS/remaining road geometry. Refresh the route or Driver GPS.'
      : `Pickup is outside the ${value.radiusM / 1000} km straight-line search range of this truck and its remaining saved road route.`,
  );
}
export async function assessPickupProximity(
  q: Pick<PoolClient, 'query'>,
  subject: PickupSearchSubject,
  origin: unknown,
) {
  if (!addressCoordinate(origin))
    throw new ApiError(
      409,
      'ROUTE_PIN_REQUIRED',
      'Pickup needs a valid booked gate pin.',
    );
  const result = await q.query(
    `${pickupSearchCte}
    select extensions.ST_Distance(app.address_geog($4::jsonb),s.truck) as pickup_truck_distance_m,
      extensions.ST_Distance(app.address_geog($4::jsonb),s.route) as pickup_route_distance_m,
      extensions.ST_DWithin(app.address_geog($4::jsonb),s.area,$3::double precision) as pickup_within_range
    from pickup_search s`,
    [...pickupSearchParams(subject), JSON.stringify(origin)],
  );
  if (!result.rows[0])
    throw new ApiError(
      503,
      'PICKUP_SEARCH_UNAVAILABLE',
      'Pickup proximity could not be checked.',
    );
  return pickupProximity(result.rows[0], subject);
}
