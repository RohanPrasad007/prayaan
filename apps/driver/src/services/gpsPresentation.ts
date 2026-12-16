import type { LocationPoint } from '@/src/models/trip';
import type { SyncOperation } from '@/src/models/sync';
import { validCoordinates } from './tripNavigation';

export type GpsPhase =
  | 'unknown'
  | 'permission'
  | 'acquiring'
  | 'uploading'
  | 'uploaded'
  | 'queued'
  | 'failed';

/** Presentation only: no new accuracy policy and no replacement device timestamp. */
export function gpsObservation(point?: LocationPoint, now = Date.now()) {
  if (!point || !validCoordinates(point.latitude, point.longitude)) return null;
  const at = Date.parse(point.capturedAt);
  if (!Number.isFinite(at) || at > now + 5000) return null;
  return {
    capturedAt: point.capturedAt,
    ageSeconds: Math.max(0, Math.floor((now - at) / 1000)),
    accuracyMeters:
      Number.isFinite(point.accuracyMeters) && point.accuracyMeters >= 0
        ? point.accuracyMeters
        : null,
    simulated: point.isSimulated === true,
  };
}

/** Outbox creation/attempt time must not become the GPS capture time. */
export function queuedGpsPoint(
  operation: SyncOperation,
): LocationPoint | undefined {
  if (operation.actionType !== 'location_telematics') return;
  const payload = operation.payload as {
    kind?: unknown;
    tripId?: unknown;
    body?: { events?: unknown };
  } | null;
  if (
    payload?.kind !== 'location_ping' ||
    typeof payload.tripId !== 'string' ||
    !Array.isArray(payload.body?.events) ||
    payload.body.events.length !== 1
  )
    return;
  const event = payload.body.events[0];
  if (
    !event ||
    typeof event.capturedAt !== 'string' ||
    typeof event.latitude !== 'number' ||
    typeof event.longitude !== 'number'
  )
    return;
  const point = {
    tripId: payload.tripId,
    latitude: event.latitude,
    longitude: event.longitude,
    capturedAt: event.capturedAt,
    accuracyMeters: typeof event.accuracyM === 'number' ? event.accuracyM : NaN,
  };
  return gpsObservation(point) ? point : undefined;
}
