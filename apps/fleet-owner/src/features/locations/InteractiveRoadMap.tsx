'use client';
import { mapControlLabels } from '@vt/i18n';
import { useOptionalVtLanguage } from '@vt/i18n/react';
import { useEffect, useId, useRef, useState } from 'react';
import type { Map, LayerGroup, Marker } from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Button } from '@vt/ui/components/button';
import { addressLabel } from '@vt/ui/components/address-change-review';
import type { routeMapModel } from './road-map-model';
import {
  useWorkflowError,
  useWorkflowMessages,
} from '@/i18n/workflow-messages';

type Model = ReturnType<typeof routeMapModel>;
function markerLabel(
  stop: Model['markers'][number],
  t: ReturnType<typeof useWorkflowMessages>,
) {
  const kind =
    stop.kind === 'PICKUP'
      ? t('mb685076a6057')
      : stop.kind === 'DROP'
        ? t('m52bfe584a5fc')
        : t('mcae7d57bc067');
  return `${stop.number}. ${kind}: ${addressLabel(stop.address)}`;
}
export function InteractiveRoadMap({ model }: { model: Model }) {
  const workflowError = useWorkflowError();
  const { language } = useOptionalVtLanguage();

  const vt = useWorkflowMessages();
  const markerText = useRef(vt);
  const renderedMarkers = useRef<
    Array<{
      marker: Marker;
      popup: HTMLElement;
      stop: Model['markers'][number];
    }>
  >([]);
  useEffect(() => {
    markerText.current = vt;
    for (const item of renderedMarkers.current) {
      const label = markerLabel(item.stop, vt);
      item.popup.textContent = label;
      if (item.marker.options) {
        item.marker.options.title = label;
        item.marker.options.alt = label;
      }
      const element = item.marker.getElement?.();
      element?.setAttribute('title', label);
      element?.setAttribute('alt', label);
      element?.setAttribute('aria-label', label);
    }
  }, [vt]);

  const helpId = useId();
  const container = useRef<HTMLDivElement>(null);
  const current = useRef<{
    map: Map;
    layers: LayerGroup;
    L: typeof import('leaflet');
  } | null>(null);
  const modelRef = useRef(model);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  const [tileError, setTileError] = useState(false);

  useEffect(() => {
    const labels = mapControlLabels[language];
    const mapElement = container.current;
    for (const [selector, label] of [
      ['.leaflet-control-zoom-in', labels.zoomIn],
      ['.leaflet-control-zoom-out', labels.zoomOut],
    ] as const) {
      const control = mapElement?.querySelector(selector);
      control?.setAttribute('title', label);
      control?.setAttribute('aria-label', label);
    }
  }, [language, ready]);

  useEffect(() => {
    modelRef.current = model;
  }, [model]);
  const fit = () => {
    const state = current.current;
    if (!state || !modelRef.current.bounds.length) return;
    state.map.invalidateSize({ pan: false });
    state.map.fitBounds(state.L.latLngBounds(modelRef.current.bounds), {
      padding: [32, 32],
      maxZoom: 15,
      animate: false,
    });
  };
  useEffect(() => {
    let disposed = false;
    let observer: ResizeObserver | undefined;
    void import('leaflet')
      .then((L) => {
        if (disposed || !container.current) return;
        const map = L.map(container.current, {
          scrollWheelZoom: false,
          keyboard: true,
          maxZoom: 19,
          zoomAnimation: false,
          fadeAnimation: false,
          markerZoomAnimation: false,
        }).setView([22, 79], 5);
        current.current = { map, layers: L.layerGroup().addTo(map), L };
        const failed = new Set<string>();
        L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
          maxZoom: 19,
          attribution:
            '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
          referrerPolicy: 'strict-origin-when-cross-origin',
          updateWhenIdle: true,
          keepBuffer: 1,
        })
          .on('tileunload', (event) => {
            failed.delete((event as import('leaflet').TileEvent).tile.src);
            if (!disposed && failed.size === 0) setTileError(false);
          })
          .on('tileerror', (event) => {
            failed.add((event as import('leaflet').TileErrorEvent).tile.src);
            if (!disposed) setTileError(true);
          })
          .on('tileload', (event) => {
            failed.delete((event as import('leaflet').TileEvent).tile.src);
            if (!disposed && failed.size === 0) setTileError(false);
          })
          .addTo(map);
        if (typeof ResizeObserver !== 'undefined') {
          observer = new ResizeObserver(() =>
            map.invalidateSize({ pan: false }),
          );
          observer.observe(container.current);
        }
        setReady(true);
      })
      .catch(() => {
        if (!disposed)
          setError(
            'Interactive map unavailable. Use the ordered stops and road details below.',
          );
      });
    return () => {
      disposed = true;
      observer?.disconnect();
      current.current?.map.remove();
      current.current = null;
    };
  }, []);
  useEffect(() => {
    const state = current.current;
    if (!state || !ready) return;
    try {
      state.layers.clearLayers();
      renderedMarkers.current = [];
      for (const line of model.lines)
        state.L.polyline(line.points, {
          color: '#166534',
          weight: 4,
          opacity: 0.9,
          interactive: false,
        }).addTo(state.layers);
      for (const stop of model.markers) {
        const label = markerLabel(stop, markerText.current);
        const popup = document.createElement('p');
        popup.textContent = label;
        const marker = state.L.marker(stop.point, {
          title: label,
          alt: label,
          keyboard: true,
          icon: state.L.divIcon({
            className: 'vt-route-stop',
            html: `<span style="display:grid;place-items:center;width:30px;height:30px;border:2px solid white;border-radius:${stop.kind === 'PICKUP' ? '6px' : '50%'};background:${stop.kind === 'PICKUP' ? '#166534' : '#1e40af'};color:white;font:bold 14px sans-serif;box-shadow:0 1px 5px #333">${stop.number}</span>`,
            iconSize: [30, 30],
            iconAnchor: [15, 15],
          }),
        })
          .bindPopup(popup)
          .addTo(state.layers);
        renderedMarkers.current.push({ marker, popup, stop });
      }
      if (model.bounds.length)
        state.map.fitBounds(state.L.latLngBounds(model.bounds), {
          padding: [32, 32],
          maxZoom: 15,
          animate: false,
        });
    } catch {
      setError(
        'Interactive map unavailable. Use the ordered stops and road details below.',
      );
    }
  }, [model, ready]);
  return (
    <div className="space-y-2">
      <div
        ref={container}
        role="region"
        aria-label={vt('meba486d76cd1')}
        aria-describedby={helpId}
        className="relative z-0 h-80 min-h-80 w-full rounded border bg-muted sm:h-96"
      />
      <div className="flex flex-wrap items-center gap-3">
        <Button
          type="button"
          variant="outline"
          disabled={!ready || !model.bounds.length || Boolean(error)}
          onClick={fit}
        >
          {vt('mb74cdd3a2552')}
        </Button>
        <p id={helpId} className="text-xs">
          {vt('ma3b78b6988c8')}
        </p>
      </div>
      {!ready && !error && <p role="status">{vt('mf4c003920292')}</p>}
      {error && <p role="status">{workflowError(error)}</p>}
      {tileError && <p role="status">{vt('m27967c87ab64')}</p>}
      <p className="text-xs">
        {vt('mb035e46ad27a')}{' '}
        <a className="underline" href="https://www.openstreetmap.org/copyright">
          {vt('m980ca2cea8a8')}
        </a>
        .{' '}
        <a
          className="underline"
          href="https://www.openstreetmap.org/fixthemap"
          target="_blank"
          rel="noreferrer"
        >
          {vt('m20ca0593116f')}
        </a>
      </p>
    </div>
  );
}
