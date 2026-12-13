'use client';
import dynamic from 'next/dynamic';
import { useEffect, useId, useRef, useState } from 'react';
import { z } from 'zod';
import { vtFetch, generateIdempotencyKey } from '@/lib/api-client';
import { useWorkspace } from '@/features/workspace/workspace-context';
import type { GatePoint } from './gate-map';
const MapPicker = dynamic(() => import('./gate-map').then((m) => m.GateMap), {
  ssr: false,
  loading: () => <p>Loading map…</p>,
});
export interface ConfirmedPin {
  locationId: string;
  version: number;
}
export interface GateAddress {
  city: string;
  address: string;
  pin?: ConfirmedPin;
}
interface Props {
  city: string;
  address: string;
  kind: 'PICKUP_GATE' | 'DELIVERY_GATE';
  value?: ConfirmedPin;
  onChange: (value?: ConfirmedPin) => void;
  onAddressChange?: (address: GateAddress) => void;
  businessId?: string;
}
const pointSchema = z.object({
  latitude: z.coerce.number().finite().min(5).max(39),
  longitude: z.coerce.number().finite().min(67).max(99),
});
const suggestionSchema = z.object({
  label: z.string().min(1).max(500),
  ...pointSchema.shape,
  city: z.string().nullable().optional(),
});
const savedSchema = z.object({
  id: z.string().min(1),
  business_id: z.string(),
  kind: z.string(),
  current_version: z.number().int().positive(),
  confirmation_status: z.string(),
  label: z.string(),
  city: z.string(),
  address_line: z.string().nullable(),
  latitude: z.union([z.string().min(1), z.number()]).nullable(),
  longitude: z.union([z.string().min(1), z.number()]).nullable(),
});
type Suggestion = z.infer<typeof suggestionSchema>;
type Saved = z.infer<typeof savedSchema>;
export function OperationalPin(props: Props) {
  const workspace = useWorkspace();
  const businessId = props.businessId ?? workspace.activeBusinessId;
  const actor = workspace.currentUser?.userId ?? '';
  const { kind, onChange } = props;
  const previousScope = useRef(`${actor}:${businessId}:${props.kind}`);
  useEffect(() => {
    const scope = `${actor}:${businessId}:${kind}`;
    if (previousScope.current !== scope) {
      previousScope.current = scope;
      onChange(undefined);
    }
  }, [actor, businessId, kind, onChange]);
  return (
    <PinForm
      key={`${actor}:${businessId}:${props.kind}`}
      {...props}
      businessId={businessId || ''}
    />
  );
}
function PinForm({
  city,
  address,
  kind,
  value,
  onChange,
  onAddressChange,
  businessId,
}: Props & { businessId: string }) {
  const uid = useId();
  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [searchState, setSearchState] = useState('');
  const [gates, setGates] = useState<Saved[]>([]);
  const [gateError, setGateError] = useState('');
  const [gateLoading, setGateLoading] = useState(true);
  const [gateRefresh, setGateRefresh] = useState(0);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [showMap, setShowMap] = useState(false);
  const [selectedGate, setSelectedGate] = useState('');
  const live = useRef(true),
    lock = useRef(false),
    revision = useRef(0);
  const reverse = useRef<AbortController | null>(null);
  const createAttempt = useRef<{ fingerprint: string; key: string } | null>(
    null,
  );
  const draft = useRef<{
    fingerprint: string;
    id: string;
    version: number;
    confirmKey: string;
  } | null>(null);
  useEffect(() => {
    revision.current++;
    reverse.current?.abort();
  }, [city, address]);
  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
      reverse.current?.abort();
    };
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    void Promise.resolve().then(async () => {
      if (!businessId) {
        setGateLoading(false);
        return;
      }
      setGateLoading(true);
      setGateError('');
      try {
        const result = await vtFetch<unknown>(
          `/api/v1/businesses/${businessId}/locations`,
          { signal: controller.signal },
        );
        const parsed = z.array(savedSchema).parse(result.data);
        if (!controller.signal.aborted)
          setGates(
            parsed.filter(
              (gate) =>
                gate.business_id === businessId &&
                gate.kind === kind &&
                gate.confirmation_status === 'USER_CONFIRMED' &&
                gate.latitude !== null &&
                gate.longitude !== null &&
                pointSchema.safeParse(gate).success,
            ),
          );
      } catch {
        if (!controller.signal.aborted) {
          setGates([]);
          setGateError('Saved gates unavailable. Retry or confirm a new gate.');
        }
      } finally {
        if (!controller.signal.aborted) setGateLoading(false);
      }
    });
    return () => controller.abort();
  }, [businessId, kind, gateRefresh]);
  useEffect(() => {
    const controller = new AbortController();
    const q = query.trim().slice(0, 160);
    const timer = setTimeout(async () => {
      if (q.length < 4) {
        setSuggestions([]);
        setSearchState('Enter at least four characters.');
        return;
      }
      setSearchState('Searching…');
      try {
        const result = await vtFetch<unknown>('/api/v1/reference/geocode', {
          params: { q },
          signal: controller.signal,
        });
        const next = z.array(suggestionSchema).parse(result.data);
        if (!controller.signal.aborted) {
          setSuggestions(next);
          setSearchState(
            next.length
              ? `${next.length} address suggestions. Select one, then verify the gate.`
              : 'No address suggestions. Try another search or use the map/manual coordinates.',
          );
        }
      } catch {
        if (!controller.signal.aborted) {
          setSuggestions([]);
          setSearchState(
            'Address search unavailable. Map and manual coordinates remain available.',
          );
        }
      }
    }, 450);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);
  const emit = (
    next?: ConfirmedPin,
    nextText?: { city: string; address: string },
  ) => {
    if (nextText && onAddressChange)
      onAddressChange({ ...nextText, pin: next });
    else onChange(next);
  };
  const choose = (lat: string, lon: string) => {
    revision.current++;
    reverse.current?.abort();
    setSelectedGate('');
    setLatitude(lat);
    setLongitude(lon);
    onChange(undefined);
    setError('');
  };
  const selectSuggestion = (s: Suggestion) => {
    choose(String(s.latitude), String(s.longitude));
    emit(undefined, { city: s.city?.trim() || '', address: s.label });
    setSuggestions([]);
    setSearchState(
      'Suggested pin selected. Verify the actual gate and confirm below.',
    );
  };
  const mapChoose = async (point: GatePoint) => {
    choose(point.latitude.toFixed(6), point.longitude.toFixed(6));
    const current = revision.current;
    const controller = new AbortController();
    reverse.current = controller;
    setSearchState('Looking up the selected pin…');
    try {
      const result = await vtFetch<unknown>(
        '/api/v1/reference/reverse-geocode',
        {
          params: { latitude: point.latitude, longitude: point.longitude },
          signal: controller.signal,
        },
      );
      const rows = z.array(suggestionSchema).parse(result.data);
      if (
        !live.current ||
        controller.signal.aborted ||
        current !== revision.current
      )
        return;
      if (rows[0])
        emit(undefined, {
          city: rows[0].city?.trim() || '',
          address: rows[0].label,
        });
      setSearchState(
        rows.length
          ? 'Nearby address filled. Check the gate and city before confirming.'
          : 'No nearby address. Keep the chosen pin and enter its address/city manually.',
      );
    } catch {
      if (
        live.current &&
        !controller.signal.aborted &&
        current === revision.current
      )
        setSearchState(
          'Nearby address unavailable. Your selected pin is retained; enter its address/city manually.',
        );
    }
  };
  const selectSaved = (id: string) => {
    const gate = gates.find((g) => g.id === id);
    if (!gate) {
      choose('', '');
      return;
    }
    revision.current++;
    reverse.current?.abort();
    setSelectedGate(id);
    setLatitude(String(gate.latitude));
    setLongitude(String(gate.longitude));
    setError('');
    emit(
      { locationId: gate.id, version: gate.current_version },
      { city: gate.city, address: gate.address_line || gate.label },
    );
  };
  const confirm = async () => {
    if (lock.current) return;
    const point = pointSchema.safeParse({ latitude, longitude });
    if (
      !businessId ||
      !latitude.trim() ||
      !longitude.trim() ||
      !point.success ||
      city.trim().length < 2 ||
      address.trim().length < 2
    ) {
      setError('Enter the address, city and an exact gate pin in India.');
      return;
    }
    lock.current = true;
    setBusy(true);
    setError('');
    const fingerprint = JSON.stringify([
      city,
      address,
      point.data.latitude,
      point.data.longitude,
      kind,
    ]);
    const current = revision.current;
    try {
      let saved = draft.current;
      if (!saved || saved.fingerprint !== fingerprint) {
        if (createAttempt.current?.fingerprint !== fingerprint)
          createAttempt.current = {
            fingerprint,
            key: generateIdempotencyKey('location'),
          };
        const result = await vtFetch<{
          id: string;
          location: { version: number };
        }>(`/api/v1/businesses/${businessId}/locations`, {
          method: 'POST',
          idempotencyKey: createAttempt.current.key,
          body: JSON.stringify({
            kind,
            label: address.slice(0, 180),
            city,
            addressLine: address,
            latitude: Number(point.data.latitude.toFixed(6)),
            longitude: Number(point.data.longitude.toFixed(6)),
          }),
        });
        if (!live.current) return;
        saved = {
          fingerprint,
          id: result.data.id,
          version: result.data.location.version,
          confirmKey: generateIdempotencyKey('confirm-location'),
        };
        draft.current = saved;
      }
      if (current !== revision.current) return;
      const result = await vtFetch<{
        location_id: string;
        version: number;
        confirmation_status: string;
      }>(`/api/v1/businesses/${businessId}/locations/${saved.id}/confirm`, {
        method: 'POST',
        idempotencyKey: saved.confirmKey,
        body: JSON.stringify({
          expectedVersion: saved.version,
          pinConfirmed: true,
        }),
      });
      if (!live.current || current !== revision.current) return;
      if (
        result.data.location_id !== saved.id ||
        result.data.confirmation_status !== 'USER_CONFIRMED' ||
        !Number.isSafeInteger(result.data.version)
      )
        throw Error('Gate confirmation was not recorded.');
      onChange({
        locationId: result.data.location_id,
        version: result.data.version,
      });
      setGateRefresh((v) => v + 1);
    } catch (e) {
      if (live.current && current === revision.current)
        setError(e instanceof Error ? e.message : 'Could not confirm gate.');
    } finally {
      lock.current = false;
      if (live.current) setBusy(false);
    }
  };
  const point =
    latitude.trim() && longitude.trim()
      ? pointSchema.safeParse({ latitude, longitude })
      : null;
  return (
    <fieldset
      className="min-w-0 space-y-3 rounded border p-3"
      disabled={busy || !businessId}
    >
      <legend>
        Exact {kind === 'PICKUP_GATE' ? 'pickup' : 'delivery'} gate
      </legend>
      <label className="block text-sm" htmlFor={`${uid}-saved`}>
        Saved Gates / Warehouses
      </label>
      <select
        id={`${uid}-saved`}
        className="min-h-11 w-full rounded border p-2"
        value={
          gates.some(
            (g) =>
              g.id === selectedGate &&
              g.city === city &&
              (g.address_line || g.label) === address,
          )
            ? selectedGate
            : ''
        }
        onChange={(e) => selectSaved(e.target.value)}
        disabled={busy || gateLoading}
      >
        <option value="">
          {gateLoading
            ? 'Loading saved gates…'
            : 'Choose a confirmed saved gate, or add a new one'}
        </option>
        {gates.map((gate) => (
          <option key={gate.id} value={gate.id}>
            {gate.label} · {gate.city} · v{gate.current_version}
          </option>
        ))}
      </select>
      {!gateLoading && !gates.length && !gateError && (
        <p className="text-xs">
          No confirmed {kind === 'PICKUP_GATE' ? 'pickup' : 'delivery'} gates
          saved for this business.
        </p>
      )}
      {gateError && (
        <p role="status">
          {gateError}{' '}
          <button
            type="button"
            className="underline"
            onClick={() => setGateRefresh((v) => v + 1)}
          >
            Retry saved gates
          </button>
        </p>
      )}
      <label htmlFor={`${uid}-search`} className="block text-sm">
        Find an address
      </label>
      <input
        id={`${uid}-search`}
        className="min-h-11 w-full rounded border p-2"
        value={query}
        maxLength={160}
        autoComplete="off"
        type="search"
        aria-controls={`${uid}-suggestions`}
        onChange={(e) => {
          setQuery(e.target.value);
          setSuggestions([]);
        }}
      />
      <ul
        id={`${uid}-suggestions`}
        aria-label="Address suggestions"
        className="space-y-1"
      >
        {suggestions.map((s, i) => (
          <li key={`${s.latitude}:${s.longitude}:${i}`}>
            <button
              type="button"
              className="min-h-11 w-full rounded border p-2 text-left"
              onClick={() => selectSuggestion(s)}
            >
              {s.label}
              {s.city && <span className="block text-xs">{s.city}</span>}
            </button>
          </li>
        ))}
      </ul>
      {searchState && (
        <p role="status" className="text-xs">
          {searchState}
        </p>
      )}
      <p className="text-xs">
        Suggestions are not confirmed gates. Data © Geoapify / OpenStreetMap
        contributors.
      </p>
      <button
        type="button"
        className="min-h-11 underline"
        aria-expanded={showMap}
        onClick={() => setShowMap((v) => !v)}
      >
        {showMap ? 'Hide map' : 'Choose gate on interactive map'}
      </button>
      {showMap && (
        <MapPicker
          point={point?.success ? point.data : undefined}
          onChoose={(p) => void mapChoose(p)}
          disabled={busy}
        />
      )}
      <details>
        <summary className="min-h-11 cursor-pointer">
          Enter coordinates manually
        </summary>
        <div className="grid grid-cols-2 gap-2">
          <label htmlFor={`${uid}-lat`}>
            Gate latitude
            <input
              id={`${uid}-lat`}
              className="min-h-11 w-full border p-2"
              inputMode="decimal"
              value={latitude}
              onChange={(e) => choose(e.target.value, longitude)}
            />
          </label>
          <label htmlFor={`${uid}-lon`}>
            Gate longitude
            <input
              id={`${uid}-lon`}
              className="min-h-11 w-full border p-2"
              inputMode="decimal"
              value={longitude}
              onChange={(e) => choose(latitude, e.target.value)}
            />
          </label>
        </div>
      </details>
      {point?.success && (
        <p className="text-xs">
          Selected pin: {point.data.latitude.toFixed(6)},{' '}
          {point.data.longitude.toFixed(6)}
        </p>
      )}
      <p className="text-xs">
        Confirm the actual loading/unloading gate, not a city centre. Text-only
        addresses cannot support on-route matching.
      </p>
      <button
        type="button"
        className="min-h-11 rounded border px-3"
        onClick={() => void confirm()}
        disabled={!!value || busy}
      >
        {busy
          ? 'Saving gate…'
          : value
            ? 'Gate confirmed'
            : 'I verified this gate — confirm'}
      </button>
      {value && <p role="status">Gate confirmed · version {value.version}</p>}
      {error && <p role="alert">{error}</p>}
    </fieldset>
  );
}
