import { CapacityHoldPanel } from '@/features/vehicle-fit/CapacityHoldPanel';
import {
  apiAssignmentRepository,
  type DispatchRecovery,
} from '@/api/repositories/apiAssignment.repository';
import {
  localDispatchTime as localDateTime,
  dispatchTimeIso,
} from '@/features/locations/dispatch-schedule';
import { BRAND_CONFIG } from '@/config/brand';
import { useAuth } from '@/context/AuthContext';
import { apiOwnerRepository } from '@/api/repositories/apiOwner.repository';
import { InitialSessionLoadingScreen } from '@/components/auth/InitialSessionLoadingScreen';
import {
  DispatchStopEditor,
  type DispatchStopPlan,
} from '@/features/locations/DispatchStopEditor';
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  Link,
  useNavigate,
  useParams,
  useSearchParams,
} from '@/lib/navigation';
import { transportRequestService } from '@/services/transportRequest.service';
import { vehicleService } from '@/services/vehicle.service';
import { driverService } from '@/services/driver.service';
import { assignmentService } from '@/services/assignment.service';
import {
  TransportRequest,
  Vehicle,
  DriverEligibilityResult,
  DriverAssignment,
} from '@/models';
import { Button } from '@/components/common/Button';
import {
  AccessDeniedState,
  EmptyState,
  ErrorState,
} from '@/components/common/states';
import { OperationBanner } from '@/components/common/OperationBanner';
import { useLocalOperation } from '@/hooks/useLocalOperation';
import { ROUTES } from '@/routes/paths';
import { Field, FieldError, FieldLabel } from '@vt/ui/components/field';

const assignmentSchema = z
  .object({
    driverId: z.string().min(1, 'Select an eligible driver.'),
    plannedStartAt: z
      .string()
      .min(1, 'Choose a departure time.')
      .refine(
        (value) => Number.isFinite(new Date(value).getTime()),
        'Enter a valid departure time.',
      ),
    plannedEndAt: z
      .string()
      .min(1, 'Choose a delivery time.')
      .refine(
        (value) => Number.isFinite(new Date(value).getTime()),
        'Enter a valid delivery time.',
      ),
    isPoolingEnabled: z.boolean(),
    secondaryRequestId: z.string(),
    operatorReviewConfirmed: z
      .boolean()
      .refine(
        (value) => value,
        'Confirm truck road access and physical cargo fit.',
      ),
    operatorReviewNote: z
      .string()
      .trim()
      .max(1000, 'Use at most 1000 characters.'),
  })
  .superRefine((values, context) => {
    const start = new Date(values.plannedStartAt).getTime();
    const end = new Date(values.plannedEndAt).getTime();
    if (Number.isFinite(start) && Number.isFinite(end) && end <= start) {
      context.addIssue({
        code: 'custom',
        path: ['plannedEndAt'],
        message: 'Delivery must be after departure.',
      });
    }
    if (values.isPoolingEnabled && !values.secondaryRequestId) {
      context.addIssue({
        code: 'custom',
        path: ['secondaryRequestId'],
        message: 'Choose a secondary request or turn off pooling.',
      });
    }
  });
type AssignmentValues = z.infer<typeof assignmentSchema>;

