'use client';
import { requiresMutationReconciliation } from '@vt/api-contract/mutation-outcome';
import { useQuery } from '@tanstack/react-query';
import { BRAND_CONFIG } from '@/config/brand';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  usePoolingDiscovery,
  type PoolingTrip as Trip,
  type PoolingRequest as Request,
} from './usePoolingDiscovery';
import { httpClient } from '@/api/client/httpClient';
import { ApiError } from '@/api/client/apiError';
import { validatePoolingPreview } from './poolingPreview';
import { formatFreightMinor } from '@/features/freight/money';
import { RoadGeometry } from '@/features/locations/RoadGeometry';
import { roadSegments } from '@/features/locations/road-provenance';
import { useSelectionMessages } from '@/i18n/selection';
import {
  useWorkflowError,
  useWorkflowLocale,
  useWorkflowMessages,
  useWorkflowPresentation,
} from '@/i18n/workflow-messages';

type Preview = {
  tripId: string;
  requestId: string;
  previewId: string;
  freightEstimateId: string;
  freightAmountMinor: string;
  tripFreightAmountMinor: string;
  tripVersion: number;
  cargoVersion: number;
  extraDistanceM: number;
  extraDurationSeconds: number;
  deliveryEstimates?: {
    consignmentId: string;
    estimatedDeliveryAt: string;
    destinationCity?: string;
    isExistingLoad?: boolean;
    conditionalOnReadiness?: boolean;
  }[];
  calculationPolicy?: { serviceMinutesPerStop: number; travelBufferBp: number };
  capacity: { remainingWeightKg: number; remainingVolumeM3: number };
  stops: {
    id?: string;
    kind: string;
    address: Record<string, unknown> & { city?: string; address?: string };
  }[];
  preservedStopCount?: number;
  remainingLegs?: Record<string, unknown>[];
  legs?: Record<string, unknown>[];
  notice: string;
  operation?: PoolOperation;
  readinessUncertain?: boolean;
};
type RouteEditor = {
  tripVersion: number;
  tripStatus: string;
  completedStopCount: number;
  currentStopLocked: boolean;
  pendingStops: {
    id: string;
    sequence: number;
    kind: string;
    label: string;
    cargoRefs: string[];
    splitDropId: string | null;
    locked: boolean;
  }[];
};
type RouteDraft = { tripId: string; source: string; ids: string[] };
type PoolOperation = 'ADD' | 'REPLAN' | 'REMOVE';
type ManagedCargo = {
  consignment_id: string;
  public_ref: string;
  request_id: string;
  unpicked: boolean;
};
type PoolingProps = {
  businessId: string;
  userId: string;
  initialRequestId?: string;
  initialTripId?: string;
  lockSelection?: boolean;
  suspended?: boolean;
  onAdded?: (tripId: string, assignmentId?: string) => void;
  onBusyChange?: (busy: boolean) => void;
};
export function ActivePooling(props: PoolingProps) {
  return (
    <PoolingForm
      key={`${props.userId}:${props.businessId}:${props.initialRequestId || ''}:${props.initialTripId || ''}:${!!props.lockSelection}`}
      {...props}
    />
  );
}
function PoolingForm({
  businessId,
  userId,
  initialRequestId = '',
  initialTripId = '',
  lockSelection = false,
  suspended = false,
  onAdded,
  onBusyChange,
}: PoolingProps) {
  const workflowError = useWorkflowError();

  const workflowLocale = useWorkflowLocale();

  const workflowText = useWorkflowPresentation();

  const vt = useWorkflowMessages();
  const { t } = useSelectionMessages();

  const [operation, setOperation] = useState<PoolOperation>('ADD');
  const [tripOffset, setTripOffset] = useState(0),
    [requestOffset, setRequestOffset] = useState(0);
  const [tripId, setTripId] = useState(initialTripId),
    [requestId, setRequestId] = useState(initialRequestId);
  const query = usePoolingDiscovery(businessId, userId, {
    ...(initialRequestId ? { requestId: initialRequestId } : {}),
    ...(initialTripId ? { tripId: initialTripId } : {}),
    ...(tripId ? { searchTripId: tripId } : {}),
    tripOffset,
    requestOffset,
  });

  const managed = useQuery({
    queryKey: ['fleet', 'pooling-trip-cargo', userId, businessId, tripId],
    queryFn: () =>
      httpClient.get<{ consignments: ManagedCargo[]; route?: RouteEditor }>(
        `/api/v1/fleet/pooling/trips/${tripId}`,
        { params: { businessId } },
      ),
    enabled: !!businessId && !!userId && !!tripId && operation !== 'ADD',
    refetchInterval: 15000,
  });
  const [routeDraft, setRouteDraft] = useState<RouteDraft | null>(null);
  const routeEditor = managed.data?.route;
  const routeSource = useMemo(() => JSON.stringify(routeEditor), [routeEditor]);
  const draft = routeDraft?.tripId === tripId ? routeDraft : null;
  const [previewRouteSource, setPreviewRouteSource] = useState<string | null>(
    null,
  );
  const routeStale =
    (!!draft && draft.source !== routeSource) ||
    (operation === 'REPLAN' &&
      previewRouteSource !== null &&
      previewRouteSource !== routeSource);
  const pendingStopIds =
    operation === 'REPLAN' && draft ? draft.ids : undefined;
  const moveStop = (index: number, delta: number) => {
    if (!routeEditor || busy || claimUncertain || routeStale) return;
    const ids = [
      ...(pendingStopIds ?? routeEditor.pendingStops.map((s) => s.id)),
    ];
    const target = index + delta;
    if (
      target < 0 ||
      target >= ids.length ||
      (routeEditor.currentStopLocked && (index === 0 || target === 0))
    )
      return;
    [ids[index], ids[target]] = [ids[target], ids[index]];
    setRouteDraft({ tripId, source: routeSource, ids });
    invalidate();
  };
  const [preview, setPreview] = useState<Preview | null>(null),
    [review, setReview] = useState(false),
    [note, setNote] = useState(''),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState(''),
    [claimUncertain, setClaimUncertain] = useState(false),
    [phase, setPhase] = useState<'idle' | 'checking' | 'assigning'>('idle');
  const alive = useRef(true),
    lock = useRef(false),
    attempt = useRef<{ body: string; key: string } | null>(null);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  const invalidate = () => {
    setPreview(null);
    setPreviewRouteSource(null);
    setReview(false);
    setMessage('');
    setNote('');
  };
  const run = useCallback(
    async (work: () => Promise<void>, claiming = false) => {
      if (lock.current) return;
      lock.current = true;
      setBusy(true);
      setPhase(claiming ? 'assigning' : 'checking');
      onBusyChange?.(true);
      setMessage('');
      let keepSelectionLocked = false;
      try {
        await work();
        if (claiming && alive.current) setClaimUncertain(false);
      } catch (e) {
        if (alive.current) {
          const reconcile =
            e instanceof ApiError && requiresMutationReconciliation(e);
          const uncertain =
            claiming &&
            e instanceof ApiError &&
            (e.isNetworkError ||
              e.status === 0 ||
              e.status >= 500 ||
              e.backendCode === 'REQUEST_IN_PROGRESS' ||
              reconcile);
          keepSelectionLocked = uncertain;
          setClaimUncertain(uncertain);
          setMessage(
            claiming && reconcile
              ? 'The booking outcome needs checking. Refresh Fleet assignments and the Driver route to confirm whether this load was added. Do not start a new booking until the original request is reconciled.'
              : uncertain
                ? 'Booking result is not confirmed. Keep these inputs and retry Assign this vehicle to check the same request safely, or refresh the trip before starting another booking.'
                : e instanceof Error
                  ? e.message
                  : 'Pooling request failed',
          );
          if (!uncertain) setPreview(null);
        }
      } finally {
        lock.current = false;
        if (alive.current) {
          setBusy(false);
          setPhase('idle');
          onBusyChange?.(keepSelectionLocked);
        }
      }
    },
    [onBusyChange],
  );
  const inputs = useCallback(
    () => ({
      fleetBusinessId: businessId,
      tripId,
      requestId,
      operation,
      ...(pendingStopIds ? { pendingStopIds } : {}),
    }),
    [businessId, tripId, requestId, operation, pendingStopIds],
  );
  const previewRoute = useCallback(
    () =>
      run(async () => {
        setPreview(null);
        setReview(false);
        const result = await httpClient.post<Preview>(
          '/api/v1/fleet/pooling/preview',
          inputs(),
          { timeoutMs: 60000 },
        );
        if (alive.current) {
          validatePoolingPreview(
            result,
            tripId,
            requestId,
            operation,
            pendingStopIds,
          );
          setPreview(result);
          setPreviewRouteSource(operation === 'REPLAN' ? routeSource : null);
          setReview(false);
        }
      }),
    [inputs, run, tripId, requestId, operation, pendingStopIds, routeSource],
  );
  const autoPreviewFor = useRef('');
  const searchPolicy = query.data?.pickupSearch;
  const selectedTrip = query.data?.trips.find((t) => t.id === tripId);
  const selectedProximity = query.data?.requests.find(
    (r) => r.id === requestId,
  )?.pickupProximity;
  const discoveryFacts = JSON.stringify([
    searchPolicy?.radiusM,
    searchPolicy?.metric,
    selectedTrip?.gpsCapturedAt,
    selectedTrip?.gpsAccuracyM,
    selectedTrip?.gpsReady,
    selectedTrip?.accepting_pool_loads,
    selectedTrip?.blocker,
    selectedProximity,
    query.data?.requests.find((r) => r.id === requestId)?.planningEligible,
    query.data?.requests.find((r) => r.id === requestId)?.hidden,
    query.isError,
  ]);
  const priorDiscoveryFacts = useRef(discoveryFacts);
  useEffect(() => {
    if (
      priorDiscoveryFacts.current !== discoveryFacts &&
      !claimUncertain &&
      !lock.current
    ) {
      setPreview(null);
      setReview(false);
    }
    priorDiscoveryFacts.current = discoveryFacts;
  }, [discoveryFacts, claimUncertain]);
  const canCalculate =
    !suspended &&
    !query.isError &&
    !(operation !== 'ADD' && managed.isError) &&
    !routeStale &&
    !query.isFetching &&
    !!query.data?.trips.some(
      (t) => t.id === tripId && (operation !== 'ADD' || t.accepting_pool_loads),
    ) &&
    (operation === 'ADD'
      ? !!query.data?.requests.some(
          (r) =>
            r.id === requestId && !r.hidden && r.planningEligible !== false,
        )
      : !!managed.data?.consignments.some(
          (c) =>
            c.request_id === requestId &&
            (operation !== 'REMOVE' || c.unpicked),
        ));
  useEffect(() => {
    if (operation !== 'ADD' || !canCalculate || claimUncertain || lock.current)
      return;
    const key = JSON.stringify([businessId, userId, tripId, requestId]);
    if (autoPreviewFor.current === key) return;
    autoPreviewFor.current = key;
    void previewRoute();
  }, [
    canCalculate,
    operation,
    claimUncertain,
    businessId,
    userId,
    tripId,
    requestId,
    previewRoute,
  ]);
  const accept = () =>
    run(async () => {
      if (!claimUncertain && (!canCalculate || routeStale))
        throw new Error(t('stalePreview'));
      if (operation === 'REMOVE' && note.trim().length < 20)
        throw new Error(
          'Explain why this unpicked load is being released (at least 20 characters).',
        );
      if (!preview || !review)
        throw new Error(
          'Wait for the route calculation and confirm cargo fit and truck access before assigning.',
        );
      const body = JSON.stringify({
        ...inputs(),
        previewId: preview.previewId,
        expectedTripVersion: preview.tripVersion,
        expectedCargoVersion: preview.cargoVersion,
        expectedFreightEstimateId: preview.freightEstimateId,
        physicalFitConfirmed: true,
        ...(note.trim() ? { operatorReviewNote: note.trim() } : {}),
      });
      if (attempt.current?.body !== body)
        attempt.current = { body, key: `pool-${crypto.randomUUID()}` };
      const result = await httpClient.post<{
        tripId: string;
        assignmentId?: string;
      }>('/api/v1/fleet/pooling/claim', JSON.parse(body), {
        idempotencyKey: attempt.current.key,
        timeoutMs: 60000,
      });
      if (!result || result.tripId !== tripId)
        throw new ApiError({
          message: t('uncertainResult'),
          status: 0,
          isNetworkError: true,
        });
      if (alive.current) {
        setMessage(
          operation === 'ADD'
            ? `Load added to trip ${result.tripId}. Driver notification queued; refresh the Driver route.`
            : `Route updated for trip ${result.tripId}. Driver notification queued; refresh the Driver route.`,
        );
        setPreview(null);
        setRequestId('');
        setRouteDraft(null);
        setPreviewRouteSource(null);
        void query.refetch();
        void managed.refetch();
        onAdded?.(result.tripId, result.assignmentId);
      }
    }, true);
  const toggle = (trip: Trip) =>
    run(async () => {
      await httpClient.put(
        `/api/v1/fleet/vehicles/${trip.vehicle_id}/pooling`,
        {
          fleetBusinessId: businessId,
          acceptingMoreLoads: !trip.accepting_pool_loads,
        },
      );
      if (alive.current) {
        invalidate();
        void query.refetch();
      }
    });
  const hide = (load: Request) =>
    run(async () => {
      await httpClient.put(`/api/v1/fleet/pooling/${load.id}/visibility`, {
        fleetBusinessId: businessId,
        hidden: !load.hidden,
      });
      if (alive.current) {
        invalidate();
        if (requestId === load.id) setRequestId('');
        void query.refetch();
      }
    });
  return (
    <section
      className="space-y-3 rounded-xl border border-[#C9DDD1] bg-white p-5"
      aria-label={vt('ma39ac2c4490f')}
      id="on-route-pooling"
    >
      <h2 className="text-xl font-bold">
        {lockSelection
          ? vt('m007d60d6263a')
          : operation === 'REMOVE'
            ? vt('m31740e1bc430')
            : operation === 'REPLAN'
              ? vt('ma79746d546dd')
              : vt('m572a447ac001')}
      </h2>
      <p className="text-sm">
        {BRAND_CONFIG.name} {vt('mdf0953ce4277')}
      </p>
      {operation === 'ADD' && (
        <div
          className="rounded border p-3 text-sm"
          aria-label={vt('m9abf21d6fbd9')}
        >
          <p>
            {vt('md26fca57a743')}{' '}
            {searchPolicy ? searchPolicy.radiusM / 1000 : vt('mec963ffc911b')}{' '}
            {vt('m7fcb8a340349')}
          </p>
          <p>{vt('m8369f5a3afa0')}</p>
          {selectedTrip && (
            <p>
              {vt('m7842a32462a8')}{' '}
              {selectedTrip.gpsAgeSeconds != null
                ? vt('m883e5360b975', { v0: selectedTrip.gpsAgeSeconds })
                : vt('m02f54c6b303d')}{' '}
              ·{' '}
              {selectedTrip.gpsAccuracyM != null
                ? vt('mff4d9724d551', { v0: selectedTrip.gpsAccuracyM })
                : vt('mfecb2e714dee')}
              .
            </p>
          )}
          <button
            type="button"
            className="min-h-11 underline"
            disabled={busy || claimUncertain || query.isFetching}
            onClick={() => void query.refetch()}
          >
            {vt('m8db15ee65e94')}
          </button>
          {!tripId && <p>{vt('mcad1921e6425')}</p>}
          {searchPolicy?.status === 'PARTIAL_ROUTE' && (
            <p role="status">{vt('meeb1742b271d')}</p>
          )}
          {selectedProximity && (
            <p>
              {vt('m3f16abfd3e49')}{' '}
              {selectedProximity.truckDistanceM != null
                ? vt('med5e8c759edd', {
                    v0: (selectedProximity.truckDistanceM / 1000).toFixed(2),
                  })
                : vt('m33e163aca119')}
              ;{' '}
              {selectedProximity.remainingRouteDistanceM != null
                ? vt('m34b29a1af6bd', {
                    v0: (
                      selectedProximity.remainingRouteDistanceM / 1000
                    ).toFixed(2),
                  })
                : vt('mbb626a0af8dc')}
              {vt('mf9316376643a')}
            </p>
          )}
        </div>
      )}
      {!lockSelection && (
        <label>
          {vt('m74c8361a4a1c')}
          <select
            aria-label={vt('m74c8361a4a1c')}
            className="block w-full rounded border p-3"
            disabled={busy || claimUncertain}
            value={operation}
            onChange={(e) => {
              setOperation(e.target.value as PoolOperation);
              setRouteDraft(null);
              setRequestId('');
              invalidate();
            }}
          >
            <option value="ADD">{vt('mfa2fa7d96cfd')}</option>
            <option value="REPLAN">{vt('m6aa8ea9ebb94')}</option>
            <option value="REMOVE">{vt('m31740e1bc430')}</option>
          </select>
        </label>
      )}
      {operation === 'REMOVE' && <p>{vt('m09e029d57468')}</p>}
      {managed.isError && operation !== 'ADD' && (
        <p role="alert">{vt('m360bf13e02ec')}</p>
      )}
      {selectedProximity?.status === 'OUTSIDE_RANGE' && (
        <p role="status">{vt('m43eb30272b28')}</p>
      )}
      {selectedProximity?.status === 'UNAVAILABLE' && (
        <p role="status">{vt('ma9e9f6d8329f')}</p>
      )}
      {query.data?.requests.find((r) => r.id === requestId)?.blocker && (
        <p role="status">
          {vt('m30a5d7c9f8e0')}{' '}
          {query.data.requests.find((r) => r.id === requestId)?.blocker?.code} ·{' '}
          {
            query.data.requests.find((r) => r.id === requestId)?.blocker
              ?.responsibleRole
          }
        </p>
      )}
      {query.data?.pagination &&
        !lockSelection &&
        (tripOffset > 0 ||
          requestOffset > 0 ||
          query.data.pagination.tripHasMore ||
          query.data.pagination.requestHasMore) && (
          <div className="flex gap-3">
            <button
              type="button"
              disabled={busy || claimUncertain || !tripOffset}
              onClick={() => {
                setTripOffset(0);
                setTripId('');
                invalidate();
              }}
            >
              {vt('m985d4685c3f6')}
            </button>
            <button
              type="button"
              disabled={
                busy || claimUncertain || !query.data.pagination.tripHasMore
              }
              onClick={() => {
                setTripOffset(query.data!.pagination!.nextTripOffset!);
                setTripId('');
                invalidate();
              }}
            >
              {vt('mff2d20d101d0')}
            </button>
            <button
              type="button"
              disabled={busy || claimUncertain || !requestOffset}
              onClick={() => {
                setRequestOffset(0);
                setRequestId('');
                invalidate();
              }}
            >
              {vt('m28ea2118f38c')}
            </button>
            <button
              type="button"
              disabled={
                busy || claimUncertain || !query.data.pagination.requestHasMore
              }
              onClick={() => {
                setRequestOffset(query.data!.pagination!.nextRequestOffset!);
                setRequestId('');
                invalidate();
              }}
            >
              {vt('mac1fdceb63b9')}
            </button>
          </div>
        )}
      {query.isError ? (
        <p role="alert">
          {vt('mb6836b6ce438')}{' '}
          {query.error instanceof Error
            ? workflowError(query.error)
            : vt('m81bc72e54792')}
          .{' '}
          <button
            type="button"
            className="underline"
            onClick={() => void query.refetch()}
          >
            {vt('mcf09e4d9130f')}
          </button>
        </p>
      ) : null}
      {!lockSelection &&
        query.data?.trips.map((trip) => (
          <div
            key={trip.id}
            className="flex flex-wrap items-center gap-3 text-sm"
          >
            <span>
              {trip.registration_number} · {trip.driver_name} ·{' '}
              {trip.public_ref}
            </span>
            <button
              type="button"
              className="min-h-11 underline"
              disabled={busy || claimUncertain}
              onClick={() => void toggle(trip)}
            >
              {trip.accepting_pool_loads
                ? vt('m63eccd4b5203')
                : vt('m9fd1c7263040')}
            </button>
          </div>
        ))}
      {lockSelection &&
        query.isSuccess &&
        !query.data.trips.some(
          (t) => t.id === tripId && t.accepting_pool_loads,
        ) && <p role="status">{vt('ma75749556baa')}</p>}
      {query.data && !query.data.trips.length && <p>{vt('mf3b0d3af9b81')}</p>}
      {query.data && !query.data.requests.some((r) => !r.hidden) && (
        <p>{vt('mf6a061c69bcb')}</p>
      )}
      {initialRequestId &&
        requestId === initialRequestId &&
        query.isSuccess &&
        !query.data.requests.some(
          (r) => r.id === initialRequestId && !r.hidden,
        ) && <p role="status">{vt('md2806ca9618e')}</p>}
      {query.data?.trips.find((t) => t.id === tripId)?.blocker && (
        <p role="status">
          {vt('m2eaaaa9fd567')}{' '}
          {query.data.trips.find((t) => t.id === tripId)?.blocker?.code} ·{' '}
          {
            query.data.trips.find((t) => t.id === tripId)?.blocker
              ?.responsibleRole
          }
          {vt('m0a6b8e89e684')}
        </p>
      )}
      {query.data?.trips.find((t) => t.id === tripId)?.gpsReady === false && (
        <p
          role="status"
          className="rounded border border-amber-300 bg-amber-50 p-3"
        >
          {vt('m06865064d9f4')}
        </p>
      )}
      {lockSelection && (
        <div
          className="rounded border p-3 text-sm"
          aria-label={vt('m400b091585b5')}
        >
          <p>
            {vt('mc5ce50dc4ff3')}{' '}
            {query.data?.trips.find((t) => t.id === tripId)
              ?.registration_number || vt('mb59597fa391d')}
          </p>
          <p>
            {vt('m75e4e4416c40')}{' '}
            {query.data?.trips.find((t) => t.id === tripId)?.driver_name ||
              vt('m6d674c84d283')}
          </p>
          <p>
            {vt('mcff13d432bf1')}{' '}
            {query.data?.requests.find((r) => r.id === requestId)?.public_ref ||
              vt('mfdfbcb2f9bf0')}
          </p>
          <p>{vt('m4599c0912e62')}</p>
        </div>
      )}
      <fieldset
        disabled={busy || claimUncertain}
        className="grid gap-3 md:grid-cols-2"
      >
        {!lockSelection && (
          <>
            <label>
              {vt('m3626604bd0ee')}
              <select
                aria-label={vt('m3626604bd0ee')}
                className="block w-full rounded border p-3"
                value={tripId}
                onChange={(e) => {
                  setTripId(e.target.value);
                  setRouteDraft(null);
                  setRequestOffset(0);
                  if (!initialRequestId) setRequestId('');
                  autoPreviewFor.current = '';
                  invalidate();
                }}
              >
                <option value="">{vt('m26179fdf7ffd')}</option>
                {query.data?.trips
                  .filter((t) => operation !== 'ADD' || t.accepting_pool_loads)
                  .map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.registration_number} · {t.driver_name}
                    </option>
                  ))}
              </select>
            </label>
            {operation === 'ADD' ? (
              <label>
                {vt('m61df7c5d82ad')}
                <select
                  aria-label={vt('m61df7c5d82ad')}
                  disabled={!tripId || query.isFetching}
                  className="block w-full rounded border p-3"
                  value={requestId}
                  onChange={(e) => {
                    setRequestId(e.target.value);
                    invalidate();
                  }}
                >
                  <option value="">{vt('m26af28b500e8')}</option>
                  {query.data?.requests
                    .filter((r) => !r.hidden && r.planningEligible !== false)
                    .map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.public_ref} · {r.origin.city} → {r.destination.city}{' '}
                        · {r.weight_kg} kg / {r.volume_m3} m³ ·{' '}
                        {r.pickupReady
                          ? vt('m5fa7aac5375c')
                          : r.pickupState === 'DELAYED_AWAITING_READINESS'
                            ? vt('m1b6b33193959')
                            : r.target_pickup_at
                              ? vt('m6f37a0468ca0')
                              : vt('mc72fa8d14e3e')}
                        {r.target_pickup_at
                          ? ` · ${new Date(r.target_pickup_at).toLocaleString(workflowLocale)}`
                          : ''}
                      </option>
                    ))}
                </select>
              </label>
            ) : (
              <label>
                {vt('m1f761b70aee9')}
                <select
                  aria-label={vt('m1f761b70aee9')}
                  value={requestId}
                  onChange={(e) => {
                    setRequestId(e.target.value);
                    invalidate();
                  }}
                  className="block w-full rounded border p-3"
                >
                  <option value="">{vt('m0d1edb2530bd')}</option>
                  {managed.data?.consignments
                    .filter((c) => operation !== 'REMOVE' || c.unpicked)
                    .map((c) => (
                      <option value={c.request_id} key={c.consignment_id}>
                        {c.public_ref}
                      </option>
                    ))}
                </select>
              </label>
            )}
          </>
        )}
      </fieldset>
      {operation === 'REPLAN' && routeEditor && (
        <section
          aria-label={vt('m41310799faf0')}
          className="space-y-3 rounded border p-3"
        >
          <h3 className="font-bold">{vt('m6a6515bb8762')}</h3>
          <p>
            {routeEditor.completedStopCount} {vt('me0d6a9183266')}
          </p>
          <p>{vt('mbd29ad0f45d2')}</p>
          {routeStale && <p role="alert">{vt('m237f4f2ace1c')}</p>}
          <button
            type="button"
            disabled={busy || claimUncertain}
            className="min-h-11 underline"
            onClick={() => {
              setRouteDraft(null);
              invalidate();
              void managed.refetch();
            }}
          >
            {vt('madfd2c9d4317')}
          </button>
          <ol className="space-y-2">
            {(pendingStopIds ?? routeEditor.pendingStops.map((s) => s.id)).map(
              (id, index, ids) => {
                const stop = routeEditor.pendingStops.find((s) => s.id === id);
                if (!stop) return <li key={id}>{vt('ma8acaf16535c')}</li>;
                return (
                  <li key={id} className="flex flex-wrap items-center gap-2">
                    <span>
                      {index + 1}. {stop.kind} · {stop.label} ·{' '}
                      {stop.cargoRefs.join(', ')}
                      {stop.locked ? vt('m3714cabb439f') : ''}
                    </span>
                    <button
                      type="button"
                      aria-label={vt('m1a017794b23b', { v0: stop.label })}
                      className="min-h-11 rounded border px-3"
                      disabled={
                        busy ||
                        claimUncertain ||
                        routeStale ||
                        index === 0 ||
                        (routeEditor.currentStopLocked && index === 1)
                      }
                      onClick={() => moveStop(index, -1)}
                    >
                      {vt('me10ae9907401')}
                    </button>
                    <button
                      type="button"
                      aria-label={vt('mf264757635e5', { v0: stop.label })}
                      className="min-h-11 rounded border px-3"
                      disabled={
                        busy ||
                        claimUncertain ||
                        routeStale ||
                        index === ids.length - 1 ||
                        stop.locked
                      }
                      onClick={() => moveStop(index, 1)}
                    >
                      {vt('m73b6e48a1b55')}
                    </button>
                  </li>
                );
              },
            )}
          </ol>
          <p className="text-sm">{vt('m8b6d4c7c2fc9')}</p>
        </section>
      )}
      {(!tripId || !requestId) && (
        <p className="text-sm">
          {vt('m4104e52018d9')} {BRAND_CONFIG.name} {vt('mb4cf7f38ad97')}
        </p>
      )}
      {preview && (
        <div className="space-y-3 rounded border p-4">
          <h3 className="text-lg font-bold">{t('routeReview')}</h3>
          <p role="status" className="text-sm">
            {t('previewFresh')}
          </p>
          <p className="text-sm text-ink-muted">{t('previewHelp')}</p>
          <RoadGeometry
            version={preview.tripVersion}
            segments={roadSegments(
              (preview.remainingLegs ?? preview.legs ?? []).map(
                (leg, sequence) => ({
                  ...leg,
                  sequence,
                  source: ['GEOAPIFY', 'OPENROUTESERVICE'].includes(
                    String(leg.provider),
                  )
                    ? 'ROAD_PROVIDER'
                    : 'UNKNOWN',
                }),
              ),
            )}
            stops={preview.stops
              .slice(preview.preservedStopCount ?? 0)
              .map((stop, sequence) => ({
                id: stop.id || `preview-stop-${sequence}`,
                sequence,
                kind: stop.kind,
                address: stop.address,
              }))}
          />
          <p>
            {operation === 'REMOVE' ? vt('ma013fafaa825') : vt('mb38ab9713809')}{' '}
            {formatFreightMinor(preview.freightAmountMinor)}
          </p>
          <p>
            {operation === 'REMOVE' ? vt('m449874fbb7f0') : vt('m78a68fd96a7b')}{' '}
            {formatFreightMinor(preview.tripFreightAmountMinor)}
          </p>
          <p>
            {vt('ma48cb380fdec')} {(preview.extraDistanceM / 1000).toFixed(1)}{' '}
            {vt('m1539053a4448')} {Math.ceil(preview.extraDurationSeconds / 60)}{' '}
            {vt('m90e63d85fa1a')}
          </p>
          {preview.deliveryEstimates?.map((eta, index) => (
            <p key={eta.consignmentId}>
              {eta.isExistingLoad ? vt('md83ed9f918fa') : vt('m28ec095123b8')}
              {eta.destinationCity
                ? ` · ${eta.destinationCity}`
                : vt('mc1f327fac346', { v0: index + 1 })}
              :{' '}
              {new Date(eta.estimatedDeliveryAt).toLocaleString(
                workflowLocale,
                { timeZone: 'Asia/Kolkata' },
              )}{' '}
              {eta.conditionalOnReadiness ? vt('mabafdc82a093') : ''}{' '}
              {vt('mfc2847ef6430')}
            </p>
          ))}
          <p>
            {vt('m4195c3f2ba32')}{' '}
            {preview.capacity.remainingWeightKg.toLocaleString(workflowLocale)}{' '}
            {vt('m3fb505e73c76')}{' '}
            {preview.capacity.remainingVolumeM3.toLocaleString(workflowLocale, {
              maximumFractionDigits: 20,
            })}{' '}
            m³
          </p>
          <p className="text-sm">
            {vt('m8892969bfa03')} {preview.cargoVersion} {vt('mbc2deed1fd1c')}{' '}
            {preview.tripVersion}
            {vt('md697ce9b785c')}
          </p>
          <ol className="list-inside list-decimal">
            {preview.stops.map((s, i) => (
              <li key={i}>
                {s.kind} · {s.address.address || s.address.city}
              </li>
            ))}
          </ol>
          <p className="text-sm">
            {preview.notice} {vt('meb75355ebd01')}
          </p>
          <label className="block">
            <input
              type="checkbox"
              disabled={busy || claimUncertain}
              checked={review}
              onChange={(e) => setReview(e.target.checked)}
            />{' '}
            {vt('mc992f1170696')}
          </label>
          <label className="block">
            {operation === 'REMOVE' ? vt('m6acd4920334a') : vt('mf9b73e1abc37')}
            <textarea
              aria-label={vt('mc2d4c598bbf1')}
              disabled={busy || claimUncertain}
              className="block w-full rounded border p-3"
              value={note}
              maxLength={1000}
              onChange={(e) => setNote(e.target.value)}
            />
          </label>
        </div>
      )}
      <div
        className="flex flex-wrap items-center gap-3"
        role="group"
        aria-label={t('previewState')}
      >
        <button
          type="button"
          disabled={busy || claimUncertain || !canCalculate}
          className="min-h-11 rounded border border-line px-4 font-bold disabled:opacity-50"
          onClick={() => void previewRoute()}
        >
          {phase === 'checking' ? vt('m38ac873a8e39') : vt('m35f2c94a43b6')}
        </button>
        <button
          type="button"
          disabled={
            busy ||
            !preview ||
            !review ||
            (!claimUncertain &&
              (!canCalculate ||
                routeStale ||
                (operation !== 'ADD' && managed.isError))) ||
            (operation === 'REMOVE' && note.trim().length < 20)
          }
          className="min-h-11 rounded bg-[#165B33] px-4 font-bold text-white disabled:opacity-50"
          onClick={() => void accept()}
        >
          {phase === 'assigning'
            ? operation === 'ADD'
              ? vt('m4d2b121a9aeb')
              : vt('m0feccfedf1db')
            : claimUncertain
              ? vt('m4112fd1ee33f')
              : operation === 'REMOVE'
                ? vt('m03e352b132c6')
                : operation === 'REPLAN'
                  ? vt('m52eaf16f84a0')
                  : vt('m41af904f3083')}
        </button>
      </div>
      {(!preview || !review) && (
        <p className="text-sm">
          {!preview
            ? vt('mcd95269fdd5d', { v0: BRAND_CONFIG.name })
            : vt('mdd1b648d3841')}
        </p>
      )}
      {!lockSelection && (
        <details>
          <summary className="cursor-pointer py-2">
            {vt('m7b36f5eaa8c4')}
          </summary>
          {query.data?.requests.map((load) => (
            <div
              className="flex items-center justify-between gap-3"
              key={load.id}
            >
              <span>
                {load.public_ref} · {load.origin.city} → {load.destination.city}
              </span>
              <button
                type="button"
                disabled={busy || claimUncertain}
                className="min-h-11 underline"
                onClick={() => void hide(load)}
              >
                {load.hidden ? vt('ma76e13b98392') : vt('m41ac6283ef3b')}
              </button>
            </div>
          ))}
        </details>
      )}
      {message && (
        <p
          role={
            message.startsWith('Load added') ||
            message.startsWith('Route updated')
              ? 'status'
              : 'alert'
          }
        >
          {workflowText(message)}
        </p>
      )}
    </section>
  );
}
