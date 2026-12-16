'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight } from 'lucide-react';
import {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { BusinessSetupProgress } from '@/components/shared/business-setup-progress';
import { useAuth } from '@/features/auth/auth-context';
import { BRAND_CONFIG } from '@/config/brand';
import { normalizeOnboardingPhone } from '@/features/contacts/service';
import {
  useWorkflowError,
  useWorkflowMessages,
  useWorkflowPresentation,
} from '@/i18n/workflow-messages';

export default function OnboardingPage() {
  const { user } = useAuth();
  return <OnboardingForm key={`${user?.id ?? ''}:${user?.email ?? ''}`} />;
}
function OnboardingForm() {
  const workflowText = useWorkflowPresentation();

  const workflowError = useWorkflowError();

  const vt = useWorkflowMessages();

  const router = useRouter();
  const { user, status, completeOnboarding } = useAuth();

  const [contactPerson, setContactPerson] = useState(() =>
    user?.contactPerson && !['Owner', 'User'].includes(user.contactPerson)
      ? user.contactPerson
      : '',
  );
  const [phone, setPhone] = useState(() => user?.phone ?? '');
  const [businessName, setBusinessName] = useState(() =>
    user?.businessName && !user.businessName.includes('Merchant')
      ? user.businessName
      : '',
  );
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const alive = useRef(true);
  const submitLock = useRef(false);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  // Auth gate
  useEffect(() => {
    if (status === 'unauthenticated') {
      router.replace('/login?redirect=/onboarding');
    } else if (status === 'authenticated' && user?.business?.id) {
      // Gate setup follows confirmed business membership, never a guessed business ID.
      router.replace('/profile?setup=gates');
    }
  }, [status, user, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitLock.current) return;
    setErrorMessage(null);

    const cleanName = contactPerson.trim();
    const cleanPhone = normalizeOnboardingPhone(phone);
    const cleanBiz = businessName.trim();

    const errors: Record<string, string> = {};
    if (cleanBiz.length < 3)
      errors.businessName = 'Enter a business name with at least 3 characters.';
    if (cleanName.length < 2)
      errors.contactPerson = 'Enter your name with at least 2 characters.';
    if (!cleanPhone)
      errors.phone = 'Enter a valid 10-digit Indian mobile number.';
    setFieldErrors(errors);
    if (!cleanPhone || Object.keys(errors).length) {
      document.getElementById(`onboarding-${Object.keys(errors)[0]}`)?.focus();
      return;
    }
    submitLock.current = true;
    setIsLoading(true);

    try {
      await completeOnboarding({
        contactPerson: cleanName,
        phone: cleanPhone,
        businessName: cleanBiz,
        city: '',
        state: '',
        gstin: undefined,
      });
    } catch (err: any) {
      if (!alive.current) return;
      setErrorMessage(
        err?.message || 'Failed to complete onboarding. Please try again.',
      );
      setIsLoading(false);
    } finally {
      submitLock.current = false;
    }
  };

  if (
    status === 'loading' ||
    (status === 'authenticated' && user?.business?.id)
  ) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background p-4">
        <div className="h-10 w-10 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    );
  }

  const fields = [
    {
      key: 'businessName',
      label: 'Business name',
      value: businessName,
      change: setBusinessName,
      autocomplete: 'organization',
      type: 'text',
      placeholder: 'e.g. NH48 Rice Mills',
    },
    {
      key: 'contactPerson',
      label: 'Your name',
      value: contactPerson,
      change: setContactPerson,
      autocomplete: 'name',
      type: 'text',
      placeholder: 'e.g. Asha Patel',
    },
    {
      key: 'phone',
      label: 'Business contact number',
      value: phone,
      change: setPhone,
      autocomplete: 'tel',
      type: 'tel',
      placeholder: '10-digit mobile number',
    },
  ];
  return (
    <main className="min-h-screen bg-background px-4 py-8 sm:py-12">
      <div className="mx-auto max-w-xl space-y-6">
        <div className="space-y-2">
          <p className="text-sm font-semibold text-primary">
            {BRAND_CONFIG.name}
          </p>
          <h1 className="text-3xl font-bold tracking-tight">
            {vt('mb95ae65d4e43')}
          </h1>
          <p className="text-sm text-muted-foreground">{vt('m4ce070357fb0')}</p>
          <p className="text-sm break-all text-muted-foreground">
            {vt('mabc50e334be4')} {user?.email}
          </p>
        </div>
        <BusinessSetupProgress step="business" />
        <Card className="border border-border bg-card shadow-sm">
          <CardHeader>
            <CardTitle className="text-xl">{vt('m2a6766f57641')}</CardTitle>
            <CardDescription>{vt('mfc352d10ea5b')}</CardDescription>
          </CardHeader>
          <form onSubmit={handleSubmit} noValidate>
            <CardContent className="space-y-5">
              {errorMessage && (
                <Alert variant="destructive">
                  <AlertDescription>
                    {workflowError(errorMessage)}
                  </AlertDescription>
                </Alert>
              )}
              {fields.map((field) => (
                <div key={field.key} className="space-y-2">
                  <label
                    htmlFor={`onboarding-${field.key}`}
                    className="block text-sm font-semibold"
                  >
                    {workflowText(field.label)}{' '}
                    <span className="text-muted-foreground">
                      {vt('m89db19f651b1')}
                    </span>
                  </label>
                  <Input
                    id={`onboarding-${field.key}`}
                    type={field.type}
                    autoComplete={field.autocomplete}
                    required
                    disabled={isLoading}
                    maxLength={field.key === 'phone' ? 40 : 160}
                    value={field.value}
                    placeholder={field.placeholder}
                    aria-invalid={Boolean(fieldErrors[field.key])}
                    aria-describedby={
                      fieldErrors[field.key]
                        ? `onboarding-${field.key}-error`
                        : field.key === 'phone'
                          ? 'phone-help'
                          : undefined
                    }
                    onChange={(event) => {
                      field.change(event.target.value);
                      setFieldErrors((current) => ({
                        ...current,
                        [field.key]: '',
                      }));
                    }}
                  />
                  {fieldErrors[field.key] && (
                    <p
                      id={`onboarding-${field.key}-error`}
                      role="alert"
                      className="text-sm text-destructive"
                    >
                      {fieldErrors[field.key]}
                    </p>
                  )}
                  {field.key === 'phone' && (
                    <p
                      id="phone-help"
                      className="text-sm text-muted-foreground"
                    >
                      {vt('m0c70babc7646')}
                    </p>
                  )}
                </div>
              ))}
              <details className="text-sm text-muted-foreground">
                <summary className="cursor-pointer font-medium text-foreground">
                  {vt('m87cdc2f4793e')}
                </summary>
                <p className="mt-2">{vt('mb0a697bd17c7')}</p>
              </details>
            </CardContent>
            <CardFooter className="border-t pt-5">
              <Button
                type="submit"
                className="w-full"
                size="lg"
                isLoading={isLoading}
              >
                {isLoading ? vt('mf00545a9ffd6') : vt('mb905f51023ce')}
                {!isLoading && (
                  <ArrowRight aria-hidden="true" className="ml-2 h-4 w-4" />
                )}
              </Button>
            </CardFooter>
          </form>
        </Card>
      </div>
    </main>
  );
}
