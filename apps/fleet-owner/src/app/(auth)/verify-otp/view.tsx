import React, { useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link, useNavigate, useLocation } from '@/lib/navigation';
import { ROUTES } from '@/routes/paths';
import { authService } from '@/services';
import { useAuth } from '@/context/AuthContext';
import { BRAND_CONFIG } from '@/config/brand';
import { getInternalPath } from '@/lib/internalPath';
import { useVtNamespace } from '@vt/i18n/react';
import { authErrorKey, authFailure, type FleetAuthErrorKey } from '@/i18n/auth';

const INITIAL_TIMER_SECONDS = 60;

const otpSchema = z.object({
  code: z.string().regex(/^\d{6}$/, 'otpInvalid'),
});
type OtpValues = z.infer<typeof otpSchema>;

export const maskEmail = (email: string): string => {
  const trimmed = (email || '').trim();
  if (!trimmed || !trimmed.includes('@')) return trimmed;
  const [local, domain] = trimmed.split('@');
  if (local.length <= 2) {
    return `${local}•••@${domain}`;
  }
  return `${local.slice(0, 2)}•••••@${domain}`;
};

export const OtpVerificationPage: React.FC = () => {
  const { t } = useVtNamespace('vtFleetAuth');
  const [diagnostic, setDiagnostic] = useState<string>();
  const navigate = useNavigate();
  const location = useLocation();
  const { resolveSession, setSession } = useAuth();
  const emailFromState = (location.state as { email?: string })?.email;
  const savedEmail = authService.getSavedEmail?.() || '';
  const resolvedEmail = emailFromState || savedEmail || '';
  const [displayEmail, setDisplayEmail] = useState(resolvedEmail);
  useEffect(() => {
    if (resolvedEmail) setDisplayEmail(resolvedEmail);
  }, [resolvedEmail]);
  const redirect = getInternalPath(
    new URLSearchParams(location.search).get('redirect'),
  );
  const redirectPath = redirect?.split(/[?#]/, 1)[0];

  // 6 empty digits with no pre-filled values
  const [otp, setOtp] = useState<string[]>(['', '', '', '', '', '']);
  const [focusedIndex, setFocusedIndex] = useState<number | null>(0);
  const [resendInfo, setResendInfo] = useState<string | null>(null);
  const [timerSeconds, setTimerSeconds] = useState<number>(
    INITIAL_TIMER_SECONDS,
  );
  const [isVerified, setIsVerified] = useState<boolean>(false);
  const [isVerifying, setIsVerifying] = useState<boolean>(false);
  const [isResending, setIsResending] = useState<boolean>(false);
  const [targetRoute, setTargetRoute] = useState<string>(ROUTES.DASHBOARD);
  const inputsRef = useRef<(HTMLInputElement | null)[]>([]);
  const authRequestInFlight = useRef(false);
  const submittingRef = useRef(false);

  const {
    setValue,
    setError: setFormError,
    clearErrors,
    formState: { errors },
  } = useForm<OtpValues>({
    resolver: zodResolver(otpSchema),
    defaultValues: { code: '' },
  });

  const errorKey = errors.code?.message || errors.root?.message;
  const error = errorKey ? t(`errors.${authErrorKey(errorKey)}`) : null;
  const setError = (msg: FleetAuthErrorKey | null) => {
    setDiagnostic(undefined);
    if (msg) {
      setFormError('root', { message: msg });
    } else {
      clearErrors();
    }
  };
  const setFailure = (failure: unknown, fallback: FleetAuthErrorKey) => {
    const outcome = authFailure(failure, fallback);
    setError(outcome.key);
    setDiagnostic(outcome.code);
  };
  const syncOtp = (nextOtp: string[]) => {
    setOtp(nextOtp);
    setValue('code', nextOtp.join(''), { shouldValidate: false });
  };

  // Focus the first input on initial mount
  useEffect(() => {
    inputsRef.current[0]?.focus();
    setFocusedIndex(0);
  }, []);

  // 1-minute countdown timer (60s -> 00:00)
  useEffect(() => {
    if (timerSeconds <= 0) return;

    const timer = setInterval(() => {
      setTimerSeconds((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [timerSeconds]);

  // Automatically redirect after showing the success popup
  useEffect(() => {
    if (!isVerified) return;
    const redirectTimer = setTimeout(() => {
      navigate(targetRoute);
    }, 1800);
    return () => clearTimeout(redirectTimer);
  }, [isVerified, targetRoute, navigate]);

  const formatTimer = (totalSeconds: number): string => {
    const mins = Math.floor(totalSeconds / 60);
    const secs = totalSeconds % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  const handleDigitChange = (index: number, value: string) => {
    const cleaned = value.replace(/\D/g, '');
    const char = cleaned.slice(-1);

    const nextOtp = [...otp];
    nextOtp[index] = char;
    syncOtp(nextOtp);

    if (error) setError(null);
    if (resendInfo) setResendInfo(null);

    if (char && index < 5) {
      inputsRef.current[index + 1]?.focus();
      setFocusedIndex(index + 1);
    }
  };

  const handleKeyDown = (
    index: number,
    event: React.KeyboardEvent<HTMLInputElement>,
  ) => {
    if (event.key === 'Backspace') {
      if (otp[index]) {
        const nextOtp = [...otp];
        nextOtp[index] = '';
        syncOtp(nextOtp);
        if (error) setError(null);
      } else if (index > 0) {
        inputsRef.current[index - 1]?.focus();
        setFocusedIndex(index - 1);
        const nextOtp = [...otp];
        nextOtp[index - 1] = '';
        syncOtp(nextOtp);
        if (error) setError(null);
      }
    } else if (event.key === 'ArrowLeft' && index > 0) {
      event.preventDefault();
      inputsRef.current[index - 1]?.focus();
      setFocusedIndex(index - 1);
    } else if (event.key === 'ArrowRight' && index < 5) {
      event.preventDefault();
      inputsRef.current[index + 1]?.focus();
      setFocusedIndex(index + 1);
    }
  };

  const handlePaste = (event: React.ClipboardEvent<HTMLInputElement>) => {
    event.preventDefault();
    const pastedData = event.clipboardData
      .getData('text')
      .replace(/\D/g, '')
      .slice(0, 6);
    if (!pastedData) return;

    const nextOtp = [...otp];
    for (let i = 0; i < 6; i++) {
      nextOtp[i] = pastedData[i] || '';
    }
    syncOtp(nextOtp);
    if (error) setError(null);
    if (resendInfo) setResendInfo(null);

    const focusIndex = Math.min(pastedData.length, 5);
    inputsRef.current[focusIndex]?.focus();
    setFocusedIndex(focusIndex);
  };

  const handleResend = async () => {
    if (authRequestInFlight.current || isVerified || timerSeconds > 0) return;
    if (!displayEmail) {
      setError('emailMissing');
      return;
    }

    authRequestInFlight.current = true;
    setIsResending(true);
    setError(null);
    setResendInfo(null);

    try {
      const res = await authService.sendVerificationCode(displayEmail);
      if (res.success) {
        syncOtp(['', '', '', '', '', '']);
        setTimerSeconds(INITIAL_TIMER_SECONDS);
        setResendInfo(displayEmail);
        inputsRef.current[0]?.focus();
        setFocusedIndex(0);
      } else {
        setFailure(res, 'resendFailed');
      }
    } catch (err: unknown) {
      setFailure(err, 'resendFailed');
    } finally {
      authRequestInFlight.current = false;
      setIsResending(false);
    }
  };

  const onInvalidSubmit = () => {
    if (authRequestInFlight.current || isVerified) return;
    const firstEmpty = otp.findIndex((d) => d === '');
    const focusIndex = firstEmpty === -1 ? 0 : firstEmpty;
    inputsRef.current[focusIndex]?.focus();
    setFocusedIndex(focusIndex);
  };

  const onValidSubmit = async (values: OtpValues) => {
    if (authRequestInFlight.current || isVerified) return;

    const fullOtp = values.code;

    if (!displayEmail) {
      setError('emailMissing');
      return;
    }

    authRequestInFlight.current = true;
    setError(null);
    setIsVerifying(true);

    try {
      // Verify the code with the API.
      const res = await authService.verifyOtp(fullOtp, displayEmail);

      if (res.success && res.data) {
        // Update authenticated session in AuthContext
        if (setSession) {
          setSession(res.data);
        } else {
          await resolveSession();
        }

        const hasValidFleetBusiness =
          res.data.fleetContext?.state === 'READY' &&
          res.data.fleetContext.userId === res.data.userId;
        const needsOnboarding =
          res.data.fleetContext?.state === 'ONBOARDING_REQUIRED';
        const destination = hasValidFleetBusiness
          ? redirect &&
            redirectPath !== ROUTES.LOGIN &&
            redirectPath !== ROUTES.VERIFY_OTP &&
            redirectPath !== ROUTES.ONBOARDING
            ? redirect
            : ROUTES.DASHBOARD
          : needsOnboarding
            ? ROUTES.ONBOARDING
            : ROUTES.DASHBOARD;
        setTargetRoute(destination);

        // Trigger verified pop-up modal dialog
        setIsVerified(true);
      } else {
        setFailure(res, 'verifyFailed');
      }
    } catch (err: unknown) {
      setFailure(err, 'verifyFailed');
    } finally {
      authRequestInFlight.current = false;
      setIsVerifying(false);
    }
  };

  const handleGoToDashboard = () => {
    navigate(targetRoute);
  };

  // Determine active slot: currently focused input, or first unfilled slot
  const firstEmptyIndex = otp.findIndex((d) => d === '');
  const activeSlotIndex =
    focusedIndex !== null
      ? focusedIndex
      : firstEmptyIndex === -1
        ? 5
        : firstEmptyIndex;

  return (
    <div className="relative box-border flex w-full flex-1 flex-col items-center justify-between border-2 border-ink bg-sand-canvas p-4">
      <div className="h-6 w-full" aria-hidden="true" />

      <div className="my-auto flex w-full flex-1 flex-col items-center justify-center">
        {/* Brand Header */}
        <div className="mb-2 flex items-center gap-[10px]">
          <span
            className="inline-block h-[22px] w-[22px] shrink-0 border-2 border-ink bg-rust"
            aria-hidden="true"
          />
          <span className="font-archivo text-[28px] leading-none font-extrabold tracking-[0.06em] text-ink uppercase">
            {BRAND_CONFIG.name.toUpperCase()}
          </span>
        </div>

        {/* Subtitle */}
        <p className="mb-6 font-mono text-[11px] font-bold tracking-[0.09em] text-ink-muted uppercase">
          {t('portal')}
        </p>

        {/* OTP Verification Card */}
        <div
          role="region"
          aria-label={t('otpRegion')}
          className="box-border w-full max-w-[440px] rounded-card border-2 border-ink bg-sand-elevated p-6 shadow-[0_1px_0_rgba(43,29,22,0.06)]"
        >
          <h2 className="m-0 mb-1 font-archivo text-[22px] font-extrabold tracking-tight text-ink uppercase">
            {t('verifyEmail')}
          </h2>

          <p className="m-0 mb-2 font-archivo text-[13px] leading-normal font-medium text-ink-muted">
            {t('sentTo')}
          </p>

          <p className="m-0 mb-5 font-mono text-[13px] font-bold break-all text-ink">
            {displayEmail ? maskEmail(displayEmail) : t('emailFallback')}
          </p>

          {/* Resend success notice */}
          {resendInfo && (
            <div
              role="status"
              className="mb-4 flex items-center gap-1.5 rounded-[3px] border-[1.5px] border-sage bg-[#E3F2E7] p-2.5 font-archivo text-[12px] font-bold text-[#0F5C2B]"
            >
              <span>✓</span> {t('resent', { email: resendInfo })}
            </div>
          )}

          {/* Error alert */}
          {error && (
            <div
              id="otp-error"
              role="alert"
              className="mb-4 flex items-center gap-1.5 rounded-[3px] border-[1.5px] border-red-interlock bg-alert-red/20 p-2.5 font-archivo text-[12px] font-bold text-red-interlock"
            >
              <span>✕</span> {error} {diagnostic && <code>{diagnostic}</code>}
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (
                submittingRef.current ||
                authRequestInFlight.current ||
                isVerified
              ) {
                return;
              }
              const parsed = otpSchema.safeParse({ code: otp.join('') });
              if (!parsed.success) {
                setFormError('code', {
                  type: 'manual',
                  message: parsed.error.issues[0]?.message || 'otpInvalid',
                });
                onInvalidSubmit();
                return;
              }
              clearErrors();
              submittingRef.current = true;
              void onValidSubmit(parsed.data).finally(() => {
                submittingRef.current = false;
              });
            }}
            noValidate
          >
            {/* Field label */}
            <label
              htmlFor="otp-digit-0"
              className="mb-3 block font-mono text-[10.5px] font-bold tracking-[0.08em] text-ink-muted uppercase"
            >
              {t('codeLabel')}
            </label>

            {/* 6 Digit Inputs Grid */}
            <div
              className="mb-4 grid grid-cols-6 gap-2"
              role="group"
              aria-label={t('codeGroup')}
            >
              {otp.map((digit, idx) => {
                const isActive = activeSlotIndex === idx;
                const hasValue = Boolean(digit);

                return (
                  <input
                    key={idx}
                    id={`otp-digit-${idx}`}
                    ref={(el) => {
                      inputsRef.current[idx] = el;
                    }}
                    type="text"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    maxLength={1}
                    value={digit}
                    onChange={(e) => handleDigitChange(idx, e.target.value)}
                    onKeyDown={(e) => handleKeyDown(idx, e)}
                    onPaste={handlePaste}
                    onFocus={() => setFocusedIndex(idx)}
                    onBlur={() => setFocusedIndex(null)}
                    disabled={isVerifying}
                    aria-label={t('digit', { position: idx + 1 })}
                    aria-invalid={error ? 'true' : 'false'}
                    aria-describedby={error ? 'otp-error' : undefined}
                    className={`h-[56px] w-full rounded-[3px] border-2 bg-white text-center font-mono text-[22px] font-extrabold text-ink transition-colors outline-none select-all ${
                      error
                        ? 'border-red-interlock text-red-interlock'
                        : hasValue
                          ? 'border-solid border-rust bg-[#FAF8F5]'
                          : isActive
                            ? 'border-dashed border-rust ring-2 ring-rust/20'
                            : 'border-line hover:border-ink'
                    }`}
                  />
                );
              })}
            </div>

            {/* Timer and Resend Row */}
            <div className="mb-5 flex items-center justify-between font-mono text-[11px]">
              <span className="flex items-center gap-1 font-bold text-ink-muted">
                <span>⏱</span>
                <span>{t('resendWait')}</span>
                <span
                  className={`font-mono font-extrabold ${
                    timerSeconds < 10 ? 'text-red-interlock' : 'text-ink'
                  }`}
                >
                  {formatTimer(timerSeconds)}
                </span>
              </span>

              <button
                type="button"
                onClick={handleResend}
                disabled={timerSeconds > 0 || isResending}
                className={`font-bold tracking-[0.05em] uppercase transition-colors ${
                  timerSeconds > 0 || isResending
                    ? 'cursor-not-allowed text-line'
                    : 'cursor-pointer text-rust underline hover:text-rust/80'
                }`}
              >
                {isResending ? t('sending') : t('resend')}
              </button>
            </div>

            {/* Verify CTA Button */}
            <button
              type="submit"
              disabled={isVerifying}
              className="btn flex h-[52px] w-full cursor-pointer items-center justify-center rounded-btn border-2 border-ink bg-rust font-archivo text-[14px] font-extrabold tracking-[0.8px] text-white uppercase shadow-[0_1px_0_rgba(43,29,22,0.08)] transition-opacity hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isVerifying ? (
                <span className="flex items-center gap-2">
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  {t('verifying')}
                </span>
              ) : (
                t('verify')
              )}
            </button>
          </form>

          {/* Change email link */}
          <div className="mt-5 border-t border-line/60 pt-4 text-center">
            <Link
              to={ROUTES.LOGIN}
              className="font-archivo text-[12px] font-bold tracking-[0.05em] text-ink-muted uppercase transition-colors hover:text-rust"
            >
              {t('changeEmail')}
            </Link>
          </div>
        </div>
      </div>

      {/* Verified Success Pop-up Modal Dialog (PRD 1.8) */}
      {isVerified && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="otp-verified-title"
          className="animate-fadeIn fixed inset-0 z-50 flex items-center justify-center bg-ink/70 p-4 backdrop-blur-xs"
        >
          <div className="flex w-full max-w-[400px] flex-col items-center rounded-card border-2 border-ink bg-sand-canvas p-6 text-center shadow-[4px_4px_0_0_#2B1D16]">
            {/* Brand top pill inside modal */}
            <div className="mb-3 flex items-center gap-2">
              <span className="inline-block h-3.5 w-3.5 border-[1.5px] border-ink bg-rust" />
              <span className="font-archivo text-[13px] font-black tracking-[0.08em] text-ink uppercase">
                {BRAND_CONFIG.name}
              </span>
              <span className="inline-flex items-center gap-1 rounded-[2px] border-[1.5px] border-sage bg-[#E3F2E7] px-2 py-0.5 font-mono text-[10.5px] font-bold tracking-[0.08em] text-[#0F5C2B] uppercase">
                ✓ {t('verified')}
              </span>
            </div>

            {/* Success icon */}
            <div className="my-2 flex h-14 w-14 items-center justify-center rounded-full border-2 border-sage bg-[#E3F2E7] text-2xl font-extrabold text-sage">
              ✓
            </div>

            <h3
              id="otp-verified-title"
              className="mt-2 mb-1 font-archivo text-[20px] font-extrabold text-ink uppercase"
            >
              {t('verifiedTitle')}
            </h3>

            <p className="mb-5 font-archivo text-xs leading-[18px] font-medium text-ink-muted">
              {t('verifiedBefore')}{' '}
              <b className="font-mono text-ink">{displayEmail}</b>{' '}
              {t('verifiedAfter')}
            </p>

            <button
              type="button"
              onClick={handleGoToDashboard}
              className="btn flex h-11 w-full cursor-pointer items-center justify-center rounded-btn border-2 border-ink bg-rust font-archivo text-[13px] font-extrabold tracking-[0.6px] text-white uppercase transition-opacity hover:opacity-95"
            >
              {targetRoute === ROUTES.ONBOARDING
                ? t('onboarding')
                : targetRoute === ROUTES.DASHBOARD
                  ? t('dashboard')
                  : t('returnPage')}
            </button>
          </div>
        </div>
      )}

      {/* Footer */}
      <footer className="w-full pt-4 pb-2 text-center font-mono text-[10px] leading-[13px] font-bold tracking-[0.9px] text-ink-muted uppercase">
        {t('footer', { brand: BRAND_CONFIG.name.toUpperCase() })}
      </footer>
    </div>
  );
};

export default OtpVerificationPage;
