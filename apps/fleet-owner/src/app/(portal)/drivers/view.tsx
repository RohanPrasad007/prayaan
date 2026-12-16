'use client';
import React, { useState, useMemo, useRef, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link } from '@/lib/navigation';
import { driverService } from '@/services/driver.service';
import { Driver } from '@/models';
import { Button } from '@/components';
import { DriverDialog } from '@/features/drivers/DriverDialog';
import { EmptyState } from '@/components/common/states';
import { PrayaanPageBanner } from '@/components/common/PrayaanBrand';
import { UserPlus, Search } from 'lucide-react';
import { assignmentService } from '@/services/assignment.service';
import { DriverStates } from '@/features/drivers/DriverStates';
import { ActivationCodePanel } from '@/features/drivers/ActivationCodePanel';
import {
  accountState,
  driverAssignments,
  driverDuty,
  maskedDriverPhone,
} from '@/features/drivers/model';
import { useDriverMessages } from '@/i18n/drivers';
import { ApiError } from '@/api/client/apiError';
import { apiOwnerRepository } from '@/api/repositories/apiOwner.repository';
import { useAuth } from '@/context/AuthContext';
import { Field, FieldError, FieldLabel, FieldGroup } from '@/i18n/field';
import {
  useWorkflowMessages,
  useWorkflowPresentation,
} from '@/i18n/workflow-messages';

type FilterKey = 'ALL' | 'AVAILABLE' | 'ON_ASSIGNMENT' | 'OFF_DUTY';

const PAGE_SIZE = 6;
const EMPTY_DRIVERS: Driver[] = [];
const driverRegistrationSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, 'Driver full name is required (min 2 characters).')
    .max(160, 'Driver full name must be at most 160 characters.'),
  phoneNumber: z
    .string()
    .trim()
    .refine((phone) => {
      const digits = phone.replace(/\D/g, '');
      return (
        digits.length === 10 ||
        (digits.length === 12 && digits.startsWith('91'))
      );
    }, 'Please enter a valid 10-digit Indian mobile number (+91).'),
  email: z
    .string()
    .trim()
    .pipe(
      z.email('Valid driver login email is required for mobile app login.'),
    ),
});
type DriverRegistrationValues = z.infer<typeof driverRegistrationSchema>;

