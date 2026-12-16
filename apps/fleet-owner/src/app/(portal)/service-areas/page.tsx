'use client';
import { BRAND_CONFIG } from '@/config/brand';
import { useEffect, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Button } from '@vt/ui/components/button';
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
  AlertDialogAction,
} from '@vt/ui/components/alert-dialog';
import { addressLabel } from '@vt/ui/components/address-change-review';
import { httpClient } from '@/api/client/httpClient';
import { apiOwnerRepository } from '@/api/repositories/apiOwner.repository';
import { useAuth } from '@/context/AuthContext';
import {
  OperatingBaseEditor,
  type OperatingBase,
} from '@/features/locations/OperatingBaseEditor';
import { RoadGeometry } from '@/features/locations/RoadGeometry';
import { roadSegments } from '@/features/locations/road-provenance';
import { endpointStops } from '@/features/locations/road-map-model';
import {
  useWorkflowError,
  useWorkflowMessages,
} from '@/i18n/workflow-messages';

const corridorFormSchema = z
  .object({
    origin: z.uuid('Choose a confirmed origin base.'),
    destination: z.uuid('Choose a confirmed destination base.'),
    radius: z
      .string()
      .regex(/^\d+$/, 'Enter a whole kilometre radius.')
      .refine(
        (v) => Number(v) >= 1 && Number(v) <= 200,
        'Use a radius from 1 to 200 km.',
      ),
    reviewed: z
      .boolean()
      .refine(Boolean, 'Review the exact gates and coverage direction.'),
  })
  .refine((v) => v.origin !== v.destination, {
    message: 'Choose distinct operating gates.',
    path: ['destination'],
  });
