import { VehicleReferenceFields } from '@/features/vehicles/VehicleReferenceFields';
import React, { useEffect, useRef, useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link, useNavigate } from '@/lib/navigation';
import { vehicleService } from '@/services/vehicle.service';
import { subscriptionService } from '@/services/subscription.service';
import { Vehicle, VehicleBodyType } from '@/models';
import { OperationBanner } from '@/components/common/OperationBanner';
import { Button } from '@/components/common/Button';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '@/context/AuthContext';
import { apiOwnerRepository } from '@/api/repositories/apiOwner.repository';
import {
  operationFailure,
  type OperationFeedback,
} from '@/services/operationFeedback';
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
const vehicleFormSchema = z.object({
  registration: z
    .string()
    .trim()
    .min(6, 'Valid registration number is required (min 6 chars).')
    .max(20, 'Registration number must be at most 20 characters.'),
  capacityClass: z.string().min(1),
  bodyType: z.string().trim().min(1, 'Body description is required.'),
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
        /^\d+(?:\.\d{1,2})?$/.test(value) &&
        Number(value) > 0 &&
        Number(value) <= 999999.99,
      'Enter actual usable cargo length in metres (positive, up to two decimals).',
    ),
  packageCapacity: z
    .string()
    .trim()
    .refine(
      (value) =>
        value !== '' && Number.isInteger(Number(value)) && Number(value) > 0,
      'Package capacity must be a positive whole number.',
    ),
});
type VehicleFormValues = z.infer<typeof vehicleFormSchema>;

