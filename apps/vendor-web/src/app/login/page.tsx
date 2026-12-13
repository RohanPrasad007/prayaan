'use client';

import React, { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import {
  ShieldCheck,
  ArrowRight,
  ArrowLeft,
  RotateCcw,
  CheckCircle2,
  AlertTriangle,
  Mail,
  KeyRound,
  Info,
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
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { useAuth } from '@/features/auth/auth-context';
import { PermissionPrimerDialog } from '@/components/shared/permission-primer-dialog';
import { BRAND_CONFIG } from '@/config/brand';

function LoginFormContent() {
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

  // Resend Countdown Timer (30s)
  const [resendTimer, setResendTimer] = useState(0);

  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (resendTimer > 0) {
      interval = setInterval(() => {
        setResendTimer((prev) => prev - 1);
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [resendTimer]);

  // Request OTP (Step 1)
  const handleSendOtp = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!contact.trim()) {
      setErrorMessage('Please enter your registered Email Address.');
      return;
    }

    setIsLoading(true);
    setErrorMessage(null);
    setIsRetryableServiceError(false);

    try {
      const res = await sendOtp(contact);
      setMaskedContact(res.maskedContact);
      setStep('enter_otp');
      setOtp(''); // Reset OTP input
      setResendTimer(30); // 30s resend countdown
    } catch (err: any) {
      if (err?.code === 'SERVICE_UNAVAILABLE') {
        setIsRetryableServiceError(true);
        setErrorMessage(err.message);
        window.dispatchEvent(new Event('service-unavailable'));
      } else {
        setErrorMessage(err?.message || 'Failed to send verification code.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  // Verify OTP (Step 2)
  const handleVerifyOtp = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (otp.length !== 6) {
      setErrorMessage('Please enter the complete 6-digit verification code.');
      return;
    }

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
      setErrorMessage(err.message || 'Invalid verification code.');
    } finally {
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
            Active Session Detected
          </p>
          <p className="font-mono text-xs text-muted-foreground">
            {isUnregistered
              ? 'Redirecting to Merchant Setup...'
              : 'Redirecting directly to your Dashboard...'}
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
            {BRAND_CONFIG.name} Vendor Sign In
          </CardTitle>
          <CardDescription className="mt-1 text-xs text-muted-foreground">
            Wholesale B2B Marketplace & Freight Coordination
          </CardDescription>
        </div>
        <div className="flex items-center justify-center gap-1.5 pt-1">
          <span className="font-mono text-[11px] text-muted-foreground">
            Secure Email OTP Authentication
          </span>
        </div>
      </CardHeader>

      {/* STEP 1: Enter Registered Email */}
      {step === 'enter_contact' && (
        <form onSubmit={handleSendOtp}>
          <CardContent className="space-y-4">
            {isExpiredReason && (
              <Alert variant="warning" className="py-2.5">
                <AlertDescription className="text-xs">
                  Your session has expired. Please verify your registered
                  contact to continue.
                </AlertDescription>
              </Alert>
            )}

            {errorMessage && (
              <Alert
                variant={isRetryableServiceError ? 'warning' : 'destructive'}
                className="py-2.5"
              >
                <AlertDescription className="text-xs">
                  {errorMessage}
                </AlertDescription>
              </Alert>
            )}

            <div className="space-y-1.5">
              <label
                htmlFor="vendor-login-email"
                className="font-mono text-xs font-bold tracking-wider text-foreground uppercase"
              >
                Registered Email Address
              </label>
              <div className="relative">
                <Input
                  id="vendor-login-email"
                  type="email"
                  value={contact}
                  onChange={(e) => {
                    setContact(e.target.value);
                    if (errorMessage) setErrorMessage(null);
                  }}
                  placeholder="Enter your email address"
                  className="pl-10 font-mono"
                  required
                />
                <Mail className="absolute top-3.5 left-3.5 h-4 w-4 text-muted-foreground" />
              </div>
              <p className="font-sans text-[11px] leading-relaxed text-muted-foreground">
                Enter the registered email associated with your verified vendor
                business.
              </p>
            </div>

            {isRetryableServiceError && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => handleSendOtp()}
                className="w-full text-xs"
              >
                <RotateCcw className="mr-1 h-3.5 w-3.5" />
                Retry Connection
              </Button>
            )}
          </CardContent>

          <CardFooter className="flex flex-col gap-3 pt-0">
            <Button
              type="submit"
              className="w-full font-bold"
              isLoading={isLoading}
            >
              <span>Send Verification Code</span>
              <ArrowRight className="ml-1.5 h-4 w-4" />
            </Button>
          </CardFooter>
        </form>
      )}

      {/* STEP 2: 6-Digit OTP Verification Code */}
      {step === 'enter_otp' && (
        <form onSubmit={handleVerifyOtp}>
          <CardContent className="space-y-4">
            {errorMessage && (
              <Alert variant="destructive" className="py-2.5">
                <AlertDescription className="text-xs">
                  {errorMessage}
                </AlertDescription>
              </Alert>
            )}

            <div className="flex items-center justify-between rounded-xl border border-primary/20 bg-accent/60 p-3 text-xs">
              <div>
                <span className="block font-mono text-[10px] text-muted-foreground uppercase">
                  Code sent to
                </span>
                <span className="font-mono text-sm font-bold text-primary">
                  {maskedContact}
                </span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setStep('enter_contact');
                  setErrorMessage(null);
                }}
                className="font-mono text-[11px] font-bold text-primary hover:underline"
              >
                Change
              </button>
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="vendor-login-otp"
                className="font-mono text-xs font-bold text-foreground uppercase"
              >
                6-Digit Verification Code
              </label>

              <div className="relative">
                <Input
                  id="vendor-login-otp"
                  type="text"
                  maxLength={6}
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

            <div className="flex items-center justify-between pt-1 font-mono text-xs text-muted-foreground">
              <span>Didn&apos;t receive the code?</span>
              {resendTimer > 0 ? (
                <span className="text-muted-foreground">
                  Resend in {resendTimer}s
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => handleSendOtp()}
                  className="font-bold text-primary hover:underline"
                >
                  Resend Code
                </button>
              )}
            </div>
          </CardContent>

          <CardFooter className="flex flex-col gap-2 pt-0">
            <Button
              type="submit"
              className="w-full font-bold"
              isLoading={isLoading}
            >
              <span>Verify & Continue</span>
              <CheckCircle2 className="ml-1.5 h-4 w-4" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => setStep('enter_contact')}
              className="text-muted-foreground"
            >
              <ArrowLeft className="mr-1 h-3.5 w-3.5" />
              Back to Email Entry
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
  return (
    <div className="flex min-h-[85vh] flex-col items-center justify-center bg-background px-4 py-8">
      <Suspense
        fallback={
          <div className="font-mono text-xs text-muted-foreground">
            Loading sign in...
          </div>
        }
      >
        <LoginFormContent />
      </Suspense>
    </div>
  );
}
