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
  stops: { kind: string; address: { city?: string; address?: string } }[];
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
  onAdded,
  onBusyChange,
}: PoolingProps) {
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
    selectedProximity?.status,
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
      aria-label="On-route pooling"
      id="on-route-pooling"
    >
      <h2 className="text-xl font-bold">
        {lockSelection
          ? 'Review pooled pickup'
          : operation === 'REMOVE'
            ? 'Release an unpicked load'
            : operation === 'REPLAN'
              ? 'Review the remaining route'
              : 'Add an on-route pickup'}
      </h2>
      <p className="text-sm">
        {BRAND_CONFIG.name} calculates the remaining route, capacity and
        delivery estimates. Review the result and confirm truck access before
        applying this route action.
      </p>
      {operation === 'ADD' && (
        <div
          className="rounded border p-3 text-sm"
          aria-label="Pickup search policy"
        >
          <p>
            Pickup search range:{' '}
            {searchPolicy ? searchPolicy.radiusM / 1000 : 'Checking…'} km ·
            straight-line distance to the truck or remaining saved road route.
          </p>
          <p>
            GPS accuracy requirement: 200 m · fix age limit: 10 minutes. This
            search range is not a maximum road detour.
          </p>
          {selectedTrip && (
            <p>
              Current fix:{' '}
              {selectedTrip.gpsAgeSeconds != null
                ? `${selectedTrip.gpsAgeSeconds} seconds old`
                : 'age unavailable'}{' '}
              ·{' '}
              {selectedTrip.gpsAccuracyM != null
                ? `${selectedTrip.gpsAccuracyM} m accuracy`
                : 'accuracy unavailable'}
              .
            </p>
          )}
          <button
            type="button"
            className="min-h-11 underline"
            disabled={busy || claimUncertain || query.isFetching}
            onClick={() => void query.refetch()}
          >
            Refresh pickup search
          </button>
          {!tripId && (
            <p>
              Select a travelling truck to filter and rank pickup opportunities.
            </p>
          )}
          {searchPolicy?.status === 'PARTIAL_ROUTE' && (
            <p role="status">
              Some remaining road geometry is unavailable. Search uses the truck
              and validated route portions only; missing roads are not invented.
            </p>
          )}
          {selectedProximity && (
            <p>
              Pickup proximity:{' '}
              {selectedProximity.truckDistanceM != null
                ? `${(selectedProximity.truckDistanceM / 1000).toFixed(2)} km from truck`
                : 'truck distance unavailable'}
              ;{' '}
              {selectedProximity.remainingRouteDistanceM != null
                ? `${(selectedProximity.remainingRouteDistanceM / 1000).toFixed(2)} km from remaining route`
                : 'remaining route distance unavailable'}
              . Actual roads and delivery effects are checked in the preview.
            </p>
          )}
        </div>
      )}
      {!lockSelection && (
        <label>
          Route action
          <select
            aria-label="Route action"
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
            <option value="ADD">Add a whole consignment</option>
            <option value="REPLAN">Replan remaining stops</option>
            <option value="REMOVE">Release an unpicked load</option>
          </select>
        </label>
      )}
      {operation === 'REMOVE' && (
        <p>
          Release removes only the unpicked load from this trip. This Fleet
          keeps the accepted carrier commitment and fixed freight. Contact the
          parties before rescheduling; loaded cargo cannot be released.
        </p>
      )}
      {managed.isError && operation !== 'ADD' && (
        <p role="alert">
          Could not load assigned cargo. Refresh before changing the route.
        </p>
      )}
      {selectedProximity?.status === 'OUTSIDE_RANGE' && (
        <p role="status">
          This pickup is outside the selected truck’s straight-line pickup
          search range. Choose a nearer truck or load; a larger road detour is
          not automatically approved.
        </p>
      )}
      {selectedProximity?.status === 'UNAVAILABLE' && (
        <p role="status">
          Pickup proximity could not be established from available GPS and
          remaining road geometry. Refresh Driver GPS or replan the remaining
          route, then refresh pickup search.
        </p>
      )}
      {query.data?.requests.find((r) => r.id === requestId)?.blocker && (
        <p role="status">
          Planning blocked:{' '}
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
              First trucks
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
              Next trucks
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
              First loads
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
              Next loads
            </button>
          </div>
        )}
      {query.isError ? (
        <p role="alert">
          Pooling unavailable:{' '}
          {query.error instanceof Error
            ? query.error.message
            : 'Could not load'}
          .{' '}
          <button
            type="button"
            className="underline"
            onClick={() => void query.refetch()}
          >
            Retry pooling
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
                ? 'Stop showing this truck new loads'
                : 'Accept more loads on this truck'}
            </button>
          </div>
        ))}
      {lockSelection &&
        query.isSuccess &&
        !query.data.trips.some(
          (t) => t.id === tripId && t.accepting_pool_loads,
        ) && (
          <p role="status">
            The selected travelling truck is no longer accepting this pickup.
            Choose another vehicle or review the current trip.
          </p>
        )}
      {query.data && !query.data.trips.length && (
        <p>
          No active travelling trip is available on this page. Start a trip and
          upload a fresh Driver GPS fix, or check the next page.
        </p>
      )}
      {query.data && !query.data.requests.some((r) => !r.hidden) && (
        <p>
          No visible load is available on this page. Check saved Seller packing,
          accepted Buyer freight, hidden loads, and the next page. Seller
          readiness is required at pickup, not for planning.
        </p>
      )}
      {initialRequestId &&
        requestId === initialRequestId &&
        query.isSuccess &&
        !query.data.requests.some(
          (r) => r.id === initialRequestId && !r.hidden,
        ) && (
          <p role="status">
            The selected request is not available for pooling. It may be
            assigned, hidden, or awaiting Seller packing or Buyer freight
            acceptance. Review the request before choosing another load.
          </p>
        )}
      {query.data?.trips.find((t) => t.id === tripId)?.blocker && (
        <p role="status">
          Trip check:{' '}
          {query.data.trips.find((t) => t.id === tripId)?.blocker?.code} ·{' '}
          {
            query.data.trips.find((t) => t.id === tripId)?.blocker
              ?.responsibleRole
          }
          . Recalculate after resolving it; the server checks current facts.
        </p>
      )}
      {query.data?.trips.find((t) => t.id === tripId)?.gpsReady === false && (
        <p
          role="status"
          className="rounded border border-amber-300 bg-amber-50 p-3"
        >
          Last check: this trip has no fresh, accurate uploaded Driver GPS. In
          the Driver app, open the active trip and refresh GPS on its map.
          Confirm it uploaded, then check the route again. Matching needs a fix
          within 10 minutes and accuracy within 200 m.
        </p>
      )}
      {lockSelection && (
        <div
          className="rounded border p-3 text-sm"
          aria-label="Selected pooling assignment"
        >
          <p>
            Truck:{' '}
            {query.data?.trips.find((t) => t.id === tripId)
              ?.registration_number || 'Checking selected truck…'}
          </p>
          <p>
            Existing Driver:{' '}
            {query.data?.trips.find((t) => t.id === tripId)?.driver_name ||
              'Checking assigned Driver…'}
          </p>
          <p>
            Load:{' '}
            {query.data?.requests.find((r) => r.id === requestId)?.public_ref ||
              'Checking selected load…'}
          </p>
          <p>This pickup uses the existing trip and Driver assignment.</p>
        </div>
      )}
      <fieldset
        disabled={busy || claimUncertain}
        className="grid gap-3 md:grid-cols-2"
      >
        {!lockSelection && (
          <>
            <label>
              Travelling truck
              <select
                aria-label="Travelling truck"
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
                <option value="">Select truck</option>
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
                Planned load
                <select
                  aria-label="Planned load"
                  disabled={!tripId || query.isFetching}
                  className="block w-full rounded border p-3"
                  value={requestId}
                  onChange={(e) => {
                    setRequestId(e.target.value);
                    invalidate();
                  }}
                >
                  <option value="">Select load</option>
                  {query.data?.requests
                    .filter((r) => !r.hidden && r.planningEligible !== false)
                    .map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.public_ref} · {r.origin.city} → {r.destination.city}{' '}
                        · {r.weight_kg} kg / {r.volume_m3} m³ ·{' '}
                        {r.pickupReady
                          ? 'Ready'
                          : r.pickupState === 'DELAYED_AWAITING_READINESS'
                            ? 'Delayed · Seller readiness pending'
                            : r.target_pickup_at
                              ? 'Scheduled · Seller readiness pending'
                              : 'Seller readiness pending'}
                        {r.target_pickup_at
                          ? ` · ${new Date(r.target_pickup_at).toLocaleString()}`
                          : ''}
                      </option>
                    ))}
                </select>
              </label>
            ) : (
              <label>
                Assigned load
                <select
                  aria-label="Assigned load"
                  value={requestId}
                  onChange={(e) => {
                    setRequestId(e.target.value);
                    invalidate();
                  }}
                  className="block w-full rounded border p-3"
                >
                  <option value="">Select assigned load</option>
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
          aria-label="Edit remaining stop order"
          className="space-y-3 rounded border p-3"
        >
          <h3 className="font-bold">Remaining stop order</h3>
          <p>
            {routeEditor.completedStopCount} completed stops are preserved. A
            begun current stop stays first. Keep approved split-delivery gates
            together in their booked order.
          </p>
          <p>
            Booked gates, cargo and fixed prices stay unchanged. Changed
            destinations require the existing Buyer approval flow before pickup.
          </p>
          {routeStale && (
            <p role="alert">
              The saved route changed. Reload its order before calculating or
              applying edits.
            </p>
          )}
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
            Reload saved stop order
          </button>
          <ol className="space-y-2">
            {(pendingStopIds ?? routeEditor.pendingStops.map((s) => s.id)).map(
              (id, index, ids) => {
                const stop = routeEditor.pendingStops.find((s) => s.id === id);
                if (!stop)
                  return (
                    <li key={id}>
                      Stop no longer available; reload saved order.
                    </li>
                  );
                return (
                  <li key={id} className="flex flex-wrap items-center gap-2">
                    <span>
                      {index + 1}. {stop.kind} · {stop.label} ·{' '}
                      {stop.cargoRefs.join(', ')}
                      {stop.locked ? ' · Current stop locked' : ''}
                    </span>
                    <button
                      type="button"
                      aria-label={`Move ${stop.label} earlier`}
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
                      Earlier
                    </button>
                    <button
                      type="button"
                      aria-label={`Move ${stop.label} later`}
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
                      Later
                    </button>
                  </li>
                );
              },
            )}
          </ol>
          <p className="text-sm">
            Road profiles currently use passenger-car routing, without this
            truck’s dimensions or legal restrictions. Confirm truck access
            before applying; this is not truck-certified navigation.
          </p>
        </section>
      )}
      <button
        type="button"
        disabled={busy || claimUncertain || !canCalculate}
        className="min-h-11 rounded border px-4 font-bold disabled:opacity-50"
        onClick={() => void previewRoute()}
      >
        {phase === 'checking'
          ? 'Calculating route and ETAs…'
          : 'Recalculate route'}
      </button>
      {(!tripId || !requestId) && (
        <p className="text-sm">
          Select a travelling truck and a planned load. {BRAND_CONFIG.name} will
          calculate the route automatically.
        </p>
      )}
      {preview && (
        <div className="space-y-3 rounded border p-4">
          <p>
            {operation === 'REMOVE'
              ? 'Released load’s retained freight:'
              : 'Buyer-approved freight:'}{' '}
            {formatFreightMinor(preview.freightAmountMinor)}
          </p>
          <p>
            {operation === 'REMOVE'
              ? 'Trip freight after release:'
              : 'Combined trip freight:'}{' '}
            {formatFreightMinor(preview.tripFreightAmountMinor)}
          </p>
          <p>
            Extra driving: {(preview.extraDistanceM / 1000).toFixed(1)} km ·{' '}
            {Math.ceil(preview.extraDurationSeconds / 60)} minutes
          </p>
          {preview.deliveryEstimates?.map((eta, index) => (
            <p key={eta.consignmentId}>
              {eta.isExistingLoad ? 'Existing order' : 'New pickup'}
              {eta.destinationCity
                ? ` · ${eta.destinationCity}`
                : ` · Delivery ${index + 1}`}
              : {new Date(eta.estimatedDeliveryAt).toLocaleString()}{' '}
              {eta.conditionalOnReadiness
                ? '· Conditional on Seller readiness; waiting time is unknown'
                : ''}{' '}
              · includes stop service and travel buffer
            </p>
          ))}
          <p>
            Remaining at maximum overlap:{' '}
            {preview.capacity.remainingWeightKg.toLocaleString()} kg ·{' '}
            {preview.capacity.remainingVolumeM3.toFixed(2)} m³
          </p>
          <p className="text-sm">
            Remaining-route plan · cargo revision {preview.cargoVersion} · trip
            revision {preview.tripVersion}. Seller packing and both independent
            capacity limits are rechecked by the server. This preview reserves
            nothing; the first valid locked claim wins.
          </p>
          <ol className="list-inside list-decimal">
            {preview.stops.map((s, i) => (
              <li key={i}>
                {s.kind} · {s.address.address || s.address.city}
              </li>
            ))}
          </ol>
          <p className="text-sm">
            {preview.notice} Route data © routing provider / OpenStreetMap
            contributors.
          </p>
          <label className="block">
            <input
              type="checkbox"
              disabled={busy || claimUncertain}
              checked={review}
              onChange={(e) => setReview(e.target.checked)}
            />{' '}
            I confirm the cargo fits and pickup/drop access is suitable for this
            truck.
          </label>
          <label className="block">
            {operation === 'REMOVE'
              ? 'Release reason (at least 20 characters)'
              : 'Note (optional)'}
            <textarea
              aria-label="Review note"
              disabled={busy || claimUncertain}
              className="block w-full rounded border p-3"
              value={note}
              maxLength={1000}
              onChange={(e) => setNote(e.target.value)}
            />
          </label>
        </div>
      )}
      <button
        type="button"
        disabled={
          busy ||
          !preview ||
          !review ||
          (!claimUncertain &&
            (routeStale || (operation !== 'ADD' && managed.isError))) ||
          (operation === 'REMOVE' && note.trim().length < 20)
        }
        className="min-h-11 rounded bg-[#165B33] px-4 font-bold text-white disabled:opacity-50"
        onClick={() => void accept()}
      >
        {phase === 'assigning'
          ? operation === 'ADD'
            ? 'Assigning vehicle…'
            : 'Updating route…'
          : claimUncertain
            ? 'Retry assignment'
            : operation === 'REMOVE'
              ? 'Release unpicked load'
              : operation === 'REPLAN'
                ? 'Apply remaining route'
                : 'Assign this vehicle'}
      </button>
      {(!preview || !review) && (
        <p className="text-sm">
          {!preview
            ? `${BRAND_CONFIG.name} must finish a valid route calculation before this vehicle can be assigned.`
            : 'Confirm cargo fit and truck access to assign this vehicle.'}
        </p>
      )}
      {!lockSelection && (
        <details>
          <summary className="cursor-pointer py-2">
            Hide or restore a load for this Fleet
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
                {load.hidden ? 'Restore' : 'Decline / hide'}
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
          {message}
        </p>
      )}
    </section>
  );
}
