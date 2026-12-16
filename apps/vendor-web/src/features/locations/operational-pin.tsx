'use client';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { MapPin, Plus, CheckCircle2, Search } from 'lucide-react';
import { contactService } from '@/features/contacts/service';
import { useEffect, useId, useRef, useState } from 'react';
import { z } from 'zod';
import { vtFetch, generateIdempotencyKey } from '@/lib/api-client';
import { useWorkspace } from '@/features/workspace/workspace-context';
import type { GatePoint } from './gate-map';
import {
  useWorkflowError,
  useWorkflowMessages,
  useWorkflowPresentation,
} from '@/i18n/workflow-messages';

function MapLoading() {
  const vt = useWorkflowMessages();
  return <p>{vt('m7c8befec7864')}</p>;
}
const MapPicker = dynamic(() => import('./gate-map').then((m) => m.GateMap), {
  ssr: false,
  loading: MapLoading,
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
  presentation?: 'library' | 'inline';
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
  presentation = 'inline',
}: Props & { businessId: string }) {
  const workflowText = useWorkflowPresentation();

  const workflowError = useWorkflowError();

  const vt = useWorkflowMessages();

  const uid = useId();
  const library = presentation === 'library';
  const purposeText =
    kind === 'PICKUP_GATE' ? vt('m1f64847ea585') : vt('mb4af39d5b65a');
  const purpose = kind === 'PICKUP_GATE' ? 'pickup' : 'delivery';
  const [entry, setEntry] = useState<'saved' | 'new'>('saved');
  const [locationName, setLocationName] = useState('');
  const [fieldError, setFieldError] = useState('');
  const [manuallyEntering, setManuallyEntering] = useState(false);
  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [searchState, setSearchState] = useState('');
  const [gates, setGates] = useState<Saved[]>([]);
  const [gateError, setGateError] = useState('');
  const [gateLoading, setGateLoading] = useState(true);
  const [gateRefresh, setGateRefresh] = useState(0);
  useEffect(() => {
    const refresh = () => setGateRefresh((current) => current + 1);
    window.addEventListener('focus', refresh);
    return () => window.removeEventListener('focus', refresh);
  }, []);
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
    setShowMap(true);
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
    setShowMap(true);
    emit(
      { locationId: gate.id, version: gate.current_version },
      { city: gate.city, address: gate.address_line || gate.label },
    );
  };
  const confirm = async () => {
    if (lock.current) return;
    const point = pointSchema.safeParse({ latitude, longitude });
    const invalid = !businessId
      ? 'business'
      : city.trim().length < 2
        ? 'city'
        : address.trim().length < 2
          ? 'address'
          : !latitude.trim() || !longitude.trim() || !point.success
            ? 'pin'
            : '';
    setFieldError(invalid);
    if (invalid || !point.success) {
      setError(
        library
          ? {
              business: 'Select your business before saving a location.',
              city: 'Enter the city for this entrance.',
              address: 'Enter the address for this entrance.',
              pin: 'Choose an exact entrance pin in India.',
              '': 'Check this location.',
            }[invalid] || 'Check this location.'
          : 'Enter the address, city and an exact gate pin in India.',
      );
      if (library) {
        if (invalid === 'pin') setManuallyEntering(true);
        setTimeout(
          () =>
            document
              .getElementById(`${uid}-${invalid === 'pin' ? 'lat' : invalid}`)
              ?.focus(),
          0,
        );
      }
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
      locationName.trim(),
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
            label: locationName.trim() || address.slice(0, 180),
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
      if (library) {
        const readback = await vtFetch<unknown>(
          `/api/v1/businesses/${businessId}/locations`,
          { cache: 'no-store' },
        );
        if (!live.current || current !== revision.current) return;
        const rows = z.array(savedSchema).parse(readback.data);
        const confirmed = rows.find(
          (gate) =>
            gate.id === saved.id &&
            gate.business_id === businessId &&
            gate.kind === kind &&
            gate.current_version === result.data.version &&
            gate.confirmation_status === 'USER_CONFIRMED',
        );
        if (!confirmed)
          throw Error(
            'Save outcome could not be read back. Retry this save to check it; do not add a duplicate location.',
          );
        setSelectedGate(confirmed.id);
      }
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
  const startAnother = () => {
    choose('', '');
    emit(undefined, { city: '', address: '' });
    setQuery('');
    setLocationName('');
    setShowMap(false);
    setManuallyEntering(false);
    setFieldError('');
    draft.current = null;
    createAttempt.current = null;
    setEntry('new');
  };
  const inputClass =
    'min-h-11 w-full rounded-lg border bg-background px-3 py-2 text-sm focus-visible:outline-2 focus-visible:outline-primary';
  return (
    <fieldset
      className={
        library
          ? 'min-w-0 space-y-5 p-5 sm:p-6'
          : 'min-w-0 space-y-3 rounded border p-3'
      }
      disabled={busy || !businessId}
    >
      {!library && (
        <legend>
          {vt('mb5aee780c3bf')} {purposeText} {vt('mc974e17b8e73')}
        </legend>
      )}
      {library ? (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-lg font-semibold">
                {entry === 'new'
                  ? value
                    ? vt('m3e6f8d1c7210', {
                        v0:
                          purpose === 'pickup'
                            ? vt('mb685076a6057')
                            : vt('m52bfe584a5fc'),
                      })
                    : vt('mba4e641a5701', {
                        v0:
                          purpose === 'pickup'
                            ? vt('m1f64847ea585')
                            : vt('mb4af39d5b65a'),
                      })
                  : vt('m889fc79d31fa', {
                      v0:
                        purpose === 'pickup'
                          ? vt('m1f64847ea585')
                          : vt('mb4af39d5b65a'),
                    })}
              </h3>
              <p className="mt-1 text-sm text-muted-foreground">
                {entry === 'new'
                  ? value
                    ? vt('ma4db73bf94f7')
                    : vt('mbe90eda5d0d9')
                  : vt('m519077b81258')}
              </p>
            </div>
            {(entry === 'new' || gates.length > 0 || !!gateError) && (
              <button
                type="button"
                className="min-h-11 rounded-lg border px-4 text-sm font-semibold text-primary hover:bg-accent"
                onClick={() => {
                  if (entry === 'new') setEntry('saved');
                  else if (value) startAnother();
                  else setEntry('new');
                }}
              >
                {entry === 'new' ? vt('m8164e3414888') : vt('mdb07192b3f0d')}
              </button>
            )}
          </div>
          {entry === 'saved' && (
            <div className="space-y-3">
              {gateLoading && (
                <p role="status" className="text-sm text-muted-foreground">
                  {vt('md49ff6f03b0c')}
                </p>
              )}
              {!gateLoading && !gates.length && !gateError && (
                <div className="rounded-xl border border-dashed bg-muted/30 p-6 text-center">
                  <MapPin
                    aria-hidden="true"
                    className="mx-auto mb-3 h-7 w-7 text-primary"
                  />
                  <h4 className="font-semibold">
                    {vt('m1ea442a134b2')} {purposeText} {vt('m2a54f3dea596')}
                  </h4>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {vt('maac9be1d91d0')}
                  </p>
                  <button
                    type="button"
                    className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground"
                    onClick={() => setEntry('new')}
                  >
                    <Plus aria-hidden="true" className="h-4 w-4" />
                    {vt('m9fd728c66c9a')} {purposeText} {vt('me6eaea18e885')}
                  </button>
                </div>
              )}
              <div className="grid gap-3 sm:grid-cols-2">
                {gates.map((gate) => (
                  <div
                    key={gate.id}
                    className={`min-w-0 space-y-3 rounded-xl border p-4 ${value?.locationId === gate.id ? 'border-primary bg-accent/40' : 'bg-background'}`}
                  >
                    <div className="flex items-start gap-2">
                      <MapPin
                        aria-hidden="true"
                        className="mt-0.5 h-4 w-4 shrink-0 text-primary"
                      />
                      <div className="min-w-0">
                        <p className="font-semibold break-words">
                          {gate.label}
                        </p>
                        <p className="mt-1 text-sm break-words text-muted-foreground">
                          {gate.address_line || gate.label} · {gate.city}
                        </p>
                      </div>
                    </div>
                    <p className="flex items-center gap-1 text-xs font-medium text-primary">
                      <CheckCircle2
                        aria-hidden="true"
                        className="h-3.5 w-3.5"
                      />
                      {vt('m8d723a5013e0')}
                    </p>
                    <button
                      type="button"
                      className="min-h-11 w-full rounded-lg border bg-card px-3 text-sm font-semibold text-primary"
                      onClick={() => selectSaved(gate.id)}
                    >
                      {value?.locationId === gate.id
                        ? vt('m82f9787d72a9')
                        : vt('m69d62e1893a1')}
                    </button>
                    <details className="text-xs text-muted-foreground">
                      <summary className="cursor-pointer py-2">
                        {vt('m45989de49fb7')}
                      </summary>
                      <p className="break-all">
                        {vt('m15b61974b270')} {gate.id} {vt('m01ed56b70902')}{' '}
                        {gate.current_version}
                      </p>
                    </details>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      ) : (
        <>
          <label className="block text-sm" htmlFor={`${uid}-saved`}>
            {vt('m8f95feabd3e9')}
          </label>
          <select
            id={`${uid}-saved`}
            className={inputClass}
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
              {gateLoading ? vt('mbe3d47d15589') : vt('m127ae1784841')}
            </option>
            {gates.map((gate) => (
              <option key={gate.id} value={gate.id}>
                {gate.label} · {gate.city} · v{gate.current_version}
              </option>
            ))}
          </select>
          {!gateLoading && !gates.length && !gateError && (
            <p className="text-xs">
              {vt('m8b852b9047bc')} {purposeText} {vt('m9aca6079b166')}
            </p>
          )}
          {!gateLoading && !gateError && (
            <button
              type="button"
              className="min-h-11 text-sm underline"
              onClick={() => setGateRefresh((current) => current + 1)}
            >
              {vt('m0e9161011702')}
            </button>
          )}
        </>
      )}
      {gateError && (
        <p role="status" className="text-sm">
          {gateError}{' '}
          <button
            type="button"
            className="min-h-11 underline"
            onClick={() => setGateRefresh((v) => v + 1)}
          >
            {vt('m83c4030b0c1a')}
          </button>
        </p>
      )}
      {(!library || (entry === 'new' && !value)) && (
        <div className={library ? 'grid gap-6 lg:grid-cols-2' : 'space-y-3'}>
          <div className="space-y-3">
            <label
              htmlFor={`${uid}-search`}
              className="flex items-center gap-2 text-sm font-semibold"
            >
              <Search aria-hidden="true" className="h-4 w-4 text-primary" />
              {vt('mce9b7c0cf32d')}
            </label>
            <input
              id={`${uid}-search`}
              className={inputClass}
              placeholder={vt('mfdfbae2e200e')}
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
              aria-label={vt('md24df8d1b41b')}
              className="space-y-1"
            >
              {suggestions.map((s, i) => (
                <li key={`${s.latitude}:${s.longitude}:${i}`}>
                  <button
                    type="button"
                    className="min-h-11 w-full rounded-lg border bg-background p-3 text-left text-sm hover:bg-accent"
                    onClick={() => selectSuggestion(s)}
                  >
                    {s.label}
                    {s.city && (
                      <span className="mt-1 block text-xs text-muted-foreground">
                        {s.city}
                      </span>
                    )}
                  </button>
                </li>
              ))}
            </ul>
            {searchState && (
              <p role="status" className="text-sm text-muted-foreground">
                {searchState}
              </p>
            )}
            <p className="text-xs text-muted-foreground">
              {vt('m81c35e72207b')}
            </p>
            {library && (
              <>
                {(city || address) && (
                  <div className="rounded-xl border bg-accent/30 p-4">
                    <p className="text-xs font-semibold text-primary">
                      {value ? vt('m8d723a5013e0') : vt('m18fe1a690134')}
                    </p>
                    <p className="mt-2 text-sm break-words">
                      {address || vt('mae012a64dae0')}
                      {city && ` · ${city}`}
                    </p>
                  </div>
                )}
                <details
                  open={manuallyEntering || !!fieldError}
                  onToggle={(event) =>
                    setManuallyEntering(event.currentTarget.open)
                  }
                >
                  <summary className="min-h-11 cursor-pointer py-2 text-sm font-medium">
                    {vt('m4fde0e0351dd')}
                  </summary>
                  <div className="space-y-3 pt-2">
                    {[
                      { key: 'city', label: 'City', text: city, max: 100 },
                      {
                        key: 'address',
                        label: 'Entrance address',
                        text: address,
                        max: 500,
                      },
                    ].map((field) => (
                      <label
                        key={field.key}
                        htmlFor={`${uid}-${field.key}`}
                        className="block space-y-2 text-sm"
                      >
                        <span>{workflowText(field.label)}</span>
                        <input
                          id={`${uid}-${field.key}`}
                          className={inputClass}
                          maxLength={field.max}
                          value={field.text}
                          aria-invalid={fieldError === field.key}
                          onChange={(event) => {
                            revision.current++;
                            emit(undefined, {
                              city,
                              address,
                              [field.key]: event.target.value,
                            });
                            setFieldError('');
                            setError('');
                          }}
                        />
                      </label>
                    ))}
                  </div>
                </details>
                <label
                  htmlFor={`${uid}-name`}
                  className="block space-y-2 text-sm font-semibold"
                >
                  <span>
                    {vt('meab349b2861c')}{' '}
                    <span className="font-normal text-muted-foreground">
                      {vt('m0059798b7f70')}
                    </span>
                  </span>
                  <input
                    id={`${uid}-name`}
                    className={inputClass}
                    maxLength={180}
                    value={locationName}
                    placeholder={vt('m9f88c2d69842')}
                    onChange={(event) => {
                      setLocationName(event.target.value);
                      revision.current++;
                      onChange(undefined);
                    }}
                  />
                </label>
              </>
            )}
          </div>
          <div className="space-y-3">
            <button
              type="button"
              className="min-h-11 text-sm font-semibold text-primary underline"
              aria-expanded={showMap}
              onClick={() => setShowMap((v) => !v)}
            >
              {showMap ? vt('m24b3f90d6d4e') : vt('md967e7be10bf')}
            </button>
            {showMap && (
              <>
                <p className="text-sm font-medium">{vt('md2f66d16237f')}</p>
                <MapPicker
                  point={point?.success ? point.data : undefined}
                  onChoose={(p) => void mapChoose(p)}
                  disabled={busy || (library && !!value)}
                />
              </>
            )}
            <details open={library && fieldError === 'pin' ? true : undefined}>
              <summary className="min-h-11 cursor-pointer py-2 text-sm">
                {library ? vt('m5506531dd17b') : vt('mc798430fac30')}
              </summary>
              <div className="grid grid-cols-2 gap-2">
                {[
                  { key: 'lat', label: 'Gate latitude', text: latitude },
                  { key: 'lon', label: 'Gate longitude', text: longitude },
                ].map((field) => (
                  <label
                    key={field.key}
                    htmlFor={`${uid}-${field.key}`}
                    className="space-y-1 text-sm"
                  >
                    {workflowText(field.label)}
                    <input
                      id={`${uid}-${field.key}`}
                      className={inputClass}
                      inputMode="decimal"
                      value={field.text}
                      aria-invalid={fieldError === 'pin'}
                      onChange={(e) =>
                        choose(
                          field.key === 'lat' ? e.target.value : latitude,
                          field.key === 'lon' ? e.target.value : longitude,
                        )
                      }
                    />
                  </label>
                ))}
              </div>
            </details>
            {point?.success && (
              <p className="text-xs text-muted-foreground">
                {vt('m7eb51b71007a')} {point.data.latitude.toFixed(6)},{' '}
                {point.data.longitude.toFixed(6)}
              </p>
            )}
            <p className="text-sm text-muted-foreground">
              {vt('ma57b768846d8')}
            </p>
          </div>
          {library && (
            <div className="lg:col-span-2">
              <LocationContact businessId={businessId} kind={kind} />
            </div>
          )}
          <div
            className={
              library ? 'space-y-3 border-t pt-5 lg:col-span-2' : 'space-y-3'
            }
          >
            {error && (
              <p
                role="alert"
                className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"
              >
                {workflowError(error)}
              </p>
            )}
            <button
              type="button"
              className={
                library
                  ? 'min-h-12 w-full rounded-lg bg-primary px-5 text-sm font-semibold text-primary-foreground disabled:opacity-60 sm:w-auto'
                  : 'min-h-11 rounded border px-3'
              }
              onClick={() => void confirm()}
              disabled={!!value || busy}
            >
              {busy
                ? vt('mba9ca7bf27af')
                : value
                  ? library
                    ? vt('m4647411cac87')
                    : vt('m24e438af3a3a')
                  : library
                    ? vt('m26164a0bf952', {
                        v0:
                          purpose === 'pickup'
                            ? vt('m1f64847ea585')
                            : vt('mb4af39d5b65a'),
                      })
                    : vt('m72fe4b7b8acf')}
            </button>
          </div>
        </div>
      )}
      {value && (
        <div
          role="status"
          className="space-y-3 rounded-xl border border-primary/20 bg-accent/40 p-4"
        >
          <p className="flex items-center gap-2 font-semibold text-primary">
            <CheckCircle2 aria-hidden="true" className="h-5 w-5" />
            {library
              ? entry === 'new'
                ? vt('m07ec8f8679be')
                : vt('m053231753159')
              : vt('m743e0cc46519', { v0: value.version })}
          </p>
          {library && (
            <>
              <p className="text-sm break-words">
                {address} · {city}
              </p>
              <details className="text-xs text-muted-foreground">
                <summary className="cursor-pointer py-2">
                  {vt('mcafc66858054')}
                </summary>
                <p className="break-all">
                  {value.locationId} {vt('m01ed56b70902')} {value.version}
                </p>
              </details>
              <button
                type="button"
                className="min-h-11 rounded-lg border bg-card px-4 text-sm font-semibold"
                onClick={startAnother}
              >
                {vt('mfc859ac28da8')}
              </button>
            </>
          )}
        </div>
      )}
    </fieldset>
  );
}

function LocationContact({
  businessId,
  kind,
}: {
  businessId: string;
  kind: Props['kind'];
}) {
  const vt = useWorkflowMessages();

  const [contact, setContact] = useState<
    Awaited<ReturnType<typeof contactService.readDefault>> | undefined
  >(undefined);
  const [error, setError] = useState('');
  useEffect(() => {
    let active = true;
    void contactService
      .readDefault(businessId, kind === 'PICKUP_GATE' ? 'PICKUP' : 'DELIVERY')
      .then((result) => {
        if (active) setContact(result);
      })
      .catch(() => {
        if (active)
          setError(
            'Contact unavailable. Check your business contact in Profile.',
          );
      });
    return () => {
      active = false;
    };
  }, [businessId, kind]);
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-muted/40 p-4 text-sm">
      <div>
        <p className="font-semibold">
          {vt('m76f68a75f01e')}{' '}
          {kind === 'PICKUP_GATE' ? vt('m1f64847ea585') : vt('mb4af39d5b65a')}{' '}
          {vt('m093e7d5fdbaa')}
        </p>
        <p className="mt-1 break-words text-muted-foreground">
          {error ||
            (contact === undefined
              ? vt('mf58fda3995ea')
              : contact
                ? `${contact.contact_name} · ${contact.phone_e164 || 'Phone not set'}`
                : vt('mf22280359382'))}
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          {vt('m6798debca580')}
        </p>
      </div>
      <Link
        href="/profile#operational-contacts-heading"
        className="inline-flex min-h-11 items-center text-sm font-semibold text-primary underline"
      >
        {vt('m5c92415099e8')}
      </Link>
    </div>
  );
}
