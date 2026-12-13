'use client';
import { useRef, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation } from '@tanstack/react-query';
import { Button } from '@vt/ui/components/button';
import { httpClient, generateIdempotencyKey } from '@/api/client/httpClient';
export interface OperatingBase {
  id: string;
  kind: string;
  current_version: number;
  version: number;
  confirmation_status: string;
  label: string;
  city: string;
  state?: string;
  district?: string;
  locality?: string;
  pin_code?: string;
  address_line?: string;
  building?: string;
  gate?: string;
  landmark?: string;
  instructions?: string;
  latitude?: number;
  longitude?: number;
}
const schema = z.object({
  label: z.string().trim().min(2).max(180),
  city: z.string().trim().min(2).max(100),
  state: z.string().trim().max(100),
  district: z.string().trim().max(100),
  locality: z.string().trim().max(120),
  pinCode: z
    .string()
    .trim()
    .refine(
      (v) => !v || /^\d{6}$/.test(v),
      'Use a six-digit PIN or leave it empty',
    ),
  addressLine: z.string().trim().min(5).max(500),
  building: z.string().trim().max(120),
  gate: z.string().trim().max(120),
  landmark: z.string().trim().max(180),
  instructions: z.string().trim().max(500),
  latitude: z
    .string()
    .trim()
    .refine(
      (v) =>
        v !== '' &&
        Number.isFinite(Number(v)) &&
        Number(v) >= 5 &&
        Number(v) <= 39,
      'Use latitude 5–39',
    ),
  longitude: z
    .string()
    .trim()
    .refine(
      (v) =>
        v !== '' &&
        Number.isFinite(Number(v)) &&
        Number(v) >= 67 &&
        Number(v) <= 99,
      'Use longitude 67–99',
    ),
});
type Values = z.infer<typeof schema>;
const textFields = [
  ['label', 'Base / gate name'],
  ['city', 'City'],
  ['state', 'State'],
  ['district', 'District'],
  ['locality', 'Locality'],
  ['pinCode', 'PIN (optional)'],
  ['addressLine', 'Exact operating gate address'],
  ['building', 'Building'],
  ['gate', 'Gate'],
  ['landmark', 'Landmark'],
  ['instructions', 'Access instructions'],
] as const;
export function OperatingBaseEditor({
  businessId,
  base,
  onSaved,
  onCancel,
}: {
  businessId: string;
  base?: OperatingBase;
  onSaved: () => Promise<unknown>;
  onCancel: () => void;
}) {
  const {
    register,
    handleSubmit,
    control,
    setValue,
    formState: { errors },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: {
      label: base?.label ?? '',
      city: base?.city ?? '',
      state: base?.state ?? '',
      district: base?.district ?? '',
      locality: base?.locality ?? '',
      pinCode: base?.pin_code ?? '',
      addressLine: base?.address_line ?? '',
      building: base?.building ?? '',
      gate: base?.gate ?? '',
      landmark: base?.landmark ?? '',
      instructions: base?.instructions ?? '',
      latitude: base?.latitude == null ? '' : String(base.latitude),
      longitude: base?.longitude == null ? '' : String(base.longitude),
    },
  });
  const [latitude, longitude, city, addressLine] = useWatch({
    control,
    name: ['latitude', 'longitude', 'city', 'addressLine'],
  });
  const [confirmed, setConfirmed] = useState(false),
    [suggestions, setSuggestions] = useState<
      { label: string; latitude: number; longitude: number }[]
    >([]);
  const pending = useRef<{
    fingerprint: string;
    id: string;
    version: number;
    confirmKey: string;
  } | null>(null);
  const createKey = useRef<{ fingerprint: string; key: string } | null>(null);
  const save = useMutation({
    mutationFn: async (v: Values) => {
      if (!confirmed)
        throw new Error('Confirm the exact operational pin before saving.');
      const fields = {
        ...Object.fromEntries(
          Object.entries(v).filter(
            ([key, value]) =>
              key !== 'latitude' && key !== 'longitude' && value !== '',
          ),
        ),
        latitude: Number(Number(v.latitude).toFixed(6)),
        longitude: Number(Number(v.longitude).toFixed(6)),
      };
      const fingerprint = JSON.stringify(fields);
      if (pending.current?.fingerprint !== fingerprint) {
        if (createKey.current?.fingerprint !== fingerprint)
          createKey.current = {
            fingerprint,
            key: generateIdempotencyKey('base-create'),
          };
        const draft = base
          ? await httpClient.patch<{ location_id: string; version: number }>(
              `/api/v1/businesses/${businessId}/locations/${base.id}`,
              { ...fields, expectedVersion: base.current_version },
            )
          : await httpClient.post<{
              id: string;
              location: { version: number };
            }>(
              `/api/v1/businesses/${businessId}/locations`,
              { ...fields, kind: 'OPERATING_BASE' },
              { idempotencyKey: createKey.current.key },
            );
        const id = 'id' in draft ? draft.id : base!.id,
          version =
            'location' in draft ? draft.location.version : draft.version;
        pending.current = {
          fingerprint,
          id,
          version,
          confirmKey: generateIdempotencyKey('base-confirm'),
        };
      }
      const attempt = pending.current!;
      return httpClient.post(
        `/api/v1/businesses/${businessId}/locations/${attempt.id}/confirm`,
        { expectedVersion: attempt.version, pinConfirmed: true },
        { idempotencyKey: attempt.confirmKey },
      );
    },
    onSuccess: async () => {
      pending.current = null;
      await onSaved();
      onCancel();
    },
    onError: () => {
      void onSaved();
    },
  });
  const search = useMutation({
    mutationFn: () =>
      httpClient.get<{ label: string; latitude: number; longitude: number }[]>(
        '/api/v1/reference/geocode',
        { params: { q: `${addressLine}, ${city}`.slice(0, 160) } },
      ),
    onSuccess: setSuggestions,
  });
  const reverse = useMutation({
    mutationFn: () =>
      httpClient.get<{ suggestions?: { label: string }[]; status: string }>(
        '/api/v1/reference/reverse-geocode',
        { params: { latitude: latitude, longitude: longitude } },
      ),
  });
  const busy = save.isPending;
  return (
    <form
      className="space-y-3 rounded-lg border p-4"
      onSubmit={handleSubmit((v) => save.mutate(v))}
      onChange={() => setConfirmed(false)}
    >
      <h2 className="font-semibold">
        {base ? 'Revise' : 'Create'} an operational base
      </h2>
      <p>
        This is an operational gate, separate from legal/profile/billing
        addresses. Editing it does not move booked consignments or existing
        corridor snapshots.
      </p>
      <div className="grid gap-3 sm:grid-cols-2">
        {textFields.map(([key, label]) => (
          <label key={key}>
            {label}
            <input
              className="block w-full rounded border p-2"
              {...register(key)}
              disabled={busy}
            />
            {errors[key] && <span role="alert">{errors[key]?.message}</span>}
          </label>
        ))}
      </div>
      <Button
        type="button"
        variant="outline"
        disabled={
          busy || search.isPending || city.length < 2 || addressLine.length < 4
        }
        onClick={() => search.mutate()}
      >
        Search place suggestions
      </Button>
      {search.isSuccess && suggestions.length === 0 && (
        <p>
          No suggestion available. Enter the exact gate pin manually; a city
          centre or PIN centroid will not be substituted.
        </p>
      )}
      {suggestions.map((s, i) => (
        <div key={`${i}:${s.label}`}>
          <Button
            type="button"
            variant="outline"
            onClick={() => {
              setValue('latitude', s.latitude.toFixed(6));
              setValue('longitude', s.longitude.toFixed(6));
              setConfirmed(false);
            }}
          >
            {s.label}
          </Button>
          <span className="text-xs">
            {' '}
            Suggestion only — review the actual gate.
          </span>
        </div>
      ))}
      <div className="grid gap-3 sm:grid-cols-2">
        <label>
          Gate latitude
          <input
            className="block w-full rounded border p-2"
            {...register('latitude')}
            disabled={busy}
          />
          {errors.latitude && (
            <span role="alert">{errors.latitude.message}</span>
          )}
        </label>
        <label>
          Gate longitude
          <input
            className="block w-full rounded border p-2"
            {...register('longitude')}
            disabled={busy}
          />
          {errors.longitude && (
            <span role="alert">{errors.longitude.message}</span>
          )}
        </label>
      </div>
      <Button
        type="button"
        variant="outline"
        disabled={
          busy ||
          reverse.isPending ||
          !schema.shape.latitude.safeParse(latitude).success ||
          !schema.shape.longitude.safeParse(longitude).success
        }
        onClick={() => reverse.mutate()}
      >
        Check nearby address labels
      </Button>
      {reverse.data && (
        <p>
          Nearby label status: {reverse.data.status}.{' '}
          {reverse.data.suggestions?.map((s) => s.label).join('; ')} Labels do
          not verify your gate or change the entered address.
        </p>
      )}
      <label className="flex gap-2">
        <input
          type="checkbox"
          checked={confirmed}
          onChange={(e) => {
            e.stopPropagation();
            setConfirmed(e.target.checked);
          }}
          disabled={busy}
        />
        I checked the exact operating gate and confirm this pin. This is user
        confirmation, not official or truck-access verification.
      </label>
      {[save.error, search.error, reverse.error].filter(Boolean).map((e, i) => (
        <p role="alert" key={i}>
          {e instanceof Error
            ? e.message
            : 'Location operation unavailable. Retry after checking the current version.'}
        </p>
      ))}
      <p className="text-xs">
        Search labels: Geoapify / ORS Pelias, © OpenStreetMap contributors. A
        failed confirmation leaves a visible unconfirmed draft; retry reuses
        this attempt. For a stale edit, reload and review the current gate.
      </p>
      <div className="flex gap-2">
        <Button disabled={!confirmed || busy}>
          {busy
            ? 'Saving and confirming…'
            : 'Save and confirm operational base'}
        </Button>
        <Button
          type="button"
          variant="outline"
          disabled={busy}
          onClick={onCancel}
        >
          Cancel editor
        </Button>
      </div>
    </form>
  );
}