export const AssignDriverPage: React.FC = () => {
  const { session, isInitializing } = useAuth();
  const { id: routeId } = useParams<{ id: string }>();
  const [routeSearch] = useSearchParams();
  const userId = session?.user?.userId ?? session?.userId ?? '';
  const businessId = apiOwnerRepository.getActiveBusinessId() ?? '';
  if (isInitializing) return <InitialSessionLoadingScreen />;
  return (
    <AssignDriverWorkspace
      key={`${userId}:${businessId}:${routeId}:${routeSearch.get('vehicleId') || ''}`}
    />
  );
};
const AssignDriverWorkspace: React.FC = () => {
  const holdAuth = useAuth();
  const sessionIdentity =
    holdAuth.session?.user?.userId ?? holdAuth.session?.userId ?? '';
  const { id = '' } = useParams<{ id: string }>();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const vehicleIdParam = searchParams.get('vehicleId') || '';

  const [recovery, setRecovery] = useState<DispatchRecovery | null>(null);
  const [scheduleReason, setScheduleReason] = useState('');
  const [scheduleNotice, setScheduleNotice] = useState('');
  const [savingSchedule, setSavingSchedule] = useState(false);
  const [request, setRequest] = useState<TransportRequest | null>(null);
  const [vehicle, setVehicle] = useState<Vehicle | null>(null);
  const [evaluations, setEvaluations] = useState<DriverEligibilityResult[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [requiredError, setRequiredError] = useState<{
    kind: 'not_found' | 'forbidden' | 'error';
    message: string;
  } | null>(null);
  const [createdAssignment, setCreatedAssignment] =
    useState<DriverAssignment | null>(null);
  const [availableForPooling, setAvailableForPooling] = useState<
    TransportRequest[]
  >([]);
  const [poolingLoading, setPoolingLoading] = useState<boolean>(false);
  const [poolingError, setPoolingError] = useState<string | null>(null);
  const isMountedRef = useRef(true);
  const submitLock = useRef(false);
  const initializedForRoute = useRef<string | null>(null);
  const {
    register,
    getValues,
    handleSubmit,
    setValue,
    setError,
    control,
    formState: { errors, isSubmitting },
  } = useForm<AssignmentValues>({
    resolver: zodResolver(assignmentSchema),
    defaultValues: {
      driverId: '',
      plannedStartAt: '',
      plannedEndAt: '',
      isPoolingEnabled: false,
      secondaryRequestId: '',
      operatorReviewNote: '',
      operatorReviewConfirmed: false,
    },
  });
  const selectedDriverId = useWatch({ control, name: 'driverId' });
  const plannedStart = useWatch({ control, name: 'plannedStartAt' });
  const plannedEnd = useWatch({ control, name: 'plannedEndAt' });
  const [restoredHoldWindow, setRestoredHoldWindow] = useState<{
    start: string;
    end: string;
  }>();
  const [holdState, setHoldState] = useState<{ id?: string; blocked: boolean }>(
    { blocked: true },
  );
  const onHoldChange = useCallback(
    (v: { id?: string; blocked: boolean }) => setHoldState(v),
    [],
  );
  const operatorReviewed = useWatch({
    control,
    name: 'operatorReviewConfirmed',
  });
  const operatorNote = useWatch({ control, name: 'operatorReviewNote' });
  const [editSchedule, setEditSchedule] = useState(false);
  const isPoolingEnabled = useWatch({ control, name: 'isPoolingEnabled' });
  const secondaryRequestId = useWatch({ control, name: 'secondaryRequestId' });
  const [stopSelection, setStopSelection] = useState<{
    identity: string;
    plan: DispatchStopPlan | null;
  } | null>(null);
  const routeCargo = useMemo(() => {
    const secondary = isPoolingEnabled
      ? availableForPooling.find((r) => r.id === secondaryRequestId)
      : undefined;
    return [request, secondary]
      .filter((r): r is TransportRequest => Boolean(r))
      .map((r) => ({
        id: r.consignmentId,
        split_plan: r.splitPlan,
        origin: r.origin as unknown as Record<string, unknown>,
        destination: r.destination as unknown as Record<string, unknown>,
      }));
  }, [request, isPoolingEnabled, secondaryRequestId, availableForPooling]);
  const routeIdentity = `${vehicleIdParam}:${JSON.stringify(routeCargo)}`;
  useEffect(() => {
    setValue('operatorReviewConfirmed', false);
  }, [routeIdentity, setValue]);
  const stopPlan =
    stopSelection?.identity === routeIdentity ? stopSelection.plan : null;
  const selectStopPlan = useCallback(
    (plan: DispatchStopPlan | null) =>
      setStopSelection({ identity: routeIdentity, plan }),
    [routeIdentity],
  );

  const { execute, loading, feedback, clearFeedback } =
    useLocalOperation<DriverAssignment>();

  const loadRequiredData = useCallback(async () => {
    setIsLoading(true);
    setRequiredError(null);
    try {
      if (!id || !vehicleIdParam) {
        setRequiredError({
          kind: 'not_found',
          message:
            'Select a transport request and an eligible vehicle before assigning a driver.',
        });
        return;
      }
      const [req, veh, driverResults, dispatchState] = await Promise.all([
        transportRequestService.getRequestById(id),
        vehicleService.getVehicleById(vehicleIdParam),
        driverService.checkAssignmentEligibility(vehicleIdParam),
        apiAssignmentRepository.resolveDispatch(id),
      ]);
      if (!isMountedRef.current) return;

      if (!req || !veh) {
        setRequest(req ?? null);
        setVehicle(veh ?? null);
        setEvaluations(driverResults);
        setRequiredError({
          kind: 'not_found',
          message: !req
            ? 'Transport request was not found or is no longer available.'
            : 'Selected vehicle was not found in this fleet workspace.',
        });
        return;
      }

      setRequest(req);
      setRecovery(dispatchState);
      const pickupSource =
        req.origin?.windowStart ||
        (req as any).target_pickup_at ||
        (req as any).targetPickupAt;
      const routeKey = `${id}:${vehicleIdParam}`;
      const initializeForm = initializedForRoute.current !== routeKey;
      if (initializeForm) {
        const start =
          dispatchState.trip?.plannedStartAt ||
          pickupSource ||
          new Date().toISOString();
        const end =
          dispatchState.trip?.plannedEndAt ||
          req.destination?.windowEnd ||
          (req as any).scheduled_delivery_at ||
          (req as any).scheduledDeliveryAt ||
          new Date(Date.parse(start) + 24 * 60 * 60 * 1000).toISOString();
        setValue('plannedStartAt', localDateTime(new Date(start)));
        setValue('plannedEndAt', localDateTime(new Date(end)));
        const otherRequests =
          dispatchState.trip?.requestIds.filter(
            (requestId) => requestId !== id,
          ) || [];
        if (otherRequests.length === 1) {
          setValue('isPoolingEnabled', true);
          setValue('secondaryRequestId', otherRequests[0]);
        }
      }
      setVehicle(veh);
      setEvaluations(driverResults);

      // Pre-select designated driver or first eligible driver
      const designated = driverResults.find(
        (d) => d.isDesignated && d.isEligible,
      );
      const firstEligible = driverResults.find((d) => d.isEligible);
      if (initializeForm) {
        setValue('operatorReviewNote', '');
        setValue('operatorReviewConfirmed', false);
        if (designated) {
          setValue('driverId', designated.driver.id);
        } else if (firstEligible) {
          setValue('driverId', firstEligible.driver.id);
        }
        initializedForRoute.current = routeKey;
      }
    } catch (err: any) {
      if (!isMountedRef.current) return;
      const status = err?.status;
      if (status === 401 || status === 403) {
        setRequiredError({
          kind: 'forbidden',
          message:
            err?.message ||
            'You do not have permission to assign a driver to this request.',
        });
      } else if (status === 404) {
        setRequiredError({
          kind: 'not_found',
          message:
            err?.message || 'Transport request or vehicle was not found.',
        });
      } else {
        setRequiredError({
          kind: 'error',
          message:
            err?.message ||
            'Could not load required dispatch assignment details.',
        });
      }
    } finally {
      if (isMountedRef.current) {
        setIsLoading(false);
      }
    }
  }, [id, vehicleIdParam, setValue]);

  const loadPoolingCandidates = useCallback(async () => {
    setPoolingLoading(true);
    setPoolingError(null);
    try {
      const allRequests = await transportRequestService.listRequests();
      if (!isMountedRef.current) return;
      if (Array.isArray(allRequests)) {
        setAvailableForPooling(
          allRequests.filter(
            (r) =>
              r.id !== id &&
              r.status !== 'CANCELLED' &&
              r.status !== 'REJECTED',
          ),
        );
      } else {
        setAvailableForPooling([]);
      }
    } catch (err: any) {
      if (!isMountedRef.current) return;
      setAvailableForPooling([]);
      setPoolingError(
        err?.message ||
          'Optional pooling candidates could not be loaded. Single-driver assignment remains available.',
      );
    } finally {
      if (isMountedRef.current) {
        setPoolingLoading(false);
      }
    }
  }, [id]);

  useEffect(() => {
    isMountedRef.current = true;
    void loadRequiredData();
    void loadPoolingCandidates();
    return () => {
      isMountedRef.current = false;
    };
  }, [loadRequiredData, loadPoolingCandidates]);

  const recoverySelectionBlocked = Boolean(
    recovery?.mode === 'RESUME' &&
    recovery.trip &&
    ((recovery.trip.plannedVehicleId &&
      recovery.trip.plannedVehicleId !== vehicleIdParam) ||
      recovery.trip.requestIds.length > 2),
  );
  const scheduleChanged = Boolean(
    recovery?.trip &&
    (dispatchTimeIso(plannedStart || '', recovery.trip.plannedStartAt) !==
      recovery.trip.plannedStartAt ||
      dispatchTimeIso(plannedEnd || '', recovery.trip.plannedEndAt) !==
        recovery.trip.plannedEndAt),
  );
  const saveSchedule = async () => {
    if (!recovery?.trip || savingSchedule) return;
    setSavingSchedule(true);
    setScheduleNotice('');
    const savedTrip = recovery.trip;
    try {
      const start = dispatchTimeIso(
        getValues('plannedStartAt'),
        savedTrip.plannedStartAt,
      );
      const end = dispatchTimeIso(
        getValues('plannedEndAt'),
        savedTrip.plannedEndAt,
      );
      if (
        Date.parse(end) <= Date.parse(start) ||
        scheduleReason.trim().length < 20
      )
        throw new Error(
          'Choose a valid window and explain the schedule change in at least 20 characters.',
        );
      try {
        await apiAssignmentRepository.updateUnfinishedSchedule(savedTrip.id, {
          expectedTripVersion: savedTrip.version,
          plannedStartAt: start,
          plannedEndAt: end,
          reason: scheduleReason.trim(),
        });
      } catch (error) {
        const readback = await apiAssignmentRepository.resolveDispatch(id);
        if (
          readback.mode !== 'RESUME' ||
          readback.trip?.id !== savedTrip.id ||
          readback.trip.plannedStartAt !== start ||
          readback.trip.plannedEndAt !== end
        )
          throw error;
      }
      const refreshed = await apiAssignmentRepository.resolveDispatch(id);
      if (!isMountedRef.current) return;
      setRecovery(refreshed);
      setScheduleNotice(
        'Schedule change saved. Review the route and dispatch selections before continuing.',
      );
      setValue('operatorReviewConfirmed', false);
    } catch (error) {
      if (isMountedRef.current)
        setScheduleNotice(
          error instanceof Error
            ? error.message
            : 'Schedule save could not be confirmed. Refresh before retrying.',
        );
    } finally {
      if (isMountedRef.current) setSavingSchedule(false);
    }
  };

  const submitAssignment = async (values: AssignmentValues) => {
    if (
      !request ||
      !vehicle ||
      !recovery ||
      !['NEW', 'RESUME'].includes(recovery.mode) ||
      submitLock.current ||
      !stopPlan ||
      savingSchedule
    )
      return;
    if (scheduleChanged) {
      setError('plannedStartAt', {
        message:
          'Save this schedule change explicitly, or restore the saved window before dispatch.',
      });
      setEditSchedule(true);
      return;
    }
    if (
      !evaluations.some(
        (item) => item.isEligible && item.driver.id === values.driverId,
      )
    ) {
      setError('driverId', { message: 'Select a currently eligible driver.' });
      return;
    }
    if (
      values.isPoolingEnabled &&
      !availableForPooling.some((item) => item.id === values.secondaryRequestId)
    ) {
      setError('secondaryRequestId', {
        message:
          'This pooling candidate is no longer available. Refresh candidates or turn pooling off.',
      });
      return;
    }
    submitLock.current = true;
    try {
      const res = await execute(() =>
        assignmentService.safeCreateAssignment({
          transportRequestId: request.id,
          capacityHoldId: recovery.mode === 'NEW' ? holdState.id : undefined,
          vehicleId: vehicle?.id || vehicleIdParam,
          driverId: values.driverId,
          operatorReviewNote: values.operatorReviewNote,
          operatorReviewConfirmed: values.operatorReviewConfirmed,
          stops: stopPlan.stops,
          legs: stopPlan.legs,
          plannedStartAt: dispatchTimeIso(
            values.plannedStartAt,
            recovery.trip?.plannedStartAt ?? restoredHoldWindow?.start,
          ),
          plannedEndAt: dispatchTimeIso(
            values.plannedEndAt,
            recovery.trip?.plannedEndAt ?? restoredHoldWindow?.end,
          ),
          resumeTripId:
            recovery.mode === 'RESUME' ? recovery.trip?.id : undefined,
          expectedTripVersion:
            recovery.mode === 'RESUME' ? recovery.trip?.version : undefined,
          poolingRequestIds:
            values.isPoolingEnabled && values.secondaryRequestId
              ? [values.secondaryRequestId]
              : undefined,
        }),
      );

      if (!isMountedRef.current) return;
      if (!res.success) {
        try {
          const refreshed = await apiAssignmentRepository.resolveDispatch(id);
          if (isMountedRef.current) setRecovery(refreshed);
        } catch {
          if (isMountedRef.current)
            setScheduleNotice(
              'Dispatch state could not be refreshed. Reload before retrying; your form has been retained.',
            );
        }
      }
      if (res.success && res.data) {
        const chosenDriver = evaluations.find(
          (d) => d.driver.id === values.driverId,
        )?.driver;
        setCreatedAssignment({
          ...res.data,
          driverName: chosenDriver?.fullName || res.data.driverName,
          vehicleRegistration:
            vehicle?.registrationNumber || res.data.vehicleRegistration,
          transportRequestRef:
            request.displayRef ||
            request.publicRef ||
            res.data.transportRequestRef,
        });
      }
    } finally {
      submitLock.current = false;
    }
  };
  const handleConfirmAssignment = (event: React.FormEvent<HTMLFormElement>) => {
    return handleSubmit(submitAssignment, (invalid) => {
      if (invalid.plannedStartAt || invalid.plannedEndAt) setEditSchedule(true);
    })(event);
  };

  const eligibleDrivers = evaluations.filter((d) => d.isEligible);
  const ineligibleDrivers = evaluations.filter((d) => !d.isEligible);
  const selectedDriverEligible = eligibleDrivers.some(
    (item) => item.driver.id === selectedDriverId,
  );
  const selectedDriver = evaluations.find(
    (d) => d.driver.id === selectedDriverId,
  )?.driver;

  // PRD 4.9: Assignment Success State
  if (createdAssignment) {
    return (
      <div
        data-testid="assignment-success-state"
        className="mx-auto max-w-2xl space-y-6 py-8"
      >
        <div className="space-y-4 rounded-card border-2 border-ink bg-sand-elevated p-8 text-center shadow-[0_2px_0_rgba(43,29,22,0.06)]">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border-2 border-sage bg-[#E3F2E7] text-2xl font-bold text-sage">
            ✓
          </div>

          <h2 className="m-0 font-archivo text-[26px] font-extrabold tracking-tight text-ink uppercase">
            ASSIGNMENT CREATED
          </h2>
          <p className="mx-auto max-w-lg font-archivo text-sm leading-relaxed text-ink-muted">
            Vehicle{' '}
            <strong className="font-mono text-ink">
              {createdAssignment.vehicleRegistration}
            </strong>{' '}
            and driver{' '}
            <strong className="text-ink">{createdAssignment.driverName}</strong>{' '}
            have been assigned to trip{' '}
            <strong className="font-mono text-ink">
              {createdAssignment.publicRef}
            </strong>
            .
          </p>

          <div className="mx-auto max-w-md space-y-2 rounded-[3px] border border-line bg-sand-canvas p-4 text-left font-archivo text-xs">
            <div className="flex justify-between border-b border-line py-1">
              <span className="font-mono text-ink-muted uppercase">
                Assignment Ref
              </span>
              <span className="font-mono font-bold text-ink">
                {createdAssignment.publicRef}
              </span>
            </div>
            <div className="flex justify-between border-b border-line py-1">
              <span className="font-mono text-ink-muted uppercase">
                Transport Request
              </span>
              <span className="font-mono font-bold text-ink">
                {createdAssignment.transportRequestRef}
              </span>
            </div>
            <div className="flex justify-between border-b border-line py-1">
              <span className="font-mono text-ink-muted uppercase">Status</span>
              <span className="font-mono font-bold text-rust">
                {createdAssignment.status}
              </span>
            </div>
            <div className="flex justify-between py-1">
              <span className="font-mono text-ink-muted uppercase">
                Acknowledgement Due
              </span>
              <span className="font-mono font-bold text-ink">
                {createdAssignment.acknowledgementDueAt
                  ? new Date(
                      createdAssignment.acknowledgementDueAt,
                    ).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    })
                  : 'Unavailable'}
              </span>
            </div>
          </div>

          <div className="flex flex-col items-center justify-center gap-3 pt-4 sm:flex-row">
            <Link
              to={`/assignments/${createdAssignment.id}`}
              className="inline-flex h-11 w-full items-center justify-center rounded-[3px] border-2 border-ink bg-rust px-6 font-archivo text-[12px] font-extrabold tracking-wider text-white uppercase no-underline hover:bg-[#b03a0a] sm:w-auto"
            >
              VIEW ASSIGNMENT DETAILS &rarr;
            </Link>
            <Link
              to={ROUTES.ASSIGNMENTS}
              className="inline-flex h-11 w-full items-center justify-center rounded-[3px] border-2 border-ink bg-white px-6 font-archivo text-[12px] font-extrabold tracking-wider text-ink uppercase no-underline hover:bg-sand-canvas sm:w-auto"
            >
              GO TO ASSIGNMENTS LIST
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div data-testid="assign-driver-page" className="space-y-[14px]">
      {/* ── Top Header ── */}
      <div>
        <Link
          to={`/transport-requests/${id}/select-vehicle`}
          className="mb-1.5 inline-flex items-center gap-1 font-mono text-[10.5px] font-bold tracking-[0.08em] text-ink-muted uppercase no-underline hover:underline"
        >
          &larr; BACK TO VEHICLE SELECTION
        </Link>
        <h1 className="m-0 font-archivo text-[28px] leading-[1.2] font-extrabold tracking-tight text-ink uppercase">
          SELECT A DRIVER &amp; CONFIRM DISPATCH
        </h1>
        <p className="mt-1 mb-0 font-archivo text-[13.5px] leading-relaxed font-medium text-ink-muted">
          Only verified, available drivers can be dispatched. Review pairing and
          confirm assignment.
        </p>
      </div>

      <OperationBanner feedback={feedback} onDismiss={clearFeedback} />
      {recovery?.trip && (
        <section
          aria-label="Saved dispatch"
          className="space-y-2 rounded-card border-2 border-ink bg-white p-4"
        >
          <h2 className="font-bold">
            {recovery.mode === 'RESUME'
              ? 'Resume unfinished dispatch'
              : 'Recorded trip'}
          </h2>
          <p>
            Trip {recovery.trip.publicRef || recovery.trip.id} · version{' '}
            {recovery.trip.version} · {recovery.trip.status}
          </p>
          <p>
            Saved schedule:{' '}
            {new Date(recovery.trip.plannedStartAt).toLocaleString()} →{' '}
            {new Date(recovery.trip.plannedEndAt).toLocaleString()}
          </p>
          <p>
            Trip created ·{' '}
            {recovery.trip.routeSaved
              ? 'Road route saved'
              : 'Road route pending'}{' '}
            ·{' '}
            {recovery.assignmentId
              ? 'Assignment recorded'
              : 'Driver assignment pending'}
          </p>
          {recovery.reason && <p role="status">{recovery.reason}</p>}
          {recovery.assignmentId && (
            <Link to={`/assignments/${recovery.assignmentId}`}>
              Open recorded assignment
            </Link>
          )}
          {recovery.trip.plannedVehicleId &&
            recovery.trip.plannedVehicleId !== vehicleIdParam && (
              <Link
                to={`/transport-requests/${id}/assign-driver?vehicleId=${recovery.trip.plannedVehicleId}`}
              >
                Resume with the vehicle bound to the saved route
              </Link>
            )}
        </section>
      )}
      {recovery?.mode === 'BLOCKED' && <p role="alert">{recovery.reason}</p>}
      {recoverySelectionBlocked && (
        <p role="alert">
          Review this trip&apos;s bound vehicle and complete pooled cargo before
          resuming. This form cannot silently change an existing dispatch
          selection.
        </p>
      )}
      {scheduleNotice && <p role="status">{scheduleNotice}</p>}

      {(request?.consignmentStatus === 'PENDING' ||
        request?.planningState === 'AWAITING_SELLER') && (
        <div className="flex items-start gap-3 rounded-card border-2 border-amber-600 bg-amber-50 p-4 text-amber-900">
          <div className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-amber-600 font-mono text-xs font-bold text-white">
            !
          </div>
          <div>
            <div className="font-archivo text-[13px] font-extrabold tracking-wide uppercase">
              Awaiting Seller Cargo Readiness
            </div>
            <div className="mt-0.5 font-archivo text-[12px] leading-relaxed text-amber-800">
              The seller has not declared this consignment ready for pickup yet.
              Early assignment can proceed; the pickup code stays blocked until
              cargo, carrier freight and driver prerequisites are met.
            </div>
          </div>
        </div>
      )}

      {isLoading ? (
        <div
          data-testid="drivers-loading"
          className="p-8 text-center font-mono text-xs tracking-wider text-ink-muted uppercase"
        >
          Evaluating driver eligibility and compliance...
        </div>
      ) : requiredError ? (
        requiredError.kind === 'forbidden' ? (
          <AccessDeniedState
            data-testid="assign-driver-forbidden"
            title="Access Denied"
            description={requiredError.message}
            actionLabel="← Back to Requests"
            onAction={() => navigate(ROUTES.TRANSPORT_REQUESTS)}
          />
        ) : requiredError.kind === 'not_found' ? (
          <EmptyState
            data-testid="assign-driver-not-found"
            title="Assignment Resource Not Found"
            description={requiredError.message}
            actionLabel="← Back to Requests"
            onAction={() => navigate(ROUTES.TRANSPORT_REQUESTS)}
          />
        ) : (
          <ErrorState
            data-testid="assign-driver-required-error"
            title="Could not load assignment details"
            description={requiredError.message}
            retryLabel="Retry"
            onRetry={() => void loadRequiredData()}
          />
        )
      ) : !recovery ||
        !['NEW', 'RESUME'].includes(recovery.mode) ||
        recoverySelectionBlocked ? null : (
        <form
          onSubmit={handleConfirmAssignment}
          className="grid grid-cols-1 gap-[14px] lg:grid-cols-12"
        >
          {/* Left Column: Driver Selection (7 cols) */}
          <div className="space-y-4 lg:col-span-7">
            {/* Eligible drivers */}
            <div>
              <div className="mb-2.5 font-mono text-[11px] font-bold tracking-[0.09em] text-ink-muted uppercase">
                ELIGIBLE DRIVERS ({eligibleDrivers.length})
              </div>

              {eligibleDrivers.length === 0 ? (
                <EmptyState
                  title="No Eligible Drivers Available"
                  description="All drivers in this workspace are either off-duty, currently on an active trip, or awaiting KYC review."
                  actionLabel="← Choose Another Vehicle"
                  onAction={() =>
                    navigate(`/transport-requests/${id}/select-vehicle`)
                  }
                />
              ) : (
                <div className="space-y-2.5">
                  {eligibleDrivers.map((item) => {
                    const d = item.driver;
                    const isSelected = selectedDriverId === d.id;

                    return (
                      <button
                        type="button"
                        key={d.id}
                        data-testid={`driver-option-${d.id}`}
                        onClick={() =>
                          setValue('driverId', d.id, {
                            shouldValidate: true,
                          })
                        }
                        aria-pressed={isSelected}
                        className={`flex w-full cursor-pointer items-start gap-3.5 rounded-card bg-sand-elevated p-4 text-left transition-all duration-100 ${
                          isSelected
                            ? 'border-2 border-rust shadow-[0_2px_4px_rgba(194,65,12,0.12)]'
                            : 'border-[1.5px] border-line hover:border-ink-muted'
                        }`}
                      >
                        <div className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 border-rust bg-white">
                          {isSelected && (
                            <div className="h-2.5 w-2.5 rounded-full bg-rust" />
                          )}
                        </div>

                        <div className="flex-1">
                          <div className="mb-1 flex items-center justify-between">
                            <span className="font-archivo text-[15px] font-extrabold text-ink">
                              {d.fullName}
                            </span>
                            {item.isDesignated && (
                              <span className="inline-flex items-center rounded-[2px] border border-rust bg-rust/10 px-2 py-0.5 font-mono text-[10px] font-bold tracking-wider text-rust uppercase">
                                ★ Vehicle Default
                              </span>
                            )}
                          </div>

                          <div className="mb-2 font-archivo text-xs text-ink-muted">
                            {d.associatedVehicleRegistration
                              ? `Associated with ${d.associatedVehicleRegistration} · Available`
                              : 'Unassociated · Available'}
                          </div>

                          <div className="flex flex-wrap gap-1.5">
                            <span className="inline-flex items-center rounded-[2px] border border-sage bg-white px-2 py-0.5 font-mono text-[11px] text-sage">
                              ✓ KYC Verified
                            </span>
                            <span className="inline-flex items-center rounded-[2px] border border-sage bg-white px-2 py-0.5 font-mono text-[11px] text-sage">
                              ✓ Available (No schedule conflict)
                            </span>
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
              {errors.driverId && (
                <FieldError>{errors.driverId.message}</FieldError>
              )}
            </div>

            {/* Ineligible drivers */}
            {ineligibleDrivers.length > 0 && (
              <div>
                <div className="mb-2.5 font-mono text-[11px] font-bold tracking-[0.09em] text-ink-muted uppercase">
                  INELIGIBLE DRIVERS ({ineligibleDrivers.length})
                </div>

                <div className="space-y-2.5">
                  {ineligibleDrivers.map((item) => {
                    const d = item.driver;
                    return (
                      <div
                        key={d.id}
                        data-testid={`driver-ineligible-${d.id}`}
                        className="flex cursor-not-allowed items-start gap-3.5 rounded-card border-[1.5px] border-line bg-sand-canvas/50 p-4 opacity-85"
                      >
                        <div className="mt-0.5 h-5 w-5 shrink-0 rounded-full border-2 border-dashed border-[#A89A8E] bg-transparent" />

                        <div className="flex-1">
                          <div className="mb-1 flex items-center justify-between">
                            <span className="font-archivo text-[14.5px] font-bold text-ink-muted">
                              {d.fullName}
                            </span>
                            <span className="inline-flex items-center rounded-[2px] border border-red-interlock bg-[#FBE3E1] px-2 py-0.5 font-mono text-[10px] font-bold tracking-wider text-[#9B1313] uppercase">
                              Ineligible
                            </span>
                          </div>

                          <div className="mt-2 flex flex-wrap gap-1.5">
                            {item.reasons.map((r: string, i: number) => (
                              <span
                                key={i}
                                className="inline-flex items-center rounded-[2px] border border-red-interlock bg-white px-2 py-0.5 font-mono text-[11px] text-red-interlock"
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
            )}

            {/* Step 6: Dispatch Schedule & Multi-Consignment Pooling Card */}
            <div className="space-y-4 rounded-card border-[1.5px] border-line bg-sand-elevated p-5 shadow-[0_1px_0_rgba(43,29,22,0.06)]">
              <div className="font-mono text-[10.5px] font-bold tracking-[0.09em] text-ink-muted uppercase">
                DISPATCH SCHEDULE &amp; MULTI-CONSIGNMENT (STEP 6)
              </div>

              <p className="text-sm">
                Current schedule (local time): {plannedStart?.replace('T', ' ')}{' '}
                → {plannedEnd?.replace('T', ' ')}. These times are submitted
                even when the editor is closed.
              </p>
              <button
                type="button"
                className="underline"
                aria-expanded={editSchedule}
                aria-controls="dispatch-schedule-editor"
                onClick={() => setEditSchedule((value) => !value)}
              >
                {editSchedule ? 'Hide schedule editor' : 'Edit schedule'}
              </button>
              <div
                id="dispatch-schedule-editor"
                hidden={!editSchedule}
                className="grid grid-cols-1 gap-3 sm:grid-cols-2"
              >
                <Field>
                  <FieldLabel
                    htmlFor="planned-start"
                    className="mb-1 block font-mono text-[10.5px] font-bold text-ink-muted uppercase"
                  >
                    PLANNED DEPARTURE (START)
                  </FieldLabel>
                  <input
                    id="planned-start"
                    type="datetime-local"
                    data-testid="planned-start-input"
                    {...register('plannedStartAt')}
                    readOnly={Boolean(recovery?.trip?.routeSaved)}
                    aria-invalid={Boolean(errors.plannedStartAt)}
                    className="h-10 w-full rounded-[3px] border-2 border-ink bg-white px-3 font-mono text-[12px] text-ink outline-none focus:border-rust"
                  />
                  {errors.plannedStartAt && (
                    <FieldError>{errors.plannedStartAt.message}</FieldError>
                  )}
                </Field>
                <Field>
                  <FieldLabel
                    htmlFor="planned-end"
                    className="mb-1 block font-mono text-[10.5px] font-bold text-ink-muted uppercase"
                  >
                    PLANNED DELIVERY (END)
                  </FieldLabel>
                  <input
                    id="planned-end"
                    type="datetime-local"
                    data-testid="planned-end-input"
                    {...register('plannedEndAt')}
                    readOnly={Boolean(recovery?.trip?.routeSaved)}
                    aria-invalid={Boolean(errors.plannedEndAt)}
                    className="h-10 w-full rounded-[3px] border-2 border-ink bg-white px-3 font-mono text-[12px] text-ink outline-none focus:border-rust"
                  />
                  {errors.plannedEndAt && (
                    <FieldError>{errors.plannedEndAt.message}</FieldError>
                  )}
                </Field>
              </div>

              {recovery?.mode === 'RESUME' && recovery.trip && (
                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={() => {
                      setValue(
                        'plannedStartAt',
                        localDateTime(new Date(recovery.trip!.plannedStartAt)),
                      );
                      setValue(
                        'plannedEndAt',
                        localDateTime(new Date(recovery.trip!.plannedEndAt)),
                      );
                      setScheduleNotice('Saved schedule restored.');
                    }}
                  >
                    Restore saved schedule
                  </button>
                  {recovery.trip.routeSaved ? (
                    <p>
                      Changing a saved route&apos;s schedule requires{' '}
                      <Link
                        to={`/operations/address-changes?tripId=${recovery.trip.id}`}
                      >
                        reviewed trip replanning
                      </Link>
                      .
                    </p>
                  ) : (
                    <>
                      <Field>
                        <FieldLabel htmlFor="schedule-change-reason">
                          Reason for schedule change
                        </FieldLabel>
                        <input
                          id="schedule-change-reason"
                          value={scheduleReason}
                          onChange={(event) =>
                            setScheduleReason(event.target.value)
                          }
                          maxLength={1000}
                          className="w-full border p-2"
                        />
                      </Field>
                      <button
                        type="button"
                        disabled={!scheduleChanged || savingSchedule}
                        onClick={() => void saveSchedule()}
                      >
                        Save schedule change
                      </button>
                    </>
                  )}
                </div>
              )}
              <div className="block space-y-2 text-sm">
                <span>Road access and physical cargo fit review</span>
                <p>
                  Road distance/time will be calculated by {BRAND_CONFIG.name}.
                  Routing estimates are not truck-certified: confirm height,
                  weight, access restrictions, packing and safe loading before
                  dispatch.
                </p>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    {...register('operatorReviewConfirmed')}
                    aria-invalid={Boolean(errors.operatorReviewConfirmed)}
                  />
                  I confirm truck road access and physical cargo fit
                </label>
                {errors.operatorReviewConfirmed && (
                  <FieldError>
                    {errors.operatorReviewConfirmed.message}
                  </FieldError>
                )}
                <label className="block" htmlFor="dispatch-review-note">
                  Review note (optional)
                </label>
                <textarea
                  id="dispatch-review-note"
                  maxLength={1000}
                  {...register('operatorReviewNote')}
                  aria-label="Review note (optional)"
                  className="w-full rounded border p-3"
                  placeholder="Add any access or loading details for this dispatch"
                />
                {errors.operatorReviewNote && (
                  <FieldError>{errors.operatorReviewNote.message}</FieldError>
                )}
              </div>
              {poolingError ? (
                <div
                  role="alert"
                  data-testid="pooling-load-error"
                  className="space-y-2 border-t border-line pt-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-[3px] border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">
                    <div>
                      <div className="font-archivo font-bold">
                        Optional pooling list unavailable
                      </div>
                      <div className="text-[11.5px] text-amber-900">
                        {poolingError}
                      </div>
                    </div>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      data-testid="retry-pooling-btn"
                      onClick={() => void loadPoolingCandidates()}
                    >
                      Retry pooling
                    </Button>
                  </div>
                </div>
              ) : poolingLoading ? (
                <div
                  data-testid="pooling-loading"
                  className="border-t border-line pt-3 font-mono text-[11px] text-ink-muted"
                >
                  Loading optional pooling candidates...
                </div>
              ) : (
                availableForPooling.length > 0 && (
                  <div className="space-y-2.5 border-t border-line pt-3">
                    <label className="flex cursor-pointer items-center gap-2 select-none">
                      <input
                        type="checkbox"
                        data-testid="enable-pooling-checkbox"
                        {...register('isPoolingEnabled')}
                        className="h-4 w-4 cursor-pointer accent-rust"
                      />
                      <span className="font-archivo text-[12px] font-extrabold tracking-wide text-ink uppercase">
                        ENABLE MULTI-CONSIGNMENT POOLING DISPATCH
                      </span>
                    </label>

                    {isPoolingEnabled && (
                      <div className="mt-2 space-y-1.5">
                        <label className="block font-mono text-[10px] font-bold text-ink-muted uppercase">
                          SELECT SECONDARY REQUEST TO POOL
                        </label>
                        <select
                          data-testid="pooling-request-select"
                          {...register('secondaryRequestId')}
                          className="h-10 w-full cursor-pointer rounded-[3px] border-2 border-ink bg-white px-3 font-mono text-[12px] font-bold text-ink outline-none focus:border-rust"
                        >
                          <option value="">Choose a secondary request</option>
                          {availableForPooling.map((req) => (
                            <option key={req.id} value={req.id}>
                              {req.displayRef || req.publicRef} ·{' '}
                              {req.origin?.locationName || 'Origin'} →{' '}
                              {req.destination?.locationName || 'Destination'}
                            </option>
                          ))}
                        </select>
                        {errors.secondaryRequestId ? (
                          <FieldError>
                            {errors.secondaryRequestId.message}
                          </FieldError>
                        ) : !secondaryRequestId ? (
                          <p className="font-archivo text-xs text-ink-muted">
                            Choose a second request to pool, or turn pooling off
                            for a single-consignment trip.
                          </p>
                        ) : null}
                      </div>
                    )}
                  </div>
                )
              )}
            </div>
          </div>

          {/* Right Column: Confirmation Panel (PRD 4.7) (5 cols) */}
          <div className="lg:col-span-5">
            <div
              data-testid="assignment-confirmation-panel"
              className="sticky top-6 space-y-4 rounded-card border-2 border-ink bg-sand-elevated p-6 shadow-[0_1px_0_rgba(43,29,22,0.06)]"
            >
              <div className="font-mono text-[11px] font-bold tracking-wider text-ink-muted uppercase">
                ASSIGNMENT CONFIRMATION
              </div>

              <div className="space-y-2.5 border-y border-line py-3 font-archivo text-xs">
                <div className="flex items-center justify-between border-b border-dashed border-line py-1">
                  <span className="font-mono text-ink-muted uppercase">
                    Request Ref
                  </span>
                  <span className="font-mono text-[13px] font-bold text-ink">
                    {request?.displayRef || id}
                  </span>
                </div>
                <div className="flex items-center justify-between border-b border-dashed border-line py-1">
                  <span className="font-mono text-ink-muted uppercase">
                    Vehicle
                  </span>
                  <span className="font-mono text-[13px] font-bold text-ink">
                    {vehicle?.registrationNumber || vehicleIdParam}
                  </span>
                </div>
                <div className="flex items-center justify-between border-b border-dashed border-line py-1">
                  <span className="font-mono text-ink-muted uppercase">
                    Driver
                  </span>
                  <span className="text-[13px] font-bold text-ink">
                    {selectedDriver?.fullName || 'Not selected'}
                  </span>
                </div>
                {isPoolingEnabled && secondaryRequestId && (
                  <div className="flex items-center justify-between border-b border-dashed border-line py-1">
                    <span className="font-mono text-ink-muted uppercase">
                      Pooled Consignment
                    </span>
                    <span className="font-mono text-[12px] font-bold text-rust">
                      {secondaryRequestId}
                    </span>
                  </div>
                )}
                <div className="flex items-center justify-between py-1">
                  <span className="font-mono text-ink-muted uppercase">
                    Freight Estimate
                  </span>
                  <span className="font-mono text-[14px] font-bold text-rust">
                    {request?.formattedEstimate ||
                      `Awaiting buyer-approved ${BRAND_CONFIG.name} freight`}
                  </span>
                </div>
              </div>

              <DispatchStopEditor
                key={routeIdentity}
                cargo={routeCargo}
                onChange={selectStopPlan}
              />

              {recovery?.mode === 'NEW' && request && vehicle && (
                <CapacityHoldPanel
                  key={`${request.id}:${apiOwnerRepository.getActiveBusinessId()}:${sessionIdentity}`}
                  requestId={request.id}
                  businessId={apiOwnerRepository.getActiveBusinessId() || ''}
                  userId={sessionIdentity}
                  vehicleId={vehicle.id}
                  start={dispatchTimeIso(
                    plannedStart,
                    restoredHoldWindow?.start,
                  )}
                  end={dispatchTimeIso(plannedEnd, restoredHoldWindow?.end)}
                  stops={stopPlan?.stops}
                  legs={stopPlan?.legs}
                  reviewed={!!operatorReviewed}
                  note={operatorNote}
                  pooling={isPoolingEnabled}
                  disabled={loading || isSubmitting}
                  onRestoreWindow={(v) => {
                    setRestoredHoldWindow(v);
                    setValue(
                      'plannedStartAt',
                      localDateTime(new Date(v.start)),
                    );
                    setValue('plannedEndAt', localDateTime(new Date(v.end)));
                    setValue('operatorReviewConfirmed', false);
                  }}
                  onChange={onHoldChange}
                />
              )}
              {/* Recorded acknowledgement deadline */}
              <div className="rounded-[3px] border border-ink/30 bg-[#FAF4EE] p-3 font-archivo text-xs leading-relaxed text-ink-muted">
                <strong className="mb-0.5 block font-bold text-ink">
                  ◔ Driver acknowledgement:
                </strong>
                The server records the acknowledgement deadline after
                assignment. Job acceptance is separate from submitting a carrier
                quote and buyer freight acceptance; freight acceptance and cargo
                readiness are required before pickup.
              </div>

              <div className="space-y-2 pt-2">
                <Button
                  variant="primary"
                  type="submit"
                  data-testid="confirm-assignment-btn"
                  disabled={
                    (recovery?.mode === 'NEW' && holdState.blocked) ||
                    !stopPlan ||
                    !selectedDriverEligible ||
                    (isPoolingEnabled && !secondaryRequestId) ||
                    loading ||
                    savingSchedule ||
                    isSubmitting ||
                    !request
                  }
                  aria-describedby={
                    !selectedDriverEligible ||
                    (isPoolingEnabled && !secondaryRequestId)
                      ? 'assignment-prerequisite-help'
                      : undefined
                  }
                  isLoading={loading || isSubmitting}
                  className="h-11 w-full text-[12.5px] uppercase"
                >
                  CONFIRM ASSIGNMENT
                </Button>
                {(!selectedDriverEligible ||
                  (isPoolingEnabled && !secondaryRequestId)) && (
                  <p
                    id="assignment-prerequisite-help"
                    role="status"
                    className="font-archivo text-xs text-ink-muted"
                  >
                    {!selectedDriverEligible
                      ? 'Select an eligible driver before confirming assignment.'
                      : 'Choose a secondary request or turn off pooling before confirming.'}
                  </p>
                )}

                <Button
                  variant="secondary"
                  type="button"
                  data-testid="cancel-assignment-btn"
                  onClick={() => navigate(`/transport-requests/${id}`)}
                  className="h-10 w-full text-[11.5px] uppercase"
                >
                  CANCEL
                </Button>
              </div>
            </div>
          </div>
        </form>
      )}
    </div>
  );
};

export default AssignDriverPage;
