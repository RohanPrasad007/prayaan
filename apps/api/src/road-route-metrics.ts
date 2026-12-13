import type { Coordinate } from './road-routing.js';
import type { RoadGeometry } from './route-geometry.js';
export function straightLineDistanceM(a: Coordinate, b: Coordinate): number {
  const rad = Math.PI / 180,
    lat = (b.latitude - a.latitude) * rad,
    lon = (b.longitude - a.longitude) * rad;
  const h =
    Math.sin(lat / 2) ** 2 +
    Math.cos(a.latitude * rad) *
      Math.cos(b.latitude * rad) *
      Math.sin(lon / 2) ** 2;
  return 2 * 6_371_000 * Math.asin(Math.min(1, Math.sqrt(h)));
}
/** One metre covers six-decimal storage rounding, not a gate search radius. */
export function validRoadMetrics(
  origin: Coordinate,
  destination: Coordinate,
  distance: number,
  duration: number,
  geometry?: RoadGeometry,
): boolean {
  if (
    !Number.isFinite(distance) ||
    !Number.isFinite(duration) ||
    distance < 0 ||
    duration < 0 ||
    distance > 10_000_000 ||
    duration > 60 * 24 * 60 * 60
  )
    return false;
  if (distance === 0) {
    if (
      straightLineDistanceM(origin, destination) > 1 ||
      !geometry ||
      geometry.coordinates.length < 2
    )
      return false;
    const first = geometry.coordinates[0]!;
    return geometry.coordinates.every(
      ([longitude, latitude]) =>
        straightLineDistanceM(
          { longitude: first[0], latitude: first[1] },
          { longitude, latitude },
        ) <= 1,
    );
  }
  return (
    distance >= 1 &&
    duration >= 1 &&
    distance / duration <= 50 &&
    distance >= straightLineDistanceM(origin, destination) * 0.9
  );
}
