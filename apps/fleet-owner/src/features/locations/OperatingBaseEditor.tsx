'use client';
import { useRef, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation } from '@tanstack/react-query';
import { Button } from '@vt/ui/components/button';
import { httpClient, generateIdempotencyKey } from '@/api/client/httpClient';
import {
  useWorkflowError,
  useWorkflowMessages,
  useWorkflowPresentation,
} from '@/i18n/workflow-messages';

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
  const workflowText = useWorkflowPresentation();

  const workflowError = useWorkflowError();

  const vt = useWorkflowMessages();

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
    [searchResult, setSearchResult] = useState<{
      query: string;
      items: { label: string; latitude: number; longitude: number }[];
    } | null>(null);
  const searchQuery = `${addressLine}, ${city}`.slice(0, 160);
  const suggestions =
    searchResult?.query === searchQuery ? searchResult.items : [];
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
    mutationFn: async (query: string) => {
      const value = await httpClient.get<unknown>('/api/v1/reference/geocode', {
        params: { q: query },
      });
      if (
        !Array.isArray(value) ||
        !value.every(
          (item) =>
            item &&
            typeof item.label === 'string' &&
            typeof item.latitude === 'number' &&
            typeof item.longitude === 'number' &&
            schema.shape.latitude.safeParse(String(item.latitude)).success &&
            schema.shape.longitude.safeParse(String(item.longitude)).success,
        )
      ) {
        throw new Error(vt('operatingSearchInvalid'));
      }
      return value as { label: string; latitude: number; longitude: number }[];
    },
    onSuccess: (items, query) => setSearchResult({ query, items }),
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
      aria-label={vt('operatingBaseEditor')}
      aria-busy={busy}
      className="space-y-4 rounded-card border border-line bg-sand-elevated p-4 sm:p-5 [&_button]:min-h-11"
      onSubmit={handleSubmit((v) => save.mutate(v))}
      onChange={() => setConfirmed(false)}
    >
      <h2 className="font-semibold">
        {base ? vt('mf1323f09f63c') : vt('m4759498ac2a7')} {vt('md46e66d4a0c7')}
      </h2>
      <p>{vt('m95ae5bd8ba72')}</p>
      <div className="grid gap-3 sm:grid-cols-2">
        {textFields
          .filter(([key]) => ['label', 'city', 'addressLine'].includes(key))
          .map(([key, label]) => (
            <label key={key}>
              {workflowText(label)}
              <input
                className="block min-h-11 w-full rounded border border-line bg-white p-2"
                {...register(key)}
                aria-invalid={Boolean(errors[key])}
                disabled={busy}
              />
              {errors[key] && (
                <span role="alert">{workflowError(errors[key]?.message)}</span>
              )}
            </label>
          ))}
      </div>
      <Button
        type="button"
        variant="outline"
        disabled={
          busy || search.isPending || city.length < 2 || addressLine.length < 4
        }
        onClick={() => {
          setSearchResult(null);
          search.mutate(searchQuery);
        }}
      >
        {vt('m9746e97c0ee9')}
      </Button>
      {search.isPending && <p role="status">{vt('operatingSearching')}</p>}
      {search.isSuccess &&
        searchResult?.query === searchQuery &&
        suggestions.length === 0 && <p>{vt('mb958eaf8be83')}</p>}
      {suggestions.length > 0 && (
        <p className="text-sm font-semibold">
          {vt('operatingSelectSuggestion')}
        </p>
      )}
      {suggestions.map((s, i) => (
        <div key={`${i}:${s.label}`}>
          <Button
            type="button"
            variant="outline"
            className="h-auto min-h-11 w-full justify-start text-left whitespace-normal"
            disabled={busy}
            onClick={() => {
              setValue('latitude', s.latitude.toFixed(6));
              setValue('longitude', s.longitude.toFixed(6));
              setConfirmed(false);
            }}
          >
            {s.label}
          </Button>
          <span className="text-xs"> {vt('m207bbe97d96b')}</span>
        </div>
      ))}
      <details
        open={Boolean(errors.latitude || errors.longitude)}
        className="rounded border border-line bg-white p-4"
      >
        <summary className="min-h-11 cursor-pointer font-semibold">
          {vt('operatingManualPin')}
        </summary>
        <div className="space-y-3 pt-3">
          <div className="grid gap-3 sm:grid-cols-2">
            <label>
              {vt('m388bf986387b')}
              <input
                className="block min-h-11 w-full rounded border border-line bg-white p-2"
                {...register('latitude')}
                aria-invalid={Boolean(errors.latitude)}
                disabled={busy}
              />
              {errors.latitude && (
                <span role="alert">
                  {workflowError(errors.latitude.message)}
                </span>
              )}
            </label>
            <label>
              {vt('mcc152805a334')}
              <input
                className="block min-h-11 w-full rounded border border-line bg-white p-2"
                {...register('longitude')}
                aria-invalid={Boolean(errors.longitude)}
                disabled={busy}
              />
              {errors.longitude && (
                <span role="alert">
                  {workflowError(errors.longitude.message)}
                </span>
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
            {vt('mdce06278334d')}
          </Button>
          {reverse.data && (
            <p>
              {vt('m60c23d23eb4c')} {reverse.data.status}.{' '}
              {reverse.data.suggestions?.map((s) => s.label).join('; ')}{' '}
              {vt('meda40e4898ea')}
            </p>
          )}
        </div>
      </details>
      <details
        open={textFields.some(
          ([key]) =>
            !['label', 'city', 'addressLine'].includes(key) &&
            Boolean(errors[key]),
        )}
        className="rounded border border-line bg-white p-4"
      >
        <summary className="min-h-11 cursor-pointer font-semibold">
          {vt('operatingOptionalDetails')}
        </summary>
        <div className="grid gap-3 pt-3 sm:grid-cols-2">
          {textFields
            .filter(([key]) => !['label', 'city', 'addressLine'].includes(key))
            .map(([key, label]) => (
              <label key={key}>
                {workflowText(label)}
                <input
                  className="block min-h-11 w-full rounded border border-line p-2"
                  {...register(key)}
                  aria-invalid={Boolean(errors[key])}
                  disabled={busy}
                />
                {errors[key] && (
                  <span role="alert">
                    {workflowError(errors[key]?.message)}
                  </span>
                )}
              </label>
            ))}
        </div>
      </details>
      <div className="rounded border border-sage/30 bg-green-50 p-4 text-sm">
        <h3 className="mb-2 font-semibold">{vt('operatingConfirmStep')}</h3>
        <p className="break-words">
          {addressLine || vt('operatingAddressMissing')}
          {city ? `, ${city}` : ''}
        </p>
        <p className="mt-1">
          {vt('operatingSelectedPin', {
            v0: latitude || '—',
            v1: longitude || '—',
          })}
        </p>
      </div>
      <label className="flex min-h-11 items-start gap-2">
        <input
          type="checkbox"
          checked={confirmed}
          onChange={(e) => {
            e.stopPropagation();
            setConfirmed(e.target.checked);
          }}
          disabled={busy}
        />
        {vt('m4dfa7ec3c5eb')}
      </label>
      {[save.error, search.error, reverse.error].filter(Boolean).map((e, i) => (
        <p role="alert" key={i}>
          {e instanceof Error ? e.message : vt('m3111ad1f32b2')}
        </p>
      ))}
      <details className="text-sm text-ink-muted">
        <summary className="min-h-11 cursor-pointer">
          {vt('operatingSearchAudit')}
        </summary>
        <p>{vt('m99f451651aaf')}</p>
      </details>
      <div className="flex min-h-11 items-start gap-2">
        <Button disabled={!confirmed || busy}>
          {busy ? vt('m4bdf944154da') : vt('mdbd1c0b2d8e7')}
        </Button>
        <Button
          type="button"
          variant="outline"
          disabled={busy}
          onClick={onCancel}
        >
          {vt('ma11cb4e4ce6b')}
        </Button>
      </div>
    </form>
  );
}