export const DriversPage: React.FC = () => {
  const { session } = useAuth();
  const userId = session?.user?.userId ?? session?.userId ?? '',
    businessId = apiOwnerRepository.getActiveBusinessId() ?? '';
  const vt = useWorkflowMessages();
  if (!userId || !businessId) return <p role="alert">{vt('m603d6dd32717')}</p>;
  return (
    <DriverRoster
      key={`${userId}:${businessId}`}
      userId={userId}
      businessId={businessId}
    />
  );
};
function DriverRoster({
  userId,
  businessId,
}: {
  userId: string;
  businessId: string;
}) {
  const workflowText = useWorkflowPresentation(),
    vt = useWorkflowMessages(),
    { t } = useDriverMessages();
  const live = useRef(false);
  const registerButton = useRef<HTMLButtonElement | null>(null);
  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
    };
  }, []);
  const inScope = () =>
    live.current && apiOwnerRepository.getActiveBusinessId() === businessId;
  const enabled = Boolean(userId && businessId);
  const [filter, setFilter] = useState<FilterKey>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [currentPage, setCurrentPage] = useState<number>(1);
  const driversQuery = useQuery({
    queryKey: ['fleet', 'drivers', userId, businessId],
    queryFn: () => driverService.listDrivers(),
    enabled,
    refetchOnMount: 'always',
    refetchOnWindowFocus: false,
  });
  const assignmentsQuery = useQuery({
    queryKey: ['fleet', 'driver-assignments', userId, businessId],
    queryFn: () => assignmentService.listAssignments(),
    enabled,
    retry: false,
    refetchOnWindowFocus: false,
  });
  const assignments = assignmentsQuery.isSuccess ? assignmentsQuery.data : null;
  const drivers = useMemo(
    () =>
      [...(driversQuery.data ?? EMPTY_DRIVERS)].sort(
        (a, b) =>
          (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0) ||
          a.id.localeCompare(b.id),
      ),
    [driversQuery.data],
  );
  const summary = {
    total: drivers.length,
    available: drivers.filter((d) => driverDuty(d, assignments) === 'AVAILABLE')
      .length,
    onAssignment: drivers.filter(
      (d) => driverDuty(d, assignments) === 'ON_ASSIGNMENT',
    ).length,
    offDuty: drivers.filter((d) => driverDuty(d, assignments) === 'OFF_DUTY')
      .length,
  };
  // Add Driver & Activation Modal State (Step 5 Updated)
  const [isAddModalOpen, setIsAddModalOpen] = useState<boolean>(false);
  const [formError, setFormError] = useState<string | null>(null);
  const registrationInFlight = useRef(false);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<DriverRegistrationValues>({
    resolver: zodResolver(driverRegistrationSchema),
    defaultValues: { fullName: '', phoneNumber: '', email: '' },
  });

  // Activation Code Card / Modal State
  const [isActivationModalOpen, setIsActivationModalOpen] =
    useState<boolean>(false);
  const [newlyRegisteredDriver, setNewlyRegisteredDriver] =
    useState<Driver | null>(null);
  const [activationCodeData, setActivationCodeData] = useState<{
    code: string;
    expiresInHours: number;
  } | null>(null);
  const [registrationWarning, setRegistrationWarning] = useState<string | null>(
    null,
  );

  const submitRegistration = async (values: DriverRegistrationValues) => {
    if (!inScope()) return;
    setFormError(null);
    setRegistrationWarning(null);

    try {
      const res = await driverService.safeRegisterDriver({
        fullName: values.fullName,
        phoneNumber: values.phoneNumber.replace(/\s+/g, ''),
        email: values.email,
      });

      if (!inScope()) return;
      if (res.success && res.data) {
        const registeredDriver = res.data;
        if (registeredDriver.ownerBusinessId !== businessId) {
          setFormError(t('codeError'));
          return;
        }
        setNewlyRegisteredDriver(registeredDriver);
        setIsAddModalOpen(false);
        reset();

        // Automatically call activation-code endpoint for the newly created driver
        try {
          const codeRes = await driverService.safeGenerateActivationCode(
            registeredDriver.id,
          );
          if (!inScope()) return;
          if (codeRes.success && codeRes.data?.code) {
            setNewlyRegisteredDriver(registeredDriver);
            setActivationCodeData(codeRes.data);
            setIsActivationModalOpen(true);
          } else {
            setRegistrationWarning(
              `Driver ${registeredDriver.fullName} registered successfully, but automatic activation code generation failed. You can generate a code from the driver's profile.`,
            );
          }
        } catch (codeErr: any) {
          if (!inScope()) return;
          setRegistrationWarning(
            `Driver ${registeredDriver.fullName} registered successfully, but activation code generation failed: ${codeErr.message}`,
          );
        }

        void driversQuery.refetch();
      } else {
        setFormError(res.message || 'Failed to register driver.');
      }
    } catch (err: any) {
      if (!inScope()) return;
      setFormError(
        err.message || 'An unexpected error occurred while registering driver.',
      );
    }
  };

  const handleRegisterDriver = async (
    event: React.FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();
    if (registrationInFlight.current) return;
    registrationInFlight.current = true;
    try {
      await handleSubmit(submitRegistration)(event);
    } finally {
      registrationInFlight.current = false;
    }
  };

  // Filtered and searched drivers
  const filteredDrivers = useMemo(() => {
    return drivers.filter((d) => {
      if (filter !== 'ALL' && driverDuty(d, assignments) !== filter) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const name = d.fullName.toLowerCase();
        const vehicle = d.associatedVehicleRegistration?.toLowerCase() || '';
        if (
          ![
            name,
            vehicle,
            d.publicRef.toLowerCase(),
            d.email?.toLowerCase() ?? '',
          ].some((v) => v.includes(q))
        ) {
          return false;
        }
      }
      return true;
    });
  }, [drivers, filter, searchQuery, assignments]);

  const totalPages = Math.ceil(filteredDrivers.length / PAGE_SIZE) || 1;
  const displayedPage = Math.min(currentPage, totalPages);
  const paginatedDrivers = useMemo(() => {
    const start = (displayedPage - 1) * PAGE_SIZE;
    return filteredDrivers.slice(start, start + PAGE_SIZE);
  }, [filteredDrivers, displayedPage]);

  const handleClearFilters = () => {
    setFilter('ALL');
    setSearchQuery('');
    setCurrentPage(1);
  };

  const isFiltered = filter !== 'ALL' || searchQuery.trim().length > 0;

  if (!enabled) {
    return <p role="alert">{vt('m603d6dd32717')}</p>;
  }
  if (driversQuery.isPending && driversQuery.isFetching) {
    return <div data-testid="drivers-loading">{vt('me8a6dc481b5f')}</div>;
  }
  if (
    driversQuery.isError &&
    (!driversQuery.data ||
      (driversQuery.error instanceof ApiError &&
        [401, 403].includes(driversQuery.error.status)))
  ) {
    return (
      <p role="alert">
        {vt('m312866784486')}{' '}
        <button type="button" onClick={() => void driversQuery.refetch()}>
          {vt('m942087cc2d41')}
        </button>
      </p>
    );
  }

  return (
    <div data-testid="drivers-page" className="space-y-5">
      {/* ── Top Header Row ── */}
      <div className="[&_h1]:text-white!">
        <PrayaanPageBanner
          eyebrow={vt('ma700f8912b31')}
          title={t('title')}
          subtitle={t('returned', { total: summary.total })}
          action={
            <button
              type="button"
              ref={registerButton}
              data-testid="register-driver-btn"
              onClick={() => {
                setIsAddModalOpen(true);
                setFormError(null);
              }}
              className="inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-1.5 rounded-btn bg-white px-4 font-archivo text-[13px] font-bold text-[#165B33] shadow-sm transition-colors hover:bg-[#F0F6F2] disabled:opacity-50"
            >
              <UserPlus size={15} />
              <span>{t('register')}</span>
            </button>
          }
        />
      </div>
      <p className="text-sm leading-6 text-ink-muted">{t('scope')}</p>
      {driversQuery.isError && (
        <p role="alert">
          {vt('m6d20735fc5c9')}{' '}
          <button
            type="button"
            className="min-h-11 underline"
            onClick={() => void driversQuery.refetch()}
          >
            {vt('m942087cc2d41')}
          </button>
        </p>
      )}
      {!assignmentsQuery.isSuccess && (
        <p role="status">
          {t('assignmentUnknown')}{' '}
          <button
            type="button"
            className="min-h-11 underline"
            onClick={() => void assignmentsQuery.refetch()}
          >
            {vt('m942087cc2d41')}
          </button>
        </p>
      )}
      {assignments && assignments.length >= 100 && (
        <p role="status">{t('limit')}</p>
      )}
      <div className="space-y-4 rounded-card border border-line bg-white p-4 sm:p-5">
        <label className="block font-semibold" htmlFor="driver-search">
          {t('search')}
        </label>
        <div className="flex flex-wrap gap-3">
          <div className="relative min-w-0 flex-1">
            <Search
              aria-hidden="true"
              size={18}
              className="absolute top-3 left-3 text-ink-muted"
            />
            <input
              id="driver-search"
              data-testid="driver-search-input"
              className="h-11 w-full rounded-lg border border-line pr-3 pl-10"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
            />
          </div>
          {isFiltered && (
            <Button
              variant="secondary"
              className="min-h-11"
              onClick={handleClearFilters}
            >
              {t('clear')}
            </Button>
          )}
        </div>
        <div aria-label={t('duty')} className="flex flex-wrap gap-2">
          {(['ALL', 'AVAILABLE', 'ON_ASSIGNMENT', 'OFF_DUTY'] as const).map(
            (key) => (
              <Button
                key={key}
                type="button"
                className="min-h-11"
                aria-pressed={filter === key}
                variant={filter === key ? 'primary' : 'secondary'}
                data-testid={`filter-tab-${key.toLowerCase()}`}
                onClick={() => {
                  setFilter(key);
                  setCurrentPage(1);
                }}
              >
                {t(key)} ·{' '}
                {key === 'ALL'
                  ? summary.total
                  : key === 'AVAILABLE' &&
                      (!assignments || assignments.length >= 100)
                    ? '—'
                    : key === 'AVAILABLE'
                      ? summary.available
                      : key === 'ON_ASSIGNMENT'
                        ? summary.onAssignment
                        : summary.offDuty}
              </Button>
            ),
          )}
        </div>
      </div>
      {paginatedDrivers.length === 0 ? (
        <EmptyState
          title={isFiltered ? vt('mab70038a52f8') : vt('ma7ac109c3fe5')}
          description={isFiltered ? vt('mcb0e3f4e43c3') : vt('m918a4f08d582')}
          actionLabel={isFiltered ? t('clear') : undefined}
          onAction={isFiltered ? handleClearFilters : undefined}
        />
      ) : (
        <ul
          data-testid="drivers-table"
          aria-label={t('title')}
          className="grid list-none gap-4 p-0 xl:grid-cols-2"
        >
          {paginatedDrivers.map((d) => {
            const active = driverAssignments(d, assignments),
              href = active.length
                ? `/assignments/${encodeURIComponent(active[0].id)}`
                : `/drivers/${encodeURIComponent(d.id)}`,
              next = active.length
                ? 'reviewTrip'
                : accountState(d) === 'pending'
                  ? 'activate'
                  : d.kycStatus !== 'VERIFIED'
                    ? 'reviewKyc'
                    : 'review';
            return (
              <li
                key={d.id}
                data-testid={`driver-row-${d.id}`}
                className="min-w-0 space-y-4 rounded-card border border-line bg-white p-4 shadow-sm sm:p-5"
              >
                <div>
                  <h2 className="text-lg font-bold">
                    <Link
                      to={`/drivers/${encodeURIComponent(d.id)}`}
                      className="text-rust underline"
                    >
                      {d.fullName || t('missing')}
                    </Link>
                  </h2>
                  <p className="text-sm text-ink-muted">
                    {t('reference')}: {d.publicRef || t('missing')}
                  </p>
                </div>
                <DriverStates driver={d} assignments={assignments} />
                <dl className="grid gap-3 text-sm sm:grid-cols-2">
                  <div>
                    <dt className="text-ink-muted">{t('phone')}</dt>
                    <dd>{maskedDriverPhone(d.phoneE164) || t('missing')}</dd>
                  </div>
                  <div>
                    <dt className="text-ink-muted">{t('email')}</dt>
                    <dd className="break-all">{d.email || t('missing')}</dd>
                  </div>
                </dl>
                {d.associatedVehicleRegistration && (
                  <p className="text-sm">
                    {t('vehicle')}:{' '}
                    <Link
                      className="text-rust underline"
                      to={`/vehicles/${encodeURIComponent(d.associatedVehicleRegistration)}`}
                    >
                      {d.associatedVehicleRegistration}
                    </Link>
                  </p>
                )}
                <Link
                  to={href}
                  className="inline-flex min-h-11 items-center rounded-btn bg-rust px-4 font-semibold text-white"
                >
                  {t(next)}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-ink-muted">
          {t('returned', { total: filteredDrivers.length })} · {displayedPage}/
          {totalPages}
        </p>
        {totalPages > 1 && (
          <div className="flex gap-2">
            <Button
              variant="secondary"
              className="min-h-11"
              disabled={displayedPage === 1}
              onClick={() => setCurrentPage(displayedPage - 1)}
            >
              {vt('m964af7caff5d')}
            </Button>
            <Button
              variant="secondary"
              className="min-h-11"
              disabled={displayedPage === totalPages}
              onClick={() => setCurrentPage(displayedPage + 1)}
            >
              {vt('m0e9c493a262a')}
            </Button>
          </div>
        )}
      </div>
      {/* ── Register Driver Modal (Step 5) ── */}
      <DriverDialog
        returnFocusRef={registerButton}
        isOpen={isAddModalOpen}
        onClose={() => {
          if (!isSubmitting) setIsAddModalOpen(false);
        }}
        title={vt('mb910e32991ce')}
        isLoading={isSubmitting}
      >
        <form onSubmit={handleRegisterDriver} noValidate>
          <FieldGroup>
            {formError && (
              <div
                data-testid="driver-form-error"
                className="rounded border border-red-300 bg-red-50 p-3 font-archivo text-xs text-red-700"
              >
                {workflowText(formError)}
              </div>
            )}

            <Field data-invalid={!!errors.fullName}>
              <FieldLabel
                htmlFor="driver-fullname"
                className="mb-1 block font-archivo text-sm font-bold text-ink-muted"
              >
                {vt('m01336290dab6')}
              </FieldLabel>
              <input
                id="driver-fullname"
                type="text"
                data-testid="driver-fullname-input"
                {...register('fullName')}
                aria-invalid={!!errors.fullName}
                placeholder={vt('m5be40476f5b3')}
                className="min-h-11 w-full rounded-lg border border-line bg-white px-3 font-archivo text-[13px] text-ink outline-none focus:border-rust"
              />
              <FieldError errors={[errors.fullName]} />
            </Field>

            <Field data-invalid={!!errors.phoneNumber}>
              <FieldLabel
                htmlFor="driver-phone"
                className="mb-1 block font-archivo text-sm font-bold text-ink-muted"
              >
                {vt('mad987c5cc479')}
              </FieldLabel>
              <input
                id="driver-phone"
                type="text"
                data-testid="driver-phone-input"
                {...register('phoneNumber')}
                aria-invalid={!!errors.phoneNumber}
                placeholder={vt('m629832f3cce4')}
                className="min-h-11 w-full rounded-lg border border-line bg-white px-3 font-archivo text-[13px] text-ink outline-none focus:border-rust"
              />
              <FieldError errors={[errors.phoneNumber]} />
              <p className="mt-1 mb-0 font-archivo text-sm text-ink-muted">
                {vt('mf6f8103faf17')}
              </p>
            </Field>

            <Field data-invalid={!!errors.email}>
              <FieldLabel
                htmlFor="driver-email"
                className="mb-1 block font-archivo text-sm font-bold text-ink-muted"
              >
                {vt('m7125ce2dcf2e')}
              </FieldLabel>
              <input
                id="driver-email"
                type="email"
                data-testid="driver-email-input"
                {...register('email')}
                aria-invalid={!!errors.email}
                placeholder={vt('m2976f6e2386e')}
                className="min-h-11 w-full rounded-lg border border-line bg-white px-3 font-archivo text-[13px] text-ink outline-none focus:border-rust"
              />
              <FieldError errors={[errors.email]} />
              <p className="mt-1 mb-0 font-archivo text-sm text-ink-muted">
                {vt('mef934d3a696b')}
              </p>
            </Field>

            <div className="flex items-center justify-end gap-3 border-t border-line/60 pt-3">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setIsAddModalOpen(false)}
                disabled={isSubmitting}
                className="min-h-11 px-4 text-[12px]"
              >
                {vt('mad8d698573fc')}
              </Button>
              <Button
                type="submit"
                variant="primary"
                data-testid="submit-driver-btn"
                isLoading={isSubmitting}
                disabled={isSubmitting}
                className="min-h-11 px-6 text-[12px]"
              >
                {vt('m3943d5c71ce9')}
              </Button>
            </div>
          </FieldGroup>
        </form>
      </DriverDialog>
      {/* ── Activation Warning Banner (if generation failed) ── */}
      {registrationWarning && (
        <div
          data-testid="registration-warning-banner"
          className="flex items-start justify-between gap-3 rounded-card border-2 border-amber-500 bg-amber-50 p-4 font-archivo text-xs text-amber-900"
        >
          <div>
            <strong className="mb-0.5 block font-bold">
              {vt('m7c8cb027654f')}
            </strong>
            {workflowText(registrationWarning)}
            {newlyRegisteredDriver && (
              <Link
                className="block min-h-11 text-rust underline"
                to={`/drivers/${encodeURIComponent(newlyRegisteredDriver.id)}`}
              >
                {t('review')} · {newlyRegisteredDriver.fullName}
              </Link>
            )}
          </div>
          <button
            aria-label={vt('mad8d698573fc')}
            onClick={() => setRegistrationWarning(null)}
            className="cursor-pointer font-archivo text-sm text-amber-700 hover:text-amber-900"
          >
            ✕
          </button>
        </div>
      )}

      {/* ── Activation Code Card Modal ── */}
      <DriverDialog
        returnFocusRef={registerButton}
        isOpen={isActivationModalOpen}
        onClose={() => {
          setIsActivationModalOpen(false);
          setActivationCodeData(null);
        }}
        title={vt('mcad00abf8159')}
      >
        {activationCodeData && newlyRegisteredDriver && (
          <div data-testid="activation-code-card-modal" className="space-y-4">
            <div className="space-y-1 rounded-lg border border-line bg-sand-canvas p-4 font-archivo text-xs">
              <div className="flex flex-col gap-1 sm:flex-row sm:justify-between">
                <span className="font-archivo text-ink-muted">
                  {vt('mdc4499fe6983')}
                </span>
                <strong className="font-bold text-ink">
                  {newlyRegisteredDriver.fullName}
                </strong>
              </div>
              <div className="flex flex-col gap-1 sm:flex-row sm:justify-between">
                <span className="font-archivo text-ink-muted">
                  {vt('mbb30d97d53ec')}
                </span>
                <span className="min-w-0 font-archivo font-bold break-all text-ink">
                  {newlyRegisteredDriver.email}
                </span>
              </div>
              <div className="flex flex-col gap-1 sm:flex-row sm:justify-between">
                <span className="font-archivo text-ink-muted">
                  {vt('mb87034005933')}
                </span>
                <span className="font-archivo text-ink">
                  {newlyRegisteredDriver.phoneE164}
                </span>
              </div>
            </div>

            <ActivationCodePanel
              key={activationCodeData.code}
              modal
              code={activationCodeData.code}
              expiresInHours={activationCodeData.expiresInHours}
            />
            <div className="flex justify-end border-t border-line pt-2">
              <Button
                variant="secondary"
                data-testid="close-activation-modal-btn"
                onClick={() => setIsActivationModalOpen(false)}
                className="min-h-11 px-6 text-[12px]"
              >
                {vt('m283e91eb85d5')}
              </Button>
            </div>
          </div>
        )}
      </DriverDialog>
    </div>
  );
}

export default DriversPage;
