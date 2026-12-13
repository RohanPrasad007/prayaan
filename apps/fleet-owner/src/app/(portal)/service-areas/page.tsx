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
    <div className="mx-auto max-w-5xl space-y-5 p-6">
      <h1 className="text-2xl font-bold">
        Operating bases and service corridors
      </h1>
      <p>
        Configure the selected Fleet business’s real operating gates and
        directed coverage. Postal/legal profile details do not establish a
        dispatch gate. A corridor’s radius is straight-line endpoint coverage,
        not road distance or guaranteed truck access.
      </p>
      {!enabled && <p>Sign in and select a Fleet business.</p>}
      {enabled && !canEdit && (
        <p>Read-only until active owner membership is confirmed.</p>
      )}
      <Button variant="outline" onClick={() => void refresh()}>
        Reload current versions
      </Button>
      {[
        me.error,
        bases.error,
        corridors.error,
        save.error,
        deletion.error,
        road.error,
      ]
        .filter(Boolean)
        .map((e, i) => (
          <p key={i} role="alert">
            {e instanceof Error ? e.message : 'Could not update service areas.'}{' '}
            Last confirmed data may remain visible.
          </p>
        ))}
      <section className="space-y-3">
        <h2 className="font-semibold">Canonical operating bases</h2>
        {canEdit && (
          <Button onClick={() => setEditingBase(null)}>
            Add operating base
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
            <article key={b.id} className="rounded-lg border p-3">
              <h3 className="font-semibold">
                {b.label} · version {b.current_version}
              </h3>
              <p>
                {b.address_line}, {b.city}
                {b.pin_code ? ` · PIN ${b.pin_code}` : ''}
              </p>
              <p>
                {b.confirmation_status} · pin {b.latitude ?? 'missing'},{' '}
                {b.longitude ?? 'missing'} · gate ID {b.id}
              </p>
              {canEdit && (
                <Button variant="outline" onClick={() => setEditingBase(b)}>
                  Review / revise base
                </Button>
              )}
            </article>
          ))}
      </section>
      {canEdit && (
        <form
          className="space-y-3 rounded-lg border p-4"
          onSubmit={handleSubmit(() => save.mutate())}
        >
          <h2 className="font-semibold">
            {edit ? 'Update / upgrade' : 'Add'} a directed service corridor
          </h2>
          {(['origin', 'destination'] as const).map((side) => (
            <label key={side} className="block">
              {side === 'origin' ? 'Origin' : 'Destination'} operating base
              <select
                {...register(side)}
                className="block w-full rounded border p-2"
                required
                value={side === 'origin' ? origin : destination}
                onChange={(e) => {
                  (side === 'origin' ? setOrigin : setDestination)(
                    e.target.value,
                  );
                  setReviewed(false);
                }}
              >
                <option value="">Choose a confirmed gate</option>
                {confirmed.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.label} · {b.city} · {b.address_line} · version{' '}
                    {b.current_version} · {b.id.slice(0, 8)}
                  </option>
                ))}
              </select>
            </label>
          ))}
          <label className="block">
            Straight-line endpoint coverage radius (km)
            <input
              className="block rounded border p-2"
              type="number"
              {...register('radius')}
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
            I reviewed the exact gates, direction and straight-line coverage.
            Road distance is calculated separately.
          </label>
          <Button
            disabled={
              save.isPending ||
              !reviewed ||
              !origin ||
              !destination ||
              origin === destination
            }
          >
            Save corridor
          </Button>
          {Object.values(errors).map((error, index) => (
            <p role="alert" key={index}>
              {error?.message}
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
              Cancel corridor edit
            </Button>
          )}
        </form>
      )}
      <section className="space-y-3">
        <h2 className="font-semibold">Saved coverage (up to 200 corridors)</h2>
        {corridors.data?.length === 0 && (
          <p>
            No service corridors configured. {BRAND_CONFIG.name} will not
            register broad placeholder coverage automatically.
          </p>
        )}
        {corridors.data?.map((c) => (
          <article key={c.id} className="space-y-2 rounded-lg border p-4">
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
              Corridor version {c.version} · {(c.radius_m / 1000).toFixed(0)} km
              straight-line endpoint radius ·{' '}
              {c.origin_location
                ? 'Confirmed saved gate snapshots'
                : 'Legacy coverage; no confirmed gate identity'}
            </p>
            <p>
              Gate versions {c.origin_location_version ?? 'legacy'} →{' '}
              {c.destination_location_version ?? 'legacy'}.{' '}
              {(c.origin_current_version !== c.origin_location_version ||
                c.destination_current_version !==
                  c.destination_location_version) &&
                'A saved base has changed. Review and explicitly update this corridor; its snapshot has not moved.'}
            </p>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                disabled={!c.origin_location}
                onClick={() => setRoadId(c.id)}
              >
                Load directed road geometry
              </Button>
              {canEdit && (
                <>
                  <Button variant="outline" onClick={() => editCorridor(c)}>
                    Review / edit corridor
                  </Button>
                  <Button variant="destructive" onClick={() => setRemove(c)}>
                    Remove corridor
                  </Button>
                </>
              )}
            </div>
          </article>
        ))}
      </section>
      <AlertDialog
        open={Boolean(remove && canEdit)}
        onOpenChange={(open) => {
          if (!open && !deletion.isPending) setRemove(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Confirm corridor removal</AlertDialogTitle>
            <AlertDialogDescription>
              Remove only corridor {remove?.origin_city} →{' '}
              {remove?.destination_city}, version {remove?.version}? Existing
              bookings, completed trips and documents remain unchanged.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deletion.isPending}>
              Keep corridor
            </AlertDialogCancel>
            <AlertDialogAction
              disabled={deletion.isPending}
              onClick={(e) => {
                e.preventDefault();
                deletion.mutate();
              }}
            >
              Confirm corridor removal
            </AlertDialogAction>
          </AlertDialogFooter>
          {deletion.error && <p role="alert">{deletion.error.message}</p>}
        </AlertDialogContent>
      </AlertDialog>

      {selected && (
        <section>
          <h2 className="font-semibold">
            Directed road preview · corridor version {selected.version}
          </h2>
          {road.isFetching && <p>Calculating directed road data…</p>}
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
                Road data unavailable: {String(road.data.reason)}. No radius,
                city-centre distance, price or line is substituted.
              </p>
            )
          )}
          <Button variant="outline" onClick={() => void road.refetch()}>
            Retry road calculation
          </Button>
        </section>
      )}
    </div>
  );
}