export const AddVehiclePage: React.FC = () => {
  const { session } = useAuth();
  const userId = session?.user?.userId ?? session?.userId ?? '';
  const businessId = apiOwnerRepository.getActiveBusinessId() || '';
  if (!userId || !businessId)
    return (
      <div role="alert">
        Choose an authenticated fleet workspace before registering a vehicle.
      </div>
    );
  return (
    <VehicleRegistrationForm
      key={`${userId}:${businessId}`}
      userId={userId}
      businessId={businessId}
    />
  );
};
function VehicleRegistrationForm({
  userId,
  businessId,
}: {
  userId: string;
  businessId: string;
}) {
  const navigate = useNavigate();
  const inFlight = useRef(false);
  const {
    register,
    handleSubmit,
    setError,
    clearErrors,
    setValue,
    control,
    formState: { errors, isSubmitting },
  } = useForm<VehicleFormValues>({
    resolver: zodResolver(vehicleFormSchema),
    defaultValues: {
      registration: '',
      capacityClass: 'Custom / other',
      bodyType: '',
      vehicleModelId: null,
      bodyTypeCode: null,
      fuelType: null,
      payloadTonnes: '',
      usableVolumeM3: '',
      maxCargoLengthM: '',
      packageCapacity: '',
    },
  });

  const vehicleModelId = useWatch({ control, name: 'vehicleModelId' });
  const bodyTypeCode = useWatch({ control, name: 'bodyTypeCode' });
  const fuelType = useWatch({ control, name: 'fuelType' });

  const queryClient = useQueryClient();
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const [feedback, setFeedback] = useState<OperationFeedback<Vehicle> | null>(
    null,
  );
  const entitlement = useQuery({
    queryKey: ['fleet', 'vehicle-subscription', userId, businessId],
    queryFn: () => subscriptionService.getCurrentSubscription(),
    refetchOnMount: 'always',
  });
  const registration = useMutation({
    mutationFn: (data: Partial<Vehicle>) =>
      vehicleService.safeRegisterVehicle(data),
    retry: false,
  });
  const canRegister =
    entitlement.isSuccess &&
    !entitlement.isError &&
    entitlement.data?.status === 'ACTIVE';

  const submitForm = async (values: VehicleFormValues) => {
    if (
      !canRegister ||
      !mounted.current ||
      apiOwnerRepository.getActiveBusinessId() !== businessId
    )
      return;
    setFeedback(null);
    const payloadNum = Number(values.payloadTonnes);
    const volumeNum = Number(values.usableVolumeM3);
    const packageNum = Number(values.packageCapacity);

    let res: OperationFeedback<Vehicle>;
    try {
      res = await registration.mutateAsync({
        ownerBusinessId: businessId,
        registrationNumber: values.registration.trim().toUpperCase(),
        categoryName: values.capacityClass,
        bodyType: values.bodyType as VehicleBodyType,
        vehicleModelId: values.vehicleModelId,
        bodyTypeCode: values.bodyTypeCode as Vehicle['bodyTypeCode'],
        fuelType: values.fuelType as Vehicle['fuelType'],
        maxCargoLengthM: Number(values.maxCargoLengthM),
        capacity: {
          payloadKg: payloadNum * 1000,
          payloadTonnes: payloadNum,
          volumeM3: volumeNum,
          packageCapacity: packageNum,
        },
        status: 'AVAILABLE',
        verificationStatus: 'UPLOADED_AWAITING_REVIEW',
      });
    } catch (error) {
      res = operationFailure<Vehicle>(error, 'vehicle registration');
    }
    if (res.success && res.data)
      void queryClient.invalidateQueries({
        queryKey: ['fleet', 'vehicles', userId, businessId],
      });
    if (
      !mounted.current ||
      apiOwnerRepository.getActiveBusinessId() !== businessId
    )
      return;
    setFeedback(res);

    let focused = false;
    for (const [field, message] of Object.entries(res.fieldErrors ?? {})) {
      const formField = field === 'registrationNumber' ? 'registration' : field;
      if (formField in vehicleFormSchema.shape) {
        setError(
          formField as keyof VehicleFormValues,
          { type: 'server', message },
          { shouldFocus: !focused },
        );
        focused = true;
      }
    }

    if (res.success && res.data) {
      if (apiOwnerRepository.getActiveBusinessId() === businessId)
        navigate(ROUTES.VEHICLES);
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

  return (
    <div data-testid="add-vehicle-page" className="space-y-4">
      {/* ── Top Header ── */}
      <div>
        <Link
          to={ROUTES.VEHICLES}
          className="mb-1.5 inline-flex items-center gap-1 font-mono text-[10.5px] font-bold tracking-[0.08em] text-ink-muted uppercase no-underline hover:underline"
        >
          &larr; ALL FLEET VEHICLES
        </Link>
        <h1 className="m-0 font-archivo text-[26px] leading-[1.2] font-bold tracking-tight text-ink">
          ADD VEHICLE
        </h1>
        <p className="mt-1 mb-0 font-archivo text-[14px] font-medium text-ink-muted">
          Class, body type, payload and volume are distinct attributes.
        </p>
      </div>

      {/* ── Operation Feedback Banner ── */}
      <OperationBanner
        feedback={feedback}
        onDismiss={() => setFeedback(null)}
      />
      {entitlement.isPending && (
        <p role="status">
          Checking this fleet subscription before registration...
        </p>
      )}
      {entitlement.isError && (
        <div role="alert">
          Could not check this fleet subscription. Your entries are kept.{' '}
          <button type="button" onClick={() => void entitlement.refetch()}>
            Retry subscription check
          </button>
        </div>
      )}
      {entitlement.isSuccess && !canRegister && (
        <div role="alert">
          An active fleet subscription is required to register a vehicle.{' '}
          <Link to={ROUTES.SUBSCRIPTION}>Review subscription</Link>
        </div>
      )}

      {/* ── Form Card ── */}
      <form
        onSubmit={handleSave}
        noValidate
        className="space-y-5 rounded-card border border-line bg-white p-6 shadow-sm"
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3">
          {/* Registration */}
          <Field data-invalid={!!errors.registration} className="gap-0">
            <FieldLabel
              htmlFor="vehicle-registration"
              className="mb-1 block font-mono text-[10.5px] font-bold tracking-wider text-ink-muted uppercase"
            >
              Registration Number *
            </FieldLabel>
            <input
              id="vehicle-registration"
              type="text"
              data-testid="add-vehicle-registration"
              aria-invalid={!!errors.registration}
              aria-describedby={
                errors.registration ? 'vehicle-registration-error' : undefined
              }
              {...register('registration', {
                onChange: () => {
                  clearErrors('registration');
                  setFeedback((current) =>
                    current?.fieldErrors?.registrationNumber ? null : current,
                  );
                },
              })}
              placeholder="e.g. OD-02-EF-5521"
              className="h-11 w-full rounded-lg border border-line bg-white px-3 font-mono text-[14px] font-bold text-ink uppercase outline-none focus:border-rust"
            />
            {errors.registration && (
              <FieldError
                id="vehicle-registration-error"
                data-testid="reg-error"
                className="mt-1 block font-archivo text-xs text-red-interlock"
                errors={[errors.registration]}
              />
            )}
          </Field>

          <VehicleReferenceFields
            prefix="add"
            modelId={vehicleModelId}
            onModelChange={(id, label) => {
              setValue('vehicleModelId', id);
              setValue('capacityClass', label);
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
              data-testid="add-vehicle-body-type"
              {...register('bodyType')}
              className="h-11 w-full rounded-lg border border-line px-3"
            />
            {errors.bodyType && <FieldError errors={[errors.bodyType]} />}
          </label>
          <Field data-invalid={!!errors.maxCargoLengthM} className="gap-0">
            <FieldLabel htmlFor="vehicle-cargo-length">
              Usable cargo length (m) *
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
              assigned, unassign/replan before editing vehicle specifications.
            </p>
            {errors.maxCargoLengthM && (
              <FieldError errors={[errors.maxCargoLengthM]} />
            )}
          </Field>
          {/* Payload Tonnes */}
          <Field data-invalid={!!errors.payloadTonnes} className="gap-0">
            <FieldLabel
              htmlFor="vehicle-payload"
              className="mb-1 block font-mono text-[10.5px] font-bold tracking-wider text-ink-muted uppercase"
            >
              Payload Capacity (Tonnes) *
            </FieldLabel>
            <input
              id="vehicle-payload"
              type="number"
              step="0.001"
              data-testid="add-vehicle-payload"
              aria-invalid={!!errors.payloadTonnes}
              aria-describedby={
                errors.payloadTonnes ? 'vehicle-payload-error' : undefined
              }
              {...register('payloadTonnes')}
              placeholder="e.g. 19.0"
              className="h-11 w-full rounded-lg border border-line bg-white px-3 font-mono text-[14px] font-bold text-ink outline-none focus:border-rust"
            />
            {errors.payloadTonnes && (
              <FieldError
                id="vehicle-payload-error"
                data-testid="payload-error"
                className="mt-1 block font-archivo text-xs text-red-interlock"
                errors={[errors.payloadTonnes]}
              />
            )}
          </Field>

          {/* Usable Volume */}
          <Field data-invalid={!!errors.usableVolumeM3} className="gap-0">
            <FieldLabel
              htmlFor="vehicle-volume"
              className="mb-1 block font-mono text-[10.5px] font-bold tracking-wider text-ink-muted uppercase"
            >
              Usable Volume (m³) *
            </FieldLabel>
            <input
              id="vehicle-volume"
              type="number"
              step="0.001"
              data-testid="add-vehicle-volume"
              aria-invalid={!!errors.usableVolumeM3}
              aria-describedby={
                errors.usableVolumeM3 ? 'vehicle-volume-error' : undefined
              }
              {...register('usableVolumeM3')}
              placeholder="e.g. 58"
              className="h-11 w-full rounded-lg border border-line bg-white px-3 font-mono text-[14px] font-bold text-ink outline-none focus:border-rust"
            />
            {errors.usableVolumeM3 && (
              <FieldError
                id="vehicle-volume-error"
                data-testid="volume-error"
                className="mt-1 block font-archivo text-xs text-red-interlock"
                errors={[errors.usableVolumeM3]}
              />
            )}
          </Field>

          {/* Package Capacity */}
          <div>
            <label className="mb-1 block font-mono text-[10.5px] font-bold tracking-wider text-ink-muted uppercase">
              Package Capacity (Bags / Units) *
            </label>
            <input
              type="number"
              step="1"
              data-testid="add-vehicle-package-capacity"
              aria-invalid={!!errors.packageCapacity}
              {...register('packageCapacity')}
              placeholder="e.g. 600"
              className="h-11 w-full rounded-lg border border-line bg-white px-3 font-mono text-[14px] font-bold text-ink outline-none focus:border-rust"
            />
            {errors.packageCapacity && (
              <FieldError errors={[errors.packageCapacity]} />
            )}
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center justify-end gap-3 border-t border-line pt-4">
          <Link
            to={ROUTES.VEHICLES}
            className="inline-flex h-11 cursor-pointer items-center justify-center rounded-btn border border-line bg-transparent px-6 font-archivo text-[12.5px] font-extrabold tracking-[0.04em] text-ink uppercase no-underline transition-colors hover:bg-sand-canvas"
          >
            CANCEL
          </Link>
          <Button
            type="submit"
            variant="primary"
            data-testid="save-vehicle-btn"
            isLoading={registration.isPending || isSubmitting}
            disabled={!canRegister || registration.isPending || isSubmitting}
            className="h-11 px-7 text-[12.5px] uppercase"
          >
            REGISTER VEHICLE
          </Button>
        </div>
      </form>
    </div>
  );
}

export default AddVehiclePage;
