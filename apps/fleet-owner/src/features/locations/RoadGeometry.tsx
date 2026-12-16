'use client';
import { useMemo } from 'react';
import { addressLabel } from '@vt/ui/components/address-change-review';
import { authoritativeRoad, type RoadSegment } from './road-provenance';
import { routeMapModel, mapPoint, type RoadStop } from './road-map-model';
import { InteractiveRoadMap } from './InteractiveRoadMap';
import { useWorkflowMessages } from '@/i18n/workflow-messages';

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
  const vt = useWorkflowMessages();

  const model = useMemo(
    () => routeMapModel(segments, stops),
    [segments, stops],
  );
  const road = model.segments.filter(authoritativeRoad);
  const complete = segments.length > 0 && road.length === segments.length;
  return (
    <section
      className="space-y-3 rounded-lg border p-4"
      aria-label={vt('m896ab34636ba')}
    >
      <h3 className="font-semibold">{vt('madc74704d65d')}</h3>
      {complete ? (
        <p>
          {(road.reduce((n, s) => n + s.distanceM!, 0) / 1000).toFixed(2)}{' '}
          {vt('m6faf1c9c73d3')}{' '}
          {Math.ceil(road.reduce((n, s) => n + s.durationSeconds!, 0) / 60)}{' '}
          {vt('mfa380d045fac')}
        </p>
      ) : (
        <p role="status">
          {segments.length ? vt('mbc2bd55c5238') : vt('m5c9ea687a827')}
        </p>
      )}
      {model.bounds.length > 0 && <InteractiveRoadMap model={model} />}
      {model.lines.length < segments.length && (
        <p role="status">
          {model.lines.length ? vt('mf295aae99674') : vt('mf838c8ad6b1c')}{' '}
          {model.segments.some((s) => s.geometryStatus === 'OVER_BUDGET')
            ? vt('m65ae660a1477')
            : ''}
        </p>
      )}
      {model.orderedStops.length > 0 && (
        <ol className="space-y-1 text-sm" aria-label={vt('m16f11e134c6c')}>
          {model.orderedStops.map((s, i) => (
            <li key={s.id}>
              {i + 1}.{' '}
              {s.kind === 'PICKUP'
                ? vt('mb685076a6057')
                : s.kind === 'DROP'
                  ? vt('m52bfe584a5fc')
                  : vt('mcae7d57bc067')}
              : {addressLabel(s.address)}
              {!mapPoint(s.address) ? vt('m98b403418acd') : ''}
            </li>
          ))}
        </ol>
      )}
      <details className="text-sm">
        <summary className="cursor-pointer">
          {vt('m6e2161332e3c')}
          {version != null ? vt('m088328238ed2', { v0: version }) : ''}
        </summary>
        <ul>
          {model.segments.map((s) => (
            <li key={s.id}>
              {vt('m7c94ee113e1b')} {s.sequence + 1}:{' '}
              {authoritativeRoad(s)
                ? vt('m2f99fe591f1f', {
                    v0: (s.distanceM! / 1000).toFixed(2),
                    v1: s.provider ?? '—',
                    v2: s.profile ?? '—',
                    v3: s.observedAt ?? '—',
                    v4: s.routeVersion ?? vt('m83da3d029b50'),
                    v5: s.geometry ? '' : vt('m1d981060e574'),
                  })
                : vt('mcdc061de7957', { v0: s.source })}
            </li>
          ))}
        </ul>
        {model.orderedStops.length > 0 && (
          <ul aria-label={vt('m741d4201f472')}>
            {model.orderedStops.map((stop, i) => (
              <li key={stop.id}>
                {vt('mcae7d57bc067')} {i + 1}
                {vt('m5297aa4b1dc8')}{' '}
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
        <p className="text-xs">{vt('m6b8721291ecd')}</p>
      </details>
    </section>
  );
}