type CorridorValues = z.infer<typeof corridorFormSchema>;
interface Corridor {
  id: string;
  version: number;
  origin_city: string;
  destination_city: string;
  radius_m: number;
  origin_location_id: string | null;
  destination_location_id: string | null;
  origin_location_version: number | null;
  destination_location_version: number | null;
  origin_current_version: number | null;
  destination_current_version: number | null;
  origin_location: Record<string, unknown> | null;
  destination_location: Record<string, unknown> | null;
}
export default function ServiceAreas() {
  const { session } = useAuth();
  const businessId = apiOwnerRepository.getActiveBusinessId() ?? '',
    userId = session?.user?.userId ?? session?.userId ?? '';
  return (
    <Workspace
      key={`${userId}:${businessId}`}
      businessId={businessId}
      userId={userId}
    />
  );
}
function Workspace({
  businessId,
  userId,
}: {
  businessId: string;
  userId: string;
}) {
  const workflowError = useWorkflowError();

  const vt = useWorkflowMessages();

  const client = useQueryClient(),
    key = ['fleet', 'service-areas', userId, businessId];
  const [editingBase, setEditingBase] = useState<
      OperatingBase | null | undefined
    >(undefined),
    [edit, setEdit] = useState<Corridor | null>(null);
  const {
    control,
    register,
    setValue,
    handleSubmit,
    formState: { errors },
  } = useForm<CorridorValues>({
    resolver: zodResolver(corridorFormSchema),
    defaultValues: {
      origin: '',
      destination: '',
      radius: '50',
      reviewed: false,
    },
  });
  const [origin, destination, radius, reviewed] = useWatch({
    control,
    name: ['origin', 'destination', 'radius', 'reviewed'],
  });
  const setOrigin = (v: string) => setValue('origin', v, { shouldDirty: true });
  const setDestination = (v: string) =>
    setValue('destination', v, { shouldDirty: true });
  const setRadius = (v: string) => setValue('radius', v, { shouldDirty: true });
  const setReviewed = (v: boolean) =>
    setValue('reviewed', v, { shouldDirty: true });
  const [remove, setRemove] = useState<Corridor | null>(null),
    [roadId, setRoadId] = useState('');
  const enabled = Boolean(userId && businessId);
  const me = useQuery({
    queryKey: [...key, 'membership'],
    enabled,
    queryFn: () =>
      httpClient.get<{ businesses: { id: string; role: string }[] }>(
        '/api/v1/me',
      ),
  });
  const canEdit =
    !me.isError &&
    me.data?.businesses.find((b) => b.id === businessId)?.role === 'OWNER';
  const bases = useQuery({
    queryKey: [...key, 'locations'],
    enabled,
    queryFn: () =>
      httpClient.get<OperatingBase[]>(
        `/api/v1/businesses/${businessId}/locations`,
      ),
  });
  const corridors = useQuery({
    queryKey: [...key, 'corridors'],
    enabled,
    queryFn: () =>
      httpClient.get<Corridor[]>('/api/v1/fleet/corridors', {
        params: { businessId },
      }),
  });
  const refresh = () => client.invalidateQueries({ queryKey: key });
  const confirmed = (bases.data ?? []).filter(
    (b) =>
      b.kind === 'OPERATING_BASE' && b.confirmation_status === 'USER_CONFIRMED',
  );
  const selectedBaseVersions = `${confirmed.find((b) => b.id === origin)?.current_version}:${confirmed.find((b) => b.id === destination)?.current_version}`;
  useEffect(
    () => setValue('reviewed', false),
    [selectedBaseVersions, setValue],
  );
  const save = useMutation({
    mutationFn: () => {
      const a = confirmed.find((b) => b.id === origin),
        b = confirmed.find((b) => b.id === destination);
      if (!a || !b || a.id === b.id || !reviewed)
        throw new Error(
          'Review two distinct confirmed operating bases and the coverage radius.',
        );
      const payload = {
        fleetBusinessId: businessId,
        origin: { locationId: a.id, version: a.current_version },
        destination: { locationId: b.id, version: b.current_version },
        radiusM: Number(radius) * 1000,
      };
      return edit
        ? httpClient.patch(`/api/v1/fleet/corridors/${edit.id}`, {
            ...payload,
            expectedVersion: edit.version,
          })
        : httpClient.post('/api/v1/fleet/corridors', payload);
    },
    onSuccess: async () => {
      setEdit(null);
      setOrigin('');
      setDestination('');
      setReviewed(false);
      setRoadId('');
      await refresh();
    },
    onError: refresh,
  });
  const deletion = useMutation({
    mutationFn: () => {
      if (!remove) throw new Error('Select the corridor to remove');
      return httpClient.delete(`/api/v1/fleet/corridors/${remove.id}`, {
        params: { businessId, expectedVersion: remove.version },
      });
    },
    onSuccess: async () => {
      setRemove(null);
      setRoadId('');
      await refresh();
    },
    onError: refresh,
  });
  const selected = corridors.data?.find((c) => c.id === roadId);
  const road = useQuery({
    queryKey: [...key, 'road', roadId, selected?.version],
    enabled: enabled && Boolean(selected),
    queryFn: () =>
      httpClient.get<Record<string, unknown>>(
        `/api/v1/fleet/corridors/${roadId}/road-route`,
        { params: { businessId } },
      ),
  });
  const editCorridor = (c: Corridor) => {
    setEdit(c);
    setOrigin(c.origin_location_id ?? '');
    setDestination(c.destination_location_id ?? '');
    setRadius(String(c.radius_m / 1000));
    setReviewed(false);
  };
  return (
    <div className="mx-auto max-w-6xl space-y-6 [&_button]:min-h-11">
      <header className="space-y-2">
        <h1 className="font-archivo text-3xl font-bold tracking-tight text-ink">
          {vt('m23d6a9ec2f91')}
        </h1>
        <p className="max-w-3xl text-sm leading-relaxed text-ink-muted">
          {vt('operatingIntro')}
        </p>
      </header>
      <nav
        aria-label={vt('operatingNavigation')}
        className="grid gap-3 sm:grid-cols-2"
      >
        <a
          href="#operating-bases"
          className="flex min-h-11 items-center rounded-card border border-line bg-white p-4 font-semibold text-sage underline"
        >
          {vt('operatingBasesStep')}
        </a>
        <a
          href="#coverage-corridors"
          className="flex min-h-11 items-center rounded-card border border-line bg-white p-4 font-semibold text-sage underline"
        >
          {vt('operatingCorridorsStep')}
        </a>
      </nav>
      <details className="rounded-card border border-line bg-white px-5 py-3">
        <summary className="min-h-11 cursor-pointer font-semibold">
          {vt('operatingCoverageHelp')}
        </summary>
        <p className="pb-3 text-sm leading-relaxed">{vt('mea37f10faf92')}</p>
      </details>
      {!enabled && <p>{vt('m56b64e66c596')}</p>}
      {enabled && !canEdit && <p>{vt('ma8180e417537')}</p>}
      <Button
        variant="outline"
        className="min-h-11"
        disabled={
          !enabled || me.isFetching || bases.isFetching || corridors.isFetching
        }
        onClick={() => void refresh()}
      >
        {vt('m45f66ea5ccbc')}
      </Button>
      {[me.error, bases.error, corridors.error, save.error, deletion.error]
        .filter(Boolean)
        .map((e, i) => (
          <p key={i} role="alert">
            {workflowError(e)} {vt('m7be929c33b99')}
          </p>
        ))}
      <section
        id="operating-bases"
        aria-labelledby="operating-bases-title"
        className="scroll-mt-6 space-y-4 rounded-card border border-line bg-white p-5 sm:p-6"
      >
        <h2
          id="operating-bases-title"
          className="font-archivo text-xl font-bold"
        >
          {vt('operatingBasesStep')}
        </h2>
        <p className="text-sm text-ink-muted">{vt('operatingBasesHelp')}</p>
        {enabled && bases.isFetching && (
          <p role="status">{vt('operatingBasesLoading')}</p>
        )}
        {enabled &&
          bases.isSuccess &&
          !bases.isFetching &&
          !bases.data?.some((base) => base.kind === 'OPERATING_BASE') && (
            <p className="rounded border border-dashed border-line p-4 text-sm">
              {vt('operatingBasesEmpty')}
            </p>
          )}
        {canEdit && (
          <Button onClick={() => setEditingBase(null)}>
            {vt('m11b3b2b6dd2a')}
          </Button>
        )}
        {editingBase !== undefined && canEdit && (
          <OperatingBaseEditor
            key={`${businessId}:${editingBase?.id ?? 'new'}`}
            businessId={businessId}
            base={editingBase ?? undefined}
            onSaved={refresh}
            onCancel={() => setEditingBase(undefined)}
          />
        )}
        {(bases.data ?? [])
          .filter((b) => b.kind === 'OPERATING_BASE')
          .map((b) => (
            <article
              key={b.id}
              className="space-y-2 rounded-card border border-line bg-sand-elevated p-4"
            >
              <h3 className="font-semibold">
                {b.label} {vt('m01ed56b70902')} {b.current_version}
              </h3>
              <p>
                {b.address_line}, {b.city}
                {b.pin_code ? vt('me949109754fa', { v0: b.pin_code }) : ''}
              </p>
              <p className="my-2 inline-flex rounded border border-line bg-sand-canvas px-2 py-1 text-sm font-semibold">
                {b.confirmation_status === 'USER_CONFIRMED'
                  ? vt('operatingConfirmed')
                  : vt('operatingUnconfirmed')}
              </p>
              <details className="text-sm text-ink-muted">
                <summary className="min-h-11 cursor-pointer">
                  {vt('operatingGateAudit')}
                </summary>
                <p className="break-all">
                  {vt('m7ccadf3f4590')} {b.latitude ?? vt('mffa63583dfa6')},{' '}
                  {b.longitude ?? vt('mffa63583dfa6')} {vt('m789d90d3f836')}{' '}
                  {b.id}
                </p>
              </details>
              {canEdit && (
                <Button variant="outline" onClick={() => setEditingBase(b)}>
                  {vt('m11a853267633')}
                </Button>
              )}
            </article>
          ))}
      </section>
      <section
        id="coverage-corridors"
        aria-labelledby="coverage-corridors-title"
        className="scroll-mt-6 space-y-4 rounded-card border border-line bg-white p-5 sm:p-6"
      >
        <h2
          id="coverage-corridors-title"
          className="font-archivo text-xl font-bold"
        >
          {vt('operatingCorridorsStep')}
        </h2>
        <p className="rounded border border-sage/30 bg-green-50 p-4 text-sm">
          {vt('operatingDirectionLegend')}
        </p>
        {enabled && corridors.isFetching && (
          <p role="status">{vt('operatingCorridorsLoading')}</p>
        )}
        {canEdit && (
          <details
            open={Boolean(edit)}
            className="rounded-card border border-line p-4"
          >
            <summary className="min-h-11 cursor-pointer font-semibold">
              {edit ? vt('me67d718415a2') : vt('operatingAddCorridor')}
            </summary>
            <form
              className="space-y-3 rounded-lg border p-4"
              onSubmit={handleSubmit(() => save.mutate())}
            >
              <h2 className="font-semibold">
                {edit ? vt('mc6ca37be661d') : vt('m9fd728c66c9a')}{' '}
                {vt('mdb85d285524c')}
              </h2>
              {(['origin', 'destination'] as const).map((side) => (
                <label key={side} className="block">
                  {side === 'origin'
                    ? vt('md3e1c5f8a6e2')
                    : vt('m293d404a500f')}{' '}
                  {vt('ma25f4b673168')}
                  <select
                    {...register(side)}
                    aria-invalid={Boolean(errors[side])}
                    className="block min-h-11 w-full rounded border border-line p-2"
                    required
                    value={side === 'origin' ? origin : destination}
                    onChange={(e) => {
                      (side === 'origin' ? setOrigin : setDestination)(
                        e.target.value,
                      );
                      setReviewed(false);
                    }}
                  >
                    <option value="">{vt('mb03e6a3e759e')}</option>
                    {confirmed.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.label} · {b.city} · {b.address_line}{' '}
                        {vt('m01ed56b70902')} {b.current_version} ·{' '}
                        {b.id.slice(0, 8)}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
              <label className="block">
                {vt('med0ab08d37d1')}
                <input
                  className="block min-h-11 w-full rounded border border-line p-2 sm:max-w-xs"
                  type="number"
                  {...register('radius')}
                  aria-invalid={Boolean(errors.radius)}
                  required
                  min="1"
                  max="200"
                  step="1"
                  value={radius}
                  onChange={(e) => {
                    setRadius(e.target.value);
                    setReviewed(false);
                  }}
                />
              </label>
              <label className="flex gap-2">
                <input
                  type="checkbox"
                  {...register('reviewed')}
                  checked={reviewed}
                  onChange={(e) => setReviewed(e.target.checked)}
                />
                {vt('m57a433c0ea90')}
              </label>
              {origin && destination && origin === destination && (
                <p role="alert">{vt('m8cb0de877751')}</p>
              )}
              <Button
                disabled={
                  save.isPending ||
                  !reviewed ||
                  !origin ||
                  !destination ||
                  origin === destination
                }
              >
                {vt('m3af460a2a77c')}
              </Button>
              {Object.values(errors).map((error, index) => (
                <p role="alert" key={index}>
                  {workflowError(error)}
                </p>
              ))}
              {edit && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setEdit(null);
                    setReviewed(false);
                    setOrigin('');
                    setDestination('');
                  }}
                >
                  {vt('m1c453be82d25')}
                </Button>
              )}
            </form>
          </details>
        )}
        <div className="space-y-3">
          <h2 className="font-semibold">{vt('m1feac2936391')}</h2>
          {enabled &&
            corridors.isSuccess &&
            !corridors.isFetching &&
            corridors.data?.length === 0 && (
              <p>
                {vt('m5678b1f944e8')} {BRAND_CONFIG.name} {vt('mbe97258264e4')}
              </p>
            )}
          {corridors.data?.map((c) => (
            <article
              key={c.id}
              className="space-y-3 rounded-card border border-line bg-sand-elevated p-4"
            >
              <h3 className="font-semibold">
                {c.origin_location
                  ? addressLabel(c.origin_location)
                  : c.origin_city}{' '}
                →{' '}
                {c.destination_location
                  ? addressLabel(c.destination_location)
                  : c.destination_city}
              </h3>
              <p>
                {vt('m7489e8100261')} {c.version} ·{' '}
                {(c.radius_m / 1000).toFixed(0)} {vt('md0277867383d')}{' '}
                {c.origin_location && c.destination_location
                  ? vt('m64f5593cb14e')
                  : vt('m24817f998cb0')}
              </p>
              <details className="text-sm">
                <summary className="min-h-11 cursor-pointer text-ink-muted">
                  {vt('operatingGateVersions')}
                </summary>
                <p>
                  {vt('md38f54a3acae')}{' '}
                  {c.origin_location_version ?? vt('mc49fea7425fa')} →{' '}
                  {c.destination_location_version ?? vt('mc49fea7425fa')}.{' '}
                  {(c.origin_current_version !== c.origin_location_version ||
                    c.destination_current_version !==
                      c.destination_location_version) &&
                    vt('me785a798610b')}
                </p>
              </details>
              {(c.origin_current_version !== c.origin_location_version ||
                c.destination_current_version !==
                  c.destination_location_version) && (
                <p className="rounded border border-amber-300 bg-amber-50 p-3 text-sm">
                  {vt('me785a798610b')}
                </p>
              )}
              <div className="flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  disabled={!c.origin_location || !c.destination_location}
                  onClick={() => setRoadId(c.id)}
                >
                  {vt('ma7d9a3020e58')}
                </Button>
                {canEdit && (
                  <>
                    <Button variant="outline" onClick={() => editCorridor(c)}>
                      {vt('me67d718415a2')}
                    </Button>
                    <Button variant="destructive" onClick={() => setRemove(c)}>
                      {vt('mf6f9a9848fd3')}
                    </Button>
                  </>
                )}
              </div>
            </article>
          ))}
        </div>
      </section>
      <AlertDialog
        open={Boolean(remove && canEdit)}
        onOpenChange={(open) => {
          if (!open && !deletion.isPending) setRemove(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{vt('m181b92c67682')}</AlertDialogTitle>
            <AlertDialogDescription>
              {vt('mb8f08fd82cfa')} {remove?.origin_city} →{' '}
              {remove?.destination_city}
              {vt('mf0d93fc35335')} {remove?.version}
              {vt('m78266bf23c81')}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deletion.isPending}>
              {vt('m3cd26a7fee6b')}
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={deletion.isPending}
              onClick={(e) => {
                e.preventDefault();
                deletion.mutate();
              }}
            >
              {vt('m181b92c67682')}
            </AlertDialogAction>
          </AlertDialogFooter>
          {deletion.error && (
            <p role="alert">{workflowError(deletion.error)}</p>
          )}
        </AlertDialogContent>
      </AlertDialog>

      {selected && (
        <section
          aria-label={vt('operatingMapTitle')}
          className="space-y-4 rounded-card border border-line bg-white p-5 sm:p-6"
        >
          <h2 className="font-archivo text-xl font-bold">
            {vt('m98dd665acde8')} {selected.version}
          </h2>
          <p className="text-sm font-semibold">
            {selected.origin_city} → {selected.destination_city}
          </p>
          <p className="text-sm text-ink-muted">
            {vt('operatingDirectionLegend')}
          </p>
          {road.isFetching && <p role="status">{vt('m612a3db9d540')}</p>}
          {road.isError && (
            <div
              role="alert"
              className="rounded border border-amber-300 bg-amber-50 p-3 text-sm"
            >
              {workflowError(road.error)}
              {road.data && <p>{vt('operatingMapStale')}</p>}
            </div>
          )}
          {road.data?.status === 'AVAILABLE' ? (
            <RoadGeometry
              segments={roadSegments([
                {
                  ...road.data,
                  source: 'ROAD_PROVIDER',
                  routeVersion: selected.version,
                },
              ])}
              version={selected.version}
              stops={endpointStops(
                selected.origin_location,
                selected.destination_location,
              )}
            />
          ) : (
            road.data && (
              <p role="status">
                {vt('mac99d5a2c48f')}{' '}
                {typeof road.data.reason === 'string' ? road.data.reason : ''}
                {vt('m70dda4ae8b89')}
              </p>
            )
          )}
          <Button
            variant="outline"
            disabled={road.isFetching}
            onClick={() => void road.refetch()}
          >
            {vt('m535659ac5e26')}
          </Button>
        </section>
      )}
    </div>
  );
}
