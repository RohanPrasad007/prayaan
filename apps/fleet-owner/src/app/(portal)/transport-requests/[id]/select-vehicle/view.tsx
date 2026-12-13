import { ActivePooling } from '@/components/pooling/ActivePooling';
import {
  useVehicleFit,
  VehicleFitPanel,
} from '@/features/vehicle-fit/VehicleFitPanel';
import { fitReason } from '@/features/vehicle-fit/service';
import { usePoolingDiscovery } from '@/components/pooling/usePoolingDiscovery';
import { useAuth } from '@/context/AuthContext';
import { apiOwnerRepository } from '@/api/repositories/apiOwner.repository';
import { VehicleReferenceSummary } from '@/features/vehicles/VehicleReferenceFields';
import React, { useState, useEffect } from 'react';
import { Link, useParams, useNavigate } from '@/lib/navigation';
import { transportRequestService } from '@/services/transportRequest.service';
import { vehicleService } from '@/services/vehicle.service';
import { TransportRequest, VehicleEligibilityResult } from '@/models';
import { Button } from '@/components/common/Button';
import { EmptyState } from '@/components/common/states';
import { ErrorState } from '@/components/common/states';
import { ROUTES } from '@/routes/paths';

export const SelectVehiclePage: React.FC = () => {
  const { id = '' } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { session } = useAuth();
  const userId = session?.user?.userId ?? session?.userId ?? '';
  const businessId = apiOwnerRepository.getActiveBusinessId() || '';
  const [poolTripOffset, setPoolTripOffset] = useState(0);
  const pooling = usePoolingDiscovery(businessId, userId, {
    requestId: id,
    tripOffset: poolTripOffset,
  });
  const fit = useVehicleFit(id, userId, businessId);
  const [selectedPoolingTripId, setSelectedPoolingTripId] = useState('');
  const [poolingBusy, setPoolingBusy] = useState(false);
  const [completedTripId, setCompletedTripId] = useState('');
  const [completedAssignmentId, setCompletedAssignmentId] = useState('');

  const [request, setRequest] = useState<TransportRequest | null>(null);
  const [evaluations, setEvaluations] = useState<VehicleEligibilityResult[]>(
    [],
  );
  const [selectedVehicleReg, setSelectedVehicleReg] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [notFound, setNotFound] = useState<boolean>(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    let isMounted = true;
    setIsLoading(true);
    setLoadError(null);
    setNotFound(false);
    setRequest(null);
    setEvaluations([]);
    setSelectedVehicleReg('');
    setSelectedPoolingTripId('');
    setPoolTripOffset(0);
    setCompletedTripId('');
    setCompletedAssignmentId('');
    setPoolingBusy(false);

    transportRequestService
      .getRequestById(id)
      .then(async (foundReq) => {
        if (!isMounted) return;
        if (!foundReq) {
          setNotFound(true);
          setIsLoading(false);
          return;
        }

        setRequest(foundReq);

        const payloadTonnes =
          foundReq.cargo.weightTonnes || foundReq.cargo.weightKg / 1000 || 0;
        const volumeM3 = foundReq.cargo.volumeM3 || 0;
        if (payloadTonnes <= 0 || volumeM3 <= 0) {
          setEvaluations([]);
          setSelectedVehicleReg('');
          setLoadError(
            'Cargo weight and volume are missing. Ask the seller to record measurements, then retry vehicle selection.',
          );
          setIsLoading(false);
          return;
        }

        const results = await vehicleService.checkEligibility({
          requiredPayloadTonnes: payloadTonnes,
          requiredVolumeM3: volumeM3,
        });

        if (!isMounted) return;
        setEvaluations(results);

        // Default select the first eligible vehicle if available
        const firstEligible = results.find((r) => r.isEligible);
        if (firstEligible) {
          setSelectedVehicleReg(firstEligible.vehicle.registrationNumber);
        }

        setIsLoading(false);
      })
      .catch((err) => {
        if (isMounted) {
          setLoadError(
            err instanceof Error
              ? err.message
              : 'Vehicle eligibility could not be checked.',
          );
          setIsLoading(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, [id, retryCount, businessId, userId]);

  if (notFound) {
    return (
      <EmptyState
        title="Transport Request Not Found"
        description={`Request "${id}" could not be located in the current Fleet workspace.`}
        actionLabel="← BACK TO REQUESTS"
        onAction={() => navigate(ROUTES.TRANSPORT_REQUESTS)}
      />
    );
  }

  const travellingTrips = pooling.data?.trips ?? [];
  const activeVehicleIds = new Set(travellingTrips.map((t) => t.vehicle_id));
  const eligibleVehicles = evaluations.filter(
    (e) => e.isEligible && !activeVehicleIds.has(e.vehicle.id),
  );
  const ineligibleVehicles = evaluations.filter(
    (e) => !e.isEligible && !activeVehicleIds.has(e.vehicle.id),
  );
  const poolingLoadAvailable =
    pooling.data?.requests.some(
      (r) => r.id === id && !r.hidden && r.planningEligible !== false,
    ) === true;
  if (completedTripId)
    return (
      <EmptyState
        title="Vehicle assigned to this order"
        description="The load is assigned to the existing trip and Driver. The updated route is saved and a Driver notification is queued."
        badgeText="Added"
        actionLabel="Open updated trip"
        onAction={() =>
          navigate(
            completedAssignmentId
              ? `/assignments/${encodeURIComponent(completedAssignmentId)}`
              : ROUTES.ASSIGNMENTS,
          )
        }
      />
    );

  const selectedIdleVehicle = eligibleVehicles.find(
    (e) => e.vehicle.registrationNumber === selectedVehicleReg,
  );
  const selectedFit =
    fit.query.isSuccess && !fit.query.isFetching
      ? fit.query.data.candidates.find(
          (item) => item.vehicleId === selectedIdleVehicle?.vehicle.id,
        )
      : undefined;
  const canContinue =
    !!selectedIdleVehicle &&
    selectedFit?.staticChecksPassed === true &&
    selectedFit.windowAssessment !== 'RECORDED_CONFLICT';

  const reqWeight =
    request?.cargo.weightTonnes ||
    (request?.cargo.weightKg ? request.cargo.weightKg / 1000 : null);
  const reqVolume = request?.cargo.volumeM3 || null;
  const reqBodyType = request?.requiredBodyType || 'Not specified';

  return (
    <div data-testid="select-vehicle-page" className="space-y-[14px]">
      <VehicleFitPanel
        key={`${id}:${userId}:${businessId}`}
        fit={fit}
        registrations={Object.fromEntries(
          evaluations.map((item) => [
            item.vehicle.id,
            item.vehicle.registrationNumber,
          ]),
        )}
      />
      <p className="text-sm text-ink-muted">
        Choose a travelling truck to review this pickup on its existing route,
        or an available truck to start a shared trip.
      </p>
      {/* ── Top Header ── */}
      <div>
        <Link
          to={`/transport-requests/${id}`}
          className="mb-1.5 inline-flex items-center gap-1 font-mono text-[10.5px] font-bold tracking-[0.08em] text-ink-muted uppercase no-underline hover:underline"
        >
          &larr; BACK TO REQUEST {request?.displayRef || id}
        </Link>
        <h1 className="m-0 font-archivo text-[26px] leading-[1.2] font-bold tracking-tight text-ink">
          SELECT A VEHICLE
        </h1>
        <p className="mt-1 mb-0 font-archivo text-[13.5px] leading-relaxed font-medium text-ink-muted">
          Need: {reqWeight == null ? 'weight not recorded' : `${reqWeight} t`} ·{' '}
          {reqVolume == null ? 'volume not recorded' : `${reqVolume} m³`} ·{' '}
          {reqBodyType}. Weight and volume are checked separately — passing one
          never offsets the other.
        </p>
      </div>

      {isLoading || (pooling.isPending && !!businessId && !!userId) ? (
        <div
          data-testid="vehicles-loading"
          className="p-8 text-center font-mono text-xs tracking-wider text-ink-muted uppercase"
        >
          Evaluating fleet availability and specifications...
        </div>
      ) : loadError ? (
        <ErrorState
          title="Could not check vehicle eligibility"
          description={loadError}
          retryLabel="Retry vehicle check"
          onRetry={() => setRetryCount((count) => count + 1)}
        />
      ) : (
        <div className="space-y-4">
          <section aria-label="Travelling trucks">
            <h2 className="mb-2 font-mono text-xs font-bold">
              TRAVELLING TRUCKS — REVIEW POOLING
            </h2>
            {pooling.isPending && <p>Checking travelling trucks…</p>}
            {pooling.isError && (
              <p role="alert">
                Travelling trucks could not be checked.{' '}
                <button type="button" onClick={() => void pooling.refetch()}>
                  Retry travelling trucks
                </button>
              </p>
            )}
            {pooling.isSuccess && travellingTrips.length === 0 && (
              <p>
                No travelling truck is available for another pickup under the
                current trip requirements on this page.
              </p>
            )}
            {(poolTripOffset > 0 || pooling.data?.pagination?.tripHasMore) && (
              <div className="flex gap-3">
                <Button
                  type="button"
                  disabled={poolingBusy || !poolTripOffset}
                  onClick={() => {
                    setPoolTripOffset(0);
                    setSelectedPoolingTripId('');
                  }}
                >
                  First travelling trucks
                </Button>
                <Button
                  type="button"
                  disabled={
                    poolingBusy || !pooling.data?.pagination?.tripHasMore
                  }
                  onClick={() => {
                    setPoolTripOffset(
                      pooling.data!.pagination!.nextTripOffset!,
                    );
                    setSelectedPoolingTripId('');
                  }}
                >
                  Next travelling trucks
                </Button>
              </div>
            )}
            {pooling.data?.requests.find((r) => r.id === id)?.blocker && (
              <p role="status">
                Planning blocker:{' '}
                {pooling.data.requests.find((r) => r.id === id)?.blocker?.code}{' '}
                ·{' '}
                {
                  pooling.data.requests.find((r) => r.id === id)?.blocker
                    ?.responsibleRole
                }
              </p>
            )}
            {travellingTrips.length > 0 && !poolingLoadAvailable && (
              <p role="status">
                This load cannot currently be planned for pooling. Check Seller
                packing, Buyer freight acceptance and whether it is already
                assigned or hidden.
              </p>
            )}
            <div className="space-y-2">
              {travellingTrips.map((trip) => (
                <button
                  key={trip.id}
                  type="button"
                  data-testid={`pooling-vehicle-${trip.registration_number}`}
                  aria-pressed={selectedPoolingTripId === trip.id}
                  disabled={
                    poolingBusy ||
                    !trip.accepting_pool_loads ||
                    !poolingLoadAvailable
                  }
                  onClick={() => {
                    setSelectedPoolingTripId(trip.id);
                    setSelectedVehicleReg('');
                  }}
                  className="block w-full rounded-card border border-line bg-white p-4 text-left disabled:opacity-60"
                >
                  <span className="block font-bold">
                    {trip.registration_number} · Travelling
                  </span>
                  <span className="block">
                    Existing Driver: {trip.driver_name} · {trip.public_ref}
                  </span>
                  <span className="block">
                    {trip.accepting_pool_loads
                      ? 'Review route and remaining capacity for this pickup →'
                      : 'Fleet has stopped accepting additional loads on this truck'}
                  </span>
                </button>
              ))}
            </div>
          </section>
          {!selectedPoolingTripId && (
            <>
              {/* ── Section 1: Eligible Vehicles ── */}
              <div>
                <div className="mb-2.5 font-mono text-[11px] font-bold tracking-[0.09em] text-ink-muted uppercase">
                  AVAILABLE TRUCKS ({eligibleVehicles.length})
                </div>

                {eligibleVehicles.length === 0 ? (
                  <div className="rounded-card border border-dashed border-line bg-white p-4 text-center font-archivo text-xs text-ink-muted">
                    No idle truck is available. You can review a travelling
                    truck above to add this load to its existing route.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {eligibleVehicles.map((item) => {
                      const v = item.vehicle;
                      const isSelected =
                        selectedVehicleReg === v.registrationNumber;

                      return (
                        <button
                          type="button"
                          key={v.id}
                          data-testid={`vehicle-option-${v.registrationNumber}`}
                          disabled={poolingBusy}
                          onClick={() => {
                            setSelectedPoolingTripId('');
                            setSelectedVehicleReg(v.registrationNumber);
                          }}
                          aria-pressed={isSelected}
                          className={`flex w-full cursor-pointer items-start gap-3.5 rounded-card bg-white p-4 text-left transition-all duration-100 focus-visible:outline-2 focus-visible:outline-rust ${
                            isSelected
                              ? 'border-2 border-rust shadow-[0_2px_4px_rgba(194,65,12,0.12)]'
                              : 'border border-line hover:border-ink-muted'
                          }`}
                        >
                          <div className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 border-rust bg-white">
                            {isSelected && (
                              <div className="h-2.5 w-2.5 rounded-full bg-rust" />
                            )}
                          </div>

                          <div className="flex-1">
                            <div className="mb-1 flex items-center justify-between">
                              <span className="font-mono text-[15px] font-bold text-ink">
                                {v.registrationNumber}
                              </span>
                              <span className="inline-flex items-center rounded-md border border-sage bg-[#E3F2E7] px-2 py-0.5 font-mono text-[10px] font-bold tracking-wider text-sage uppercase">
                                Verified RC
                              </span>
                            </div>

                            <div className="mb-2 font-archivo text-xs text-ink-muted">
                              {v.categoryName || 'Vehicle'} ·{' '}
                              {v.bodyType.replace(/_/g, ' ').toLowerCase()} ·
                              payload {v.capacity.payloadTonnes} t ·{' '}
                              {v.capacity.volumeM3} m³
                            </div>
                            <VehicleReferenceSummary
                              modelId={v.vehicleModelId}
                            />

                            <div className="flex flex-wrap gap-1.5">
                              <span className="inline-flex items-center rounded-md border border-sage bg-white px-2 py-0.5 font-mono text-[11px] text-sage">
                                ✓ Weight {reqWeight ?? 'not recorded'} &le;{' '}
                                {v.capacity.payloadTonnes} t
                              </span>
                              <span className="inline-flex items-center rounded-md border border-sage bg-white px-2 py-0.5 font-mono text-[11px] text-sage">
                                ✓ Volume {reqVolume ?? 'not recorded'} &le;{' '}
                                {v.capacity.volumeM3} m³
                              </span>
                              <span className="inline-flex items-center rounded-md border border-sage bg-white px-2 py-0.5 font-mono text-[11px] text-sage">
                                Available now · advisory
                              </span>
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* ── Section 2: Ineligible Vehicles (cannot be selected) ── */}
              <div>
                <div className="mb-2.5 font-mono text-[11px] font-bold tracking-[0.09em] text-ink-muted uppercase">
                  NOT ELIGIBLE ({ineligibleVehicles.length}) — CANNOT BE
                  SELECTED
                </div>

                <div className="space-y-2.5">
                  {ineligibleVehicles.map((item) => {
                    const v = item.vehicle;
                    return (
                      <div
                        key={v.id}
                        data-testid={`vehicle-ineligible-${v.registrationNumber}`}
                        className="flex cursor-not-allowed items-start gap-3.5 rounded-card border border-line bg-sand-canvas/50 p-4 opacity-85"
                      >
                        <div className="mt-0.5 h-5 w-5 shrink-0 rounded-full border-2 border-dashed border-[#A89A8E] bg-transparent" />

                        <div className="flex-1">
                          <div className="mb-1 flex items-center justify-between">
                            <span className="font-mono text-[14.5px] font-bold text-ink-muted">
                              {v.registrationNumber}
                            </span>
                            <span className="inline-flex items-center rounded-md border border-red-interlock bg-[#FBE3E1] px-2 py-0.5 font-mono text-[10px] font-bold tracking-wider text-[#9B1313] uppercase">
                              Ineligible
                            </span>
                          </div>

                          <div className="mb-2 font-archivo text-xs text-ink-muted">
                            {v.categoryName || 'Vehicle'} · payload{' '}
                            {v.capacity.payloadTonnes} t · {v.capacity.volumeM3}{' '}
                            m³
                          </div>
                          <VehicleReferenceSummary modelId={v.vehicleModelId} />

                          <div className="flex flex-wrap gap-1.5">
                            {item.reasons.map((r: string, i: number) => (
                              <span
                                key={i}
                                className="inline-flex items-center rounded-md border border-red-interlock bg-white px-2 py-0.5 font-mono text-[11px] text-red-interlock"
                              >
                                ✕ {r}
                              </span>
                            ))}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </>
          )}
          {selectedPoolingTripId && (
            <ActivePooling
              businessId={businessId}
              userId={userId}
              initialRequestId={id}
              initialTripId={selectedPoolingTripId}
              lockSelection
              onBusyChange={setPoolingBusy}
              onAdded={(tripId, assignmentId) => {
                setCompletedTripId(tripId);
                setCompletedAssignmentId(assignmentId || '');
              }}
            />
          )}
          {/* ── Navigation Action ── */}
          {!selectedPoolingTripId && (
            <div className="flex justify-end pt-3">
              <Button
                variant="primary"
                data-testid="continue-to-driver-btn"
                disabled={!canContinue || poolingBusy}
                aria-describedby={
                  !canContinue ? 'vehicle-selection-help' : undefined
                }
                onClick={() => {
                  if (canContinue && !poolingBusy) {
                    navigate(
                      `/transport-requests/${id}/assign-driver?vehicleId=${encodeURIComponent(
                        selectedVehicleReg,
                      )}`,
                    );
                  }
                }}
                className="h-11 px-8 text-[12.5px] uppercase"
              >
                CONTINUE TO DRIVER &rarr;
              </Button>
            </div>
          )}
          {!selectedPoolingTripId && !canContinue && (
            <p
              id="vehicle-selection-help"
              role="status"
              className="text-right font-archivo text-xs text-ink-muted"
            >
              Select an eligible vehicle with a current passing advisory check
              and no recorded window conflict before continuing. No capacity is
              reserved.
              {selectedFit?.reasons.map((code) => (
                <span className="block" key={code}>
                  {fitReason(code)}
                </span>
              ))}
            </p>
          )}

          {!selectedPoolingTripId && (
            <>
              {/* ── Explanatory Reference Card (PRD 4.2: Assumptions explicitly documented) ── */}
              <div className="mt-4 space-y-2 rounded-card border border-ink/20 bg-white p-5">
                <div className="font-mono text-[10.5px] font-bold tracking-[0.09em] text-rust uppercase">
                  HOW ELIGIBILITY IS CHECKED
                </div>
                <div className="space-y-2 divide-y divide-dotted divide-line font-archivo text-xs text-ink-muted">
                  <div className="flex justify-between pt-1">
                    <span className="font-bold text-ink">
                      Weight and volume are separate checks:
                    </span>
                    <span>
                      Passing one never offsets the other (both thresholds must
                      strictly be met).
                    </span>
                  </div>
                  <div className="flex justify-between pt-2">
                    <span className="font-bold text-ink">
                      RC Compliance state:
                    </span>
                    <span>
                      Only trucks with verified registration certificates
                      qualify.
                    </span>
                  </div>
                  <div className="flex justify-between pt-2">
                    <span className="font-bold text-ink">
                      Scheduling overlap conflicts:
                    </span>
                    <span>
                      Travelling trucks are reviewed against their existing
                      route and capacity. Other active assignments cannot start
                      a second overlapping trip.
                    </span>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
};

export default SelectVehiclePage;
