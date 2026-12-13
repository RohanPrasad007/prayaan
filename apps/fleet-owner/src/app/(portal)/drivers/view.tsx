import React, { useState, useMemo, useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link } from '@/lib/navigation';
import { ROUTES } from '@/routes/paths';
import { driverService } from '@/services/driver.service';
import { Driver, DriverAvailabilityStatus } from '@/models';
import { StatusBadge, Button } from '@/components';
import { Modal } from '@/components/common/Modal';
import { resolveDriverAvailability, resolveDriverKyc } from '@/models/statuses';
import { EmptyState } from '@/components/common/states';
import { PrayaanPageBanner } from '@/components/common/PrayaanBrand';
import { UserPlus, Search } from 'lucide-react';
import { apiOwnerRepository } from '@/api/repositories/apiOwner.repository';
import { useAuth } from '@/context/AuthContext';
import { BRAND_CONFIG } from '@/config/brand';
import { Field, FieldError, FieldLabel } from '@vt/ui/components/field';

type FilterKey = 'ALL' | DriverAvailabilityStatus;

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
  const userId = session?.user?.userId ?? session?.userId ?? '';
  const businessId = apiOwnerRepository.getActiveBusinessId();
  const enabled = Boolean(userId && businessId);
  const [filter, setFilter] = useState<FilterKey>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [currentPage, setCurrentPage] = useState<number>(1);
  const driversQuery = useQuery({
    queryKey: ['fleet', 'drivers', userId, businessId],
    queryFn: () => driverService.listDrivers(),
    enabled,
    refetchOnMount: 'always',
  });
  const drivers = driversQuery.data ?? EMPTY_DRIVERS;
  const summary = useMemo(
    () => ({
      total: drivers.length,
      available: drivers.filter(
        (d) =>
          d.status === 'AVAILABLE' ||
          (d.status === 'ACTIVE' &&
            (d.dutyStatus === 'ON_DUTY' ||
              d.dutyStatus === 'on_duty' ||
              !d.dutyStatus)),
      ).length,
      onAssignment: drivers.filter((d) => d.status === 'ON_ASSIGNMENT').length,
      offDuty: drivers.filter((d) => d.status === 'OFF_DUTY').length,
      verifiedCount: drivers.filter((d) => d.kycStatus === 'VERIFIED').length,
    }),
    [drivers],
  );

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
  const [isModalCopied, setIsModalCopied] = useState<boolean>(false);
  const [registrationWarning, setRegistrationWarning] = useState<string | null>(
    null,
  );

  const submitRegistration = async (values: DriverRegistrationValues) => {
    setFormError(null);
    setRegistrationWarning(null);

    try {
      const res = await driverService.safeRegisterDriver({
        fullName: values.fullName,
        phoneNumber: values.phoneNumber.replace(/\s+/g, ''),
        email: values.email,
      });

      if (res.success && res.data) {
        const registeredDriver = res.data;
        setIsAddModalOpen(false);
        reset();

        // Automatically call activation-code endpoint for the newly created driver
        try {
          const codeRes = await driverService.safeGenerateActivationCode(
            registeredDriver.id,
          );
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
          setRegistrationWarning(
            `Driver ${registeredDriver.fullName} registered successfully, but activation code generation failed: ${codeErr.message}`,
          );
        }

        void driversQuery.refetch();
      } else {
        setFormError(res.message || 'Failed to register driver.');
      }
    } catch (err: any) {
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

  const handleModalCopyCode = async () => {
    if (!activationCodeData?.code) return;
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(activationCodeData.code);
      }
      setIsModalCopied(true);
      setTimeout(() => setIsModalCopied(false), 2500);
    } catch {
      setIsModalCopied(true);
      setTimeout(() => setIsModalCopied(false), 2500);
    }
  };

  // Filtered and searched drivers
  const filteredDrivers = useMemo(() => {
    return drivers.filter((d) => {
      if (filter !== 'ALL' && d.status !== filter) {
        return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const name = d.fullName.toLowerCase();
        const vehicle = d.associatedVehicleRegistration?.toLowerCase() || '';
        if (!name.includes(q) && !vehicle.includes(q)) {
          return false;
        }
      }
      return true;
    });
  }, [drivers, filter, searchQuery]);

  const totalPages = Math.ceil(filteredDrivers.length / PAGE_SIZE) || 1;
  const paginatedDrivers = useMemo(() => {
    const start = (currentPage - 1) * PAGE_SIZE;
    return filteredDrivers.slice(start, start + PAGE_SIZE);
  }, [filteredDrivers, currentPage]);

  const handleClearFilters = () => {
    setFilter('ALL');
    setSearchQuery('');
    setCurrentPage(1);
  };

  const isFiltered = filter !== 'ALL' || searchQuery.trim().length > 0;

  // Mask phone number to protect personal data (PRD 3.11: Unnecessary personal info is not displayed)
  const formatMaskedPhone = (phone: string) => {
    if (!phone) return '+91 ••••• •••••';
    const clean = phone.replace(/\s+/g, '');
    const lastDigits = clean.slice(-5);
    return `+91 ••••• ${lastDigits}`;
  };

  if (!enabled) {
    return (
      <p role="alert">Select a fleet business and sign in to load drivers.</p>
    );
  }
  if (driversQuery.isPending && driversQuery.isFetching) {
    return <div data-testid="drivers-loading">LOADING DRIVER ROSTER...</div>;
  }
  if (driversQuery.isError && !driversQuery.data) {
    return (
      <p role="alert">
        Driver roster could not be loaded.{' '}
        <button type="button" onClick={() => void driversQuery.refetch()}>
          Retry
        </button>
      </p>
    );
  }

  return (
    <div data-testid="drivers-page" className="space-y-5">
      {/* ── Top Header Row ── */}
      <PrayaanPageBanner
        eyebrow="Driver Roster & KYC"
        title="Fleet Drivers"
        subtitle={`${summary.total} total · ${summary.available} available for assignment`}
        action={
          <button
            type="button"
            data-testid="register-driver-btn"
            onClick={() => {
              setIsAddModalOpen(true);
              setFormError(null);
            }}
            className="inline-flex h-10 shrink-0 cursor-pointer items-center gap-1.5 rounded-btn bg-white px-4 font-archivo text-[13px] font-bold text-[#165B33] shadow-sm transition-colors hover:bg-[#F0F6F2] disabled:opacity-50"
          >
            <UserPlus size={15} />
            <span>Register Driver</span>
          </button>
        }
      />

      {/* ── Subscription Paywall Warning Banner ── */}
      {driversQuery.isError && (
        <div
          role="alert"
          className="rounded-btn border border-amber-delay/40 bg-alert-amber p-3 font-archivo text-xs text-[#854D0E]"
        >
          Driver roster refresh failed. Showing the last confirmed list.{' '}
          <button
            type="button"
            onClick={() => void driversQuery.refetch()}
            className="cursor-pointer font-bold underline"
          >
            Retry
          </button>
        </div>
      )}
      {false && (
        <div
          data-testid="subscription-warning-banner"
          className="flex flex-col items-start justify-between gap-3 rounded-card border border-amber-delay/40 bg-alert-amber p-4 shadow-sm sm:flex-row sm:items-center"
        >
          <div className="flex items-center gap-2.5">
            <span className="rounded-chip bg-amber-delay px-2.5 py-0.5 font-mono text-[11px] font-bold text-white uppercase">
              Subscription Inactive
            </span>
            <span className="font-archivo text-xs font-semibold text-[#854D0E] sm:text-[13px]">
              An active carrier subscription is required to add and manage fleet
              drivers.
            </span>
          </div>
          <Link
            to={ROUTES.SUBSCRIPTION}
            className="shrink-0 rounded-btn bg-rust px-4 py-2 font-archivo text-xs font-bold text-white no-underline hover:bg-primary-hover"
          >
            Activate Subscription →
          </Link>
        </div>
      )}

      {/* ── Search & Filters Bar ── */}
      <div className="flex flex-col justify-between gap-3 rounded-card border border-line bg-white p-3.5 shadow-sm sm:flex-row sm:items-center">
        <div className="relative max-w-md flex-1">
          <Search
            size={15}
            className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-ink-muted"
            aria-hidden="true"
          />
          <input
            type="text"
            data-testid="driver-search-input"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setCurrentPage(1);
            }}
            placeholder="Search by driver name or vehicle registration..."
            className="focus:ring-brand-ring/20 h-10 w-full rounded-btn border border-line bg-white pr-8 pl-9 font-archivo text-[13px] text-ink outline-none placeholder:text-ink-muted focus:border-rust focus:ring-2"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute top-1/2 right-2.5 -translate-y-1/2 cursor-pointer font-mono text-xs text-ink-muted hover:text-ink"
            >
              ✕
            </button>
          )}
        </div>

        {isFiltered && (
          <button
            onClick={handleClearFilters}
            className="cursor-pointer self-start font-archivo text-[12px] font-bold text-rust hover:underline sm:self-auto"
          >
            Clear Filters
          </button>
        )}
      </div>

      {/* ── Status Filter Tabs ── */}
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            { key: 'ALL', label: 'ALL', count: summary.total },
            { key: 'AVAILABLE', label: 'AVAILABLE', count: summary.available },
            {
              key: 'ON_ASSIGNMENT',
              label: 'ON ASSIGNMENT',
              count: summary.onAssignment,
            },
            { key: 'OFF_DUTY', label: 'OFF DUTY', count: summary.offDuty },
          ] as const
        ).map((tab) => {
          const isActive = filter === tab.key;
          return (
            <button
              key={tab.key}
              data-testid={`filter-tab-${tab.key.toLowerCase()}`}
              onClick={() => {
                setFilter(tab.key);
                setCurrentPage(1);
              }}
              className={`h-8 cursor-pointer rounded-chip border px-3.5 py-1 font-mono text-[11px] font-semibold tracking-[0.06em] uppercase transition-colors duration-150 ${
                isActive
                  ? 'border-rust bg-rust text-white shadow-sm'
                  : 'border-line bg-white text-ink hover:border-rust hover:text-rust'
              }`}
            >
              {tab.label} · {tab.count}
            </button>
          );
        })}
      </div>

      {/* ── Drivers Table / Loading / Empty State ── */}
      {paginatedDrivers.length === 0 ? (
        <EmptyState
          title={
            isFiltered ? 'No Matching Drivers Found' : 'No Drivers in Fleet'
          }
          description={
            isFiltered
              ? 'No fleet drivers match your current search and status filter criteria.'
              : 'You have not registered any drivers in this workspace yet.'
          }
          actionLabel={isFiltered ? 'Clear Filters' : undefined}
          onAction={isFiltered ? handleClearFilters : undefined}
        />
      ) : (
        <div className="overflow-hidden rounded-card border border-line bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table
              data-testid="drivers-table"
              className="w-full min-w-[700px] border-collapse"
            >
              <thead>
                <tr className="border-b border-line bg-surface-subtle text-left">
                  <th className="w-[25%] px-4 py-3 font-mono text-[11px] font-semibold tracking-[0.07em] text-ink-muted uppercase">
                    Driver Name
                  </th>
                  <th className="w-[20%] px-4 py-3 font-mono text-[11px] font-semibold tracking-[0.07em] text-ink-muted uppercase">
                    Associated Vehicle
                  </th>
                  <th className="w-[20%] px-4 py-3 font-mono text-[11px] font-semibold tracking-[0.07em] text-ink-muted uppercase">
                    Contact (Masked)
                  </th>
                  <th className="w-[18%] px-4 py-3 font-mono text-[11px] font-semibold tracking-[0.07em] text-ink-muted uppercase">
                    KYC Status
                  </th>
                  <th className="w-[17%] px-4 py-3 font-mono text-[11px] font-semibold tracking-[0.07em] text-ink-muted uppercase">
                    Availability
                  </th>
                </tr>
              </thead>
              <tbody>
                {paginatedDrivers.map((d, index) => {
                  const isLast = index === paginatedDrivers.length - 1;
                  return (
                    <tr
                      key={d.id}
                      data-testid={`driver-row-${d.id}`}
                      className={`h-[56px] transition-colors hover:bg-surface-subtle/50 ${isLast ? '' : 'border-b border-line/60'}`}
                    >
                      {/* DRIVER NAME */}
                      <td className="px-4 py-3.5 font-archivo text-[14px] font-bold text-ink">
                        <Link
                          to={`/drivers/${encodeURIComponent(d.id)}`}
                          className="text-rust no-underline hover:underline"
                        >
                          {d.fullName}
                        </Link>
                      </td>

                      {/* ASSOCIATED VEHICLE (PRD 3.11 & PRD 3.15) */}
                      <td className="px-4 py-3.5 font-mono text-[13px] font-bold text-ink">
                        {d.associatedVehicleRegistration ? (
                          <Link
                            to={`/vehicles/${encodeURIComponent(d.associatedVehicleRegistration)}`}
                            className="text-rust hover:underline"
                          >
                            {d.associatedVehicleRegistration}
                          </Link>
                        ) : (
                          <span className="font-archivo font-normal text-ink-muted">
                            None (Unassigned)
                          </span>
                        )}
                      </td>

                      {/* CONTACT - MASKED (PRD 3.11: Unnecessary personal info is not displayed) */}
                      <td className="px-4 py-3.5 font-mono text-[13px] text-ink-muted">
                        {formatMaskedPhone(d.phoneE164)}
                      </td>

                      {/* KYC STATUS */}
                      <td className="px-4 py-3.5">
                        <StatusBadge
                          status={d.kycStatus}
                          descriptor={resolveDriverKyc(d.kycStatus)}
                        />
                      </td>

                      {/* AVAILABILITY STATUS */}
                      <td className="px-4 py-3.5">
                        <StatusBadge
                          status={d.status}
                          descriptor={resolveDriverAvailability(d.status)}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Pagination Controls */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-line/60 px-4 py-3">
              <span className="font-archivo text-xs text-ink-muted">
                Showing page {currentPage} of {totalPages} (
                {filteredDrivers.length} total)
              </span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={currentPage === 1}
                  className="cursor-pointer rounded-btn border border-line bg-white px-3 py-1 font-mono text-xs font-semibold uppercase hover:bg-surface-subtle disabled:cursor-not-allowed disabled:opacity-40"
                >
                  &larr; Prev
                </button>
                <button
                  onClick={() =>
                    setCurrentPage((p) => Math.min(totalPages, p + 1))
                  }
                  disabled={currentPage === totalPages}
                  className="cursor-pointer rounded-btn border border-line bg-white px-3 py-1 font-mono text-xs font-semibold uppercase hover:bg-surface-subtle disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Next &rarr;
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── Bottom Driver Summary Stat Cards ── */}
      <div className="grid grid-cols-1 gap-4 pt-2 md:grid-cols-3">
        <div className="rounded-card border border-line bg-white p-5 shadow-sm">
          <div className="font-mono text-[11px] font-semibold tracking-[0.07em] text-ink-muted uppercase">
            Total Drivers
          </div>
          <div className="my-1.5 font-archivo text-[34px] leading-tight font-extrabold text-ink tabular-nums">
            {summary.total}
          </div>
          <div className="font-archivo text-[12.5px] font-medium text-ink-muted">
            Registered on mobile driver application
          </div>
        </div>

        <div className="rounded-card border border-line bg-white p-5 shadow-sm">
          <div className="font-mono text-[11px] font-semibold tracking-[0.07em] text-ink-muted uppercase">
            Verified KYC
          </div>
          <div className="my-1.5 font-archivo text-[34px] leading-tight font-extrabold text-sage tabular-nums">
            {summary.verifiedCount}
          </div>
          <div className="font-archivo text-[12.5px] font-medium text-ink-muted">
            Commercial DL &amp; Aadhaar compliance verified
          </div>
        </div>

        <div className="rounded-card border border-line bg-white p-5 shadow-sm">
          <div className="font-mono text-[11px] font-semibold tracking-[0.07em] text-ink-muted uppercase">
            Available Now
          </div>
          <div className="my-1.5 font-archivo text-[34px] leading-tight font-extrabold text-ink tabular-nums">
            {summary.available}
          </div>
          <div className="font-archivo text-[12.5px] font-medium text-ink-muted">
            {summary.onAssignment} on active route · {summary.offDuty} off duty
          </div>
        </div>
      </div>

      {/* ── Register Driver Modal (Step 5) ── */}
      <Modal
        isOpen={isAddModalOpen}
        onClose={() => {
          if (!isSubmitting) setIsAddModalOpen(false);
        }}
        title="REGISTER FLEET DRIVER"
        maxWidth="md"
        isLoading={isSubmitting}
      >
        <form onSubmit={handleRegisterDriver} noValidate className="space-y-4">
          {formError && (
            <div
              data-testid="driver-form-error"
              className="rounded border border-red-300 bg-red-50 p-3 font-archivo text-xs text-red-700"
            >
              {formError}
            </div>
          )}

          <Field data-invalid={!!errors.fullName}>
            <FieldLabel
              htmlFor="driver-fullname"
              className="mb-1 block font-mono text-[11px] font-bold text-ink-muted uppercase"
            >
              FULL NAME *
            </FieldLabel>
            <input
              id="driver-fullname"
              type="text"
              data-testid="driver-fullname-input"
              {...register('fullName')}
              aria-invalid={!!errors.fullName}
              placeholder="e.g. Ramesh Behera"
              className="h-10 w-full rounded-lg border border-line bg-white px-3 font-archivo text-[13px] text-ink outline-none focus:border-rust"
            />
            <FieldError errors={[errors.fullName]} />
          </Field>

          <Field data-invalid={!!errors.phoneNumber}>
            <FieldLabel
              htmlFor="driver-phone"
              className="mb-1 block font-mono text-[11px] font-bold text-ink-muted uppercase"
            >
              OPERATIONAL MOBILE NUMBER (+91) *
            </FieldLabel>
            <input
              id="driver-phone"
              type="text"
              data-testid="driver-phone-input"
              {...register('phoneNumber')}
              aria-invalid={!!errors.phoneNumber}
              placeholder="e.g. +91 98230 44812 or 9823044812"
              className="h-10 w-full rounded-lg border border-line bg-white px-3 font-archivo text-[13px] text-ink outline-none focus:border-rust"
            />
            <FieldError errors={[errors.phoneNumber]} />
            <p className="mt-1 mb-0 font-archivo text-[11px] text-ink-muted">
              Enter 10-digit Indian operational mobile number.
            </p>
          </Field>

          <Field data-invalid={!!errors.email}>
            <FieldLabel
              htmlFor="driver-email"
              className="mb-1 block font-mono text-[11px] font-bold text-ink-muted uppercase"
            >
              DRIVER LOGIN EMAIL *
            </FieldLabel>
            <input
              id="driver-email"
              type="email"
              data-testid="driver-email-input"
              {...register('email')}
              aria-invalid={!!errors.email}
              placeholder="e.g. ramesh@example.com"
              className="h-10 w-full rounded-lg border border-line bg-white px-3 font-archivo text-[13px] text-ink outline-none focus:border-rust"
            />
            <FieldError errors={[errors.email]} />
            <p className="mt-1 mb-0 font-archivo text-[11px] text-ink-muted">
              Required for driver mobile app login
            </p>
          </Field>

          <div className="flex items-center justify-end gap-3 border-t border-line/60 pt-3">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setIsAddModalOpen(false)}
              disabled={isSubmitting}
              className="h-10 px-4 text-[12px] uppercase"
            >
              CANCEL
            </Button>
            <Button
              type="submit"
              variant="primary"
              data-testid="submit-driver-btn"
              isLoading={isSubmitting}
              disabled={isSubmitting}
              className="h-10 px-6 text-[12px] uppercase"
            >
              REGISTER DRIVER
            </Button>
          </div>
        </form>
      </Modal>
      {/* ── Activation Warning Banner (if generation failed) ── */}
      {registrationWarning && (
        <div
          data-testid="registration-warning-banner"
          className="flex items-start justify-between gap-3 rounded-card border-2 border-amber-500 bg-amber-50 p-4 font-archivo text-xs text-amber-900"
        >
          <div>
            <strong className="mb-0.5 block font-bold">
              Registration Warning:
            </strong>
            {registrationWarning}
          </div>
          <button
            onClick={() => setRegistrationWarning(null)}
            className="cursor-pointer font-mono text-sm text-amber-700 hover:text-amber-900"
          >
            ✕
          </button>
        </div>
      )}

      {/* ── Activation Code Card Modal ── */}
      <Modal
        isOpen={isActivationModalOpen}
        onClose={() => setIsActivationModalOpen(false)}
        title="DRIVER REGISTERED & ACTIVATION CODE GENERATED"
        maxWidth="lg"
      >
        {activationCodeData && newlyRegisteredDriver && (
          <div data-testid="activation-code-card-modal" className="space-y-4">
            <div className="space-y-1 rounded-lg border border-line bg-sand-canvas p-4 font-archivo text-xs">
              <div className="flex justify-between">
                <span className="font-mono text-ink-muted uppercase">
                  Driver Name:
                </span>
                <strong className="font-bold text-ink">
                  {newlyRegisteredDriver.fullName}
                </strong>
              </div>
              <div className="flex justify-between">
                <span className="font-mono text-ink-muted uppercase">
                  Login Email:
                </span>
                <span className="font-mono font-bold text-ink">
                  {newlyRegisteredDriver.email}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="font-mono text-ink-muted uppercase">
                  Mobile Number:
                </span>
                <span className="font-mono text-ink">
                  {newlyRegisteredDriver.phoneE164}
                </span>
              </div>
            </div>

            <div className="space-y-3 rounded-[4px] border border-line bg-white p-5 shadow-[0_2px_0_rgba(43,29,22,0.06)]">
              <div className="flex items-center justify-between border-b border-line pb-2">
                <span className="font-mono text-[10px] font-bold text-ink-muted uppercase">
                  32-CHARACTER SECURE ACTIVATION CODE
                </span>
                <span className="font-mono text-[10px] font-bold text-rust uppercase">
                  EXPIRES IN {activationCodeData.expiresInHours || 24} HOURS
                </span>
              </div>

              <div
                data-testid="driver-activation-code"
                className="border-2 border-dashed border-rust bg-[#FAF4EE] p-3.5 text-center font-mono text-[18px] font-extrabold tracking-[0.16em] break-all text-ink select-all sm:text-[20px]"
              >
                {activationCodeData.code.match(/.{1,4}/g)?.join(' ') ||
                  activationCodeData.code}
              </div>

              <p className="m-0 font-archivo text-xs leading-relaxed text-ink-muted">
                Give this code to your driver. They must enter this code on the{' '}
                {BRAND_CONFIG.name} Driver App on their first sign-in. Code
                expires in 24 hours.
              </p>

              <div className="flex items-center gap-3 pt-2">
                <Button
                  variant="primary"
                  data-testid="modal-copy-code-btn"
                  onClick={handleModalCopyCode}
                  className="h-10 px-5 text-[12px] uppercase"
                >
                  {isModalCopied ? 'COPIED!' : 'COPY CODE'}
                </Button>
                {isModalCopied && (
                  <span
                    data-testid="modal-copied-indicator"
                    className="font-mono text-xs font-bold text-sage"
                  >
                    ✓ Clean code copied to clipboard!
                  </span>
                )}
              </div>
            </div>

            <div className="flex justify-end border-t border-line pt-2">
              <Button
                variant="secondary"
                data-testid="close-activation-modal-btn"
                onClick={() => setIsActivationModalOpen(false)}
                className="h-10 px-6 text-[12px] uppercase"
              >
                DONE
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};

export default DriversPage;
