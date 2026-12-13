import { CompleteVehicleLength } from '@/features/vehicles/CompleteVehicleLength';
import { useAuth } from '@/context/AuthContext';
import { apiOwnerRepository } from '@/api/repositories/apiOwner.repository';
import { VehicleReferenceFields } from '@/features/vehicles/VehicleReferenceFields';
import React, { useState, useEffect, useRef } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link, useParams, useNavigate } from '@/lib/navigation';
import { vehicleService } from '@/services/vehicle.service';
import { Vehicle, VehicleBodyType, VehicleAvailabilityStatus } from '@/models';
import { OperationBanner } from '@/components/common/OperationBanner';
import { Button } from '@/components/common/Button';
import { EmptyState } from '@/components/common/states';
import { useLocalOperation } from '@/hooks/useLocalOperation';
import { ROUTES } from '@/routes/paths';
import { Field, FieldError, FieldLabel } from '@vt/ui/components/field';

const positiveNumber = (label: string) =>
  z
    .string()
    .trim()
    .min(1, `${label} is required.`)
    .refine(
      (value) => Number.isFinite(Number(value)) && Number(value) > 0,
      `${label} must be greater than 0.`,
    );
const editVehicleSchema = z.object({
  categoryName: z.string().min(1, 'Capacity class is required.'),
  bodyType: z.string().trim().min(1, 'Body type is required.'),
  makeModel: z.string(),
  vehicleModelId: z.string().nullable().optional(),
  bodyTypeCode: z.string().nullable().optional(),
  fuelType: z.string().nullable().optional(),
  payloadTonnes: positiveNumber('Payload capacity'),
  usableVolumeM3: positiveNumber('Usable volume'),
  maxCargoLengthM: z
    .string()
    .trim()
    .refine(
      (value) =>
        value === '' ||
        (/^\d+(?:\.\d{1,2})?$/.test(value) &&
          Number(value) > 0 &&
          Number(value) <= 999999.99),
      'Enter actual usable cargo length in metres (positive, up to two decimals).',
    ),
  status: z.enum(['AVAILABLE', 'UNAVAILABLE', 'MAINTENANCE', 'ON_ASSIGNMENT']),
});
type EditVehicleValues = z.infer<typeof editVehicleSchema>;
export const EditVehiclePage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const { session } = useAuth();
  const userId = session?.user?.userId ?? session?.userId ?? '';
  const businessId = apiOwnerRepository.getActiveBusinessId() || '';
  if (!userId || !businessId)
    return (
      <p role="alert">
        Sign in to your fleet workspace before editing a vehicle.
      </p>
    );
  return (
    <VehicleEditForm
      key={`${userId}:${businessId}:${id}`}
      id={id}
      businessId={businessId}
    />
  );
};
function VehicleEditForm({
  id,
  businessId,
}: {
  id?: string;
  businessId: string;
}) {
  const navigate = useNavigate();

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [vehicle, setVehicle] = useState<Vehicle | null>(null);
  const inFlight = useRef(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);
  const [editState, setEditState] = useState<{
    locked: boolean;
    beforeDeparture: boolean;
  } | null>(null);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const {
    register,
    reset,
    handleSubmit,
    setError,
    setValue,
    control,
    formState: { errors, isSubmitting },
  } = useForm<EditVehicleValues>({
    resolver: zodResolver(editVehicleSchema),
    defaultValues: {
      categoryName: '',
      bodyType: 'CLOSED_CONTAINER',
      makeModel: '',
      vehicleModelId: null,
      bodyTypeCode: null,
      fuelType: null,
      payloadTonnes: '',
      usableVolumeM3: '',
      maxCargoLengthM: '',
      status: 'AVAILABLE',
    },
  });

  const enteredCargoLength = useWatch({ control, name: 'maxCargoLengthM' });
  const vehicleModelId = useWatch({ control, name: 'vehicleModelId' });
  const bodyTypeCode = useWatch({ control, name: 'bodyTypeCode' });
  const fuelType = useWatch({ control, name: 'fuelType' });

  const { execute, loading, feedback, clearFeedback } =
    useLocalOperation<Vehicle>();

  useEffect(() => {
    if (!id) {
      setIsLoading(false);
      return;
    }

    let active = true;
    setLoadError(null);
    setIsLoading(true);
    vehicleService
      .getVehicleById(id, true)
      .then((found) => {
        if (!active) return;
        if (found && found.ownerBusinessId !== businessId)
          throw new Error(
            'This vehicle belongs to a different fleet workspace.',
          );
        if (found) {
          if (
            typeof found.specificationEditLocked !== 'boolean' ||
            typeof found.missingLengthCompletionAvailable !== 'boolean'
          )
            throw new Error(
              'Vehicle assignment status could not be confirmed. Refresh before editing.',
            );
          const state = {
            locked: found.specificationEditLocked,
            beforeDeparture: found.missingLengthCompletionAvailable,
          };
          if (
            !active ||
            apiOwnerRepository.getActiveBusinessId() !== businessId
          )
            return;
          setEditState(state);
          setVehicle(found);
          reset({
            categoryName: found.categoryName,
            bodyType: found.bodyType,
            makeModel: found.makeModel || '',
            vehicleModelId: found.vehicleModelId || null,
            bodyTypeCode: found.bodyTypeCode || null,
            fuelType: found.fuelType || null,
            payloadTonnes: String(found.capacity.payloadTonnes),
            usableVolumeM3: String(found.capacity.volumeM3),
            maxCargoLengthM:
              found.maxCargoLengthM == null
                ? ''
                : String(found.maxCargoLengthM),
            status: found.status,
          });
        }
        setIsLoading(false);
      })
      .catch((error) => {
        if (active) {
          setLoadError(
            error instanceof Error ? error.message : 'Could not load vehicle.',
          );
          setIsLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [id, reset, businessId, revision]);

  const submitForm = async (values: EditVehicleValues) => {
    if (
      !vehicle ||
      !editState ||
      editState.locked ||
      !mounted.current ||
      apiOwnerRepository.getActiveBusinessId() !== businessId
    )
      return;
    const payloadNum = Number(values.payloadTonnes);
    const volumeNum = Number(values.usableVolumeM3);

    const res = await execute(() =>
      vehicleService.safeUpdateVehicle(vehicle.id, {
        registrationNumber: vehicle.registrationNumber,
        categoryName: values.categoryName,
        bodyType: values.bodyType as VehicleBodyType,
        vehicleModelId: values.vehicleModelId,
        bodyTypeCode: values.bodyTypeCode as Vehicle['bodyTypeCode'],
        fuelType: values.fuelType as Vehicle['fuelType'],
        status: values.status as VehicleAvailabilityStatus,
        ...(values.maxCargoLengthM
          ? { maxCargoLengthM: Number(values.maxCargoLengthM) }
          : {}),
        capacity: {
          payloadKg: payloadNum * 1000,
          payloadTonnes: payloadNum,
          volumeM3: volumeNum,
          packageCapacity: vehicle.capacity.packageCapacity,
        },
      }),
    );

    if (
      !mounted.current ||
      apiOwnerRepository.getActiveBusinessId() !== businessId
    )
      return;
    for (const [field, message] of Object.entries(res.fieldErrors ?? {})) {
      if (field in editVehicleSchema.shape)
        setError(field as keyof EditVehicleValues, { message });
    }

    if (res.success && res.data) {
      setTimeout(() => {
        if (
          !mounted.current ||
          apiOwnerRepository.getActiveBusinessId() !== businessId
        )
          return;
        navigate(
          `/vehicles/${encodeURIComponent(res.data!.registrationNumber || vehicle.id)}`,
        );
      }, 500);
    }
  };

  const handleSave = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (inFlight.current) return;
    inFlight.current = true;
    void handleSubmit(submitForm)(event).finally(() => {
      inFlight.current = false;
    });
  };

  if (isLoading) {
    return (
      <div
        data-testid="edit-vehicle-loading"
        className="p-8 text-center font-archivo font-extrabold text-ink"
      >
        <div className="animate-pulse font-mono text-xs tracking-[0.09em] text-ink-muted uppercase">
          LOADING VEHICLE DETAILS...
        </div>
      </div>
    );
  }

  if (loadError)
    return (
      <div role="alert">
        {loadError}{' '}
        <button type="button" onClick={() => setRevision((r) => r + 1)}>
          Retry vehicle
        </button>
      </div>
    );
  if (!vehicle) {
    return (
      <EmptyState
        title="Vehicle Not Found"
        description={`No fleet vehicle record was found for identifier "${id}".`}
        actionLabel="← BACK TO FLEET"
        onAction={() => navigate(ROUTES.VEHICLES)}
      />
    );
  }

  return (
    <div data-testid="edit-vehicle-page" className="space-y-[14px]">
      {/* ── Header ── */}
      <div>
        <Link
          to={`/vehicles/${encodeURIComponent(vehicle.registrationNumber || vehicle.id)}`}
          className="mb-1.5 inline-flex items-center gap-1 font-mono text-[10.5px] font-bold tracking-[0.08em] text-ink-muted uppercase no-underline hover:underline"
        >
          &larr; BACK TO VEHICLE DETAIL
        </Link>
        <h1 className="m-0 font-archivo text-[26px] leading-[1.2] font-bold tracking-tight text-ink">
          EDIT VEHICLE: {vehicle.registrationNumber}
        </h1>
        <p className="mt-1 mb-0 font-archivo text-[14px] font-medium text-ink-muted">
          Update vehicle specifications and availability status.
        </p>
      </div>

      {/* ── Operation Feedback Banner ── */}
      <OperationBanner feedback={feedback} onDismiss={clearFeedback} />

      {editState?.locked ? (
        <section className="space-y-4 rounded-card border border-line bg-white p-6">
          <h2 className="font-bold">
            Vehicle assigned — specifications locked
          </h2>
          <p>
            General vehicle changes are unavailable during an active assignment.
          </p>
          {vehicle.maxCargoLengthM == null && editState.beforeDeparture ? (
            <>
              <label className="block" htmlFor="complete-assigned-length">
                Usable cargo length (m)
              </label>
              <input
                id="complete-assigned-length"
                type="number"
                step="0.01"
                {...register('maxCargoLengthM')}
                className="h-11 rounded-lg border border-line px-3"
              />
              <CompleteVehicleLength
                key={`${businessId}:${vehicle.id}`}
                vehicleId={vehicle.id}
                businessId={businessId}
                length={enteredCargoLength ?? ''}
                onSaved={() => setRevision((r) => r + 1)}
              />
            </>
          ) : (
            <p>
              {vehicle.maxCargoLengthM == null
                ? 'The trip has started or needs operational review. Contact Fleet to recover/replan before changing specifications.'
                : `Usable cargo length: ${vehicle.maxCargoLengthM} m. An existing measurement cannot be replaced during assignment.`}
            </p>
          )}
          <Button
            type="button"
            variant="secondary"
            onClick={() => setRevision((r) => r + 1)}
          >
            Reload assignment status
          </Button>
        </section>
      ) : (
        /* ── Idle vehicle form ── */
        <form
          onSubmit={handleSave}
          noValidate
          className="space-y-5 rounded-card border border-line bg-white p-6 shadow-sm"
        >
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3">
            {/* Registration */}
            <div>
              <div className="mb-1 flex items-center justify-between">
                <label className="block font-mono text-[10.5px] font-bold tracking-wider text-ink-muted uppercase">
                  Registration Number
                </label>
                <span className="rounded border border-line bg-sand-canvas px-1.5 py-0.5 font-mono text-[9px] font-bold tracking-wider text-ink-muted uppercase">
                  IMMUTABLE
                </span>
              </div>
              <input
                type="text"
                data-testid="edit-vehicle-registration"
                value={vehicle.registrationNumber}
                readOnly
                className="h-11 w-full cursor-not-allowed rounded-lg border-2 border-line bg-sand-canvas/50 px-3 font-mono text-[14px] font-bold text-ink-muted uppercase outline-none select-none"
              />
              <span className="mt-1 block font-archivo text-[11px] text-ink-muted">
                Registration number is fixed to preserve regulatory RC and VAHAN
                compliance records.
              </span>
            </div>

            <VehicleReferenceFields
              prefix="edit"
              modelId={vehicleModelId}
              onModelChange={(id, label) => {
                setValue('vehicleModelId', id);
                setValue('categoryName', label);
              }}
              bodyCode={bodyTypeCode as Vehicle['bodyTypeCode']}
              onBodyChange={(value) => {
                setValue('bodyTypeCode', value);
                if (value) setValue('bodyType', value.replace(/_/g, ' '));
              }}
              fuel={fuelType as Vehicle['fuelType']}
              onFuelChange={(value) => setValue('fuelType', value)}
            />
            <label>
              Body description *
              <input
                aria-label="Body description"
                data-testid="edit-vehicle-body-type"
                {...register('bodyType')}
                className="h-11 w-full rounded-lg border border-line px-3"
              />
              {errors.bodyType && <FieldError errors={[errors.bodyType]} />}
            </label>
            {/* Payload Tonnes */}
            <Field data-invalid={!!errors.maxCargoLengthM} className="gap-0">
              <FieldLabel htmlFor="vehicle-cargo-length">
                Usable cargo length (m)
              </FieldLabel>
              <input
                id="vehicle-cargo-length"
                type="number"
                min="0.01"
                max="999999.99"
                step="0.01"
                className="h-11 w-full rounded-lg border border-line px-3"
                aria-invalid={!!errors.maxCargoLengthM}
                aria-describedby="vehicle-cargo-length-help"
                {...register('maxCargoLengthM')}
              />
              <p
                id="vehicle-cargo-length-help"
                className="text-sm text-ink-muted"
              >
                Declare the actual internal usable length, not vehicle overall
                length. Do not infer it from tonnage or volume. Missing
                declarations cannot match cargo with a known package length. If
                assigned with a missing length, use Complete missing vehicle
                details below before loading. Other specification changes
                require unassignment/replanning.
              </p>
              {errors.maxCargoLengthM && (
                <FieldError errors={[errors.maxCargoLengthM]} />
              )}
            </Field>
            <Field data-invalid={!!errors.payloadTonnes} className="gap-0">
              <FieldLabel
                htmlFor="edit-vehicle-payload"
                className="mb-1 block font-mono text-[10.5px] font-bold tracking-wider text-ink-muted uppercase"
              >
                Payload Capacity (Tonnes) *
              </FieldLabel>
              <input
                id="edit-vehicle-payload"
                type="number"
                step="0.001"
                data-testid="edit-vehicle-payload"
                aria-invalid={!!errors.payloadTonnes}
                aria-describedby={
                  errors.payloadTonnes
                    ? 'edit-vehicle-payload-error'
                    : undefined
                }
                {...register('payloadTonnes')}
                placeholder="e.g. 19.0"
                className="h-11 w-full rounded-lg border border-line bg-white px-3 font-mono text-[14px] font-bold text-ink outline-none focus:border-rust"
              />
              {errors.payloadTonnes && (
                <FieldError
                  id="edit-vehicle-payload-error"
                  className="mt-1 block font-archivo text-xs text-red-interlock"
                  errors={[errors.payloadTonnes]}
                />
              )}
            </Field>

            {/* Usable Volume */}
            <Field data-invalid={!!errors.usableVolumeM3} className="gap-0">
              <FieldLabel
                htmlFor="edit-vehicle-volume"
                className="mb-1 block font-mono text-[10.5px] font-bold tracking-wider text-ink-muted uppercase"
              >
                Usable Volume (m³) *
              </FieldLabel>
              <input
                id="edit-vehicle-volume"
                type="number"
                step="0.001"
                data-testid="edit-vehicle-volume"
                aria-invalid={!!errors.usableVolumeM3}
                aria-describedby={
                  errors.usableVolumeM3
                    ? 'edit-vehicle-volume-error'
                    : undefined
                }
                {...register('usableVolumeM3')}
                placeholder="e.g. 58"
                className="h-11 w-full rounded-lg border border-line bg-white px-3 font-mono text-[14px] font-bold text-ink outline-none focus:border-rust"
              />
              {errors.usableVolumeM3 && (
                <FieldError
                  id="edit-vehicle-volume-error"
                  className="mt-1 block font-archivo text-xs text-red-interlock"
                  errors={[errors.usableVolumeM3]}
                />
              )}
            </Field>

            {/* Availability Status */}
            <div>
              <label className="mb-1 block font-mono text-[10.5px] font-bold tracking-wider text-ink-muted uppercase">
                Availability Status
              </label>
              <select
                data-testid="edit-vehicle-status"
                {...register('status')}
                className="h-11 w-full cursor-pointer rounded-lg border border-line bg-white px-3 font-archivo text-[13px] font-bold text-ink outline-none focus:border-rust"
              >
                <option value="AVAILABLE">AVAILABLE</option>
                <option value="UNAVAILABLE">UNAVAILABLE</option>
                <option value="MAINTENANCE">MAINTENANCE</option>
                <option value="ON_ASSIGNMENT">ON_ASSIGNMENT</option>
              </select>
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center justify-end gap-3 border-t border-line pt-4">
            <Link
              to={`/vehicles/${encodeURIComponent(vehicle.registrationNumber || vehicle.id)}`}
              className="inline-flex h-11 cursor-pointer items-center justify-center rounded-btn border border-line bg-transparent px-6 font-archivo text-[12.5px] font-extrabold tracking-[0.04em] text-ink uppercase no-underline transition-colors hover:bg-sand-canvas"
            >
              CANCEL
            </Link>
            <Button
              type="submit"
              variant="primary"
              data-testid="save-vehicle-edit-btn"
              isLoading={loading || isSubmitting}
              className="h-11 px-7 text-[12.5px] uppercase"
            >
              SAVE CHANGES
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}

export default EditVehiclePage;
