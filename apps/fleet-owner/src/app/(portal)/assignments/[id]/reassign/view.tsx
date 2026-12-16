'use client';
import React, { useState, useEffect, useRef } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link, useNavigate, useParams } from '@/lib/navigation';
import { assignmentService } from '@/services/assignment.service';
import { vehicleService } from '@/services/vehicle.service';
import { driverService } from '@/services/driver.service';
import { DriverAssignment, Vehicle, DriverEligibilityResult } from '@/models';
import { OperationBanner } from '@/components/common/OperationBanner';
import { Button } from '@/components/common/Button';
import { useLocalOperation } from '@/hooks/useLocalOperation';
import { Field, FieldError, FieldLabel } from '@/i18n/field';
import {
  useWorkflowError,
  useWorkflowMessages,
} from '@/i18n/workflow-messages';

const reassignSchema = z.object({
  vehicleRegistration: z.string().min(1, 'Choose a replacement vehicle.'),
  driverId: z.string().min(1, 'Choose a replacement driver.'),
  reason: z
    .string()
    .trim()
    .min(3, 'Enter at least 3 characters.')
    .max(500, 'Use at most 500 characters.'),
});
type ReassignFormValues = z.infer<typeof reassignSchema>;

export const ReassignPage: React.FC = () => {
  const workflowError = useWorkflowError();

  const vt = useWorkflowMessages();

  const { id = 'TR-2026-0131' } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [assignment, setAssignment] = useState<DriverAssignment | null>(null);
  const [candidateVehicles, setCandidateVehicles] = useState<Vehicle[]>([]);
  const [candidateDrivers, setCandidateDrivers] = useState<
    DriverEligibilityResult[]
  >([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const inFlight = useRef(false);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<ReassignFormValues>({
    resolver: zodResolver(reassignSchema),
    defaultValues: { vehicleRegistration: '', driverId: '', reason: '' },
  });

  const { execute, loading, feedback, clearFeedback } =
    useLocalOperation<DriverAssignment>();

  const refCode = assignment?.publicRef || id.replace('TR-2026-', 'TR-');

  useEffect(() => {
    let isMounted = true;
    setIsLoading(true);
    setLoadError(false);

    Promise.all([
      assignmentService.getAssignmentById(id),
      vehicleService.listVehicles(),
      driverService.checkAssignmentEligibility(),
    ])
      .then(([foundAsn, vehicles, driverEvals]) => {
        if (!isMounted) return;
        if (foundAsn) {
          setAssignment(foundAsn);

          // Filter replacement vehicles: must be verified RC and either AVAILABLE or not currently assigned
          const filteredVeh = vehicles.filter(
            (v) =>
              v.verificationStatus === 'VERIFIED' &&
              (v.status === 'AVAILABLE' || v.id === foundAsn.vehicleId),
          );
          setCandidateVehicles(filteredVeh);

          // Filter eligible replacement drivers
          setCandidateDrivers(driverEvals);
        }
        setIsLoading(false);
      })
      .catch(() => {
        if (!isMounted) return;
        setLoadError(true);
        setIsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [id, loadAttempt]);

  const submitForm = handleSubmit(async (values) => {
    if (!assignment) return;

    const chosenVeh = candidateVehicles.find(
      (v) => v.registrationNumber === values.vehicleRegistration,
    );
    const chosenDrv = candidateDrivers.find(
      (d) => d.driver.id === values.driverId && d.isEligible,
    )?.driver;

    if (!chosenVeh || !chosenDrv) return;

    const res = await execute(() =>
      assignmentService.safeReassignTrip({
        assignmentId: assignment.id,
        newVehicleId: chosenVeh.id,
        newVehicleRegistration: chosenVeh.registrationNumber,
        newDriverId: chosenDrv.id,
        newDriverName: chosenDrv.fullName,
        reason: values.reason,
      }),
    );

    if (res.success && res.data) {
      setAssignment(res.data);
      navigate(`/assignments/${id}`);
    }
  });

  const handleSave = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (inFlight.current) return;
    inFlight.current = true;
    void submitForm(event).finally(() => {
      inFlight.current = false;
    });
  };

  if (isLoading) {
    return (
      <div
        data-testid="reassign-loading"
        className="py-12 text-center font-mono text-sm text-ink-muted"
      >
        {vt('m8043ce022a5a')}
      </div>
    );
  }

  if (loadError) {
    return (
      <div
        role="alert"
        className="py-12 text-center font-archivo text-sm text-ink-muted"
      >
        {vt('m9fd0633c7e58')}{' '}
        <Button
          variant="secondary"
          onClick={() => setLoadAttempt((attempt) => attempt + 1)}
        >
          {vt('m942087cc2d41')}
        </Button>
      </div>
    );
  }

  if (!assignment) {
    return (
      <div className="py-12 text-center font-mono text-sm text-ink-muted">
        {vt('m56d1dba2e8b5')}
      </div>
    );
  }

  return (
    <div data-testid="reassign-page" className="space-y-[14px]">
      {/* ── Title & Subtitle ── */}
      <div>
        <Link
          to={`/assignments/${id}`}
          className="mb-1.5 inline-flex items-center gap-1 font-mono text-[10.5px] font-bold tracking-[0.08em] text-ink-muted uppercase no-underline hover:underline"
        >
          {vt('m90763bb7f8e1')} {refCode}
        </Link>
        <h1 className="m-0 font-archivo text-[26px] leading-[1.15] font-bold tracking-tight text-ink">
          {vt('m5f0caebc6a6e')} {refCode}
        </h1>
        <p className="mt-1.5 mb-5 font-archivo text-[13px] leading-[1.4] font-medium text-ink-muted">
          {vt('mf637fba1e2d1')}
        </p>
      </div>

      {/* ── Operation Feedback Banner ── */}
      <OperationBanner feedback={feedback} onDismiss={clearFeedback} />

      {/* ── 2 Column Cards Grid (PRD 4.16) ── */}
      <div className="grid grid-cols-1 gap-[14px] lg:grid-cols-2">
        {/* Left: Current (will be replaced) */}
        <div
          data-testid="current-assignment-card"
          className="flex flex-col justify-start rounded-card border border-line bg-white p-5 shadow-sm"
        >
          <div className="mb-2 font-mono text-[10px] font-bold tracking-[0.09em] text-ink-muted uppercase">
            {vt('mf2691196c0a9')}
          </div>
          <div className="mt-1 font-mono text-[16px] font-bold text-ink line-through">
            {assignment.vehicleRegistration || vt('mc03b84bca270')}
          </div>
          <div className="mt-0.5 mb-3 font-archivo text-[13px] font-medium text-ink-muted line-through">
            {assignment.driverName || vt('m349495d4659e')}
          </div>
          <div>
            <span className="inline-flex items-center rounded-md border-[1.5px] border-red-interlock bg-[#FBE3E1] px-2.5 py-0.5 font-mono text-[10.5px] font-bold tracking-[0.08em] text-[#9B1313] uppercase">
              {assignment.status.replace('_', ' ')}
            </span>
          </div>

          <div className="mt-4 border-t border-line pt-4 font-archivo text-xs leading-relaxed text-ink-muted">
            {vt('m9680bf26757c')}
          </div>
        </div>

        {/* Right: New Vehicle & Driver Selection */}
        <form
          onSubmit={handleSave}
          data-testid="replacement-selection-card"
          className="space-y-3.5 rounded-card border border-line bg-white p-5 shadow-sm"
        >
          <div className="font-mono text-[10px] font-bold tracking-[0.09em] text-ink-muted uppercase">
            {vt('m75624462cfc9')}
          </div>

          {/* Replacement Vehicle Dropdown */}
          <div>
            <Field data-invalid={!!errors.vehicleRegistration}>
              <FieldLabel
                htmlFor="reassign-vehicle"
                className="mb-1 block font-mono text-[10px] font-bold text-ink-muted uppercase"
              >
                {vt('m483ae319d943')}
              </FieldLabel>
              <select
                id="reassign-vehicle"
                data-testid="reassign-vehicle-select"
                {...register('vehicleRegistration')}
                className="h-11 w-full cursor-pointer rounded-lg border border-line bg-white px-3 font-mono text-[13.5px] font-bold text-ink outline-none focus:border-rust"
              >
                <option value="">{vt('m39c5bb7b2ce5')}</option>
                {candidateVehicles.map((v) => (
                  <option key={v.id} value={v.registrationNumber}>
                    {v.registrationNumber} ·{' '}
                    {v.categoryName || vt('m1195427e2c1c')}{' '}
                    {vt('m9f0bff6ea04e')} {v.capacity.payloadTonnes} t)
                  </option>
                ))}
              </select>
              {errors.vehicleRegistration && (
                <FieldError>
                  {workflowError(errors.vehicleRegistration.message)}
                </FieldError>
              )}
            </Field>
          </div>

          {/* Replacement Driver Dropdown */}
          <div>
            <Field data-invalid={!!errors.driverId}>
              <FieldLabel
                htmlFor="reassign-driver"
                className="mb-1 block font-mono text-[10px] font-bold text-ink-muted uppercase"
              >
                {vt('md2dd47e9c079')}
              </FieldLabel>
              <select
                id="reassign-driver"
                data-testid="reassign-driver-select"
                {...register('driverId')}
                className="h-11 w-full cursor-pointer rounded-lg border border-line bg-white px-3 font-archivo text-[13.5px] font-extrabold text-ink outline-none focus:border-rust"
              >
                <option value="">{vt('m3b9f4cb65570')}</option>
                {candidateDrivers.map((d) => (
                  <option
                    key={d.driver.id}
                    value={d.driver.id}
                    disabled={!d.isEligible}
                  >
                    {d.driver.fullName}{' '}
                    {d.isEligible
                      ? vt('m9285e87d99f9')
                      : vt('mf4e3b925f7f0', { v0: d.reasons.join(', ') })}
                  </option>
                ))}
              </select>
              {errors.driverId && (
                <FieldError>
                  {workflowError(errors.driverId.message)}
                </FieldError>
              )}
            </Field>
          </div>

          {/* Reassignment Reason Input (PRD 4.17) */}
          <div>
            <Field data-invalid={!!errors.reason}>
              <FieldLabel
                htmlFor="reassign-reason"
                className="mb-1 block font-mono text-[10px] font-bold text-ink-muted uppercase"
              >
                {vt('m241447ef7483')}
              </FieldLabel>
              <input
                id="reassign-reason"
                type="text"
                data-testid="reassign-reason-input"
                {...register('reason')}
                placeholder={vt('m15dc0c635fb2')}
                className="h-11 w-full rounded-lg border border-line bg-white px-3 font-archivo text-[13px] text-ink outline-none focus:border-rust"
              />
              {errors.reason && (
                <FieldError>{workflowError(errors.reason.message)}</FieldError>
              )}
            </Field>
          </div>

          <div className="flex items-center gap-3 pt-2">
            <Button
              variant="primary"
              data-testid="confirm-reassign-btn"
              isLoading={loading}
              type="submit"
              disabled={
                loading ||
                isSubmitting ||
                candidateVehicles.length === 0 ||
                !candidateDrivers.some((driver) => driver.isEligible)
              }
              className="h-11 flex-1 px-6 text-[12px] uppercase"
            >
              {vt('m27232dc60c15')}
            </Button>

            <Button
              variant="secondary"
              type="button"
              onClick={() => navigate(`/assignments/${id}`)}
              className="h-11 px-5 text-[11.5px] uppercase"
            >
              {vt('mad8d698573fc')}
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default ReassignPage;
