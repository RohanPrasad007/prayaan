import React, { useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useNavigate } from '@/lib/navigation';
import { ROUTES } from '@/routes/paths';
import { ownerService } from '@/services';
import { useAuth } from '@/context/AuthContext';
import { BRAND_CONFIG } from '@/config/brand';
import { PrayaanLeafLogo } from '@/components/common/PrayaanBrand';

const INDIAN_STATES = [
  'Andhra Pradesh',
  'Assam',
  'Bihar',
  'Chhattisgarh',
  'Delhi',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Madhya Pradesh',
  'Maharashtra',
  'Odisha',
  'Punjab',
  'Rajasthan',
  'Tamil Nadu',
  'Telangana',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
];
const gstinPattern =
  /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
const onboardingSchema = z.object({
  name: z
    .string()
    .trim()
    .min(3, 'Company / Fleet Name must be at least 3 characters.'),
  contactPersonName: z
    .string()
    .trim()
    .refine(
      (value) => !value || value.length >= 2,
      'Contact Person Name must be at least 2 characters if provided.',
    ),
  phone: z
    .string()
    .trim()
    .refine(
      (value) => /^[6-9]\d{9}$/.test(value.replace(/\D/g, '').slice(-10)),
      'Enter a valid 10-digit Indian mobile number.',
    ),
  city: z
    .string()
    .trim()
    .refine(
      (value) => !value || value.length >= 2,
      'Base Mandi / City must be at least 2 characters if provided.',
    ),
  state: z.string().trim().min(1, 'State is required.'),
  gstin: z
    .string()
    .trim()
    .refine(
      (value) => !value || gstinPattern.test(value.toUpperCase()),
      'Enter a valid 15-character GSTIN (e.g. 21AAACM1234F1Z5) or leave blank.',
    ),
});
type OnboardingValues = z.infer<typeof onboardingSchema>;

