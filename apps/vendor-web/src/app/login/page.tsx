'use client';
import {
  isJudgeDemoEmail,
  signInJudgeEmail,
} from '@vt/ui/lib/judge-email-sign-in';

import { clearAuthToken } from '@/lib/api-client';
import { useVtMessages } from '@vt/i18n/react';

import React, { useState, useEffect, useRef, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import {
  ArrowRight,
  RotateCcw,
  CheckCircle2,
  Mail,
  KeyRound,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
} from '@/components/ui/card';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { useAuth } from '@/features/auth/auth-context';
import { PermissionPrimerDialog } from '@/components/shared/permission-primer-dialog';
import { otpFailure } from '@/features/auth/otp-feedback';
import { BRAND_CONFIG } from '@/config/brand';
import {
  useWorkflowError,
  useWorkflowMessages,
} from '@/i18n/workflow-messages';

function LoginFormContent() {
  const { t } = useVtMessages();
  const workflowError = useWorkflowError();

  const vt = useWorkflowMessages();

  const router = useRouter();
  const searchParams = useSearchParams();
  const {
    intendedDestination: redirectDestination,
    sendOtp,
    verifyOtp,
    showPermissionPrimer,
    setShowPermissionPrimer,
    status,
    user,
  } = useAuth();

  // Session Persistence & Route Protection:
  // If an authenticated user visits the login page while having an active session,
  // automatically redirect them directly to /onboarding if unregistered, else /dashboard.
  useEffect(() => {
    if (status === 'authenticated' || status === 'onboarding') {
      if (user && !user.business?.id) {
        router.replace('/onboarding');
      } else {
        router.replace(redirectDestination || '/dashboard');
      }
    }
  }, [status, user, router, redirectDestination]);

  // Step 1: 'enter_contact' | Step 2: 'enter_otp'
  const [step, setStep] = useState<'enter_contact' | 'enter_otp'>(
    'enter_contact',
  );
  const [contact, setContact] = useState('');
  const [maskedContact, setMaskedContact] = useState('');
  const [otp, setOtp] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isRetryableServiceError, setIsRetryableServiceError] = useState(false);

  const requestLock = useRef(false);
  const [verifyTimer, setVerifyTimer] = useState(0);

  // Keep resend and verification cooldowns separate.
  const [resendTimer, setResendTimer] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      setResendTimer((prev) => Math.max(0, prev - 1));
      setVerifyTimer((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  // Request OTP (Step 1)
  const handleSendOtp = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (requestLock.current || resendTimer > 0) return;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact.trim())) {
      setErrorMessage('Enter a valid email address.');
      document.getElementById('vendor-login-email')?.focus();
      return;
    }

    requestLock.current = true;
    setIsLoading(true);
    setErrorMessage(null);
    setIsRetryableServiceError(false);

    try {
      if (await signInJudgeEmail('/api/auth/vendor', contact)) {
        clearAuthToken();
        window.location.replace(redirectDestination || '/dashboard');
        return;
      }
      const res = await sendOtp(contact);
      setMaskedContact(res.maskedContact);
      setStep('enter_otp');
      setOtp(''); // Reset OTP input
      setResendTimer(res.retryAfterSeconds ?? 30);
    } catch (err: any) {
      if (err?.code === 'SERVICE_UNAVAILABLE') {
        setIsRetryableServiceError(true);
        setErrorMessage(err.message);
        window.dispatchEvent(new Event('service-unavailable'));
      } else {
        const failure = otpFailure(err);
        setErrorMessage(failure.message);
        if (failure.retryAfterSeconds)
          setResendTimer(failure.retryAfterSeconds);
      }
    } finally {
      requestLock.current = false;
      setIsLoading(false);
    }
  };

  // Verify OTP (Step 2)
  const handleVerifyOtp = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (requestLock.current || verifyTimer > 0) return;
    if (otp.length !== 6) {
      setErrorMessage('Please enter the complete 6-digit verification code.');
      return;
    }

    requestLock.current = true;
    setIsLoading(true);
    setErrorMessage(null);

    try {
      const res = await verifyOtp(contact, otp);
      if (res.me?.vendorContext?.state === 'ONBOARDING_REQUIRED') {
        router.push('/onboarding');
      } else if (
        res.me?.vendorContext?.state === 'READY' &&
        res.vendor?.business?.id
      ) {
        router.push(redirectDestination);
      }
    } catch (err: any) {
      const failure = otpFailure(err);
      setErrorMessage(failure.message);
      if (failure.retryAfterSeconds) setVerifyTimer(failure.retryAfterSeconds);
    } finally {
      requestLock.current = false;
      setIsLoading(false);
    }
  };

  const isExpiredReason = searchParams.get('reason') === 'expired';

  if (status === 'authenticated' || status === 'onboarding') {
    const isUnregistered = user && !user.business?.id;
    return (
      <Card className="shadow-earth w-full max-w-md space-y-4 border border-border bg-card p-8 text-center">
        <div className="mx-auto h-10 w-10 animate-spin rounded-full border-2 border-primary border-t-transparent" />
        <div className="space-y-1">
          <p className="font-space text-base font-bold text-foreground">
            {vt('m6fde68c6ac2e')}
          </p>
          <p className="font-mono text-xs text-muted-foreground">
            {isUnregistered ? vt('md57029ec3366') : vt('mbed9096c411e')}
          </p>
        </div>
      </Card>
    );
  }

  return (
    <Card className="shadow-earth w-full max-w-md border border-border bg-card">
      <CardHeader className="space-y-2 pb-4 text-center">
        <div className="font-space shadow-stamp-sm mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-primary/80 bg-primary text-2xl font-bold text-white">
          {BRAND_CONFIG.name.charAt(0)}
        </div>
        <div>
          <CardTitle className="font-space text-2xl font-bold text-foreground">
            {step === 'enter_contact'
              ? vt('m697d65961a43', { v0: BRAND_CONFIG.name })
              : vt('m7732287944e2')}
          </CardTitle>
          <CardDescription className="mt-1 text-sm text-muted-foreground">
            {vt('m35ca6e739f50')}
          </CardDescription>
        </div>
      </CardHeader>

      {/* STEP 1: Enter Registered Email */}
      {step === 'enter_contact' && (
        <form onSubmit={handleSendOtp} noValidate>
          <CardContent className="space-y-4">
            {isExpiredReason && (
              <Alert variant="warning" className="py-2.5">
                <AlertDescription className="text-xs">
                  {vt('m916f97c32e91')}
                </AlertDescription>
              </Alert>
            )}

            {errorMessage && (
              <Alert
                variant={isRetryableServiceError ? 'warning' : 'destructive'}
                className="py-2.5"
              >
                <AlertDescription className="text-xs">
                  {workflowError(errorMessage)}
                </AlertDescription>
              </Alert>
            )}

            <div className="space-y-1.5">
              <label
                htmlFor="vendor-login-email"
                className="text-sm font-semibold text-foreground"
              >
                {vt('mf2488fd4ef4a')}
              </label>
              <div className="relative">
                <Input
                  id="vendor-login-email"
                  type="email"
                  autoComplete="email"
                  aria-invalid={Boolean(errorMessage)}
                  disabled={isLoading}
                  autoCapitalize="none"
                  spellCheck={false}
                  value={contact}
                  onChange={(e) => {
                    setContact(e.target.value);
                    if (errorMessage) setErrorMessage(null);
                  }}
                  placeholder={vt('m3ffc275e3d21')}
                  className="pl-10"
                  required
                />
                <Mail className="absolute top-3.5 left-3.5 h-4 w-4 text-muted-foreground" />
              </div>
              <p className="text-sm leading-relaxed text-muted-foreground">
                {vt('m751b933e2532')}
              </p>
            </div>

            {isRetryableServiceError && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={isLoading || resendTimer > 0}
                onClick={() => handleSendOtp()}
                className="w-full text-xs"
              >
                <RotateCcw className="mr-1 h-3.5 w-3.5" />
                {vt('m35f09f1991fb')}
              </Button>
            )}
          </CardContent>

          <CardFooter className="flex flex-col gap-3 pt-0">
            <Button
              type="submit"
              size="lg"
              className="w-full font-bold"
              isLoading={isLoading}
              disabled={resendTimer > 0}
            >
              <span>
                {resendTimer > 0
                  ? vt('m4ef45408254e', { v0: resendTimer })
                  : isJudgeDemoEmail(contact)
                    ? t('common.continue')
                    : vt('m66a5b4090d14')}
              </span>
              <ArrowRight className="ml-1.5 h-4 w-4" />
            </Button>
          </CardFooter>
        </form>
      )}

      {/* STEP 2: 6-Digit OTP Verification Code */}
      {step === 'enter_otp' && (
        <form onSubmit={handleVerifyOtp} noValidate>
          <CardContent className="space-y-4">
            {errorMessage && (
              <Alert variant="destructive" className="py-2.5">
                <AlertDescription className="text-xs">
                  {workflowError(errorMessage)}
                </AlertDescription>
              </Alert>
            )}

            <div className="flex items-center justify-between rounded-xl border border-primary/20 bg-accent/60 p-3 text-xs">
              <div>
                <span className="block text-xs text-muted-foreground">
                  {vt('m39ade8354b5b')}
                </span>
                <span className="text-sm font-semibold break-all text-primary">
                  {maskedContact}
                </span>
              </div>
              <button
                type="button"
                disabled={isLoading}
                onClick={() => {
                  if (requestLock.current) return;
                  setStep('enter_contact');
                  setOtp('');
                  setMaskedContact('');
                  setErrorMessage(null);
                }}
                className="min-h-11 px-2 text-sm font-semibold text-primary hover:underline disabled:opacity-50"
              >
                {vt('mff2ec2618b91')}
              </button>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="vendor-login-otp"
                className="text-sm font-semibold text-foreground"
              >
                {vt('m796d7ccc22e9')}
              </label>

              <div className="relative">
                <Input
                  id="vendor-login-otp"
                  type="text"
                  maxLength={6}
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  aria-invalid={Boolean(errorMessage)}
                  disabled={isLoading}
                  value={otp}
                  onChange={(e) => {
                    const val = e.target.value.replace(/\D/g, '').slice(0, 6);
                    setOtp(val);
                    if (errorMessage) setErrorMessage(null);
                  }}
                  placeholder="123456"
                  className="h-13 border-primary/40 bg-accent/40 pl-10 text-center font-mono text-2xl font-bold tracking-widest text-primary"
                  autoFocus
                  required
                />
                <KeyRound className="absolute top-4 left-3.5 h-4 w-4 text-primary" />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-sm text-muted-foreground">
              <span>{vt('m47a081866ba7')}</span>
              {resendTimer > 0 ? (
                <span className="text-muted-foreground">
                  {vt('m7e5157c5af60', { v0: resendTimer })}
                </span>
              ) : (
                <button
                  type="button"
                  disabled={isLoading || resendTimer > 0}
                  onClick={() => handleSendOtp()}
                  className="min-h-11 font-semibold text-primary hover:underline disabled:opacity-50"
                >
                  {vt('m8bbbb0b609c0')}
                </button>
              )}
            </div>
          </CardContent>

          <CardFooter className="flex flex-col gap-2 pt-0">
            <Button
              type="submit"
              size="lg"
              className="w-full font-bold"
              isLoading={isLoading}
              disabled={verifyTimer > 0}
            >
              <span>
                {verifyTimer > 0
                  ? vt('m4ef45408254e', { v0: verifyTimer })
                  : vt('m051b6e0a1e61')}
              </span>
              <CheckCircle2 className="ml-1.5 h-4 w-4" />
            </Button>
          </CardFooter>
        </form>
      )}

      {/* V03 Permission Primer Dialog */}
      <PermissionPrimerDialog
        open={showPermissionPrimer}
        onOpenChange={setShowPermissionPrimer}
        onContinue={() => router.push(redirectDestination)}
      />
    </Card>
  );
}

export default function LoginPage() {
  const vt = useWorkflowMessages();

  return (
    <div className="flex min-h-[85vh] flex-col items-center justify-center bg-background px-4 py-8">
      <Suspense
        fallback={
          <div className="font-mono text-xs text-muted-foreground">
            {vt('m7d61f700cbcb')}
          </div>
        }
      >
        <LoginFormContent />
      </Suspense>
    </div>
  );
}
