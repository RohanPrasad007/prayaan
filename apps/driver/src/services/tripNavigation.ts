import {
  ROAD_GEOMETRY_MAX_POINTS,
  ROAD_GEOMETRY_MAX_BYTES,
  ROAD_ROUTE_MAX_POINTS,
  ROAD_ROUTE_MAX_BYTES,
} from '@vt/api-contract/road-geometry-policy';
import type { Trip } from '../models/trip';
import type { StopAddress } from '../models/shipment';
import type { PoolExecution } from './api/poolExecution';
import { mapStopAddress } from './api/stopAddress';

export function validCoordinates(
  latitude: unknown,
  longitude: unknown,
): boolean {
  return (
    typeof latitude === 'number' &&
    Number.isFinite(latitude) &&
    Math.abs(latitude) <= 90 &&
    typeof longitude === 'number' &&
    Number.isFinite(longitude) &&
    Math.abs(longitude) <= 180
  );
}

export function readRoadGeometry(legs: unknown): [number, number][][] {
  if (!Array.isArray(legs) || legs.length > 5) return [];
  let count = 0;
  let bytes = 2;
  const result: [number, number][][] = [];
  for (const leg of [...legs].sort((a, b) => a?.sequence - b?.sequence)) {
    const shape = leg?.road_geometry;
    const points = shape?.coordinates;
    if (
      shape?.type !== 'LineString' ||
      !Array.isArray(points) ||
      points.length < 2 ||
      points.length > ROAD_GEOMETRY_MAX_POINTS
    )
      return [];
    if (
      !points.every(
        (p: unknown) =>
          Array.isArray(p) &&
          p.length === 2 &&
          validCoordinates(p[1], p[0]) &&
          p[0] >= 67 &&
          p[0] <= 99 &&
          p[1] >= 5 &&
          p[1] <= 39,
      )
    )
      return [];
    const size = JSON.stringify({
      type: 'LineString',
      coordinates: points,
    }).length;
    count += points.length;
    bytes += size + (result.length ? 1 : 0);
    if (
      size > ROAD_GEOMETRY_MAX_BYTES ||
      count > ROAD_ROUTE_MAX_POINTS ||
      bytes > ROAD_ROUTE_MAX_BYTES
    )
      return [];
    result.push(points.map((p: number[]) => [p[0]!, p[1]!]));
  }
  return result;
}

export function navigationTarget(
  trip: Trip,
  execution?: PoolExecution | null,
): { address: StopAddress; kind: string; key: string } {
  if (!Number.isSafeInteger(trip.routeVersion) || (trip.routeVersion ?? 0) < 1)
    throw new Error(
      'Route version is unavailable. Refresh the authorized trip.',
    );
  if (trip.hasPooledRoute) {
    if (!execution || execution.tripVersion !== trip.routeVersion)
      throw new Error('Route changed or is unavailable. Refresh the trip.');
    const stop = execution.nextStop;
    if (!stop || stop.completed)
      throw new Error('There is no current stop to navigate to.');
    return {
      address: mapStopAddress(stop.address),
      kind: stop.kind,
      key: `${execution.tripVersion}:${stop.id}`,
    };
  }
  if (
    ['delivered', 'cancelled'].includes(trip.status) ||
    trip.awaitingBuyerConfirmation
  )
    throw new Error('This trip has no active navigation stop.');
  const pickup = ['assigned', 'at_pickup', 'loading'].includes(trip.status);
  return {
    address: pickup ? trip.origin : trip.destination,
    kind: pickup ? 'PICKUP' : 'DROP',
    key: `${trip.routeVersion}:${pickup ? 'pickup' : 'drop'}`,
  };
}

export function navigationUrl(address: StopAddress, apple = false): string {
  if (!validCoordinates(address.latitude, address.longitude))
    throw new Error(
      'Current stop coordinates are missing or invalid. Refresh the trip; do not navigate to a city centre.',
    );
  const query = `${address.latitude},${address.longitude}`;
  return apple
    ? `maps://?daddr=${query}`
    : `https://www.google.com/maps/dir/?api=1&destination=${query}&travelmode=driving`;
}
