'use client';
import { useMemo } from 'react';
import { addressLabel } from '@vt/ui/components/address-change-review';
import { authoritativeRoad, type RoadSegment } from './road-provenance';
import { routeMapModel, mapPoint, type RoadStop } from './road-map-model';
import { InteractiveRoadMap } from './InteractiveRoadMap';
const noStops: RoadStop[] = [];
export function RoadGeometry({
  segments,
  version,
  stops = noStops,
}: {
  segments: RoadSegment[];
  version?: number;
  stops?: RoadStop[];
}) {
  const model = useMemo(
    () => routeMapModel(segments, stops),
    [segments, stops],
  );
  const road = model.segments.filter(authoritativeRoad);
  const complete = segments.length > 0 && road.length === segments.length;
  return (
    <section
      className="space-y-3 rounded-lg border p-4"
      aria-label="Road source and geometry"
    >
      <h3 className="font-semibold">Route</h3>
      {complete ? (
        <p>
          {(road.reduce((n, s) => n + s.distanceM!, 0) / 1000).toFixed(2)} km
          directed road distance ·{' '}
          {Math.ceil(road.reduce((n, s) => n + s.durationSeconds!, 0) / 60)}{' '}
          minutes provider travel time.
        </p>
      ) : (
        <p role="status">
          {segments.length
            ? 'Legacy or incomplete road data. No authoritative journey total is available.'
            : 'No saved road route. No distance or geometry is invented.'}
        </p>
      )}
      {model.bounds.length > 0 && <InteractiveRoadMap model={model} />}
      {model.lines.length < segments.length && (
        <p role="status">
          {model.lines.length
            ? 'Some saved legs have no usable geometry and are not connected on the map.'
            : 'Geometry unavailable. A straight line between gates is not substituted.'}{' '}
          {model.segments.some((s) => s.geometryStatus === 'OVER_BUDGET')
            ? 'The shared route geometry display budget was exceeded.'
            : ''}
        </p>
      )}
      {model.orderedStops.length > 0 && (
        <ol className="space-y-1 text-sm" aria-label="Ordered route stops">
          {model.orderedStops.map((s, i) => (
            <li key={s.id}>
              {i + 1}.{' '}
              {s.kind === 'PICKUP'
                ? 'Pickup'
                : s.kind === 'DROP'
                  ? 'Delivery'
                  : 'Stop'}
              : {addressLabel(s.address)}
              {!mapPoint(s.address)
                ? ' · Pin unavailable; not placed on the map'
                : ''}
            </li>
          ))}
        </ol>
      )}
      <details className="text-sm">
        <summary className="cursor-pointer">
          Road source and version
          {version != null ? ` · version ${version}` : ''}
        </summary>
        <ul>
          {model.segments.map((s) => (
            <li key={s.id}>
              Leg {s.sequence + 1}:{' '}
              {authoritativeRoad(s)
                ? `${(s.distanceM! / 1000).toFixed(2)} km · ${s.provider}/${s.profile} · observed ${s.observedAt} · route version ${s.routeVersion ?? 'not supplied'}${s.geometry ? '' : ' · geometry unavailable'}`
                : `${s.source}: not authoritative road distance`}
            </li>
          ))}
        </ul>
        {model.orderedStops.length > 0 && (
          <ul aria-label="Booked gate provenance">
            {model.orderedStops.map((stop, i) => (
              <li key={stop.id}>
                Stop {i + 1}: gate version{' '}
                {String(
                  stop.address.sourceLocationVersion ??
                    stop.address.version ??
                    'legacy/unconfirmed',
                )}{' '}
                ·{' '}
                {String(
                  stop.address.confirmationStatus ??
                    stop.address.confirmation_status ??
                    'UNCONFIRMED',
                )}
              </li>
            ))}
          </ul>
        )}
        <p className="text-xs">
          Car-profile estimate, not truck access certification. Coverage radius
          is a separate straight-line endpoint-matching rule. Road data ©
          Geoapify / Openrouteservice, © OpenStreetMap contributors. Each saved
          provider leg is drawn separately; missing legs are never joined.
        </p>
      </details>
    </section>
  );
}
