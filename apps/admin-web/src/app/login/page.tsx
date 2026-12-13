'use client';
import { acceptAdminLogin } from '@/lib/admin-session';
import { Button } from '@vt/ui/components/button';
import { Input } from '@vt/ui/components/input';
import { BRAND_NAME } from '@/config/brand';
import { useRouter } from 'next/navigation';
import Script from 'next/script';
import { useCallback, useState, useEffect, useSyncExternalStore } from 'react';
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
  const [cooldown, setCooldown] = useState(0);
  useEffect(() => {
    if (!cooldown) return;
    const timer = setInterval(
      () => setCooldown((v) => Math.max(0, v - 1)),
      1000,
    );
    return () => clearInterval(timer);
  }, [cooldown]);
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
  const renderChallenge = useCallback(() => {
    if (!siteKey || !window.turnstile) return;
    window.turnstile.render('#admin-turnstile', {
      sitekey: siteKey,
      action: 'email_otp',
      callback: setToken,
      'expired-callback': () => setToken(''),
      'error-callback': () => setToken(''),
    });
  }, [siteKey]);
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const response = await fetch(
        step === 'email'
          ? '/api/auth/email-otp/send-verification-otp'
          : '/api/auth/sign-in/email-otp',
        {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          credentials: 'include',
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
      if (!response.ok || body.success === false)
        throw new Error(
          body.message || body.error?.message || 'Sign-in failed',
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
        if (!body.user?.id) throw new Error('Sign-in was not confirmed');
        acceptAdminLogin();
        router.replace('/dashboard');
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Sign-in failed');
      if (step === 'email') {
        setToken('');
        window.turnstile?.reset();
      }
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="grid min-h-screen place-items-center px-4">
      <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-8 shadow-lg">
        <div className="text-forest mb-7 text-xl font-extrabold">
          {BRAND_NAME} <span className="text-ink font-normal">Operations</span>
        </div>
        <p className="text-forest text-xs font-bold tracking-widest uppercase">
          Staff sign in
        </p>
        <h1 className="mt-2 text-3xl font-bold">Welcome back</h1>
        <p className="mt-3 text-sm text-slate-600">
          Use your existing {BRAND_NAME} account. Platform access is granted
          separately.
        </p>
        <form onSubmit={submit} className="mt-7 space-y-4">
          <label className="block text-sm font-semibold">
            Email
            <Input
              autoComplete="email"
              type="email"
              required
              value={email}
              disabled={step === 'otp'}
              onChange={(event) => setEmail(event.target.value)}
              className="mt-2 w-full rounded-xl border border-slate-300 px-4 py-3"
            />
          </label>
          {step === 'email' && siteKey && (
            <>
              <Script
                src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit"
                onReady={renderChallenge}
              />
              <div id="admin-turnstile" />
            </>
          )}
          {step === 'otp' && (
            <label className="block text-sm font-semibold">
              Verification code
              <Input
                autoComplete="one-time-code"
                inputMode="numeric"
                pattern="[0-9]{6}"
                maxLength={6}
                required
                value={otp}
                onChange={(event) => setOtp(event.target.value)}
                className="mt-2 w-full rounded-xl border border-slate-300 px-4 py-3"
              />
            </label>
          )}
          {error && (
            <p
              role="alert"
              className="rounded-lg bg-red-50 p-3 text-sm text-red-700"
            >
              {error}
            </p>
          )}
          <Button
            disabled={busy || (step === 'email' && Boolean(siteKey) && !token)}
            className="bg-forest w-full rounded-xl px-5 py-3 font-semibold text-white disabled:opacity-60"
          >
            {busy ? 'Please wait…' : step === 'email' ? 'Send code' : 'Sign in'}
          </Button>
        </form>
        {step === 'otp' && (
          <Button
            variant="outline"
            className="mt-4"
            disabled={busy || cooldown > 0}
            onClick={() => {
              setStep('email');
              setOtp('');
              setError('');
              setToken('');
            }}
          >
            Resend code{cooldown > 0 ? ` in ${cooldown}s` : ''}
          </Button>
        )}
        {step === 'otp' && (
          <Button
            onClick={() => {
              try {
                sessionStorage.removeItem('vt:admin:pending-email');
              } catch {}
              setStep('email');
              setOtp('');
            }}
            className="text-forest mt-5 text-sm font-semibold"
          >
            Use another email
          </Button>
        )}
      </div>
    </main>
  );
}
