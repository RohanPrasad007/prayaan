import {
  assertRoadRouteGeometryBudget,
  requireRoadGeometry,
} from './route-geometry.js';
import { ApiError } from './errors.js';
import {
  addressCoordinate,
  roadRoute,
  type RoadRoute,
} from './road-routing.js';

type Stop = { address: Record<string, unknown> };
type RouteLookup = typeof roadRoute;

export async function calculateDirectedRoadPlan(
  stops: readonly Stop[],
  lookup: RouteLookup = roadRoute,
  options?: { requireGeometry?: boolean },
) {
  if (stops.length < 2 || stops.length > 6)
    throw new ApiError(
      400,
      'INVALID_ROUTE',
      'A road preview needs 2 to 6 stops',
    );

  const legs: Array<RoadRoute & { sequence: number }> = [];
  let distanceM = 0;
  let durationSeconds = 0;
  for (let sequence = 0; sequence < stops.length - 1; sequence++) {
    const origin = addressCoordinate(stops[sequence]!.address);
    const destination = addressCoordinate(stops[sequence + 1]!.address);
    if (!origin || !destination)
      throw new ApiError(
        409,
        'ROUTE_PIN_REQUIRED',
        'Each route stop needs a booked coordinate',
      );
    let leg: RoadRoute | null;
    try {
      leg = options?.requireGeometry
        ? await lookup(origin, destination, options)
        : await lookup(origin, destination);
    } catch (error) {
      if (error instanceof ApiError) throw error;
      leg = null;
    }
    if (!leg)
      throw new ApiError(
        503,
        'ROUTE_UNAVAILABLE',
        'A directed road leg could not be calculated',
      );
    if (options?.requireGeometry)
      requireRoadGeometry(leg.geometry, origin, destination);
    distanceM += leg.distanceM;
    durationSeconds += leg.durationSeconds;
    if (
      !Number.isSafeInteger(distanceM) ||
      !Number.isSafeInteger(durationSeconds)
    )
      throw new ApiError(
        400,
        'ROUTE_TOO_LONG',
        'Route totals exceed safe units',
      );
    legs.push({ sequence, ...leg });
    assertRoadRouteGeometryBudget(legs);
  }
  return { legs, distanceM, durationSeconds, truckSafe: false as const };
}
