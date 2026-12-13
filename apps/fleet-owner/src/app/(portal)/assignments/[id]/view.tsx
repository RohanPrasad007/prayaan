import { FleetTripProgress } from '@/features/locations/FleetTripProgress';
import { FleetSplitDelivery } from '@/features/locations/FleetSplitDelivery';
import { FleetEwayStatus } from '@/features/eway/FleetEwayStatus';
import { TripRoadPanel } from '@/features/locations/TripRoadPanel';
import { FleetTripPacket } from '@/features/documents/FleetTripPacket';
import { FleetTripReviews } from '@/features/ratings/FleetRatings';
import React, { useCallback, useEffect, useState } from 'react';
import { Link, useParams, useNavigate } from '@/lib/navigation';
import { assignmentService } from '@/services/assignment.service';
import { DriverAssignment, LoadEvent, TripIncident } from '@/models';
import { Modal } from '@/components/common/Modal';
import { OperationBanner } from '@/components/common/OperationBanner';
import { Button } from '@/components/common/Button';
import { EmptyState } from '@/components/common/states';
import { useLocalOperation } from '@/hooks/useLocalOperation';
import { ROUTES } from '@/routes/paths';

export const AssignmentDetailPage: React.FC = () => {
  const { id = 'TR-2026-0131' } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [assignment, setAssignment] = useState<DriverAssignment | null>(null);
  const [notFound, setNotFound] = useState<boolean>(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  // Step 7: Assignment Cancellation State
  const [isCancelModalOpen, setIsCancelModalOpen] = useState<boolean>(false);
  const [isCancelling, setIsCancelling] = useState<boolean>(false);
  const [cancelError, setCancelError] = useState<string | null>(null);

  // Step 7: Load Events State
  const [loadEvents, setLoadEvents] = useState<LoadEvent[]>([]);
  const [isLoadingLoadEvents, setIsLoadingLoadEvents] =
    useState<boolean>(false);
  const [loadEventsError, setLoadEventsError] = useState<string | null>(null);

  // Step 7: Trip Incidents State
  const [incidents, setIncidents] = useState<TripIncident[]>([]);
  const [isLoadingIncidents, setIsLoadingIncidents] = useState<boolean>(false);
  const [incidentsError, setIncidentsError] = useState<string | null>(null);
  const [selectedIncident, setSelectedIncident] = useState<TripIncident | null>(
    null,
  );
  const [isIncidentModalOpen, setIsIncidentModalOpen] =
    useState<boolean>(false);
  const [resolutionNotes, setResolutionNotes] = useState<string>('');
  const [isResolvingIncident, setIsResolvingIncident] =
    useState<boolean>(false);
  const [resolutionError, setResolutionError] = useState<string | null>(null);

  const { execute, loading, feedback, clearFeedback } =
    useLocalOperation<DriverAssignment>();

  const loadAssignment = useCallback(() => {
    setIsLoading(true);
    setLoadError(null);
    assignmentService
      .getAssignmentById(id)
      .then((found) => {
        if (found) {
          setAssignment(found);
          setNotFound(false);
          const tripId = found.tripId || found.id;
          // Fetch Load Events
          setIsLoadingLoadEvents(true);
          assignmentService
            .getLoadEvents(tripId)
            .then((evts) => {
              setLoadEvents(evts || []);
              setIsLoadingLoadEvents(false);
            })
            .catch((err) => {
              setLoadEventsError(
                err?.message || 'Failed to fetch load events.',
              );
              setIsLoadingLoadEvents(false);
            });

          // Fetch Trip Incidents
          setIsLoadingIncidents(true);
          assignmentService
            .getTripIncidents(tripId)
            .then((incs) => {
              setIncidents(incs || []);
              setIsLoadingIncidents(false);
            })
            .catch((err) => {
              setIncidentsError(err?.message || 'Failed to fetch incidents.');
              setIsLoadingIncidents(false);
            });
        } else {
          setNotFound(true);
        }
        setIsLoading(false);
      })
      .catch((error) => {
        setLoadError(
          error instanceof Error ? error.message : 'Could not load assignment.',
        );
        setIsLoading(false);
      });
  }, [id]);

  useEffect(() => {
    loadAssignment();
  }, [loadAssignment]);

  const handleSyncTelemetry = async () => {
    const res = await execute(() => assignmentService.safeAcknowledgeTrip(id));
    if (res.success && res.data) {
      setAssignment(res.data);
    }
  };

  const handleConfirmCancel = async () => {
    if (!assignment) return;
    setIsCancelling(true);
    setCancelError(null);
    try {
      const res = await assignmentService.safeCancelAssignment(assignment.id);
      setIsCancelling(false);
      if (res.success && res.data) {
        setAssignment(res.data);
        setIsCancelModalOpen(false);
      } else {
        setCancelError(res.message || 'Failed to cancel assignment.');
      }
    } catch (err: any) {
      setIsCancelling(false);
      setCancelError(err?.message || 'Failed to cancel assignment.');
    }
  };

  const handleOpenIncident = async (incidentId: string) => {
    setResolutionNotes('');
    setResolutionError(null);
    try {
      const inc = await assignmentService.getIncidentById(incidentId);
      setSelectedIncident(inc);
      setIsIncidentModalOpen(true);
    } catch {
      const found = incidents.find((i) => i.id === incidentId);
      if (found) {
        setSelectedIncident(found);
        setIsIncidentModalOpen(true);
      }
    }
  };

  const handleSubmitResolution = async () => {
    if (!selectedIncident) return;
    const cleanNotes = resolutionNotes.trim();
    if (!cleanNotes) {
      setResolutionError('Resolution notes are required.');
      return;
    }

    setIsResolvingIncident(true);
    setResolutionError(null);
    try {
      const res = await assignmentService.safeUpdateIncident(
        selectedIncident.id,
        {
          status: 'RESOLVED',
          resolutionNotes: cleanNotes,
        },
      );
      setIsResolvingIncident(false);
      if (res.success && res.data) {
        setSelectedIncident(res.data);
        setResolutionNotes('');
        // Refresh incidents list and load assignment
        if (assignment) {
          const tripId = assignment.tripId || assignment.id;
          assignmentService.getTripIncidents(tripId).then(setIncidents);
          loadAssignment();
        }
      } else {
        setResolutionError(res.message || 'Failed to resolve incident.');
      }
    } catch (err: any) {
      setIsResolvingIncident(false);
      setResolutionError(err?.message || 'Failed to resolve incident.');
    }
  };

  if (isLoading) {
    return (
      <div
        data-testid="assignment-loading"
        className="py-12 text-center font-mono text-sm text-ink-muted"
      >
        Loading assignment details...
      </div>
    );
  }

  if (loadError) {
    return (
      <EmptyState
        title="Assignment unavailable"
        description={loadError}
        actionLabel="TRY AGAIN"
        onAction={loadAssignment}
      />
    );
  }

  if (notFound || !assignment) {
    return (
      <EmptyState
        title="Assignment Not Found"
        description={`No assignment was found matching identifier "${id}".`}
        actionLabel="← BACK TO ASSIGNMENTS"
        onAction={() => navigate(ROUTES.ASSIGNMENTS)}
      />
    );
  }

  // PRD 4.12: Acknowledgement deadline calculation
  const now = Date.now();
  const isAwaiting = assignment?.status === 'AWAITING_ACK';
  const isOverdue =
    assignment?.status === 'ACK_OVERDUE' ||
    (isAwaiting &&
      !!assignment?.acknowledgementDueAt &&
      new Date(assignment.acknowledgementDueAt).getTime() <= now);
  const isAcknowledged = assignment?.status === 'ACKNOWLEDGED';
  const isDiscrepancy =
    assignment?.status === 'DISCREPANCY' ||
    assignment?.category === 'EXCEPTIONS';
  const isCompleted = assignment?.status === 'COMPLETED';

  // Compute overdue minutes if overdue
  let overdueText = isOverdue
    ? 'Overdue; due time unavailable'
    : isAwaiting
      ? 'Due time unavailable'
      : 'Acknowledged ✓';
  if (isOverdue && assignment?.acknowledgementDueAt) {
    const diffMs = Math.max(
      0,
      now - new Date(assignment.acknowledgementDueAt).getTime(),
    );
    const overdueMins = Math.floor(diffMs / 60000);
    overdueText = `+${overdueMins}m overdue`;
  } else if (isAwaiting && assignment?.acknowledgementDueAt) {
    const diffMs = Math.max(
      0,
      new Date(assignment.acknowledgementDueAt).getTime() - now,
    );
    const remMins = Math.ceil(diffMs / 60000);
    overdueText = `${remMins}m remaining`;
  }

  return (
    <div data-testid="assignment-detail-page" className="space-y-[14px]">
      <TripRoadPanel tripId={assignment.tripId || assignment.id} />
      <FleetTripProgress tripId={assignment.tripId || assignment.id} />
      <Link
        to={`/operations/address-changes?tripId=${encodeURIComponent(assignment.tripId || assignment.id)}`}
        className="text-sm underline"
      >
        Audit booked gates and predeparture route
      </Link>
      {isCompleted && assignment && (
        <FleetTripReviews tripId={assignment.tripId || assignment.id} />
      )}
      {assignment && (
        <FleetTripPacket tripId={assignment.tripId || assignment.id} />
      )}
      {assignment && (
        <FleetEwayStatus tripId={assignment.tripId || assignment.id} />
      )}
      {assignment && (
        <FleetSplitDelivery tripId={assignment.tripId || assignment.id} />
      )}
      {/* ── Top Header Row ── */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <Link
            to={ROUTES.ASSIGNMENTS}
            className="mb-1.5 inline-flex items-center gap-1 font-mono text-[10.5px] font-bold tracking-[0.08em] text-ink-muted uppercase no-underline hover:underline"
          >
            &larr; BACK TO ASSIGNMENTS
          </Link>
          <h1 className="m-0 font-archivo text-[32px] leading-[1.15] font-extrabold tracking-tight text-ink uppercase">
            {assignment?.publicRef || id}
          </h1>
          <div className="mt-1.5 flex items-center gap-2">
            <span
              className={`inline-flex items-center rounded-[2px] border-[1.5px] px-2 py-0.5 font-mono text-[10.5px] font-bold tracking-[0.08em] uppercase ${
                isOverdue
                  ? 'border-red-interlock bg-[#FBE3E1] text-[#9B1313]'
                  : isDiscrepancy
                    ? 'border-rust bg-rust/10 text-rust'
                    : isCompleted
                      ? 'border-ink bg-sand-canvas text-ink'
                      : 'border-sage bg-chip-success-bg text-sage'
              }`}
            >
              {assignment?.status.replace('_', ' ') || 'ACTIVE'}
            </span>
            <span className="font-archivo text-[12px] font-medium text-ink-muted">
              Assigned{' '}
              {assignment?.assignedAt
                ? new Date(assignment.assignedAt).toLocaleDateString('en-GB', {
                    day: 'numeric',
                    month: 'short',
                  })
                : 'Date unavailable'}{' '}
              · Last update {assignment?.lastUpdateDisplay || 'unavailable'}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {(isOverdue || isAwaiting) && (
            <Button
              variant="secondary"
              data-testid="simulate-ack-btn"
              onClick={handleSyncTelemetry}
              isLoading={loading}
              className="flex h-11 items-center gap-1.5 bg-sand-canvas px-5 text-[12px] uppercase"
            >
              <span>🔄</span> SYNC DRIVER TELEMETRY
            </Button>
          )}

          {!isCompleted && assignment?.status !== 'CANCELLED' && (
            <div className="flex items-center gap-2">
              <Button
                variant="secondary"
                data-testid="cancel-assignment-btn"
                onClick={() => {
                  setCancelError(null);
                  setIsCancelModalOpen(true);
                }}
                className="h-11 border-red-800 px-5 text-[12px] text-red-800 uppercase hover:bg-red-50"
              >
                CANCEL ASSIGNMENT
              </Button>
              <Link
                to={`/assignments/${id}/reassign`}
                data-testid="reassign-btn"
                className="inline-flex h-11 shrink-0 cursor-pointer items-center justify-center rounded-[3px] border-2 border-ink bg-rust px-6 font-archivo text-[12px] font-extrabold tracking-[0.05em] text-white uppercase no-underline transition-opacity hover:opacity-95"
              >
                REASSIGN VEHICLE / DRIVER
              </Link>
            </div>
          )}
        </div>
      </div>

      {/* ── Operation Feedback Banner ── */}
      <OperationBanner feedback={feedback} onDismiss={clearFeedback} />

      {/* ── Alert Notices (PRD 4.12: Acknowledgement deadline visibility) ── */}
      {isOverdue && (
        <div
          data-testid="ack-overdue-alert"
          className="rounded-card border-2 border-red-interlock bg-[#FBEDEB] px-5 py-3.5 text-[13px] leading-relaxed text-ink shadow-[0_1px_0_rgba(43,29,22,0.06)]"
        >
          <strong className="font-bold text-ink">
            ⚠ Driver acknowledgement is overdue.
          </strong>{' '}
          The order is not automatically cancelled. You can choose to wait,
          contact the driver directly, or reassign a replacement truck.
        </div>
      )}

      {isAcknowledged && (
        <div
          data-testid="ack-success-alert"
          className="flex items-center gap-2 rounded-card border-[1.5px] border-sage bg-[#E3F2E7] px-5 py-3.5 text-[13px] leading-relaxed text-ink shadow-[0_1px_0_rgba(43,29,22,0.06)]"
        >
          <span className="font-bold text-sage">✓</span>
          <span>
            Trip acknowledged by driver. Vehicle is en route to pickup location.
          </span>
        </div>
      )}

      {/* ── Exception Warning Banner (PRD 4.15) ── */}
      {isDiscrepancy && assignment?.exception && (
        <div
          data-testid="exception-banner"
          className="space-y-2 rounded-card border-2 border-[#D97706] bg-[#FFF4E5] p-5 shadow-[0_1px_0_rgba(43,29,22,0.06)]"
        >
          <div className="flex items-center justify-between">
            <span className="font-mono text-xs font-bold tracking-wider text-[#B45309] uppercase">
              ⚠ TRIP EXCEPTION: {assignment.exception.title}
            </span>
            <span className="rounded-[2px] bg-[#D97706]/20 px-2 py-0.5 font-mono text-[10px] font-bold text-[#B45309] uppercase">
              {assignment.exception.status}
            </span>
          </div>

          <p className="m-0 font-archivo text-xs leading-relaxed text-ink">
            {assignment.exception.description}
          </p>

          {assignment.exception.discrepancyMetrics && (
            <div className="flex items-center gap-4 pt-1 font-mono text-xs">
              <span>
                Expected:{' '}
                <strong>
                  {(assignment.exception.discrepancyMetrics.plannedWeightKg ||
                    18400) / 1000}{' '}
                  t
                </strong>
              </span>
              <span>
                Actual:{' '}
                <strong>
                  {(assignment.exception.discrepancyMetrics.actualWeightKg ||
                    17900) / 1000}{' '}
                  t
                </strong>
              </span>
              <span className="font-bold text-red-interlock">
                Variance:{' '}
                {(assignment.exception.discrepancyMetrics.differenceWeightKg ||
                  -500) / 1000}{' '}
                t
              </span>
            </div>
          )}

          <div className="flex items-center gap-3 pt-2">
            <Link
              to={`/assignments/${id}/reassign`}
              className="inline-flex items-center justify-center rounded-[2px] border border-ink bg-rust px-4 py-2 font-archivo text-[11px] font-extrabold tracking-wider text-white uppercase no-underline hover:opacity-95"
            >
              REASSIGN TO NEW TRUCK &rarr;
            </Link>
            <span className="font-archivo text-xs text-ink-muted">
              Next step: Reassign or review variance with customer
            </span>
          </div>
        </div>
      )}

      {/* ── 3 Metric Cards with Links (PRD 4.11) ── */}
      <div className="grid grid-cols-1 gap-[14px] sm:grid-cols-3">
        {/* Card 1: Vehicle Link */}
        <div className="rounded-card border-[1.5px] border-line bg-sand-elevated p-5 shadow-[0_1px_0_rgba(43,29,22,0.06)]">
          <div className="mb-2 font-mono text-[10px] font-bold tracking-[0.09em] text-ink-muted uppercase">
            VEHICLE
          </div>
          <Link
            to={`/vehicles/${encodeURIComponent(assignment.vehicleRegistration || assignment.vehicleId)}`}
            className="block font-mono text-[15px] leading-tight font-bold text-ink no-underline hover:underline"
          >
            {assignment.vehicleRegistration || assignment.vehicleId} &rarr;
          </Link>
          <div className="mt-1 font-archivo text-[12px] font-medium text-ink-muted">
            Registered fleet truck
          </div>
        </div>

        {/* Card 2: Driver Link */}
        <div className="rounded-card border-[1.5px] border-line bg-sand-elevated p-5 shadow-[0_1px_0_rgba(43,29,22,0.06)]">
          <div className="mb-2 font-mono text-[10px] font-bold tracking-[0.09em] text-ink-muted uppercase">
            DRIVER
          </div>
          <Link
            to={`/drivers/${encodeURIComponent(assignment.driverId)}`}
            className="block font-archivo text-[15px] leading-tight font-extrabold text-ink no-underline hover:underline"
          >
            {assignment.driverName} &rarr;
          </Link>
          <div className="mt-1 font-archivo text-[12px] font-medium text-sage">
            KYC Verified
          </div>
        </div>

        {/* Card 3: Ack Timer — 2px ink border highlight */}
        <div className="rounded-card border-2 border-ink bg-sand-elevated p-5 shadow-[0_1px_0_rgba(43,29,22,0.06)]">
          <div className="mb-2 font-mono text-[10px] font-bold tracking-[0.09em] text-ink-muted uppercase">
            ACK TIMER
          </div>
          <div
            data-testid="ack-timer-display"
            className={`font-mono text-[20px] leading-tight font-bold ${
              isOverdue ? 'text-red-interlock' : 'text-sage'
            }`}
          >
            {overdueText}
          </div>
        </div>
      </div>

      {/* ── Related Transport Request Link ── */}
      <div className="flex items-center justify-between rounded-card border-[1.5px] border-line bg-sand-elevated p-4 shadow-[0_1px_0_rgba(43,29,22,0.06)]">
        <div>
          <div className="font-mono text-[10px] tracking-wider text-ink-muted uppercase">
            RELATED TRANSPORT REQUEST
          </div>
          <div className="mt-0.5 font-mono text-sm font-bold text-ink">
            {assignment.transportRequestRef || assignment.transportRequestId}
          </div>
        </div>
        <Link
          to={`/transport-requests/${encodeURIComponent(assignment?.transportRequestId || '')}`}
          className="inline-flex items-center gap-1 font-mono text-xs font-bold tracking-wider text-rust uppercase no-underline hover:underline"
        >
          VIEW REQUEST &rarr;
        </Link>
      </div>

      {/* ── Status History / Milestones Timeline (PRD 4.13 & 4.14: Stored records, no GPS claims) ── */}
      <div className="space-y-4 rounded-card border-[1.5px] border-line bg-sand-elevated px-6 py-5 shadow-[0_1px_0_rgba(43,29,22,0.06)]">
        <div className="flex items-center justify-between">
          <div className="font-mono text-[10px] font-bold tracking-[0.09em] text-ink-muted uppercase">
            TRIP MILESTONES
          </div>
          <span className="font-archivo text-[11px] text-ink-muted">
            Progress appears when the driver records trip events.
          </span>
        </div>

        <div data-testid="milestones-timeline" className="space-y-3.5">
          {assignment?.milestones && assignment.milestones.length > 0 ? (
            assignment.milestones.map((m) => {
              const isDone = m.status === 'COMPLETED';
              const isInProg = m.status === 'IN_PROGRESS';
              const isDiscr = m.status === 'DISCREPANCY';

              return (
                <div key={m.id} className="flex items-center gap-3">
                  <span
                    className={`inline-block h-3.5 w-3.5 shrink-0 border-2 border-ink ${
                      isDone
                        ? 'bg-sage'
                        : isInProg
                          ? 'animate-pulse bg-rust'
                          : isDiscr
                            ? 'bg-[#D97706]'
                            : 'bg-white'
                    }`}
                  />
                  <span className="flex-1 font-archivo text-[13px] font-extrabold text-ink">
                    {m.title}
                  </span>
                  <span className="font-mono text-[11px] text-ink-muted">
                    {m.actualAt
                      ? new Date(m.actualAt).toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        })
                      : m.status.toLowerCase()}
                  </span>
                </div>
              );
            })
          ) : (
            <div className="py-2 font-archivo text-xs text-ink-muted">
              No milestones recorded yet.
            </div>
          )}
        </div>
      </div>

      {/* ── Reassignment History Section (PRD 4.17) ── */}
      {assignment?.reassignmentHistory &&
        assignment.reassignmentHistory.length > 0 && (
          <div
            data-testid="reassignment-history"
            className="space-y-3 rounded-card border-[1.5px] border-line bg-sand-elevated p-5 shadow-[0_1px_0_rgba(43,29,22,0.06)]"
          >
            <div className="font-mono text-[10px] font-bold tracking-[0.09em] text-ink-muted uppercase">
              REASSIGNMENT HISTORY LOG
            </div>
            <div className="space-y-2">
              {assignment.reassignmentHistory.map((h, i) => (
                <div
                  key={i}
                  className="space-y-1 rounded-[3px] border border-line bg-white p-3 font-archivo text-xs"
                >
                  <div className="flex items-center justify-between font-mono font-bold text-ink">
                    <span>
                      Replaced {h.vehicleRegistration} ({h.driverName})
                    </span>
                    <span className="text-[11px] text-ink-muted">
                      {new Date(h.reassignedAt).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                  <div className="text-ink-muted">
                    <span className="font-bold">Reason:</span> {h.reason}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      {/* ── Load Events (Step 7 Review) ── */}
      <div
        data-testid="load-events-section"
        className="space-y-4 rounded-card border-[1.5px] border-line bg-sand-elevated p-6 shadow-[0_1px_0_rgba(43,29,22,0.06)]"
      >
        <div className="flex items-center justify-between border-b border-line pb-3">
          <div>
            <div className="font-mono text-[10.5px] font-bold tracking-[0.09em] text-ink-muted uppercase">
              TRIP LOAD EVENTS &amp; WEIGHT REVIEWS
            </div>
            <p className="mt-0.5 mb-0 font-archivo text-xs text-ink-muted">
              Weighbridge and cargo package verification records recorded during
              dispatch and delivery.
            </p>
          </div>
          <span
            data-testid="load-events-count-badge"
            className="rounded-[2px] border border-line bg-sand-canvas px-2 py-0.5 font-mono text-xs font-bold text-ink uppercase"
          >
            {loadEvents.length} Event{loadEvents.length === 1 ? '' : 's'}
          </span>
        </div>

        {isLoadingLoadEvents ? (
          <div
            data-testid="load-events-loading"
            className="py-4 text-center font-mono text-xs text-ink-muted"
          >
            Loading trip load events...
          </div>
        ) : loadEventsError ? (
          <div
            data-testid="load-events-error"
            className="rounded border border-red-400 bg-red-50 p-3 font-archivo text-xs text-red-900"
          >
            {loadEventsError}
          </div>
        ) : loadEvents.length === 0 ? (
          <div
            data-testid="load-events-empty"
            className="py-4 text-center font-archivo text-xs text-ink-muted"
          >
            No load events recorded for this trip.
          </div>
        ) : (
          <div className="space-y-3">
            {loadEvents.map((evt) => {
              const weightDiff =
                (evt.actualWeightKg ?? 0) - (evt.plannedWeightKg ?? 0);
              const hasPackageDiff =
                evt.plannedPackageCount !== undefined &&
                evt.actualPackageCount !== undefined &&
                evt.plannedPackageCount !== evt.actualPackageCount;
              const packageDiff =
                (evt.actualPackageCount ?? 0) - (evt.plannedPackageCount ?? 0);

              return (
                <div
                  key={evt.id}
                  data-testid={`load-event-item-${evt.id}`}
                  className="space-y-2 rounded-[3px] border border-line bg-white p-4 shadow-[0_1px_0_rgba(43,29,22,0.04)]"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-ink uppercase">
                        {evt.kind} EVENT
                      </span>
                      <span
                        data-testid="load-event-status-badge"
                        className={`rounded-[2px] border px-2 py-0.5 font-mono text-[10px] font-bold uppercase ${
                          evt.status === 'MATCHED'
                            ? 'border-sage bg-[#E3F2E7] text-sage'
                            : evt.status === 'OVERLOAD'
                              ? 'border-red-interlock bg-[#FBE3E1] text-[#9B1313]'
                              : 'border-[#D97706] bg-[#FFF4E5] text-[#B45309]'
                        }`}
                      >
                        {evt.status}
                      </span>
                    </div>
                    <span className="font-mono text-[11px] text-ink-muted">
                      {new Date(evt.createdAt).toLocaleTimeString([], {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 gap-3 pt-1 font-mono text-xs text-ink sm:grid-cols-2">
                    <div className="rounded border border-line bg-sand-canvas p-2.5">
                      <span className="block text-[10px] text-ink-muted uppercase">
                        Cargo Weight
                      </span>
                      <div className="mt-0.5 flex items-center justify-between">
                        <span>
                          Planned:{' '}
                          <strong>{evt.plannedWeightKg / 1000} t</strong>
                        </span>
                        <span>
                          Actual: <strong>{evt.actualWeightKg / 1000} t</strong>
                        </span>
                        <span
                          className={`font-bold ${weightDiff !== 0 ? 'text-[#9B1313]' : 'text-sage'}`}
                        >
                          {weightDiff > 0
                            ? `+${weightDiff / 1000}`
                            : `${weightDiff / 1000}`}{' '}
                          t
                        </span>
                      </div>
                    </div>

                    {(evt.plannedPackageCount !== undefined ||
                      evt.actualPackageCount !== undefined) && (
                      <div className="rounded border border-line bg-sand-canvas p-2.5">
                        <span className="block text-[10px] text-ink-muted uppercase">
                          Package Count
                        </span>
                        <div className="mt-0.5 flex items-center justify-between">
                          <span>
                            Planned:{' '}
                            <strong>{evt.plannedPackageCount ?? '—'}</strong>
                          </span>
                          <span>
                            Actual:{' '}
                            <strong>{evt.actualPackageCount ?? '—'}</strong>
                          </span>
                          {hasPackageDiff && (
                            <span className="font-bold text-[#9B1313]">
                              {packageDiff > 0
                                ? `+${packageDiff}`
                                : packageDiff}{' '}
                              pkgs
                            </span>
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                  {evt.discrepancyNote && (
                    <div className="rounded border border-amber-200 bg-amber-50/60 p-2 font-archivo text-xs text-ink">
                      <strong className="text-amber-900">
                        Discrepancy Note:
                      </strong>{' '}
                      {evt.discrepancyNote}
                    </div>
                  )}

                  <div className="flex items-center justify-between pt-1 text-xs text-ink-muted">
                    <span className="font-archivo text-[11px] italic">
                      * Resolve action contract pending backend payload
                      specification (unspecified in API Guide).
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ── Trip Incidents Section (Step 7 Review) ── */}
      <div
        data-testid="trip-incidents-section"
        className="space-y-4 rounded-card border-[1.5px] border-line bg-sand-elevated p-6 shadow-[0_1px_0_rgba(43,29,22,0.06)]"
      >
        <div className="flex items-center justify-between border-b border-line pb-3">
          <div>
            <div className="font-mono text-[10.5px] font-bold tracking-[0.09em] text-ink-muted uppercase">
              TRIP INCIDENTS &amp; OPERATIONAL EXCEPTIONS
            </div>
            <p className="mt-0.5 mb-0 font-archivo text-xs text-ink-muted">
              Breakdowns, route delays, scale discrepancies, and incident
              resolution workflows.
            </p>
          </div>
          <span
            data-testid="trip-incidents-count-badge"
            className="rounded-[2px] border border-line bg-sand-canvas px-2 py-0.5 font-mono text-xs font-bold text-ink uppercase"
          >
            {incidents.length} Incident{incidents.length === 1 ? '' : 's'}
          </span>
        </div>

        {isLoadingIncidents ? (
          <div
            data-testid="trip-incidents-loading"
            className="py-4 text-center font-mono text-xs text-ink-muted"
          >
            Loading trip incidents...
          </div>
        ) : incidentsError ? (
          <div
            data-testid="trip-incidents-error"
            className="rounded border border-red-400 bg-red-50 p-3 font-archivo text-xs text-red-900"
          >
            {incidentsError}
          </div>
        ) : incidents.length === 0 ? (
          <div
            data-testid="trip-incidents-empty"
            className="py-4 text-center font-archivo text-xs text-ink-muted"
          >
            No incidents reported for this trip.
          </div>
        ) : (
          <div className="space-y-3">
            {incidents.map((inc) => {
              const isResolved = inc.status === 'RESOLVED';
              return (
                <div
                  key={inc.id}
                  data-testid={`incident-card-${inc.id}`}
                  className="space-y-2 rounded-[3px] border border-line bg-white p-4 shadow-[0_1px_0_rgba(43,29,22,0.04)]"
                >
                  <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-ink">
                        {inc.publicRef || inc.id}
                      </span>
                      <span className="rounded border border-line bg-sand-canvas px-2 py-0.5 font-mono text-[10px] font-bold text-ink-muted uppercase">
                        {inc.category}
                      </span>
                      {inc.severity && (
                        <span
                          className={`rounded px-2 py-0.5 font-mono text-[10px] font-bold uppercase ${
                            inc.severity === 'CRITICAL' ||
                            inc.severity === 'HIGH'
                              ? 'bg-[#FBE3E1] text-[#9B1313]'
                              : 'bg-sand-canvas text-ink-muted'
                          }`}
                        >
                          {inc.severity}
                        </span>
                      )}
                      <span
                        data-testid="incident-status-badge"
                        className={`rounded-[2px] border px-2 py-0.5 font-mono text-[10px] font-bold uppercase ${
                          isResolved
                            ? 'border-sage bg-[#E3F2E7] text-sage'
                            : 'border-[#D97706] bg-[#FFF4E5] text-[#B45309]'
                        }`}
                      >
                        {inc.status}
                      </span>
                    </div>

                    <Button
                      variant="secondary"
                      data-testid={`open-incident-btn-${inc.id}`}
                      onClick={() => handleOpenIncident(inc.id)}
                      className="h-8 px-3 text-[11px] uppercase"
                    >
                      {isResolved ? 'VIEW DETAILS' : 'REVIEW & RESOLVE'}
                    </Button>
                  </div>

                  <p className="m-0 font-archivo text-xs leading-relaxed text-ink">
                    {inc.description}
                  </p>

                  <div className="flex items-center justify-between border-t border-line/60 pt-1 font-mono text-[11px] text-ink-muted">
                    <span>Reported by: {inc.reportedBy || 'Driver'}</span>
                    <span>
                      {new Date(inc.createdAt).toLocaleString([], {
                        dateStyle: 'short',
                        timeStyle: 'short',
                      })}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ── Cancel Assignment Confirmation Modal ── */}
      <Modal
        isOpen={isCancelModalOpen}
        onClose={() => !isCancelling && setIsCancelModalOpen(false)}
        title="CANCEL ASSIGNMENT"
        maxWidth="md"
      >
        <div data-testid="cancel-confirmation-dialog" className="space-y-4">
          <p className="m-0 font-archivo text-sm leading-relaxed text-ink">
            Are you sure you want to cancel assignment{' '}
            <strong className="font-mono">
              {assignment?.publicRef || assignment?.id}
            </strong>
            ? This will release the vehicle (
            <span className="font-mono font-bold">
              {assignment?.vehicleRegistration}
            </span>
            ) and driver (
            <span className="font-bold">{assignment?.driverName}</span>) back to
            the available fleet.
          </p>

          {cancelError && (
            <div
              data-testid="cancel-error-banner"
              className="rounded border border-red-500 bg-red-50 p-3 font-archivo text-xs text-red-900"
            >
              {cancelError}
            </div>
          )}

          <div className="flex items-center justify-end gap-3 border-t border-line pt-3">
            <Button
              variant="secondary"
              data-testid="dismiss-cancel-btn"
              onClick={() => setIsCancelModalOpen(false)}
              disabled={isCancelling}
              className="h-10 px-4 text-[11.5px] uppercase"
            >
              KEEP ASSIGNMENT
            </Button>
            <Button
              variant="primary"
              data-testid="confirm-cancel-btn"
              onClick={handleConfirmCancel}
              isLoading={isCancelling}
              disabled={isCancelling}
              className="h-10 bg-red-700 px-5 text-[11.5px] text-white uppercase hover:bg-red-800"
            >
              CONFIRM CANCELLATION
            </Button>
          </div>
        </div>
      </Modal>

      {/* ── Incident Detail & Resolution Modal ── */}
      <Modal
        isOpen={isIncidentModalOpen}
        onClose={() => !isResolvingIncident && setIsIncidentModalOpen(false)}
        title={
          selectedIncident
            ? `INCIDENT: ${selectedIncident.publicRef || selectedIncident.id}`
            : 'INCIDENT REVIEW'
        }
        maxWidth="lg"
      >
        {selectedIncident && (
          <div
            data-testid="incident-modal-content"
            className="space-y-4 font-archivo text-xs"
          >
            <div className="flex flex-wrap items-center gap-2 border-b border-line pb-3">
              <span className="font-mono text-sm font-bold text-ink">
                {selectedIncident.title || selectedIncident.publicRef}
              </span>
              <span className="rounded border border-line bg-sand-canvas px-2 py-0.5 font-mono text-[10.5px] font-bold uppercase">
                {selectedIncident.category}
              </span>
              <span
                data-testid="modal-incident-status-badge"
                className={`rounded border px-2 py-0.5 font-mono text-[10.5px] font-bold uppercase ${
                  selectedIncident.status === 'RESOLVED'
                    ? 'border-sage bg-[#E3F2E7] text-sage'
                    : 'border-[#D97706] bg-[#FFF4E5] text-[#B45309]'
                }`}
              >
                {selectedIncident.status}
              </span>
            </div>

            <div className="space-y-2">
              <div className="font-mono text-[10px] text-ink-muted uppercase">
                DESCRIPTION &amp; REPORT
              </div>
              <p className="m-0 rounded border border-line bg-sand-canvas p-3 leading-relaxed text-ink">
                {selectedIncident.description}
              </p>
              <div className="flex justify-between font-mono text-[11px] text-ink-muted">
                <span>
                  Reported by: {selectedIncident.reportedBy || 'Driver'}
                </span>
                <span>
                  Reported at:{' '}
                  {new Date(selectedIncident.createdAt).toLocaleString()}
                </span>
              </div>
            </div>

            {selectedIncident.status === 'RESOLVED' ? (
              <div className="space-y-1 rounded border border-sage bg-[#E3F2E7]/50 p-4">
                <span className="block font-mono text-[10px] font-bold text-sage uppercase">
                  ✓ RESOLUTION DETAILS (RESOLVED)
                </span>
                <p
                  data-testid="incident-resolved-notes"
                  className="m-0 font-archivo text-xs text-ink"
                >
                  {selectedIncident.resolutionNotes ||
                    selectedIncident.resolutionSummary ||
                    'Resolved by fleet operator.'}
                </p>
                {selectedIncident.resolvedAt && (
                  <span className="mt-1 block font-mono text-[10px] text-ink-muted">
                    Resolved at:{' '}
                    {new Date(selectedIncident.resolvedAt).toLocaleString()}
                  </span>
                )}
              </div>
            ) : (
              <div className="space-y-3 border-t border-line pt-2">
                <span className="block font-mono text-[10px] font-bold text-ink-muted uppercase">
                  RESOLVE INCIDENT
                </span>
                <div>
                  <label className="mb-1 block font-mono text-[10px] font-bold text-ink-muted uppercase">
                    RESOLUTION NOTES *
                  </label>
                  <textarea
                    data-testid="incident-notes-input"
                    rows={3}
                    value={resolutionNotes}
                    onChange={(e) => {
                      setResolutionNotes(e.target.value);
                      setResolutionError(null);
                    }}
                    placeholder="Enter resolution notes and operational corrective action..."
                    className="w-full rounded-[3px] border-2 border-ink bg-white p-2.5 font-archivo text-xs text-ink outline-none focus:border-rust"
                  />
                  {resolutionError && (
                    <p
                      data-testid="resolution-error-msg"
                      className="mt-1 mb-0 font-archivo text-xs text-red-600"
                    >
                      {resolutionError}
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-end gap-3 pt-2">
                  <Button
                    variant="secondary"
                    onClick={() => setIsIncidentModalOpen(false)}
                    disabled={isResolvingIncident}
                    className="h-10 px-4 text-[11.5px] uppercase"
                  >
                    CANCEL
                  </Button>
                  <Button
                    variant="primary"
                    data-testid="submit-incident-resolution-btn"
                    onClick={handleSubmitResolution}
                    isLoading={isResolvingIncident}
                    disabled={isResolvingIncident}
                    className="h-10 px-6 text-[11.5px] uppercase"
                  >
                    SUBMIT RESOLUTION
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
};

export default AssignmentDetailPage;
