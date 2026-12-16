'use client';
import { useVehicleMessages } from '@/i18n/vehicles';
import {
  VehicleFormSection,
  PayloadConversion,
} from '@/features/vehicles/VehicleFormSection';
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
import { Field, FieldError, FieldLabel } from '@/i18n/field';
import { useWorkflowMessages } from '@/i18n/workflow-messages';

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
        value !== '' &&
        Number.isSafeInteger(Number(value)) &&
        Number(value) > 0,
      'Package capacity must be a positive whole number.',
    ),
});
type VehicleFormValues = z.infer<typeof vehicleFormSchema>;

export const AddVehiclePage: React.FC = () => {
  const vt = useWorkflowMessages();

  const { session } = useAuth();
  const userId = session?.user?.userId ?? session?.userId ?? '';
  const businessId = apiOwnerRepository.getActiveBusinessId() || '';
  if (!userId || !businessId)
    return <div role="alert">{vt('m658076eb84fb')}</div>;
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
  const vt = useWorkflowMessages();

  const { t } = useVehicleMessages();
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

  const measuredPayload = useWatch({ control, name: 'payloadTonnes' }) ?? '';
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
          className="mb-1.5 inline-flex items-center gap-1 font-archivo text-sm font-bold tracking-[0.08em] text-ink-muted no-underline hover:underline"
        >
          {t('back')}
        </Link>
        <h1 className="m-0 font-archivo text-[26px] leading-[1.2] font-bold tracking-tight text-ink">
          {t('addTitle')}
        </h1>
        <p className="mt-1 mb-0 font-archivo text-[14px] font-medium text-ink-muted">
          {vt('m599d28087e2f')}
        </p>
      </div>

      {/* ── Operation Feedback Banner ── */}
      <OperationBanner
        feedback={feedback}
        onDismiss={() => setFeedback(null)}
      />
      {entitlement.isPending && <p role="status">{vt('m5ad7f596e369')}</p>}
      {entitlement.isError && (
        <div role="alert">
          {vt('mf0ea1b9d24ca')}{' '}
          <button type="button" onClick={() => void entitlement.refetch()}>
            {vt('m5560006a5954')}
          </button>
        </div>
      )}
      {entitlement.isSuccess && !canRegister && (
        <div role="alert">
          {vt('md61af48acd7b')}{' '}
          <Link to={ROUTES.SUBSCRIPTION}>{vt('m2db1ec68a9a7')}</Link>
        </div>
      )}

      {/* ── Form Card ── */}
      <form onSubmit={handleSave} noValidate className="space-y-6">
        <VehicleFormSection
          title={t('identityTitle')}
          description={t('identityHelp')}
        >
          {/* Registration */}
          <Field data-invalid={!!errors.registration} className="gap-0">
            <FieldLabel
              htmlFor="vehicle-registration"
              className="mb-1 block font-archivo text-sm font-bold text-ink-muted"
            >
              {vt('m0e0e58541581')}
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
              placeholder={vt('m5d389ad0ccd4')}
              className="h-11 w-full rounded-lg border border-line bg-white px-3 font-archivo text-[14px] font-bold text-ink outline-none focus:border-rust"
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
            {vt('m5fab910d05cd')}
            <input
              aria-label={vt('m38951c68e8b6')}
              data-testid="add-vehicle-body-type"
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
          <Field data-invalid={!!errors.maxCargoLengthM} className="gap-0">
            <FieldLabel htmlFor="vehicle-cargo-length">
              {vt('m5e6ab22cbbdc')}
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
              {vt('mcddf12cb1933')}
            </p>
            {errors.maxCargoLengthM && (
              <FieldError errors={[errors.maxCargoLengthM]} />
            )}
          </Field>
          {/* Payload Tonnes */}
          <Field data-invalid={!!errors.payloadTonnes} className="gap-0">
            <FieldLabel
              htmlFor="vehicle-payload"
              className="mb-1 block font-archivo text-sm font-bold text-ink-muted"
            >
              {vt('m9fb835e94446')}
            </FieldLabel>
            <input
              id="vehicle-payload"
              type="number"
              inputMode="decimal"
              step="0.001"
              data-testid="add-vehicle-payload"
              aria-invalid={!!errors.payloadTonnes}
              aria-describedby={
                errors.payloadTonnes ? 'vehicle-payload-error' : undefined
              }
              {...register('payloadTonnes')}
              placeholder={vt('m88c8e5ede558')}
              className="h-11 w-full rounded-lg border border-line bg-white px-3 font-archivo text-[14px] font-bold text-ink outline-none focus:border-rust"
            />
            <PayloadConversion value={measuredPayload} />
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
              className="mb-1 block font-archivo text-sm font-bold text-ink-muted"
            >
              {vt('mda5ce0f8e397')}
            </FieldLabel>
            <input
              id="vehicle-volume"
              type="number"
              inputMode="decimal"
              step="0.001"
              data-testid="add-vehicle-volume"
              aria-invalid={!!errors.usableVolumeM3}
              aria-describedby={
                errors.usableVolumeM3 ? 'vehicle-volume-error' : undefined
              }
              {...register('usableVolumeM3')}
              placeholder={vt('m885b2c2739e9')}
              className="h-11 w-full rounded-lg border border-line bg-white px-3 font-archivo text-[14px] font-bold text-ink outline-none focus:border-rust"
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
            <label
              htmlFor="vehicle-package-capacity"
              className="mb-1 block font-archivo text-sm font-bold text-ink-muted"
            >
              {vt('m90d8cd3f3bf7')}
            </label>
            <input
              type="number"
              inputMode="decimal"
              step="1"
              id="vehicle-package-capacity"
              data-testid="add-vehicle-package-capacity"
              aria-invalid={!!errors.packageCapacity}
              {...register('packageCapacity')}
              placeholder={vt('me32e809a2696')}
              className="h-11 w-full rounded-lg border border-line bg-white px-3 font-archivo text-[14px] font-bold text-ink outline-none focus:border-rust"
            />
            {errors.packageCapacity && (
              <FieldError errors={[errors.packageCapacity]} />
            )}
          </div>
        </VehicleFormSection>

        {!canRegister && (
          <p id="vehicle-save-blocker" role="status">
            {t('saveBlocked')}
          </p>
        )}
        <p className="text-sm text-ink-muted">{t('draftHelp')}</p>
        {/* Action Buttons */}
        <div className="flex items-center justify-end gap-3 border-t border-line pt-4">
          <Link
            to={ROUTES.VEHICLES}
            className="inline-flex h-11 cursor-pointer items-center justify-center rounded-btn border border-line bg-transparent px-6 font-archivo text-[12.5px] font-extrabold tracking-[0.04em] text-ink no-underline transition-colors hover:bg-sand-canvas"
          >
            {t('cancelAction')}
          </Link>
          <Button
            type="submit"
            variant="primary"
            data-testid="save-vehicle-btn"
            isLoading={registration.isPending || isSubmitting}
            aria-describedby={!canRegister ? 'vehicle-save-blocker' : undefined}
            disabled={!canRegister || registration.isPending || isSubmitting}
            className="h-11 px-7 text-[12.5px]"
          >
            {t('registerAction')}
          </Button>
        </div>
      </form>
    </div>
  );
}

export default AddVehiclePage;
