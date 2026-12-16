import { mobileApi } from './api/apiClient';
import { gpsObservation } from './gpsPresentation';
import type { LocationPoint } from '@/src/models/trip';

export function serverGpsPoint(
  raw: unknown,
  tripId: string,
  driverId: string,
): LocationPoint | null {
  const response = raw as {
    tripId?: unknown;
    latest?: Record<string, unknown> | null;
  } | null;
  if (response?.tripId !== tripId)
    throw new Error('GPS readback does not match this trip.');
  if (response.latest === null) return null;
  const latest = response.latest;
  if (
    !latest ||
    latest.trip_id !== tripId ||
    latest.driver_id !== driverId ||
    typeof latest.captured_at !== 'string'
  )
    throw new Error('GPS readback does not match the current Driver.');
  const number = (value: unknown) =>
    typeof value === 'number' || (typeof value === 'string' && value.trim())
      ? Number(value)
      : NaN;
  const point = {
    tripId,
    latitude: number(latest.latitude),
    longitude: number(latest.longitude),
    accuracyMeters: number(latest.accuracy_m),
    capturedAt: latest.captured_at,
  };
  if (
    !gpsObservation(point) ||
    !Number.isFinite(point.accuracyMeters) ||
    point.accuracyMeters < 0
  )
    throw new Error('GPS readback is incomplete. Refresh the current trip.');
  return point;
}

/** Existing authorized, no-store endpoint. A trip address is never a position fallback. */
export async function readServerGps(tripId: string, driverId: string) {
  return serverGpsPoint(
    await mobileApi.get(`/api/v1/driver/trips/${tripId}/location`),
    tripId,
    driverId,
  );
}
