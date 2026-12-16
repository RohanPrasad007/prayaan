'use client';
import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ToggleGroup, ToggleGroupItem } from '@vt/ui/components/toggle-group';
import { ActivePooling } from '@/components/pooling/ActivePooling';
import { usePoolingDiscovery } from '@/components/pooling/usePoolingDiscovery';
import {
  useVehicleFit,
  VehicleFitPanel,
} from '@/features/vehicle-fit/VehicleFitPanel';
import { fitReason } from '@/features/vehicle-fit/service';
import { VehicleReferenceSummary } from '@/features/vehicles/VehicleReferenceFields';
import { RequestFacts } from '@/features/requests/RequestFacts';
import { stage } from '@/features/requests/queue';
import { useAuth } from '@/context/AuthContext';
import { apiOwnerRepository } from '@/api/repositories/apiOwner.repository';
import { ApiError } from '@/api/client/apiError';
import { Link, useParams, useNavigate } from '@/lib/navigation';
import { transportRequestService } from '@/services/transportRequest.service';
import { vehicleService } from '@/services/vehicle.service';
import { Button } from '@/components/common/Button';
import {
  useWorkflowError,
  useWorkflowMessages,
  useWorkflowPresentation,
} from '@/i18n/workflow-messages';
import { useSelectionMessages } from '@/i18n/selection';
import { useRequestMessages } from '@/i18n/requests';

