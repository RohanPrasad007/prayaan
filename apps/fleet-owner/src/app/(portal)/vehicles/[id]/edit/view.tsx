'use client';
import { CompleteVehicleLength } from '@/features/vehicles/CompleteVehicleLength';
import { useAuth } from '@/context/AuthContext';
import { apiOwnerRepository } from '@/api/repositories/apiOwner.repository';
import { useVehicleMessages } from '@/i18n/vehicles';
import {
  VehicleFormSection,
  PayloadConversion,
} from '@/features/vehicles/VehicleFormSection';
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
import { Field, FieldError, FieldLabel } from '@/i18n/field';
import {
  useWorkflowError,
  useWorkflowMessages,
} from '@/i18n/workflow-messages';

const positiveNumber = (label: string) =>
  z
    .string()
    .trim()
    .min(1, `${label} is required.`)
    .refine(
      (value) =>
        /^(?:\d+(?:\.\d+)?|\.\d+)$/.test(value) &&
        Number.isFinite(Number(value) * 1000) &&
        Number(value) > 0,
      `${label} must be greater than 0.`,
    );
const editVehicleSchema = z.object({
  categoryName: z.string(),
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
  const vt = useWorkflowMessages();

  const { id } = useParams<{ id: string }>();
  const { session } = useAuth();
  const userId = session?.user?.userId ?? session?.userId ?? '';
  const businessId = apiOwnerRepository.getActiveBusinessId() || '';
  if (!userId || !businessId) return <p role="alert">{vt('m11ea24f0b111')}</p>;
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
  const workflowError = useWorkflowError();

  const vt = useWorkflowMessages();

  const { t } = useVehicleMessages();
  const navigate = useNavigate();

  const [completionBusy, setCompletionBusy] = useState(false);
  const [completionSaved, setCompletionSaved] = useState(false);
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
      bodyType: '',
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
  const measuredPayload = useWatch({ control, name: 'payloadTonnes' }) ?? '';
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
        <div className="animate-pulse font-archivo text-xs tracking-[0.09em] text-ink-muted">
          {vt('m0794aa62e2e0')}
        </div>
      </div>
    );
  }

  if (loadError)
    return (
      <div role="alert">
        {workflowError(loadError)}{' '}
        <button type="button" onClick={() => setRevision((r) => r + 1)}>
          {vt('mffa4560ca306')}
        </button>
      </div>
    );
  if (!vehicle) {
    return (
      <EmptyState
        title={vt('m1b8fc02271ef')}
        description={vt('meeaf4c7926f8', { v0: id ?? '—' })}
        actionLabel={vt('m95b09dc3e9f8')}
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
          className="mb-1.5 inline-flex items-center gap-1 font-archivo text-sm font-bold tracking-[0.08em] text-ink-muted no-underline hover:underline"
        >
          {t('reviewVehicle')}
        </Link>
        <h1 className="m-0 font-archivo text-[26px] leading-[1.2] font-bold tracking-tight text-ink">
          {t('editTitle')} {vehicle.registrationNumber}
        </h1>
        <p className="mt-1 mb-0 font-archivo text-[14px] font-medium text-ink-muted">
          {vt('m47070353905a')}
        </p>
      </div>

      {/* ── Operation Feedback Banner ── */}
      <OperationBanner feedback={feedback} onDismiss={clearFeedback} />

      <p className="rounded-lg border border-line bg-sand-canvas p-4 font-medium">
        {t(editState?.locked ? 'lockedMode' : 'idleMode')}
      </p>
      {completionSaved && (
        <p
          role="status"
          className="rounded-lg border border-line bg-sand-canvas p-4"
        >
          {t('completionSaved')}
        </p>
      )}
      {editState?.locked ? (
        <section className="space-y-4 rounded-card border border-line bg-white p-6">
          <h2 className="font-bold">{vt('m5a8a5ecc70ad')}</h2>
          <p>{vt('m1f5516b74884')}</p>
          <p>{t('lockedHelp')}</p>
          {vehicle.maxCargoLengthM == null && editState.beforeDeparture ? (
            <>
              <label className="block" htmlFor="complete-assigned-length">
                {vt('mad1d5fa2660d')}
              </label>
              <input
                id="complete-assigned-length"
                disabled={completionBusy}
                type="number"
                inputMode="decimal"
                min="0.01"
                max="999999.99"
                step="0.01"
                {...register('maxCargoLengthM')}
                className="h-11 rounded-lg border border-line px-3"
              />
              <CompleteVehicleLength
                key={`${businessId}:${vehicle.id}`}
                vehicleId={vehicle.id}
                businessId={businessId}
                onBusyChange={setCompletionBusy}
                onCompleted={() => setCompletionSaved(true)}
                length={enteredCargoLength ?? ''}
                onSaved={() => setRevision((r) => r + 1)}
              />
            </>
          ) : (
            <p>
              {vehicle.maxCargoLengthM == null
                ? vt('m13de0beb911c')
                : vt('mc0b95bcc7b08', { v0: vehicle.maxCargoLengthM })}
            </p>
          )}
          <Button
            type="button"
            variant="secondary"
            disabled={completionBusy}
            onClick={() => setRevision((r) => r + 1)}
          >
            {vt('m637e228a1095')}
          </Button>
        </section>
      ) : (
        /* ── Idle vehicle form ── */
        <form onSubmit={handleSave} noValidate className="space-y-6">
          <VehicleFormSection
            title={t('identityTitle')}
            description={t('identityHelp')}
          >
            {/* Registration */}
            <div>
              <div className="mb-1 flex items-center justify-between">
                <label
                  htmlFor="edit-vehicle-registration"
                  className="block font-archivo text-sm font-bold text-ink-muted"
                >
                  {vt('m7d167fa2a212')}
                </label>
                <span className="rounded border border-line bg-sand-canvas px-1.5 py-0.5 font-archivo text-[9px] font-bold text-ink-muted">
                  {vt('mcb86700e7027')}
                </span>
              </div>
              <input
                type="text"
                data-testid="edit-vehicle-registration"
                id="edit-vehicle-registration"
                value={vehicle.registrationNumber}
                readOnly
                className="h-11 w-full cursor-not-allowed rounded-lg border-2 border-line bg-sand-canvas/50 px-3 font-archivo text-[14px] font-bold text-ink-muted outline-none select-none"
              />
              <span className="mt-1 block font-archivo text-sm text-ink-muted">
                {vt('m93ba60db65ed')}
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
              {vt('m5fab910d05cd')}
              <input
                aria-label={vt('m38951c68e8b6')}
                data-testid="edit-vehicle-body-type"
                {...register('bodyType')}
                className="h-11 w-full rounded-lg border border-line px-3"
              />
              {errors.bodyType && <FieldError errors={[errors.bodyType]} />}
            </label>
          </VehicleFormSection>
          <VehicleFormSection
            title={t('measuredTitle')}
            description={t('measuredHelp')}
          >
            {/* Payload Tonnes */}
            <Field data-invalid={!!errors.maxCargoLengthM} className="gap-0">
              <FieldLabel htmlFor="vehicle-cargo-length">
                {vt('mad1d5fa2660d')}
              </FieldLabel>
              <input
                id="vehicle-cargo-length"
                type="number"
                inputMode="decimal"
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
                {t('optionalLength')}
              </p>
              {errors.maxCargoLengthM && (
                <FieldError errors={[errors.maxCargoLengthM]} />
              )}
            </Field>
            <Field data-invalid={!!errors.payloadTonnes} className="gap-0">
              <FieldLabel
                htmlFor="edit-vehicle-payload"
                className="mb-1 block font-archivo text-sm font-bold text-ink-muted"
              >
                {vt('m9fb835e94446')}
              </FieldLabel>
              <input
                id="edit-vehicle-payload"
                type="number"
                inputMode="decimal"
                step="0.001"
                data-testid="edit-vehicle-payload"
                aria-invalid={!!errors.payloadTonnes}
                aria-describedby={
                  errors.payloadTonnes
                    ? 'edit-vehicle-payload-error'
                    : undefined
                }
                {...register('payloadTonnes')}
                placeholder={vt('m88c8e5ede558')}
                className="h-11 w-full rounded-lg border border-line bg-white px-3 font-archivo text-[14px] font-bold text-ink outline-none focus:border-rust"
              />
              <PayloadConversion value={measuredPayload} />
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
                className="mb-1 block font-archivo text-sm font-bold text-ink-muted"
              >
                {vt('mda5ce0f8e397')}
              </FieldLabel>
              <input
                id="edit-vehicle-volume"
                type="number"
                inputMode="decimal"
                step="0.001"
                data-testid="edit-vehicle-volume"
                aria-invalid={!!errors.usableVolumeM3}
                aria-describedby={
                  errors.usableVolumeM3
                    ? 'edit-vehicle-volume-error'
                    : undefined
                }
                {...register('usableVolumeM3')}
                placeholder={vt('m885b2c2739e9')}
                className="h-11 w-full rounded-lg border border-line bg-white px-3 font-archivo text-[14px] font-bold text-ink outline-none focus:border-rust"
              />
              {errors.usableVolumeM3 && (
                <FieldError
                  id="edit-vehicle-volume-error"
                  className="mt-1 block font-archivo text-xs text-red-interlock"
                  errors={[errors.usableVolumeM3]}
                />
              )}
            </Field>
          </VehicleFormSection>
          <VehicleFormSection title={t('availabilityTitle')}>
            {/* Availability Status */}
            <div>
              <label
                htmlFor="edit-vehicle-status"
                className="mb-1 block font-archivo text-sm font-bold text-ink-muted"
              >
                {vt('m7b69c230c8d7')}
              </label>
              <select
                id="edit-vehicle-status"
                data-testid="edit-vehicle-status"
                {...register('status')}
                className="h-11 w-full cursor-pointer rounded-lg border border-line bg-white px-3 font-archivo text-[13px] font-bold text-ink outline-none focus:border-rust"
              >
                <option value="AVAILABLE">{vt('madfe61c2ce29')}</option>
                <option value="UNAVAILABLE">{vt('meb0be6d636d5')}</option>
                <option value="MAINTENANCE">{vt('m7bdba5d37c1e')}</option>
                <option value="ON_ASSIGNMENT">{vt('m851016a998b9')}</option>
              </select>
            </div>
          </VehicleFormSection>

          <p className="text-sm text-ink-muted">{t('draftHelp')}</p>
          {/* Action Buttons */}
          <div className="flex items-center justify-end gap-3 border-t border-line pt-4">
            <Link
              to={`/vehicles/${encodeURIComponent(vehicle.registrationNumber || vehicle.id)}`}
              className="inline-flex h-11 cursor-pointer items-center justify-center rounded-btn border border-line bg-transparent px-6 font-archivo text-[12.5px] font-extrabold tracking-[0.04em] text-ink no-underline transition-colors hover:bg-sand-canvas"
            >
              {t('cancelAction')}
            </Link>
            <Button
              type="submit"
              variant="primary"
              data-testid="save-vehicle-edit-btn"
              isLoading={loading || isSubmitting}
              disabled={loading || isSubmitting || editState?.locked !== false}
              className="h-11 px-7 text-[12.5px]"
            >
              {t('saveAction')}
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}

export default EditVehiclePage;
