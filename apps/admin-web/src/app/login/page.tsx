'use client';
import {
  isJudgeDemoEmail,
  signInJudgeEmail,
} from '@vt/ui/lib/judge-email-sign-in';
import { acceptAdminLogin } from '@/lib/admin-session';
import { Button } from '@vt/ui/components/button';
import { Input } from '@vt/ui/components/input';
import { BRAND_NAME } from '@/config/brand';
import { useVtMessages } from '@vt/i18n/react';
import { LanguageSelector } from '@vt/ui/components/language-selector';
import { readWebPresentationLanguage } from '@vt/i18n';
import { useRouter } from 'next/navigation';
import Script from 'next/script';
import {
  useCallback,
  useState,
  useEffect,
  useSyncExternalStore,
  useRef,
} from 'react';
declare global {
  interface Window {
    turnstile?: {
      render: (
        target: string,
        options: {
          sitekey: string;
          action: string;
          callback: (token: string) => void;
          'expired-callback': () => void;
          'error-callback': () => void;
        },
      ) => void;
      reset: () => void;
    };
  }
}
export default function Login() {
  const { t } = useVtMessages();
  const router = useRouter();
  const hint = useSyncExternalStore(
    (notify) => {
      window.addEventListener('storage', notify);
      return () => window.removeEventListener('storage', notify);
    },
    () => {
      try {
        const value = sessionStorage.getItem('vt:admin:pending-email');
        return value && /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value) ? value : '';
      } catch {
        return '';
      }
    },
    () => '',
  );
  const [typedEmail, setEmail] = useState<string | null>(null);
  const email = typedEmail ?? hint;
  const [otp, setOtp] = useState('');
  const [manualStep, setStep] = useState<'email' | 'otp' | null>(null);
  const step = manualStep ?? (hint ? 'otp' : 'email');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [token, setToken] = useState('');
  const [challengeAttempt, setChallengeAttempt] = useState(0);
  const [cooldown, setCooldown] = useState(0);
  const [challenge, setChallenge] = useState<'waiting' | 'ready' | 'failed'>(
    'waiting',
  );
  const sending = useRef(false);
  const alive = useRef(true);
  const otpInput = useRef<HTMLInputElement>(null);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  useEffect(() => {
    if (step === 'otp') otpInput.current?.focus();
  }, [step]);
  useEffect(() => {
    if (!cooldown) return;
    const timer = setInterval(
      () => setCooldown((v) => Math.max(0, v - 1)),
      1000,
    );
    return () => clearInterval(timer);
  }, [cooldown]);
  const demoEmail = isJudgeDemoEmail(email);
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
  const renderChallenge = useCallback(() => {
    if (!siteKey || !window.turnstile) return;
    window.turnstile.render('#admin-turnstile', {
      sitekey: siteKey,
      action: 'email_otp',
      callback: (value) => {
        if (alive.current) {
          setToken(value);
          setChallenge('ready');
        }
      },
      'expired-callback': () => {
        if (alive.current) {
          setToken('');
          setChallenge('failed');
        }
      },
      'error-callback': () => {
        if (alive.current) {
          setToken('');
          setChallenge('failed');
        }
      },
    });
  }, [siteKey]);
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (
      sending.current ||
      (step === 'email' && !demoEmail && (cooldown > 0 || (siteKey && !token)))
    )
      return;
    sending.current = true;
    setBusy(true);
    setError('');
    try {
      if (step === 'email' && (await signInJudgeEmail('/api/auth', email))) {
        if (!alive.current) return;
        acceptAdminLogin();
        router.replace('/dashboard');
        return;
      }
      const response = await fetch(
        step === 'email'
          ? '/api/auth/email-otp/send-verification-otp'
          : '/api/auth/sign-in/email-otp',
        {
          method: 'POST',
          headers: {
            'content-type': 'application/json',
            'X-VT-Language': readWebPresentationLanguage(),
          },
          credentials: 'include',
          signal: AbortSignal.timeout(30000),
          body: JSON.stringify(
            step === 'email'
              ? {
                  email: email.trim().toLowerCase(),
                  type: 'sign-in',
                  turnstileToken: token || undefined,
                }
              : { email: email.trim().toLowerCase(), otp: otp.trim() },
          ),
        },
      );
      const body = await response.json().catch(() => ({}));
      if (!alive.current) return;
      if (response.status === 429) {
        const wait = Number(response.headers.get('retry-after'));
        setCooldown(
          Number.isFinite(wait) && wait > 0
            ? Math.min(3600, Math.ceil(wait))
            : 60,
        );
      }
      if (!response.ok || body.success === false)
        throw new Error(
          typeof body.code === 'string'
            ? body.code
            : typeof body.error?.code === 'string'
              ? body.error.code
              : `HTTP_${response.status}`,
        );
      if (step === 'email') {
        try {
          sessionStorage.setItem(
            'vt:admin:pending-email',
            email.trim().toLowerCase(),
          );
        } catch {
          /* optional hint */
        }
        setCooldown(60);
        setStep('otp');
        setToken('');
      } else {
        if (!body.user?.id) throw new Error('SIGN_IN_NOT_CONFIRMED');
        acceptAdminLogin();
        router.replace('/dashboard');
      }
    } catch (caught) {
      if (!alive.current) return;
      const code = caught instanceof Error ? caught.message : '';
      setError(/^[A-Z][A-Z0-9_]{1,79}$/.test(code) ? code : 'SIGN_IN_FAILED');
      if (step === 'email') {
        setToken('');
        window.turnstile?.reset();
      }
    } finally {
      sending.current = false;
      if (alive.current) setBusy(false);
    }
  }
  return (
    <main className="grid min-h-screen place-items-center px-4 py-8 sm:py-14">
      <div className="w-full max-w-lg rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-10">
        <div className="mb-5">
          <LanguageSelector />
          <p className="mt-2 text-xs text-slate-600">
            {t('language.adminLanguageCoverage')}
          </p>
        </div>
        <div className="text-forest mb-7 text-xl font-extrabold">
          {BRAND_NAME}{' '}
          <span className="text-ink font-normal">{t('auth.operations')}</span>
        </div>
        <p className="text-forest text-sm font-semibold">
          {t('auth.staffSignIn')}
        </p>
        <h1 className="mt-2 text-3xl font-bold">{t('auth.welcome')}</h1>
        <p className="mt-3 text-sm text-slate-600">
          {t('auth.accountHelp', { brand: BRAND_NAME })}
        </p>
        <ol
          aria-label={t('auth.steps')}
          className="mt-6 grid grid-cols-3 gap-2 text-sm text-slate-600"
        >
          <li
            aria-current={step === 'email' ? 'step' : undefined}
            className="rounded-lg bg-emerald-50 p-3"
          >
            1. {t('auth.email')}
          </li>
          <li
            aria-current={step === 'otp' ? 'step' : undefined}
            className="rounded-lg bg-slate-50 p-3"
          >
            2. {t('auth.verifyCode')}
          </li>
          <li className="rounded-lg bg-slate-50 p-3">
            3. {t('auth.staffAccess')}
          </li>
        </ol>
        {step === 'otp' && (
          <p
            id="otp-help"
            role="status"
            className="mt-5 rounded-xl bg-emerald-50 p-4 text-sm break-words"
          >
            {t('auth.sent', { email })} {t('auth.otpHelp')}
          </p>
        )}
        <form onSubmit={submit} aria-busy={busy} className="mt-7 space-y-5">
          <label className="block text-sm font-semibold">
            {t('auth.email')}
            <Input
              autoComplete="email"
              type="email"
              required
              value={email}
              disabled={step === 'otp' || busy}
              onChange={(event) => setEmail(event.target.value)}
              className="mt-2 min-h-12 w-full rounded-xl border border-slate-300 px-4 py-3"
            />
          </label>
          {step === 'email' && siteKey && (
            <>
              <Script
                key={challengeAttempt}
                src={`https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&retry=${challengeAttempt}`}
                onReady={renderChallenge}
                onError={() => {
                  setToken('');
                  setChallenge('failed');
                }}
              />
              <div id="admin-turnstile" />
              <p role="status" className="text-sm text-slate-600">
                {t(
                  challenge === 'ready'
                    ? 'auth.challengeReady'
                    : challenge === 'failed'
                      ? 'auth.challengeFailed'
                      : 'auth.challengeWaiting',
                )}
              </p>
              {challenge === 'failed' && (
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-11"
                  onClick={() => {
                    setChallenge('waiting');
                    setToken('');
                    if (window.turnstile) window.turnstile.reset();
                    else setChallengeAttempt((attempt) => attempt + 1);
                  }}
                >
                  {t('auth.retryChallenge')}
                </Button>
              )}
            </>
          )}
          {step === 'otp' && (
            <label className="block text-sm font-semibold">
              {t('auth.code')}
              <Input
                ref={otpInput}
                autoComplete="one-time-code"
                inputMode="numeric"
                pattern="[0-9]{6}"
                maxLength={6}
                required
                disabled={busy}
                aria-describedby="otp-help"
                aria-invalid={Boolean(error)}
                value={otp}
                onChange={(event) => {
                  setOtp(event.target.value.replace(/\D/g, '').slice(0, 6));
                  setError('');
                }}
                className="mt-2 min-h-12 w-full rounded-xl border border-slate-300 px-4 py-3 text-lg tracking-[.25em]"
              />
            </label>
          )}
          {error && (
            <p
              role="alert"
              className="rounded-lg bg-red-50 p-3 text-sm text-red-700"
            >
              {error === 'ADMIN_EMAIL_NOT_APPROVED'
                ? t('auth.notApproved', { brand: BRAND_NAME })
                : /OTP|CODE/.test(error)
                  ? t('auth.codeFailed')
                  : error === 'HTTP_429' || /RATE|TOO_MANY/.test(error)
                    ? t('auth.rateLimited')
                    : t('auth.failed')}{' '}
              <span className="font-mono">{error}</span>
            </p>
          )}
          <Button
            disabled={
              busy ||
              (step === 'email' &&
                !demoEmail &&
                (cooldown > 0 || (Boolean(siteKey) && !token)))
            }
            className="bg-forest min-h-12 w-full rounded-xl px-5 py-3 font-semibold text-white disabled:opacity-60"
          >
            {busy
              ? t(step === 'email' ? 'auth.sending' : 'auth.verifying')
              : step === 'email'
                ? demoEmail
                  ? t('common.continue')
                  : t('auth.sendCode')
                : t('auth.signIn')}
          </Button>
        </form>
        {step === 'email' && cooldown > 0 && (
          <p role="status" className="mt-3 text-sm text-slate-600">
            {t('auth.resendWait', { seconds: cooldown })}
          </p>
        )}
        {step === 'otp' && (
          <Button
            variant="outline"
            className="mt-4 min-h-11 w-full"
            disabled={busy || cooldown > 0}
            onClick={() => {
              setStep('email');
              setOtp('');
              setChallenge('waiting');
              setError('');
              setToken('');
            }}
          >
            {cooldown > 0
              ? t('auth.resendWait', { seconds: cooldown })
              : t('auth.resend')}
          </Button>
        )}
        {step === 'otp' && (
          <Button
            disabled={busy}
            variant="ghost"
            onClick={() => {
              try {
                sessionStorage.removeItem('vt:admin:pending-email');
              } catch {}
              setStep('email');
              setOtp('');
              setEmail('');
              setError('');
              setToken('');
              setChallenge('waiting');
            }}
            className="text-forest mt-3 min-h-11 w-full text-sm font-semibold"
          >
            {t('auth.anotherEmail')}
          </Button>
        )}
      </div>
    </main>
  );
}
