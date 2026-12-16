'use client';
import { mapControlLabels } from '@vt/i18n';
import { useOptionalVtLanguage } from '@vt/i18n/react';
import { useEffect, useRef, useState } from 'react';
import type { Map, Marker } from 'leaflet';
import 'leaflet/dist/leaflet.css';
import {
  useWorkflowError,
  useWorkflowMessages,
} from '@/i18n/workflow-messages';

export interface GatePoint {
  latitude: number;
  longitude: number;
}
export function GateMap({
  point,
  onChoose,
  disabled = false,
}: {
  point?: GatePoint;
  onChoose: (point: GatePoint) => void;
  disabled?: boolean;
}) {
  const workflowError = useWorkflowError();
  const { language } = useOptionalVtLanguage();

  const vt = useWorkflowMessages();

  const container = useRef<HTMLDivElement>(null);
  const instance = useRef<{ map: Map; marker?: Marker } | null>(null);
  const [error, setError] = useState('');
  const [ready, setReady] = useState(0);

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
    const marker = instance.current?.marker;
    const title = vt('me8bade1f4e1d');
    if (marker) marker.options.title = title;
    marker?.getElement?.()?.setAttribute('title', title);
    marker?.getElement?.()?.setAttribute('aria-label', title);
  }, [language, ready, vt, point?.latitude, point?.longitude]);

  const latitude = point?.latitude,
    longitude = point?.longitude;
  const callback = useRef(onChoose);
  const blocked = useRef(disabled);
  useEffect(() => {
    callback.current = onChoose;
    blocked.current = disabled;
  }, [onChoose, disabled]);
  useEffect(() => {
    let disposed = false;
    let observer: ResizeObserver | undefined;
    void import('leaflet')
      .then((L) => {
        if (disposed || !container.current) return;
        const map = L.map(container.current, {
          scrollWheelZoom: false,
          maxBounds: [
            [5, 67],
            [39, 99],
          ],
          maxBoundsViscosity: 1,
        }).setView([22, 79], 5);
        instance.current = { map };
        L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
          maxZoom: 19,
          attribution:
            '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
          referrerPolicy: 'strict-origin-when-cross-origin',
        })
          .on('tileerror', () => {
            if (!disposed)
              setError(
                'Map tiles unavailable. You can still search or enter exact coordinates.',
              );
          })
          .addTo(map);
        const select = (latitude: number, longitude: number) => {
          if (!blocked.current) callback.current({ latitude, longitude });
        };
        map.on('click', (e) => select(e.latlng.lat, e.latlng.lng));
        // A marker is created only after an actual selection; the initial map view is not a gate.
        const marker = L.marker([22, 79], {
          draggable: true,
          keyboard: true,
          title: '', // The selected language is applied after the map is ready.
          icon: L.divIcon({
            className: '',
            html: '<span style="display:block;width:24px;height:24px;border:3px solid white;border-radius:50%;background:#165b33;box-shadow:0 1px 5px #333"></span>',
            iconSize: [24, 24],
            iconAnchor: [12, 12],
          }),
        });
        marker.on('dragend', () => {
          const p = marker.getLatLng();
          select(p.lat, p.lng);
        });
        instance.current.marker = marker;
        // Signal a ready map so a point received during dynamic import is synchronized below.
        setReady((value) => value + 1);
        observer = new ResizeObserver(() => map.invalidateSize());
        observer.observe(container.current);
      })
      .catch(() => {
        if (!disposed)
          setError(
            'Interactive map unavailable. Search and manual coordinates remain available.',
          );
      });
    return () => {
      disposed = true;
      observer?.disconnect();
      instance.current?.map.remove();
      instance.current = null;
    };
  }, []);
  useEffect(() => {
    const current = instance.current;
    if (!current?.marker) return;
    if (latitude !== undefined && longitude !== undefined) {
      current.marker.setLatLng([latitude, longitude]).addTo(current.map);
      current.map.setView(
        [latitude, longitude],
        Math.max(16, current.map.getZoom()),
        { animate: false },
      );
    } else current.marker.remove();
    if (disabled) current.marker.dragging?.disable();
    else current.marker.dragging?.enable();
  }, [latitude, longitude, disabled, ready]);
  return (
    <div className="space-y-2">
      <div
        ref={container}
        role="region"
        aria-label={vt('ma6b7a86e4ee0')}
        className="relative z-0 h-64 w-full rounded border"
      />
      <p className="text-xs">
        {vt('m9c974d0462ca')}{' '}
        <a
          className="underline"
          href="https://www.openstreetmap.org/fixthemap"
          target="_blank"
          rel="noreferrer"
        >
          {vt('m20ca0593116f')}
        </a>
      </p>
      {error && (
        <p role="status" className="text-xs">
          {workflowError(error)}
        </p>
      )}
    </div>
  );
}
