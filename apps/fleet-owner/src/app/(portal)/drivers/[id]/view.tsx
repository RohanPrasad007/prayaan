import { DriverApprovalSummary } from '@/components/common/DriverApprovalSummary';
import React, { useCallback, useState, useEffect } from 'react';
import { Link, useParams, useNavigate } from '@/lib/navigation';
import { ROUTES } from '@/routes/paths';
import { driverService, vehicleService } from '@/services';
import { Driver, Vehicle } from '@/models';
import { StatusBadge, Button } from '@/components';
import { resolveDriverAvailability } from '@/models/statuses';
import { EmptyState } from '@/components/common/states';
import { OperationBanner } from '@/components/common/OperationBanner';
import { useLocalOperation } from '@/hooks/useLocalOperation';
import { BRAND_CONFIG } from '@/config/brand';

export const DriverDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [driver, setDriver] = useState<Driver | null>(null);
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [selectedVehicleReg, setSelectedVehicleReg] = useState<string>('NONE');
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [notFound, setNotFound] = useState<boolean>(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Step 5: Activation Code and AI Screening State
  const [activationCode, setActivationCode] = useState<string | null>(null);
  const [expiresInHours, setExpiresInHours] = useState<number>(24);
  const [isGeneratingCode, setIsGeneratingCode] = useState<boolean>(false);
  const [isCopied, setIsCopied] = useState<boolean>(false);

  // Email Editing State (PATCH /api/v1/drivers/:id/email)
  const [isEditingEmail, setIsEditingEmail] = useState<boolean>(false);
  const [emailInput, setEmailInput] = useState<string>('');
  const [isUpdatingEmail, setIsUpdatingEmail] = useState<boolean>(false);
  const [emailError, setEmailError] = useState<string | null>(null);

  const { execute, loading, feedback, clearFeedback } =
    useLocalOperation<any>();

  const loadData = useCallback(async () => {
    if (!id) {
      setNotFound(true);
      setIsLoading(false);
      return;
    }

    try {
      setIsLoading(true);
      setLoadError(null);
      const [foundDriver, fleetVehicles] = await Promise.all([
        driverService.getDriverById(id),
        vehicleService.listVehicles(),
      ]);

      if (foundDriver) {
        setDriver(foundDriver);
        setNotFound(false);
        setSelectedVehicleReg(
          foundDriver.associatedVehicleRegistration || 'NONE',
        );
        setVehicles(fleetVehicles);
      } else {
        setNotFound(true);
      }
    } catch (error) {
      setLoadError(
        error instanceof Error
          ? error.message
          : 'Could not load driver profile.',
      );
    } finally {
      setIsLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Handle vehicle association (PRD 3.15 & Step 5)
  const handleSaveAssociation = async () => {
    if (!driver) return;
    const res = await execute(() =>
      driverService.associateVehicle(
        driver.id,
        selectedVehicleReg === 'NONE' ? null : selectedVehicleReg,
      ),
    );
    if (res.success && res.data) {
      setDriver(res.data);
      setSelectedVehicleReg(res.data.associatedVehicleRegistration || 'NONE');
    }
  };

  const handleRemoveAssociation = async () => {
    if (!driver) return;
    const res = await execute(() =>
      driverService.associateVehicle(driver.id, null),
    );
    if (res.success && res.data) {
      setDriver(res.data);
      setSelectedVehicleReg('NONE');
    }
  };

  // Step 5: Generate Activation Code & Email Handling
  const handleGenerateActivationCode = async () => {
    if (!driver) return;
    setIsGeneratingCode(true);
    setIsCopied(false);
    try {
      const res = await driverService.safeGenerateActivationCode(driver.id);
      if (res.success && res.data?.code) {
        setActivationCode(res.data.code);
        setExpiresInHours(res.data.expiresInHours || 24);
      } else {
        const isConflict =
          res.code === 'BUSINESS_CONFLICT' ||
          (res as any).status === 409 ||
          res.message?.includes('ALREADY_ACTIVE') ||
          res.error?.includes('ALREADY_ACTIVE');
        if (isConflict) {
          setDriver((prev) => (prev ? { ...prev, status: 'ACTIVE' } : null));
        }
      }
    } catch (err: any) {
      if (
        err?.status === 409 ||
        err?.code === 'ALREADY_ACTIVE' ||
        err?.message?.includes('ALREADY_ACTIVE')
      ) {
        setDriver((prev) => (prev ? { ...prev, status: 'ACTIVE' } : null));
      }
    } finally {
      setIsGeneratingCode(false);
    }
  };

  const handleCopyCode = async () => {
    if (!activationCode) return;
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(activationCode);
      }
    } catch {
      // Fallback
    }
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 2500);
  };

  const handleUpdateEmail = async () => {
    if (!driver) return;
    const clean = emailInput.trim();
    if (!clean || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)) {
      setEmailError('Please enter a valid driver login email address.');
      return;
    }

    setEmailError(null);
    setIsUpdatingEmail(true);
    const res = await driverService.safeUpdateDriverEmail(driver.id, clean);
    setIsUpdatingEmail(false);
    if (res.success && res.data) {
      setDriver(res.data);
      setIsEditingEmail(false);
    } else {
      setEmailError(res.message || 'Failed to update email.');
    }
  };

  if (isLoading) {
    return (
      <div
        data-testid="driver-detail-loading"
        className="p-8 text-center font-archivo font-extrabold text-ink"
      >
        <div className="animate-pulse font-mono text-xs tracking-[0.09em] text-ink-muted uppercase">
          LOADING DRIVER PROFILE...
        </div>
      </div>
    );
  }

  if (loadError) {
    return (
      <EmptyState
        title="Driver profile unavailable"
        description={loadError}
        actionLabel="TRY AGAIN"
        onAction={loadData}
      />
    );
  }

  if (notFound || !driver) {
    return (
      <EmptyState
        title="Driver Not Found"
        description={`No registered driver record was found for "${id}".`}
        actionLabel="← BACK TO DRIVERS"
        onAction={() => navigate(ROUTES.DRIVERS)}
      />
    );
  }

  // Mask phone for privacy (PRD 3.11)
  const maskedPhone = driver.phoneE164
    ? `+91 ••••• ${driver.phoneE164.replace(/\s+/g, '').slice(-5)}`
    : '+91 ••••• •••••';

  return (
    <div data-testid="driver-detail-page" className="space-y-[14px]">
      {/* ── Top Header Row ── */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <Link
            to={ROUTES.DRIVERS}
            className="mb-1.5 inline-flex items-center gap-1 font-mono text-[10.5px] font-bold tracking-[0.08em] text-ink-muted uppercase no-underline hover:underline"
          >
            &larr; ALL FLEET DRIVERS
          </Link>
          <h1 className="m-0 font-archivo text-[26px] leading-[1.2] font-bold tracking-tight text-ink">
            {driver.fullName}
          </h1>
          <p className="mt-2 mb-0 font-archivo text-[16px] leading-[1.4] font-medium text-ink-muted">
            Driver operational profile · minimum personal data shown
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {driver.kycStatus !== 'VERIFIED' && (
            <p role="status">Pending Admin Verification</p>
          )}

          <StatusBadge
            status={driver.status}
            descriptor={resolveDriverAvailability(driver.status)}
          />
        </div>
      </div>

      {/* ── Operation Feedback Banner ── */}
      <OperationBanner feedback={feedback} onDismiss={clearFeedback} />
      <DriverApprovalSummary key={driver.id} id={driver.id} />

      {/* ── Top 2 Cards: Contact & Current Job ── */}
      <div className="grid grid-cols-1 gap-[14px] sm:grid-cols-2">
        {/* Card 1: Contact (PRD 3.11: Masked) */}
        <div className="rounded-card border border-line bg-white p-5 shadow-sm">
          <div className="mb-1.5 font-mono text-[10px] font-bold tracking-[0.09em] text-ink-muted uppercase">
            CONTACT DETAILS (PRIVACY MASKED)
          </div>
          <div
            data-testid="driver-masked-phone"
            className="font-mono text-[15px] leading-tight font-bold text-ink"
          >
            {maskedPhone}
          </div>
          <div className="mt-1 font-archivo text-[12px] font-medium text-ink-muted">
            Official commercial licence and Aadhaar numbers are held securely in{' '}
            {BRAND_CONFIG.name} compliance vault.
          </div>
        </div>

        {/* Card 2: Current Job */}
        <div className="rounded-card border border-line bg-white p-5 shadow-sm">
          <div className="mb-1.5 font-mono text-[10px] font-bold tracking-[0.09em] text-ink-muted uppercase">
            CURRENT TRIP / JOB
          </div>
          <div
            data-testid="driver-current-job"
            className="font-archivo text-[15px] leading-tight font-extrabold text-ink"
          >
            {driver.activeJobRef ||
              (driver.status === 'ON_ASSIGNMENT'
                ? 'Active assignment'
                : 'None')}
          </div>
          <div className="mt-1 font-archivo text-[12px] font-medium text-ink-muted">
            {driver.status === 'AVAILABLE'
              ? 'Ready for dispatch booking'
              : driver.status === 'ON_ASSIGNMENT'
                ? 'Driver active on transit route'
                : 'Driver off duty or on scheduled rest'}
          </div>
        </div>
      </div>

      {/* ── App Activation & Onboarding Card (Step 5 Enhanced) ── */}
      <div className="space-y-4 rounded-card border border-line bg-white p-6 shadow-sm">
        <div className="flex flex-col justify-between gap-2 border-b border-line pb-3 sm:flex-row sm:items-center">
          <div>
            <div className="font-mono text-[10.5px] font-bold tracking-[0.09em] text-ink-muted uppercase">
              APP ACTIVATION &amp; ONBOARDING
            </div>
            <p className="mt-0.5 mb-0 font-archivo text-xs text-ink-muted">
              Driver mobile application link, credentials, and single-use
              activation credentials.
            </p>
          </div>

          <div>
            {driver.status === 'ACTIVE' ? (
              <span
                data-testid="driver-app-status-badge"
                className="inline-flex items-center gap-1 rounded-md border border-sage bg-[#E3F2E7] px-2.5 py-1 font-mono text-[11px] font-bold tracking-wider text-sage uppercase"
              >
                ✓ APP ACTIVATED &amp; LINKED
              </span>
            ) : (
              <span
                data-testid="driver-app-status-badge"
                className="inline-flex items-center gap-1 rounded-md border border-amber-delay bg-[#FCF0D2] px-2.5 py-1 font-mono text-[11px] font-bold tracking-wider text-[#7A4306] uppercase"
              >
                ◔ PENDING MOBILE ACTIVATION
              </span>
            )}
          </div>
        </div>

        {/* Registered Login Email */}
        <div className="space-y-2 rounded-lg border border-line bg-sand-canvas p-4">
          <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
            <div>
              <span className="block font-mono text-[10px] font-bold text-ink-muted uppercase">
                DRIVER LOGIN EMAIL
              </span>
              {!isEditingEmail ? (
                <span
                  data-testid="driver-email-display"
                  className="font-mono text-[14px] font-bold text-ink"
                >
                  {driver.email || 'No email registered'}
                </span>
              ) : (
                <div className="mt-1 flex items-center gap-2">
                  <input
                    type="email"
                    data-testid="edit-email-input"
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    placeholder="driver@example.com"
                    className="h-9 rounded-lg border border-line bg-white px-3 font-mono text-[13px] text-ink outline-none focus:border-rust"
                  />
                  <Button
                    variant="primary"
                    data-testid="save-email-btn"
                    onClick={handleUpdateEmail}
                    isLoading={isUpdatingEmail}
                    className="h-9 px-3 text-[11px] uppercase"
                  >
                    SAVE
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
                    className="h-9 px-3 text-[11px] uppercase"
                  >
                    CANCEL
                  </Button>
                </div>
              )}
            </div>

            {!isEditingEmail && driver.status !== 'ACTIVE' && (
              <Button
                variant="secondary"
                data-testid="edit-email-btn"
                onClick={() => {
                  setEmailInput(driver.email || '');
                  setIsEditingEmail(true);
                  setEmailError(null);
                }}
                className="h-8 px-3 text-[11px] uppercase"
              >
                EDIT EMAIL
              </Button>
            )}
          </div>
          {emailError && (
            <p className="mt-1 mb-0 font-archivo text-xs text-red-600">
              {emailError}
            </p>
          )}
        </div>

        {/* Activation Code Generation Section */}
        {driver.status === 'ACTIVE' ? (
          <div className="rounded-lg border border-sage/40 bg-[#E3F2E7]/40 p-4">
            <p
              data-testid="driver-bound-msg"
              className="m-0 font-archivo text-xs text-ink"
            >
              Driver has successfully bound their mobile device.
            </p>
          </div>
        ) : (
          <div className="space-y-3 pt-1">
            {!activationCode ? (
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <Button
                  variant="primary"
                  data-testid="generate-activation-code-btn"
                  onClick={handleGenerateActivationCode}
                  isLoading={isGeneratingCode}
                  className="h-10 px-6 text-[12px] uppercase"
                >
                  GENERATE ACTIVATION CODE
                </Button>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="space-y-3 rounded-[4px] border border-line bg-white p-4 shadow-sm">
                  <div className="flex items-center justify-between border-b border-line pb-2">
                    <span className="font-mono text-[10px] font-bold text-ink-muted uppercase">
                      32-CHARACTER ACTIVATION CODE
                    </span>
                    <span className="font-mono text-[10px] font-bold text-rust uppercase">
                      EXPIRES IN {expiresInHours} HOURS
                    </span>
                  </div>

                  <div
                    data-testid="driver-activation-code"
                    className="border-2 border-dashed border-rust bg-[#FAF4EE] p-3.5 text-center font-mono text-[17px] font-extrabold tracking-[0.16em] break-all text-ink select-all sm:text-[19px]"
                  >
                    {activationCode.match(/.{1,4}/g)?.join(' ') ||
                      activationCode}
                  </div>

                  <p className="m-0 font-archivo text-xs leading-relaxed text-ink-muted">
                    Give this code to your driver. They must enter this code on
                    the {BRAND_CONFIG.name} Driver App on their first sign-in.
                    Code expires in 24 hours.
                  </p>

                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <Button
                      variant="primary"
                      data-testid="copy-activation-code-btn"
                      onClick={handleCopyCode}
                      className="h-10 px-5 text-[12px] uppercase"
                    >
                      {isCopied ? 'COPIED!' : 'COPY CODE'}
                    </Button>
                    {isCopied && (
                      <span
                        data-testid="copied-indicator"
                        className="font-mono text-xs font-bold text-sage"
                      >
                        ✓ Copied!
                      </span>
                    )}
                    <Button
                      variant="secondary"
                      data-testid="regenerate-activation-code-btn"
                      onClick={handleGenerateActivationCode}
                      isLoading={isGeneratingCode}
                      className="h-10 px-4 text-[12px] uppercase"
                    >
                      RE-GENERATE CODE
                    </Button>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* ── Standing Vehicle Association Card (PRD 3.15 & Step 5) ── */}
      <div className="rounded-card border border-line bg-white p-6 shadow-sm">
        <div className="mb-1 font-mono text-[10px] font-bold tracking-[0.09em] text-ink-muted uppercase">
          STANDING TRUCK / VEHICLE ASSOCIATION
        </div>
        <p className="mb-3 font-archivo text-xs text-ink-muted">
          Associate this driver with a standing fleet vehicle. Changes update
          both driver and vehicle records bidirectionally.
        </p>

        {/* Association selector */}
        <div className="max-w-md">
          <label className="mb-1 block font-mono text-[10px] font-bold text-ink-muted uppercase">
            Assigned Standing Vehicle
          </label>
          <select
            data-testid="driver-vehicle-select"
            value={selectedVehicleReg}
            onChange={(e) => setSelectedVehicleReg(e.target.value)}
            className="h-11 w-full cursor-pointer rounded-lg border border-line bg-white px-3 font-mono text-[13.5px] font-bold text-ink outline-none focus:border-rust"
          >
            <option value="NONE">None (Unassigned)</option>
            {vehicles.map((v) => (
              <option key={v.id} value={v.registrationNumber}>
                {v.registrationNumber} · {v.categoryName || 'Truck'}
              </option>
            ))}
          </select>
        </div>

        {/* Association Action Buttons */}
        <div className="mt-4 flex items-center gap-3">
          <Button
            variant="primary"
            data-testid="save-association-btn"
            onClick={handleSaveAssociation}
            isLoading={loading}
            className="h-10 px-6 text-[12px] uppercase"
          >
            SAVE ASSOCIATION
          </Button>
          {driver.associatedVehicleRegistration && (
            <Button
              variant="secondary"
              data-testid="remove-association-btn"
              onClick={handleRemoveAssociation}
              isLoading={loading}
              className="h-10 px-5 text-[12px] uppercase"
            >
              REMOVE
            </Button>
          )}
        </div>
      </div>
    </div>
  );
};

export default DriverDetailPage;
