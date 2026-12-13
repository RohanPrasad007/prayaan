'use client';
import { useEffect, useId, useRef, useState } from 'react';
import type { Map, LayerGroup } from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { Button } from '@vt/ui/components/button';
import { addressLabel } from '@vt/ui/components/address-change-review';
import type { routeMapModel } from './road-map-model';

type Model = ReturnType<typeof routeMapModel>;
export function InteractiveRoadMap({ model }: { model: Model }) {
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
      for (const line of model.lines)
        state.L.polyline(line.points, {
          color: '#166534',
          weight: 4,
          opacity: 0.9,
          interactive: false,
        }).addTo(state.layers);
      for (const stop of model.markers) {
        const label = `${stop.number}. ${stop.kind === 'PICKUP' ? 'Pickup' : stop.kind === 'DROP' ? 'Delivery' : 'Stop'}: ${addressLabel(stop.address)}`;
        const popup = document.createElement('p');
        popup.textContent = label;
        state.L.marker(stop.point, {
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
        aria-label="Interactive road route map"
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
          Fit route
        </Button>
        <p id={helpId} className="text-xs">
          Drag to pan. Use + / − or the zoom buttons. Pickup markers are green
          squares; delivery markers are blue circles. The map does not edit the
          route.
        </p>
      </div>
      {!ready && !error && <p role="status">Loading interactive map…</p>}
      {error && <p role="status">{error}</p>}
      {tileError && (
        <p role="status">
          Street tiles unavailable. Saved road lines and stop details remain
          available; no missing roads are invented.
        </p>
      )}
      <p className="text-xs">
        Street map ©{' '}
        <a className="underline" href="https://www.openstreetmap.org/copyright">
          OpenStreetMap contributors
        </a>
        .{' '}
        <a
          className="underline"
          href="https://www.openstreetmap.org/fixthemap"
          target="_blank"
          rel="noreferrer"
        >
          Report a map issue
        </a>
      </p>
    </div>
  );
}