export const OnboardingPage: React.FC = () => {
  const navigate = useNavigate();
  const { resolveSession, signOut } = useAuth();

  const inFlight = useRef(false);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<OnboardingValues>({
    resolver: zodResolver(onboardingSchema),
    defaultValues: {
      name: '',
      contactPersonName: '',
      phone: '',
      city: '',
      state: '',
      gstin: '',
    },
  });
  const [apiError, setApiError] = useState<string | null>(null);
  const [isNotProvisioned, setIsNotProvisioned] = useState(false);

  const clearApiError = () => {
    setApiError(null);
    setIsNotProvisioned(false);
  };

  const submitOnboarding = async (values: OnboardingValues) => {
    setApiError(null);
    setIsNotProvisioned(false);

    try {
      await ownerService.createFleetBusiness({
        name: values.name,
        contactPersonName: values.contactPersonName || 'Fleet Operator',
        phone: values.phone.replace(/\D/g, '').slice(-10),
        city: values.city || undefined,
        state: values.state,
        gstin: values.gstin ? values.gstin.toUpperCase() : undefined,
      });

      // Refresh session in context to propagate active business UUID
      const resolved = await resolveSession();
      if (!resolved) {
        setApiError(
          'Business was saved, but Fleet identity could not be refreshed. Retry session resolution; do not create another business.',
        );
        return;
      }

      // Navigate to dashboard upon successful registration
      navigate('/service-areas', { replace: true });
    } catch (err: any) {
      const code = err?.code || err?.status;
      const msg = err?.message || '';

      if (
        code === 'NOT_PROVISIONED' ||
        code === 403 ||
        msg.includes('NOT_PROVISIONED') ||
        msg.includes('not provisioned')
      ) {
        setIsNotProvisioned(true);
        setApiError(
          `Your account is authenticated, but business onboarding requires admin activation for this email. Contact ${BRAND_CONFIG.supportEmail}.`,
        );
      } else {
        setApiError(
          msg ||
            'Failed to complete fleet business onboarding. Please try again.',
        );
      }
    }
  };

  const handleOnboardingSubmit = async (
    event: React.FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();
    if (inFlight.current) return;
    inFlight.current = true;
    try {
      await handleSubmit(submitOnboarding)(event);
    } finally {
      inFlight.current = false;
    }
  };

  return (
    <div className="box-border flex min-h-screen w-full flex-col items-center justify-between bg-sand-canvas p-4 sm:p-8">
      {/* Top Bar with Brand & Sign Out */}
      <div className="mb-4 flex w-full max-w-[620px] items-center justify-between">
        <div className="flex items-center gap-2.5">
          <PrayaanLeafLogo size={26} />
          <span className="font-archivo text-[22px] leading-none font-extrabold tracking-tight text-ink">
            {BRAND_CONFIG.name}
          </span>
        </div>
        <button
          onClick={() => signOut().then(() => navigate(ROUTES.LOGIN))}
          className="cursor-pointer font-archivo text-[12.5px] font-semibold text-ink-muted underline hover:text-rust"
        >
          Sign Out
        </button>
      </div>

      {/* Main Onboarding Card */}
      <div className="my-auto w-full max-w-[620px] rounded-card border border-line bg-white p-6 shadow-md sm:p-8">
        <div className="mb-6 border-b border-line pb-4">
          <p className="mb-1 font-mono text-[11px] font-semibold tracking-[0.09em] text-rust uppercase">
            Initial Setup · Step 1 of 1
          </p>
          <h1 className="m-0 font-archivo text-[24px] font-bold tracking-tight text-ink sm:text-[26px]">
            Fleet Business Onboarding
          </h1>
          <p className="mt-1 font-archivo text-[13.5px] leading-relaxed text-ink-muted">
            Register your transport enterprise to start viewing live transport
            requests, assigning vehicles, and dispatching drivers.
          </p>
        </div>

        {/* NOT_PROVISIONED Notice Banner */}
        {isNotProvisioned && (
          <div
            role="alert"
            className="mb-6 rounded-btn border border-amber-delay/40 bg-alert-amber p-4 font-archivo text-[13px] leading-relaxed text-ink"
          >
            <p className="mb-1 font-mono text-[11.5px] font-bold tracking-[0.08em] text-[#854D0E] uppercase">
              Admin Activation Required
            </p>
            <p className="mb-1">
              Your account is authenticated, but business onboarding requires
              admin activation for this email. Contact{' '}
              <a
                href={`mailto:${BRAND_CONFIG.supportEmail}`}
                className="font-bold text-rust underline hover:text-primary-hover"
              >
                {BRAND_CONFIG.supportEmail}
              </a>{' '}
              for account activation.
            </p>
          </div>
        )}

        {/* Generic API Error */}
        {apiError && !isNotProvisioned && (
          <div
            role="alert"
            className="mb-6 rounded-btn border border-red-interlock/40 bg-alert-red p-3.5 font-archivo text-[13px] font-semibold text-chip-error-text"
          >
            {apiError}
          </div>
        )}

        <form
          onSubmit={handleOnboardingSubmit}
          noValidate
          className="space-y-4"
        >
          {/* Company / Fleet Name */}
          <div>
            <label
              htmlFor="name-input"
              className="mb-1.5 block font-mono text-[11px] font-semibold tracking-[0.08em] text-ink-muted uppercase"
            >
              Company / Fleet Name <span className="text-red-interlock">*</span>
            </label>
            <input
              id="name-input"
              type="text"
              {...register('name', { onChange: clearApiError })}
              aria-invalid={!!errors.name}
              placeholder="e.g. Mahalaxmi Transport Services"
              disabled={isSubmitting}
              className={`h-[44px] w-full rounded-btn border bg-white px-3.5 font-archivo text-[14px] text-ink transition-colors focus:outline-none ${
                errors.name
                  ? 'border-red-interlock focus:ring-2 focus:ring-red-interlock/20'
                  : 'focus:ring-brand-ring/20 border-line focus:border-rust focus:ring-2'
              }`}
            />
            {errors.name && (
              <p className="mt-1 font-archivo text-[12px] font-semibold text-red-interlock">
                {errors.name.message}
              </p>
            )}
          </div>

          {/* Contact Person Name */}
          <div>
            <label
              htmlFor="contact-input"
              className="mb-1.5 block font-mono text-[11px] font-semibold tracking-[0.08em] text-ink-muted uppercase"
            >
              Contact Person Name
            </label>
            <input
              id="contact-input"
              type="text"
              {...register('contactPersonName', { onChange: clearApiError })}
              aria-invalid={!!errors.contactPersonName}
              placeholder="e.g. Rakesh Sharma"
              disabled={isSubmitting}
              className={`h-[44px] w-full rounded-btn border bg-white px-3.5 font-archivo text-[14px] text-ink transition-colors focus:outline-none ${
                errors.contactPersonName
                  ? 'border-red-interlock focus:ring-2 focus:ring-red-interlock/20'
                  : 'focus:ring-brand-ring/20 border-line focus:border-rust focus:ring-2'
              }`}
            />
            {errors.contactPersonName && (
              <p className="mt-1 font-archivo text-[12px] font-semibold text-red-interlock">
                {errors.contactPersonName.message}
              </p>
            )}
          </div>

          {/* Operating Phone */}
          <div>
            <label
              htmlFor="phone-input"
              className="mb-1.5 block font-mono text-[11px] font-semibold tracking-[0.08em] text-ink-muted uppercase"
            >
              Operating Phone (10 digits){' '}
              <span className="text-red-interlock">*</span>
            </label>
            <div className="flex">
              <span className="inline-flex items-center rounded-l-btn border border-r-0 border-line bg-surface-subtle px-3 font-mono text-[13px] font-semibold text-ink-muted select-none">
                +91
              </span>
              <input
                id="phone-input"
                type="tel"
                maxLength={14}
                {...register('phone', { onChange: clearApiError })}
                aria-invalid={!!errors.phone}
                placeholder="9823044812"
                disabled={isSubmitting}
                className={`h-[44px] w-full rounded-r-btn border bg-white px-3.5 font-mono text-[14px] text-ink transition-colors focus:outline-none ${
                  errors.phone
                    ? 'border-red-interlock focus:ring-2 focus:ring-red-interlock/20'
                    : 'focus:ring-brand-ring/20 border-line focus:border-rust focus:ring-2'
                }`}
              />
            </div>
            {errors.phone && (
              <p className="mt-1 font-archivo text-[12px] font-semibold text-red-interlock">
                {errors.phone.message}
              </p>
            )}
          </div>

          {/* Base Mandi / City & State Grid */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="city-input"
                className="mb-1.5 block font-mono text-[11px] font-semibold tracking-[0.08em] text-ink-muted uppercase"
              >
                Base Mandi / City
              </label>
              <input
                id="city-input"
                type="text"
                {...register('city', { onChange: clearApiError })}
                aria-invalid={!!errors.city}
                placeholder="e.g. Bhubaneswar"
                disabled={isSubmitting}
                className={`h-[44px] w-full rounded-btn border bg-white px-3.5 font-archivo text-[14px] text-ink transition-colors focus:outline-none ${
                  errors.city
                    ? 'border-red-interlock focus:ring-2 focus:ring-red-interlock/20'
                    : 'focus:ring-brand-ring/20 border-line focus:border-rust focus:ring-2'
                }`}
              />
              {errors.city && (
                <p className="mt-1 font-archivo text-[12px] font-semibold text-red-interlock">
                  {errors.city.message}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="state-select"
                className="mb-1.5 block font-mono text-[11px] font-semibold tracking-[0.08em] text-ink-muted uppercase"
              >
                State <span className="text-red-interlock">*</span>
              </label>
              <select
                id="state-select"
                {...register('state', { onChange: clearApiError })}
                aria-invalid={!!errors.state}
                disabled={isSubmitting}
                className={`h-[44px] w-full cursor-pointer rounded-btn border bg-white px-3.5 font-archivo text-[13.5px] text-ink transition-colors focus:outline-none ${
                  errors.state
                    ? 'border-red-interlock focus:ring-2 focus:ring-red-interlock/20'
                    : 'focus:ring-brand-ring/20 border-line focus:border-rust focus:ring-2'
                }`}
              >
                <option value="">Select your state</option>
                {INDIAN_STATES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
              {errors.state && (
                <p className="mt-1 font-archivo text-[12px] font-semibold text-red-interlock">
                  {errors.state.message}
                </p>
              )}
            </div>
          </div>

          {/* GSTIN (Optional) */}
          <div>
            <label
              htmlFor="gstin-input"
              className="mb-1.5 block font-mono text-[11px] font-semibold tracking-[0.08em] text-ink-muted uppercase"
            >
              GSTIN{' '}
              <span className="font-normal text-ink-muted">(Optional)</span>
            </label>
            <input
              id="gstin-input"
              type="text"
              maxLength={15}
              {...register('gstin', { onChange: clearApiError })}
              aria-invalid={!!errors.gstin}
              placeholder="e.g. 21AAACM1234F1Z5"
              disabled={isSubmitting}
              className={`h-[44px] w-full rounded-btn border bg-white px-3.5 font-mono text-[14px] text-ink uppercase transition-colors focus:outline-none ${
                errors.gstin
                  ? 'border-red-interlock focus:ring-2 focus:ring-red-interlock/20'
                  : 'focus:ring-brand-ring/20 border-line focus:border-rust focus:ring-2'
              }`}
            />
            {errors.gstin && (
              <p className="mt-1 font-archivo text-[12px] font-semibold text-red-interlock">
                {errors.gstin.message}
              </p>
            )}
          </div>

          {/* Transparency Disclaimer regarding backend schema */}
          <div className="rounded-btn border border-line bg-surface-subtle p-3.5 font-archivo text-[12px] leading-relaxed text-ink-muted">
            <span className="mr-1 font-mono text-[11px] font-bold text-ink uppercase">
              Backend Integration Notice:
            </span>
            {BRAND_CONFIG.name} Core API v1 securely records your Fleet Business
            Name, Owner Role, and Contact Person Name on the network registry.
            Extended profile attributes (Operating Phone, Mandi/City, State, and
            GSTIN) are saved to your local workspace session while platform
            backend schema expansion is in progress.
          </div>

          {/* Submit Button */}
          <div className="pt-2">
            <button
              type="submit"
              disabled={isSubmitting}
              className="flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-btn bg-rust font-archivo text-[13.5px] font-bold text-white shadow-sm transition-colors hover:bg-primary-hover disabled:opacity-50"
            >
              {isSubmitting ? (
                <>
                  <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  <span>Registering Fleet Business...</span>
                </>
              ) : (
                <span>Create Fleet Workspace (Register Fleet Business) →</span>
              )}
            </button>
          </div>
        </form>
      </div>

      {/* Footer Branding */}
      <div className="mt-4 w-full max-w-[620px] text-center">
        <p className="font-mono text-[11px] text-ink-muted">
          {BRAND_CONFIG.systemTitle} · Fleet Owner Portal
        </p>
      </div>
    </div>
  );
};
export default OnboardingPage;
