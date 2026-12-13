'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import {
  Building2,
  Phone,
  User,
  MapPin,
  ShieldCheck,
  ArrowRight,
  CheckCircle2,
  AlertCircle,
  FileText,
  Boxes,
} from 'lucide-react';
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { useAuth } from '@/features/auth/auth-context';
import { BRAND_CONFIG } from '@/config/brand';
import { normalizeOnboardingPhone } from '@/features/contacts/service';

export default function OnboardingPage() {
  const { user } = useAuth();
  return <OnboardingForm key={`${user?.id ?? ''}:${user?.email ?? ''}`} />;
}
function OnboardingForm() {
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
  const [city, setCity] = useState('Jaipur');
  const [state, setState] = useState('RJ');
  const [gstin, setGstin] = useState('');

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
    const cleanCity = city.trim();

    if (!cleanName || cleanName.length < 2) {
      setErrorMessage('Please enter a valid trader/contact person name.');
      return;
    }

    if (!cleanBiz || cleanBiz.length < 3) {
      setErrorMessage(
        'Please enter your mandi business / firm name (minimum 3 characters).',
      );
      return;
    }

    if (!cleanPhone) {
      setErrorMessage(
        'Enter a valid 10-digit Indian mobile number for pickup and delivery contacts. This does not change login identity.',
      );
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

  return (
    <div className="min-h-screen bg-gradient-to-b from-background via-muted/40 to-white px-4 py-8 sm:px-6 sm:py-12">
      <div className="mx-auto max-w-2xl space-y-6">
        {/* Header Branding */}
        <div className="space-y-2 text-center">
          <div className="font-space shadow-stamp-sm mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-primary/80 bg-primary text-2xl font-bold text-white">
            {BRAND_CONFIG.name.charAt(0)}
          </div>
          <h1 className="font-space text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
            Merchant Setup &amp; Mandi Profile
          </h1>
          <p className="mx-auto max-w-md text-sm text-muted-foreground">
            Add your trading business to use {BRAND_CONFIG.name} marketplace and
            freight workflows.
          </p>
          <div className="flex items-center justify-center gap-2 pt-1">
            <Badge variant="success" className="font-mono text-xs">
              <CheckCircle2 className="mr-1 h-3.5 w-3.5" />
              Signed in as: {user?.email || 'Account Active'}
            </Badge>
          </div>
        </div>

        {/* Onboarding Form Card */}
        <Card className="shadow-earth border border-border bg-card">
          <CardHeader className="border-b border-border pb-4">
            <CardTitle className="font-space flex items-center gap-2 text-lg font-bold text-foreground">
              <Building2 className="h-5 w-5 text-primary" />
              Business &amp; Operational Credentials
            </CardTitle>
            <CardDescription className="text-xs text-muted-foreground">
              Your contact name and business name will be saved to your{' '}
              {BRAND_CONFIG.name} account.
            </CardDescription>
          </CardHeader>

          <form onSubmit={handleSubmit}>
            <CardContent className="space-y-5 pt-6">
              {errorMessage && (
                <Alert variant="destructive">
                  <AlertCircle className="h-4 w-4" />
                  <AlertDescription className="font-mono text-xs">
                    {errorMessage}
                  </AlertDescription>
                </Alert>
              )}

              {/* Row 1: Contact Person & Mobile Number */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label className="block font-mono text-xs font-bold tracking-wider text-foreground uppercase">
                    Trader / Contact Person{' '}
                    <span className="text-primary">*</span>
                  </label>
                  <div className="relative">
                    <User className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <Input
                      type="text"
                      placeholder="e.g. Shivendra Singh"
                      value={contactPerson}
                      onChange={(e) => setContactPerson(e.target.value)}
                      required
                      className="pl-9 font-sans text-sm"
                    />
                  </div>
                  <span className="text-[11px] text-muted-foreground">
                    Full legal name for commercial contracts
                  </span>
                </div>
                <div className="space-y-1.5">
                  <label
                    htmlFor="onboarding-operation-phone"
                    className="block text-sm font-semibold"
                  >
                    Operational pickup / delivery phone (required)
                  </label>
                  <Input
                    id="onboarding-operation-phone"
                    type="tel"
                    required
                    inputMode="tel"
                    aria-describedby="onboarding-operation-phone-help"
                    value={phone}
                    maxLength={40}
                    onChange={(event) => setPhone(event.target.value)}
                    autoComplete="off"
                  />
                  <p
                    id="onboarding-operation-phone-help"
                    className="text-xs text-muted-foreground"
                  >
                    Enter a 10-digit Indian mobile number (or its +91 format).
                    Confirming this form saves this name and phone as private
                    Pickup and Delivery business defaults. An alternate
                    dispatcher is unverified; your login phone is unchanged.
                    Manage pickup and delivery contacts separately in Profile
                    after setup.
                  </p>
                </div>
              </div>

              {/* Row 2: Firm Name */}
              <div className="space-y-1.5">
                <label className="block font-mono text-xs font-bold tracking-wider text-foreground uppercase">
                  Mandi Trading Firm / Business Name{' '}
                  <span className="text-primary">*</span>
                </label>
                <div className="relative">
                  <Building2 className="absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    type="text"
                    placeholder="e.g. Kushwah Agri Traders & Mandi Suppliers"
                    value={businessName}
                    onChange={(e) => setBusinessName(e.target.value)}
                    required
                    className="pl-9 font-sans text-sm"
                  />
                </div>
                <span className="text-[11px] text-muted-foreground">
                  Business name shown in your {BRAND_CONFIG.name} workspace
                </span>
              </div>
            </CardContent>

            <CardFooter className="flex flex-col items-center justify-between gap-3 border-t border-border bg-muted/40 pt-5 pb-6 sm:flex-row">
              <div className="flex items-center gap-2 font-mono text-xs text-muted-foreground">
                <ShieldCheck className="h-4 w-4 text-[#15803D]" />
                <span>
                  Business membership is confirmed before you enter the
                  workspace. Next, save actual pickup/delivery gates from
                  Profile; legal and billing addresses stay separate.
                </span>
              </div>

              <Button
                type="submit"
                disabled={isLoading}
                className="font-space w-full px-6 font-semibold sm:w-auto"
              >
                {isLoading ? (
                  <span className="flex items-center gap-2">
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                    Activating Merchant Account...
                  </span>
                ) : (
                  <span className="flex items-center gap-2">
                    Complete Setup &amp; Launch Dashboard
                    <ArrowRight className="h-4 w-4" />
                  </span>
                )}
              </Button>
            </CardFooter>
          </form>
        </Card>
      </div>
    </div>
  );
}