export function SelectVehiclePage() {
  const { id = '' } = useParams<{ id: string }>(),
    { session } = useAuth(),
    { t } = useSelectionMessages();
  const userId = session?.user?.userId ?? session?.userId ?? '',
    businessId = apiOwnerRepository.getActiveBusinessId() || '';
  return id && userId && businessId ? (
    <VehicleSelection
      key={`${userId}:${businessId}:${id}`}
      {...{ id, userId, businessId }}
    />
  ) : (
    <p role="alert">{t('scope')}</p>
  );
}
function VehicleSelection({
  id,
  userId,
  businessId,
}: {
  id: string;
  userId: string;
  businessId: string;
}) {
  const { t, locale } = useSelectionMessages(),
    { t: rt } = useRequestMessages(),
    vt = useWorkflowMessages(),
    errorText = useWorkflowError(),
    sourceText = useWorkflowPresentation(),
    navigate = useNavigate();
  const live = useRef(false);
  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
    };
  }, []);
  const inScope = () =>
    live.current && apiOwnerRepository.getActiveBusinessId() === businessId;
  const [path, setPath] = useState('idle'),
    [vehicleId, setVehicleId] = useState(''),
    [tripId, setTripId] = useState(''),
    [offset, setOffset] = useState(0),
    [busy, setBusy] = useState(false);
  const [completed, setCompleted] = useState<{
    tripId: string;
    assignmentId?: string;
  } | null>(null);
  const [fitOpen, setFitOpen] = useState(false);
  const requestQuery = useQuery({
    queryKey: ['fleet', 'vehicle-selection-request', userId, businessId, id],
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnMount: 'always',
    queryFn: async () => {
      const row = await transportRequestService.getRequestById(id);
      if (apiOwnerRepository.getActiveBusinessId() !== businessId)
        throw new ApiError({ status: 403, message: t('unavailable') });
      if (
        row &&
        ((row.id !== id && row.publicRef !== id) ||
          row.ownershipKnown === false ||
          row.ownerBusinessId !== businessId ||
          !['NEW', 'REVIEWING', 'ACCEPTED'].includes(stage(row)))
      )
        throw new ApiError({ status: 403, message: t('unavailable') });
      return row;
    },
  });
  const request = requestQuery.data;
  const weight = request?.cargo?.weightKg ?? 0,
    volume = request?.cargo?.volumeM3 ?? 0;
  const measurements =
    Number.isFinite(weight) &&
    weight > 0 &&
    Number.isFinite(volume) &&
    volume > 0;
  const roster = useQuery({
    queryKey: [
      'fleet',
      'vehicle-selection-roster',
      userId,
      businessId,
      request?.id,
      weight,
      volume,
    ],
    enabled: Boolean(request && measurements),
    retry: false,
    refetchOnWindowFocus: false,
    queryFn: async () => {
      const rows = await vehicleService.checkEligibility({
        requiredPayloadTonnes: weight / 1000,
        requiredVolumeM3: volume,
      });
      if (
        apiOwnerRepository.getActiveBusinessId() !== businessId ||
        rows.some(
          (r) =>
            r.vehicle.ownerBusinessId &&
            r.vehicle.ownerBusinessId !== businessId,
        )
      )
        throw new Error(t('unavailable'));
      return rows;
    },
  });
  const pooling = usePoolingDiscovery(businessId, userId, {
    requestId: request?.id ?? id,
    tripOffset: offset,
  });
  const fit = useVehicleFit(request?.id ?? '', userId, businessId);
  const trips = pooling.data?.trips ?? [],
    occupied = new Set(trips.map((trip) => trip.vehicle_id));
  const evaluations = roster.data ?? [],
    candidates = evaluations.filter(
      (row) => row.isEligible && !occupied.has(row.vehicle.id),
    ),
    blocked = evaluations.filter(
      (row) => !row.isEligible && !occupied.has(row.vehicle.id),
    );
  const selected = candidates.find(
    (row) => row.vehicle.id === (vehicleId || candidates[0]?.vehicle.id),
  );
  const selectedFit =
    fit.query.isSuccess && !fit.query.isError && !fit.query.isFetching
      ? fit.query.data.candidates.find(
          (item) => item.vehicleId === selected?.vehicle.id,
        )
      : undefined;
  const fresh =
    requestQuery.isSuccess && !requestQuery.isError && !requestQuery.isFetching;
  const discoveryFresh =
    pooling.isSuccess && !pooling.isError && !pooling.isFetching;
  const canContinue =
    fresh &&
    request?.freightStatus === 'ACCEPTED' &&
    discoveryFresh &&
    roster.isSuccess &&
    !roster.isError &&
    !roster.isFetching &&
    selected &&
    selectedFit?.staticChecksPassed === true &&
    selectedFit.windowAssessment !== 'RECORDED_CONFLICT';
  const load = pooling.data?.requests.find((row) => row.id === request?.id);
  const poolingAvailable = Boolean(
    load && !load.hidden && load.planningEligible !== false,
  );
  const format = (n?: number) =>
    n != null && Number.isFinite(n) && n > 0
      ? new Intl.NumberFormat(locale, { maximumFractionDigits: 20 }).format(n)
      : t('unknown');
  const refresh = async () => {
    if (busy) return;
    await Promise.all([
      requestQuery.refetch(),
      measurements ? roster.refetch() : Promise.resolve(),
      pooling.refetch(),
      request ? fit.query.refetch() : Promise.resolve(),
    ]);
  };
  const denied = [
    requestQuery.error,
    roster.error,
    pooling.error,
    fit.query.error,
  ].some(
    (error) => error instanceof ApiError && [401, 403].includes(error.status),
  );
  if (denied || (!request && !requestQuery.isPending))
    return (
      <div role="alert" className="flex flex-col gap-3">
        <p>
          {requestQuery.isError
            ? errorText(requestQuery.error)
            : t('unavailable')}
        </p>
        <Button
          variant="secondary"
          disabled={busy || requestQuery.isFetching}
          onClick={() => void refresh()}
        >
          {t('refresh')}
        </Button>
        <Link
          to="/transport-requests"
          className="inline-flex min-h-11 items-center underline"
        >
          {vt('m222598d8b85e')}
        </Link>
      </div>
    );
  if (
    request &&
    (request.ownerBusinessId !== businessId ||
      !['NEW', 'REVIEWING', 'ACCEPTED'].includes(stage(request)))
  )
    return <p role="alert">{t('unavailable')}</p>;
  if (completed)
    return (
      <section
        role="status"
        className="flex flex-col gap-4 rounded-card border border-line bg-white p-6"
      >
        <h1 className="text-2xl font-bold">{vt('m03180dcf3fb6')}</h1>
        <p>{vt('mf6ae6639bb23')}</p>
        <Button
          onClick={() =>
            navigate(
              completed.assignmentId
                ? `/assignments/${encodeURIComponent(completed.assignmentId)}`
                : '/assignments',
            )
          }
        >
          {vt('m23bad2cf93ed')}
        </Button>
      </section>
    );
  return (
    <div data-testid="select-vehicle-page" className="flex flex-col gap-5">
      <header className="flex flex-wrap justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-2">
          <Link
            to={`/transport-requests/${encodeURIComponent(id)}`}
            className="inline-flex min-h-11 items-center text-sm underline"
          >
            ← {request?.displayRef || id}
          </Link>
          <h1 className="text-3xl font-bold">{t('title')}</h1>
          <p className="max-w-3xl text-sm text-ink-muted">{t('intro')}</p>
        </div>
        <Button
          variant="secondary"
          disabled={
            busy ||
            requestQuery.isFetching ||
            roster.isFetching ||
            pooling.isFetching
          }
          onClick={() => void refresh()}
        >
          {t('refresh')}
        </Button>
      </header>
      {requestQuery.isPending && (
        <p role="status" data-testid="vehicles-loading">
          {t('loading')}
        </p>
      )}
      {requestQuery.isError && (
        <p role="alert">
          {t('stalePreview')} {errorText(requestQuery.error)}
        </p>
      )}
      {request && (
        <section
          aria-label={t('load')}
          className="flex flex-col gap-3 rounded-card border border-line bg-white p-5"
        >
          <h2 className="text-lg font-bold">
            {request.displayRef || request.publicRef}
          </h2>
          <p className="break-words">
            {request.origin?.locationName || t('unknown')} →{' '}
            {request.destination?.locationName || t('unknown')}
          </p>
          <p className="text-sm">
            {format(weight)} kg · {format(volume)} m³ ·{' '}
            {request.formattedEstimate || t('unknown')}
          </p>
          <details>
            <summary className="min-h-11 cursor-pointer py-3 text-sm underline">
              {t('facts')}
            </summary>
            <RequestFacts request={request} />
          </details>
        </section>
      )}
      <ToggleGroup
        type="single"
        variant="outline"
        value={path}
        aria-label={t('paths')}
        className="w-full flex-wrap justify-start"
        spacing={2}
        disabled={busy}
        onValueChange={(value) => {
          if (!value || busy) return;
          setPath(value);
          if (value === 'idle') setTripId('');
        }}
      >
        <ToggleGroupItem value="idle" className="min-h-11 px-4">
          {t('idle')}
        </ToggleGroupItem>
        <ToggleGroupItem value="travelling" className="min-h-11 px-4">
          {t('travelling')}
        </ToggleGroupItem>
      </ToggleGroup>
      {pooling.isError && <p role="alert">{t('discoveryFailure')}</p>}
      {request && request.freightStatus !== 'ACCEPTED' && (
        <p role="alert">{rt('freightBlock')}</p>
      )}
      {path === 'idle' ? (
        <section
          aria-labelledby="idle-title"
          className="flex flex-col gap-4 rounded-card border border-line bg-white p-5 sm:p-6"
        >
          <div className="flex flex-col gap-2">
            <h2 id="idle-title" className="text-xl font-bold">
              {t('idle')} ·{' '}
              {roster.isSuccess ? candidates.length : t('unknown')}
            </h2>
            <p className="text-sm text-ink-muted">{t('idleHelp')}</p>
          </div>
          {!measurements && request && <p role="alert">{t('measurements')}</p>}
          {roster.isFetching && <p role="status">{t('loading')}</p>}
          {roster.isError && (
            <div role="alert">
              <p>{errorText(roster.error)}</p>
              <Button
                variant="secondary"
                disabled={busy || roster.isFetching}
                onClick={() => void roster.refetch()}
              >
                {vt('m9d2338327cfd')}
              </Button>
            </div>
          )}
          {roster.isSuccess && !candidates.length && <p>{t('noIdle')}</p>}
          <div className="grid gap-3 lg:grid-cols-2">
            {candidates.map(({ vehicle }) => (
              <button
                type="button"
                key={vehicle.id}
                data-testid={`vehicle-option-${vehicle.registrationNumber}`}
                disabled={
                  busy ||
                  !fresh ||
                  !discoveryFresh ||
                  roster.isError ||
                  roster.isFetching
                }
                aria-pressed={selected?.vehicle.id === vehicle.id}
                onClick={() => setVehicleId(vehicle.id)}
                className="flex min-h-11 flex-col gap-2 rounded-card border border-line p-4 text-left focus-visible:outline-2 focus-visible:outline-rust disabled:opacity-60 aria-pressed:border-rust aria-pressed:bg-surface-subtle"
              >
                <span className="flex flex-wrap justify-between gap-2">
                  <strong className="break-words">
                    {vehicle.registrationNumber}
                  </strong>
                  <span className="text-sm">
                    {t(
                      selected?.vehicle.id === vehicle.id
                        ? 'selected'
                        : 'notSelected',
                    )}
                  </span>
                </span>
                <span className="text-sm text-ink-muted">
                  {vehicle.categoryName || t('candidate')} ·{' '}
                  {vehicle.bodyType
                    ? sourceText(
                        vehicle.bodyType.replace(/_/g, ' ').toLowerCase(),
                      )
                    : t('unknown')}
                </span>
                <span className="text-sm">
                  {t('capacity')}:{' '}
                  {format(
                    vehicle.capacity.payloadKg ||
                      vehicle.capacity.payloadTonnes * 1000,
                  )}{' '}
                  kg · {format(vehicle.capacity.volumeM3)} m³
                </span>
                <VehicleReferenceSummary modelId={vehicle.vehicleModelId} />
              </button>
            ))}
          </div>
          <div className="flex flex-col gap-3 rounded-card border border-line bg-surface-subtle p-4">
            <Button
              data-testid="continue-to-driver-btn"
              disabled={!canContinue || busy}
              aria-describedby={
                !canContinue ? 'vehicle-selection-help' : undefined
              }
              onClick={() => {
                if (canContinue && selected && !busy && inScope())
                  navigate(
                    `/transport-requests/${encodeURIComponent(request!.id)}/assign-driver?vehicleId=${encodeURIComponent(selected.vehicle.id)}`,
                  );
              }}
            >
              {t('continue')}
            </Button>
            <p id="vehicle-selection-help" role="status" className="text-sm">
              {t(selectedFit?.staticChecksPassed ? 'fitPassed' : 'fitPending')}
              {selectedFit?.reasons.map((code) => (
                <span className="block" key={code}>
                  {sourceText(fitReason(code))}
                </span>
              ))}
            </p>
          </div>
          <details
            open={fitOpen || fit.query.isError}
            onToggle={(event) => setFitOpen(event.currentTarget.open)}
          >
            <summary className="min-h-11 cursor-pointer py-3 font-semibold">
              {t('fit')}
            </summary>
            <VehicleFitPanel
              fit={fit}
              registrations={Object.fromEntries(
                evaluations.map((row) => [
                  row.vehicle.id,
                  row.vehicle.registrationNumber,
                ]),
              )}
            />
          </details>
          {blocked.length > 0 && (
            <details>
              <summary className="min-h-11 cursor-pointer py-3 font-semibold">
                {t('blocked')} · {blocked.length}
              </summary>
              <div className="flex flex-col gap-3">
                {blocked.map(({ vehicle, reasons }) => (
                  <section
                    key={vehicle.id}
                    data-testid={`vehicle-ineligible-${vehicle.registrationNumber}`}
                    className="rounded border border-line p-4"
                  >
                    <h3 className="font-semibold">
                      {vehicle.registrationNumber}
                    </h3>
                    <p className="text-sm">
                      {t('capacity')}:{' '}
                      {format(
                        vehicle.capacity.payloadKg ||
                          vehicle.capacity.payloadTonnes * 1000,
                      )}{' '}
                      kg · {format(vehicle.capacity.volumeM3)} m³
                    </p>
                    <ul className="list-inside list-disc text-sm">
                      {reasons.map((reason) => (
                        <li key={reason}>{sourceText(reason)}</li>
                      ))}
                    </ul>
                    <VehicleReferenceSummary modelId={vehicle.vehicleModelId} />
                  </section>
                ))}
              </div>
            </details>
          )}
        </section>
      ) : (
        <section aria-labelledby="pool-title" className="flex flex-col gap-4">
          <div className="flex flex-col gap-2 rounded-card border border-line bg-white p-5">
            <h2 id="pool-title" className="text-xl font-bold">
              {t('travelling')}
            </h2>
            <p className="text-sm">{t('poolHelp')}</p>
            <p className="text-sm text-ink-muted">
              {t('search', {
                radius:
                  pooling.data?.pickupSearch?.radiusM != null
                    ? pooling.data.pickupSearch.radiusM / 1000
                    : t('unknown'),
              })}
            </p>
            <p className="text-sm text-ink-muted">
              {t('gps', {
                accuracy:
                  pooling.data?.pickupSearch?.gpsMaximumAccuracyM ??
                  t('unknown'),
                age:
                  pooling.data?.pickupSearch?.gpsMaximumAgeSeconds ??
                  t('unknown'),
              })}
            </p>
          </div>
          {pooling.isPending && <p role="status">{t('loading')}</p>}
          {pooling.isSuccess && !trips.length && <p>{t('noTrips')}</p>}
          {!poolingAvailable && (
            <p role="status">
              {t('loadBlocked')}{' '}
              {load?.blocker &&
                `${sourceText(load.blocker.code)} · ${sourceText(load.blocker.responsibleRole)}`}
            </p>
          )}
          <div className="grid gap-3 lg:grid-cols-2">
            {trips.map((trip) => (
              <button
                type="button"
                key={trip.id}
                data-testid={`pooling-vehicle-${trip.registration_number}`}
                aria-pressed={tripId === trip.id}
                disabled={
                  busy ||
                  !fresh ||
                  request?.freightStatus !== 'ACCEPTED' ||
                  !discoveryFresh ||
                  !measurements ||
                  !trip.accepting_pool_loads ||
                  !poolingAvailable
                }
                onClick={() => setTripId(trip.id)}
                className="flex min-h-11 flex-col gap-2 rounded-card border border-line bg-white p-4 text-left focus-visible:outline-2 focus-visible:outline-rust disabled:opacity-60 aria-pressed:border-rust"
              >
                <strong className="break-words">
                  {trip.registration_number}
                </strong>
                <span className="text-sm">
                  {trip.public_ref || t('unknown')} ·{' '}
                  {trip.driver_name || t('unknown')}
                </span>
                <span className="text-sm">
                  {t('capacity')}:{' '}
                  {(() => {
                    const truck = evaluations.find(
                      (row) => row.vehicle.id === trip.vehicle_id,
                    )?.vehicle;
                    return truck
                      ? `${format(truck.capacity.payloadKg || truck.capacity.payloadTonnes * 1000)} kg · ${format(truck.capacity.volumeM3)} m³`
                      : t('unknown');
                  })()}
                </span>
                <span className="text-sm">
                  {t(
                    trip.accepting_pool_loads ? 'poolEnabled' : 'poolDisabled',
                  )}
                </span>
                <span className="text-sm">
                  {t(
                    trip.gpsReady === true
                      ? 'gpsReady'
                      : trip.gpsReady === false
                        ? 'gpsBlocked'
                        : 'gpsUnknown',
                  )}
                  {trip.gpsAccuracyM != null &&
                  Number.isFinite(trip.gpsAccuracyM)
                    ? ` · ${trip.gpsAccuracyM} m`
                    : ''}
                  {trip.gpsAgeSeconds != null &&
                  Number.isFinite(trip.gpsAgeSeconds)
                    ? ` · ${trip.gpsAgeSeconds} s`
                    : ''}
                </span>
                {trip.blocker && (
                  <span className="text-sm">
                    {t('reason')}: {sourceText(trip.blocker.code)} ·{' '}
                    {sourceText(trip.blocker.responsibleRole)}
                  </span>
                )}
              </button>
            ))}
          </div>
          {(offset > 0 || pooling.data?.pagination?.tripHasMore) && (
            <div className="flex flex-wrap gap-3">
              <Button
                variant="secondary"
                disabled={busy || !offset || pooling.isFetching}
                onClick={() => {
                  setOffset(0);
                  setTripId('');
                }}
              >
                {vt('mfdb3a6790618')}
              </Button>
              <Button
                variant="secondary"
                disabled={
                  busy ||
                  !pooling.data?.pagination?.tripHasMore ||
                  pooling.isFetching
                }
                onClick={() => {
                  const next = pooling.data?.pagination?.nextTripOffset;
                  if (next != null) {
                    setOffset(next);
                    setTripId('');
                  }
                }}
              >
                {vt('m9f7962fd424e')}
              </Button>
            </div>
          )}
          {tripId && (
            <ActivePooling
              businessId={businessId}
              userId={userId}
              initialRequestId={request!.id}
              initialTripId={tripId}
              lockSelection
              suspended={
                !fresh ||
                !discoveryFresh ||
                request?.freightStatus !== 'ACCEPTED'
              }
              onBusyChange={setBusy}
              onAdded={(savedTrip, assignmentId) => {
                if (inScope())
                  setCompleted({ tripId: savedTrip, assignmentId });
              }}
            />
          )}
        </section>
      )}
    </div>
  );
}
export default SelectVehiclePage;
