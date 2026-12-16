'use client';
import { DriverApprovalSummary } from '@/components/common/DriverApprovalSummary';
import React, { useCallback, useState, useEffect, useRef } from 'react';
import { Link, useParams, useNavigate } from '@/lib/navigation';
import { ROUTES } from '@/routes/paths';
import { driverService, vehicleService } from '@/services';
import { Driver, Vehicle } from '@/models';
import { Button } from '@/components';
import { EmptyState } from '@/components/common/states';
import { OperationBanner } from '@/components/common/OperationBanner';
import { useLocalOperation } from '@/hooks/useLocalOperation';
import { useAuth } from '@/context/AuthContext';
import { apiOwnerRepository } from '@/api/repositories/apiOwner.repository';
import { assignmentService } from '@/services/assignment.service';
import type { DriverAssignment } from '@/models';
import { useDriverMessages } from '@/i18n/drivers';
import { DriverStates } from '@/features/drivers/DriverStates';
import { ActivationCodePanel } from '@/features/drivers/ActivationCodePanel';
import { accountState, maskedDriverPhone } from '@/features/drivers/model';
import {
  useWorkflowError,
  useWorkflowMessages,
} from '@/i18n/workflow-messages';

export const DriverDetailPage: React.FC = () => {
  const { session } = useAuth(),
    { id } = useParams<{ id: string }>(),
    vt = useWorkflowMessages();
  const userId = session?.user?.userId ?? session?.userId ?? '',
    businessId = apiOwnerRepository.getActiveBusinessId() ?? '';
  if (!userId || !businessId) return <p role="alert">{vt('m603d6dd32717')}</p>;
  return (
    <DriverProfile
      key={`${userId}:${businessId}:${id}`}
      id={id}
      businessId={businessId}
    />
  );
};
function DriverProfile({
  id,
  businessId,
}: {
  id?: string;
  businessId: string;
}) {
  const workflowError = useWorkflowError(),
    vt = useWorkflowMessages(),
    { t } = useDriverMessages();
  const live = useRef(false),
    sequence = useRef(0),
    mutationLock = useRef(false);
  const inScope = useCallback(
    () =>
      live.current && apiOwnerRepository.getActiveBusinessId() === businessId,
    [businessId],
  );
  const [assignments, setAssignments] = useState<DriverAssignment[] | null>(
      null,
    ),
    [vehiclesError, setVehiclesError] = useState(false),
    [codeError, setCodeError] = useState<string | null>(null);
  const navigate = useNavigate();

  const [driver, setDriver] = useState<Driver | null>(null);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [selectedVehicleReg, setSelectedVehicleReg] = useState<string>('NONE');
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [notFound, setNotFound] = useState<boolean>(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Step 5: Activation Code and AI Screening State
  const [activationCode, setActivationCode] = useState<string | null>(null);
  const [expiresInHours, setExpiresInHours] = useState<number | null>(null);
  const [isGeneratingCode, setIsGeneratingCode] = useState<boolean>(false);

  // Email Editing State (PATCH /api/v1/drivers/:id/email)
  const [isEditingEmail, setIsEditingEmail] = useState<boolean>(false);
  const [emailInput, setEmailInput] = useState<string>('');
  const [isUpdatingEmail, setIsUpdatingEmail] = useState<boolean>(false);
  const [emailError, setEmailError] = useState<string | null>(null);

  const { execute, loading, feedback, clearFeedback } =
    useLocalOperation<any>();

  const loadData = useCallback(async () => {
    const request = ++sequence.current;
    if (!id) {
      setNotFound(true);
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    setLoadError(null);
    const [profile, fleet, work] = await Promise.allSettled([
      driverService.getDriverById(id),
      vehicleService.listVehicles(),
      assignmentService.listAssignments(),
    ]);
    if (!inScope() || request !== sequence.current) return;
    if (profile.status === 'rejected') {
      setDriver(null);
      setLoadError(
        profile.reason instanceof Error
          ? profile.reason.message
          : 'Could not load driver profile.',
      );
    } else if (!profile.value) {
      setDriver(null);
      setNotFound(true);
    } else if (profile.value.ownerBusinessId !== businessId) {
      setDriver(null);
      setLoadError('This Driver belongs to a different fleet workspace.');
    } else {
      setDriver(profile.value);
      setNotFound(false);
      setSelectedVehicleReg(
        profile.value.associatedVehicleRegistration || 'NONE',
      );
    }
    setVehicles(fleet.status === 'fulfilled' ? fleet.value : []);
    setVehiclesError(fleet.status === 'rejected');
    setAssignments(work.status === 'fulfilled' ? work.value : null);
    setIsLoading(false);
  }, [id, businessId, inScope]);
  useEffect(() => {
    live.current = true;
    void loadData();
    return () => {
      live.current = false;
    };
  }, [loadData]);
  // Handle vehicle association (PRD 3.15 & Step 5)
  const handleSaveAssociation = async () => {
    if (!driver || !inScope() || mutationLock.current) return;
    mutationLock.current = true;
    const res = await execute(() =>
      driverService.associateVehicle(
        driver.id,
        selectedVehicleReg === 'NONE' ? null : selectedVehicleReg,
      ),
    );
    mutationLock.current = false;
    if (!inScope()) return;
    if (
      res.success &&
      res.data &&
      res.data.id === driver.id &&
      res.data.ownerBusinessId === businessId
    ) {
      setDriver(res.data);
      setSelectedVehicleReg(res.data.associatedVehicleRegistration || 'NONE');
    }
  };

  const handleRemoveAssociation = async () => {
    if (!driver || !inScope() || mutationLock.current) return;
    mutationLock.current = true;
    const res = await execute(() =>
      driverService.associateVehicle(driver.id, null),
    );
    mutationLock.current = false;
    if (!inScope()) return;
    if (
      res.success &&
      res.data &&
      res.data.id === driver.id &&
      res.data.ownerBusinessId === businessId
    ) {
      setDriver(res.data);
      setSelectedVehicleReg('NONE');
    }
  };

  const handleGenerateActivationCode = async () => {
    if (
      !driver ||
      accountState(driver) !== 'pending' ||
      !inScope() ||
      mutationLock.current
    )
      return;
    mutationLock.current = true;
    setIsGeneratingCode(true);
    setCodeError(null);
    setActivationCode(null);
    try {
      const res = await driverService.safeGenerateActivationCode(driver.id);
      if (!inScope()) return;
      if (
        res.success &&
        res.data?.code &&
        /^[0-9A-F]{32}$/.test(res.data.code)
      ) {
        setActivationCode(res.data.code);
        setExpiresInHours(
          Number.isFinite(res.data.expiresInHours) &&
            res.data.expiresInHours > 0
            ? res.data.expiresInHours
            : null,
        );
      } else setCodeError(res.message || t('codeError'));
    } catch (error) {
      if (inScope())
        setCodeError(error instanceof Error ? error.message : t('codeError'));
    } finally {
      mutationLock.current = false;
      if (inScope()) setIsGeneratingCode(false);
    }
  };
  const handleUpdateEmail = async () => {
    if (
      !driver ||
      accountState(driver) !== 'pending' ||
      !inScope() ||
      mutationLock.current
    )
      return;
    const clean = emailInput.trim();
    if (!clean || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) {
      setEmailError('Please enter a valid driver login email address.');
      return;
    }
    mutationLock.current = true;
    setEmailError(null);
    setIsUpdatingEmail(true);
    try {
      const res = await driverService.safeUpdateDriverEmail(driver.id, clean);
      if (!inScope()) return;
      if (
        res.success &&
        res.data?.id === driver.id &&
        res.data.email?.toLowerCase() === clean.toLowerCase()
      ) {
        setDriver((prev) =>
          prev ? { ...prev, email: res.data!.email } : prev,
        );
        setIsEditingEmail(false);
        setActivationCode(null);
      } else setEmailError(res.message || t('codeError'));
    } catch (error) {
      if (inScope())
        setEmailError(error instanceof Error ? error.message : t('codeError'));
    } finally {
      mutationLock.current = false;
      if (inScope()) setIsUpdatingEmail(false);
    }
  };
  if (isLoading) {
    return (
      <div
        data-testid="driver-detail-loading"
        className="p-8 text-center font-archivo font-extrabold text-ink"
      >
        <div className="animate-pulse font-archivo text-xs tracking-[0.09em] text-ink-muted">
          {vt('m13d479792633')}
        </div>
      </div>
    );
  }

  if (loadError) {
    return (
      <EmptyState
        title={vt('ma4e9af9dfb53')}
        description={workflowError(loadError)}
        actionLabel={vt('md31d3eb7fcba')}
        onAction={loadData}
      />
    );
  }

  if (notFound || !driver) {
    return (
      <EmptyState
        title={vt('md3ae31f2c760')}
        description={vt('m3f36d91ec84d', { v0: id ?? '—' })}
        actionLabel={vt('m5f0dd7d41851')}
        onAction={() => navigate(ROUTES.DRIVERS)}
      />
    );
  }

  const maskedPhone = maskedDriverPhone(driver.phoneE164) || t('missing');
  return (
    <div data-testid="driver-detail-page" className="space-y-[14px]">
      {/* ── Top Header Row ── */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <Link
            to={ROUTES.DRIVERS}
            className="mb-1.5 inline-flex items-center gap-1 font-archivo text-sm font-bold tracking-[0.08em] text-ink-muted no-underline hover:underline"
          >
            {t('back')}
          </Link>
          <h1 className="m-0 font-archivo text-[26px] leading-[1.2] font-bold tracking-tight text-ink">
            {driver.fullName}
          </h1>
          <p className="mt-2 mb-0 font-archivo text-[16px] leading-[1.4] font-medium text-ink-muted">
            {vt('m08cfae627811')}
          </p>
        </div>

        <Button
          variant="secondary"
          className="min-h-11"
          onClick={() => void loadData()}
          disabled={loading || isGeneratingCode || isUpdatingEmail}
        >
          {t('refresh')}
        </Button>
      </div>

      {/* ── Operation Feedback Banner ── */}
      <OperationBanner feedback={feedback} onDismiss={clearFeedback} />
      <DriverApprovalSummary key={driver.id} id={driver.id} />

      <section className="space-y-4 rounded-card border border-line bg-white p-4 sm:p-6">
        <DriverStates driver={driver} assignments={assignments} />
        {!assignments && (
          <Button
            variant="secondary"
            className="min-h-11"
            onClick={() => void loadData()}
          >
            {vt('m942087cc2d41')}
          </Button>
        )}
        {assignments && assignments.length >= 100 && (
          <p className="text-sm">{t('limit')}</p>
        )}
        <dl className="grid gap-4 sm:grid-cols-2">
          <div>
            <dt className="text-sm text-ink-muted">{t('phone')}</dt>
            <dd
              data-testid="driver-masked-phone"
              className="mt-1 font-semibold"
            >
              {maskedPhone}
            </dd>
          </div>
          <div>
            <dt className="text-sm text-ink-muted">{t('reference')}</dt>
            <dd className="mt-1 font-semibold">
              {driver.publicRef || t('missing')}
            </dd>
          </div>
        </dl>
        <h2 className="font-semibold">{t('capabilities')}</h2>
        <p className="text-sm leading-6 text-ink-muted">
          {t('capabilityHelp')}
        </p>
      </section>

      {/* ── App Activation & Onboarding Card (Step 5 Enhanced) ── */}
      <div className="space-y-4 rounded-card border border-line bg-white p-6 shadow-sm">
        <div className="flex flex-col justify-between gap-2 border-b border-line pb-3 sm:flex-row sm:items-center">
          <div>
            <div className="font-archivo text-sm font-bold tracking-[0.09em] text-ink-muted">
              {vt('m33efced41bdb')}
            </div>
            <p className="mt-0.5 mb-0 font-archivo text-xs text-ink-muted">
              {vt('m1579c49a2e69')}
            </p>
          </div>

          <div>
            {accountState(driver) === 'active' ? (
              <span
                data-testid="driver-app-status-badge"
                className="inline-flex items-center gap-1 rounded-md border border-sage bg-[#E3F2E7] px-2.5 py-1 font-archivo text-sm font-bold tracking-wider text-ink"
              >
                {t('active')}
              </span>
            ) : (
              <span
                data-testid="driver-app-status-badge"
                className="inline-flex items-center gap-1 rounded-md border border-amber-delay bg-[#FCF0D2] px-2.5 py-1 font-archivo text-sm font-bold tracking-wider text-[#7A4306]"
              >
                {t(accountState(driver))}
              </span>
            )}
          </div>
        </div>

        {/* Registered Login Email */}
        <div className="space-y-2 rounded-lg border border-line bg-sand-canvas p-4">
          <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
            <div>
              <span className="block font-archivo text-sm font-bold text-ink-muted">
                {t('email')}
              </span>
              {!isEditingEmail ? (
                <span
                  data-testid="driver-email-display"
                  className="font-archivo text-[14px] font-bold text-ink"
                >
                  {driver.email || vt('m53dfc48c3dcf')}
                </span>
              ) : (
                <div className="mt-1 flex flex-wrap items-center gap-2">
                  <input
                    type="email"
                    aria-label={t('email')}
                    data-testid="edit-email-input"
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    placeholder={vt('mfe3818d78539')}
                    className="min-h-11 rounded-lg border border-line bg-white px-3 font-archivo text-[13px] text-ink outline-none focus:border-rust"
                  />
                  <Button
                    variant="primary"
                    disabled={isGeneratingCode || loading}
                    data-testid="save-email-btn"
                    onClick={handleUpdateEmail}
                    isLoading={isUpdatingEmail}
                    className="min-h-11 px-3 text-sm"
                  >
                    {vt('mc210bfdf28ce')}
                  </Button>
                  <Button
                    variant="secondary"
                    data-testid="cancel-edit-email-btn"
                    onClick={() => {
                      setIsEditingEmail(false);
                      setEmailInput(driver.email || '');
                      setEmailError(null);
                    }}
                    disabled={isUpdatingEmail}
                    className="min-h-11 px-3 text-sm"
                  >
                    {vt('mad8d698573fc')}
                  </Button>
                </div>
              )}
            </div>

            {!isEditingEmail && accountState(driver) === 'pending' && (
              <Button
                variant="secondary"
                disabled={isGeneratingCode || loading}
                data-testid="edit-email-btn"
                onClick={() => {
                  setEmailInput(driver.email || '');
                  setIsEditingEmail(true);
                  setEmailError(null);
                }}
                className="min-h-11 px-3 text-sm"
              >
                {vt('m01879add71d2')}
              </Button>
            )}
          </div>
          {emailError && (
            <p
              role="alert"
              className="mt-1 mb-0 font-archivo text-sm text-red-600"
            >
              {workflowError(emailError)}
            </p>
          )}
        </div>

        {/* Activation Code Generation Section */}
        {accountState(driver) === 'active' ? (
          <div className="rounded-lg border border-sage/40 bg-[#E3F2E7]/40 p-4">
            <p
              data-testid="driver-bound-msg"
              className="m-0 font-archivo text-xs text-ink"
            >
              {t('linkedAccount')}
            </p>
          </div>
        ) : (
          <div className="space-y-3 pt-1">
            {accountState(driver) === 'pending' &&
              (!activationCode ? (
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                  <Button
                    variant="primary"
                    disabled={isUpdatingEmail || loading}
                    data-testid="generate-activation-code-btn"
                    onClick={handleGenerateActivationCode}
                    isLoading={isGeneratingCode}
                    className="min-h-11 px-6 text-[12px]"
                  >
                    {vt('m2d38b7712c6c')}
                  </Button>
                </div>
              ) : (
                <div className="space-y-3">
                  <ActivationCodePanel
                    key={activationCode}
                    code={activationCode}
                    expiresInHours={expiresInHours}
                  />
                  <Button
                    variant="secondary"
                    className="min-h-11"
                    data-testid="regenerate-activation-code-btn"
                    onClick={() => void handleGenerateActivationCode()}
                    disabled={isGeneratingCode || isUpdatingEmail || loading}
                  >
                    {vt('mfa7d579667c4')}
                  </Button>
                </div>
              ))}
          </div>
        )}
      </div>

      {codeError && (
        <div
          role="alert"
          className="rounded-lg border border-line bg-white p-4"
        >
          <p>{workflowError(codeError)}</p>
          <p>{t('codeError')}</p>
        </div>
      )}
      {/* ── Standing Vehicle Association Card (PRD 3.15 & Step 5) ── */}
      <div className="rounded-card border border-line bg-white p-6 shadow-sm">
        <div className="mb-1 font-archivo text-sm font-bold tracking-[0.09em] text-ink-muted">
          {vt('md212a00f0e31')}
        </div>
        <p className="mb-3 font-archivo text-xs text-ink-muted">
          {vt('m5fd0917e38d0')}
        </p>

        <p className="mb-3 text-sm text-ink-muted">{t('vehicleHelp')}</p>
        {vehiclesError && (
          <p role="alert">
            {t('unknown')}{' '}
            <Button variant="secondary" onClick={() => void loadData()}>
              {t('refresh')}
            </Button>
          </p>
        )}
        {/* Association selector */}
        <div className="max-w-md">
          <label
            htmlFor="driver-vehicle-select"
            className="mb-1 block font-archivo text-sm font-bold text-ink-muted"
          >
            {vt('m9121d4b6bc90')}
          </label>
          <select
            id="driver-vehicle-select"
            disabled={
              vehiclesError || loading || isGeneratingCode || isUpdatingEmail
            }
            data-testid="driver-vehicle-select"
            value={selectedVehicleReg}
            onChange={(e) => setSelectedVehicleReg(e.target.value)}
            className="h-11 w-full cursor-pointer rounded-lg border border-line bg-white px-3 font-archivo text-[13.5px] font-bold text-ink outline-none focus:border-rust"
          >
            <option value="NONE">{vt('m79511e2c5b43')}</option>
            {vehicles.map((v) => (
              <option key={v.id} value={v.registrationNumber}>
                {v.registrationNumber} · {v.categoryName || vt('m1195427e2c1c')}
              </option>
            ))}
          </select>
        </div>

        {/* Association Action Buttons */}
        <div className="mt-4 flex items-center gap-3">
          <Button
            variant="primary"
            disabled={vehiclesError || isGeneratingCode || isUpdatingEmail}
            data-testid="save-association-btn"
            onClick={handleSaveAssociation}
            isLoading={loading}
            className="min-h-11 px-6 text-[12px]"
          >
            {vt('m1f922f6db261')}
          </Button>
          {driver.associatedVehicleRegistration && (
            <Button
              variant="secondary"
              disabled={vehiclesError || isGeneratingCode || isUpdatingEmail}
              data-testid="remove-association-btn"
              onClick={handleRemoveAssociation}
              isLoading={loading}
              className="min-h-11 px-5 text-[12px]"
            >
              {vt('m5fdf0b2bbe27')}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

export default DriverDetailPage;
