import React, { useRef, useState } from 'react';
import {
  isJudgeDemoEmail,
  signInJudgeEmail,
} from '@vt/ui/lib/judge-email-sign-in';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useNavigate, useLocation } from '@/lib/navigation';
import { ROUTES } from '@/routes/paths';
import { authService } from '@/services';
import { BRAND_CONFIG } from '@/config/brand';
import { getInternalPath } from '@/lib/internalPath';
import { PrayaanLeafLogo } from '@/components/common/PrayaanBrand';
import { useVtNamespace } from '@vt/i18n/react';
import { authErrorKey, authFailure } from '@/i18n/auth';

const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, 'emailRequired')
    .pipe(z.email('emailInvalid')),
});
type LoginValues = z.infer<typeof loginSchema>;

export const LoginPage: React.FC = () => {
  const { t } = useVtNamespace('vtFleetAuth');
  const [demoEmail, setDemoEmail] = useState(false);
  const [diagnostic, setDiagnostic] = useState<string>();
  const inFlight = useRef(false);
  const [isLoading, setIsLoading] = useState(false);
  const {
    register,
    handleSubmit,
    clearErrors,
    setError,
    formState: { errors },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '' },
  });
  const emailField = register('email');
  const error = errors.email?.message
    ? t(`errors.${authErrorKey(errors.email.message)}`)
    : undefined;
  const navigate = useNavigate();
  const location = useLocation();
  const loginParams = new URLSearchParams(location.search);
  const isSessionExpired = loginParams.get('expired') === '1';
  const redirect = getInternalPath(loginParams.get('redirect'));

  const onValid = async ({ email }: LoginValues) => {
    setIsLoading(true);
    setDiagnostic(undefined);
    try {
      if (await signInJudgeEmail('/api/auth/fleet', email)) {
        window.location.replace(redirect || '/dashboard');
        return;
      }
      const result = await authService.sendVerificationCode(email);

      if (result.success) {
        const redirectQuery = redirect
          ? `?redirect=${encodeURIComponent(redirect)}`
          : '';
        navigate(`${ROUTES.VERIFY_OTP}${redirectQuery}`, { state: { email } });
      } else {
        const failure = authFailure(result, 'sendFailed');
        setDiagnostic(failure.code);
        setError('email', {
          message: failure.key,
        });
      }
    } catch (err) {
      const failure = authFailure(err, 'sendFailed');
      setDiagnostic(failure.code);
      setError('email', {
        message: failure.key,
      });
    } finally {
      inFlight.current = false;
      setIsLoading(false);
    }
  };
  const submitLogin = (event: React.FormEvent<HTMLFormElement>) => {
    if (inFlight.current) {
      event.preventDefault();
      return;
    }
    inFlight.current = true;
    void handleSubmit(onValid, () => {
      inFlight.current = false;
    })(event);
  };

  return (
    <div className="box-border flex w-full flex-1 flex-col items-center justify-between bg-sand-canvas p-4">
      {/* Spacer to balance vertical centering with footer */}
      <div className="h-6 w-full" aria-hidden="true" />

      {/* Main Centered Content */}
      <div className="my-auto flex w-full flex-col items-center justify-center">
        {/* Brand Header */}
        <div className="mb-2 flex items-center gap-2.5">
          <PrayaanLeafLogo size={32} />
          <span className="font-archivo text-[28px] leading-none font-extrabold tracking-tight text-ink">
            {BRAND_CONFIG.name}
          </span>
        </div>

        {/* Subtitle */}
        <p className="mb-6 font-mono text-[11px] font-semibold tracking-[0.09em] text-ink-muted uppercase">
          {t('portal')}
        </p>

        {/* Sign In Card */}
        <div className="box-border w-full max-w-[440px] rounded-card border border-line bg-white p-7 shadow-md">
          <h2 className="m-0 mb-1 font-archivo text-[22px] font-bold tracking-tight text-ink">
            {t('signIn')}
          </h2>

          <p className="m-0 mb-5 font-archivo text-[13.5px] leading-normal font-medium text-ink-muted">
            {t('signInHelp')}
          </p>
          {/* Expired Session Notice (PRD 1.6) */}
          {isSessionExpired && !error && (
            <div
              role="alert"
              className="mb-4 flex items-center gap-2 rounded-btn border border-red-interlock/40 bg-alert-red p-3 font-archivo text-[12.5px] font-semibold text-chip-error-text"
            >
              <span>✕</span> {t('expired')}
            </div>
          )}

          <form onSubmit={submitLogin} noValidate>
            {/* Field Label */}
            <label
              htmlFor="email-input"
              className="mb-1.5 block font-mono text-[11px] font-semibold tracking-[0.08em] text-ink-muted uppercase"
            >
              {t('email')}
            </label>

            {/* Input Container */}
            <div
              className={`flex h-[48px] items-center rounded-btn border bg-white px-3.5 transition-colors ${
                error
                  ? 'border-red-interlock focus-within:border-red-interlock focus-within:ring-2 focus-within:ring-red-interlock/20'
                  : 'focus-within:ring-brand-ring/20 border-line focus-within:border-rust focus-within:ring-2'
              }`}
            >
              {/* Email Input */}
              <input
                id="email-input"
                type="email"
                {...emailField}
                onChange={(event) => {
                  void emailField.onChange(event);
                  setDemoEmail(isJudgeDemoEmail(event.target.value));
                  if (error) clearErrors('email');
                  setDiagnostic(undefined);
                }}
                placeholder={t('emailHint')}
                aria-invalid={error ? 'true' : 'false'}
                aria-describedby={error ? 'email-error' : undefined}
                className="w-full border-none bg-transparent font-archivo text-[15px] font-medium text-ink outline-none placeholder:text-ink-muted/50"
                autoComplete="email"
                autoFocus
                disabled={isLoading}
              />
            </div>

            {/* Validation Error Message */}
            {error && (
              <p
                id="email-error"
                role="alert"
                className="mt-1.5 mb-0 flex items-center gap-1 font-archivo text-[12px] font-semibold text-red-interlock"
              >
                <span>✕</span> {error} {diagnostic && <code>{diagnostic}</code>}
              </p>
            )}

            {/* Send Code Button */}
            <button
              type="submit"
              disabled={isLoading}
              className="mt-4 h-11 w-full cursor-pointer rounded-btn bg-rust font-archivo text-[13.5px] font-bold text-white shadow-sm transition-colors hover:bg-primary-hover active:translate-y-[0.5px] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {isLoading ? t('sending') : demoEmail ? t('continue') : t('send')}
            </button>
          </form>

          {/* Terms Footer inside card */}
          <p className="mt-5 mb-0 text-center font-archivo text-[11.5px] font-medium text-ink-muted">
            {t('agreement')}{' '}
            <span className="cursor-pointer underline hover:text-ink">
              {t('terms')}
            </span>{' '}
            {t('and')}{' '}
            <span className="cursor-pointer underline hover:text-ink">
              {t('privacy')}
            </span>
            .
          </p>
        </div>
      </div>

      {/* Global Page Footer */}
      <footer className="py-2 text-center font-mono text-[10.5px] font-semibold tracking-[0.08em] text-ink-muted uppercase select-none">
        {t('footer', { brand: BRAND_CONFIG.name })}
      </footer>
    </div>
  );
};

export default LoginPage;
