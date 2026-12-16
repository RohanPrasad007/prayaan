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
import { useVtNamespace } from '@vt/i18n/react';
import { indianLocales } from '@vt/i18n';
import { LanguageSelector } from '@vt/ui/components/language-selector';
import {
  onboardingStates,
  onboardingErrorKey,
  type OnboardingErrorKey,
} from '@/i18n/onboarding';
import { authDiagnostic } from '@/lib/auth-diagnostic';
import { useOnboardingCompletion } from '@/components/auth/FleetOnboardingBoundary';

const gstinPattern =
  /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
const onboardingSchema = z.object({
  name: z.string().trim().min(3, 'name'),
  contactPersonName: z
    .string()
    .trim()
    .refine((value) => !value || value.length >= 2, 'contact'),
  phone: z
    .string()
    .trim()
    .refine(
      (value) => /^[6-9]\d{9}$/.test(value.replace(/\D/g, '').slice(-10)),
      'phone',
    ),
  city: z
    .string()
    .trim()
    .refine((value) => !value || value.length >= 2, 'city'),
  state: z.string().trim().min(1, 'state'),
  gstin: z
    .string()
    .trim()
    .refine(
      (value) => !value || gstinPattern.test(value.toUpperCase()),
      'gstin',
    ),
});
type OnboardingValues = z.infer<typeof onboardingSchema>;

export const OnboardingPage: React.FC = () => {
  const { t, language } = useVtNamespace('vtFleetOnboarding');
  const reportCreated = useOnboardingCompletion();
  const navigate = useNavigate();
  const { resolveSession, signOut } = useAuth();

  const inFlight = useRef(false);
  const createdBusiness = useRef(false);
  const [businessSaved, setBusinessSaved] = useState(false);
  const [isResolving, setIsResolving] = useState(false);
  const [diagnostic, setDiagnostic] = useState<string>();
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
  const [apiError, setApiError] = useState<OnboardingErrorKey | null>(null);
  const [isNotProvisioned, setIsNotProvisioned] = useState(false);

  const clearApiError = () => {
    setApiError(null);
    setDiagnostic(undefined);
    setIsNotProvisioned(false);
  };
  const refreshCreatedIdentity = async () => {
    setIsResolving(true);
    try {
      const resolved = await resolveSession();
      if (!resolved) {
        setApiError('identityRefresh');
        return;
      }
      navigate('/service-areas', { replace: true });
    } catch {
      setApiError('identityRefresh');
    } finally {
      setIsResolving(false);
    }
  };
  const retryCreatedIdentity = async () => {
    if (!createdBusiness.current || inFlight.current) return;
    inFlight.current = true;
    setApiError(null);
    try {
      await refreshCreatedIdentity();
    } finally {
      inFlight.current = false;
    }
  };

  const submitOnboarding = async (values: OnboardingValues) => {
    setApiError(null);
    setDiagnostic(undefined);
    setIsNotProvisioned(false);

    try {
      const created = await ownerService.createFleetBusiness({
        name: values.name,
        contactPersonName: values.contactPersonName || undefined,
        phone: values.phone.replace(/\D/g, '').slice(-10),
        city: values.city || undefined,
        state: values.state,
        gstin: values.gstin ? values.gstin.toUpperCase() : undefined,
      });

      createdBusiness.current = true;
      setBusinessSaved(true);
      reportCreated(created.id);
      await refreshCreatedIdentity();
    } catch (err: unknown) {
      const code = authDiagnostic(err);
      setDiagnostic(code ?? 'FLEET_ONBOARDING_FAILED');
      if (code === 'NOT_PROVISIONED') {
        setIsNotProvisioned(true);
      } else {
        setApiError('failed');
      }
    }
  };

  const handleOnboardingSubmit = async (
    event: React.FormEvent<HTMLFormElement>,
  ) => {
    event.preventDefault();
    if (inFlight.current || createdBusiness.current) return;
    inFlight.current = true;
    try {
      await handleSubmit(submitOnboarding)(event);
    } finally {
      inFlight.current = false;
    }
  };

  return (
    <div
      lang={indianLocales[language]}
      className="box-border flex min-h-screen w-full flex-col items-center justify-between bg-sand-canvas p-4 sm:p-8"
    >
      <div className="mb-4 w-full max-w-[620px] space-y-2">
        <LanguageSelector />
        <p className="text-sm text-ink-muted">{t('coverage')}</p>
      </div>
      {/* Top Bar with Brand & Sign Out */}
      <div className="mb-4 flex w-full max-w-[620px] items-center justify-between">
        <div className="flex items-center gap-2.5">
          <PrayaanLeafLogo size={26} />
          <span className="font-archivo text-[22px] leading-none font-extrabold tracking-tight text-ink">
            {BRAND_CONFIG.name}
          </span>
        </div>
        <button
          onClick={() => {
            void signOut()
              .then(() => navigate(ROUTES.LOGIN))
              .catch(() => {
                setDiagnostic('FLEET_SIGN_OUT_UNCONFIRMED');
                setApiError('signOut');
              });
          }}
          className="cursor-pointer font-archivo text-[12.5px] font-semibold text-ink-muted underline hover:text-rust"
        >
          {t('signOut')}
        </button>
      </div>

      {/* Main Onboarding Card */}
      <div className="my-auto w-full max-w-[620px] rounded-card border border-line bg-white p-6 shadow-md sm:p-8">
        <div className="mb-6 border-b border-line pb-4">
          <p className="mb-1 font-mono text-[11px] font-semibold tracking-[0.09em] text-rust uppercase">
            {t('step')}
          </p>
          <h1 className="m-0 font-archivo text-[24px] font-bold tracking-tight text-ink sm:text-[26px]">
            {t('title')}
          </h1>
          <p className="mt-1 font-archivo text-[13.5px] leading-relaxed text-ink-muted">
            {t('help')}
          </p>
        </div>

        {/* NOT_PROVISIONED Notice Banner */}
        {isNotProvisioned && (
          <div
            role="alert"
            className="mb-6 rounded-btn border border-amber-delay/40 bg-alert-amber p-4 font-archivo text-[13px] leading-relaxed text-ink"
          >
            <p className="mb-1 font-mono text-[11.5px] font-bold tracking-[0.08em] text-[#854D0E] uppercase">
              {t('activationTitle')}
            </p>
            <p className="mb-1">
              {t('activationBefore')}{' '}
              <a
                href={`mailto:${BRAND_CONFIG.supportEmail}`}
                className="font-bold text-rust underline hover:text-primary-hover"
              >
                {BRAND_CONFIG.supportEmail}
              </a>{' '}
              {t('activationAfter')}
            </p>
            {diagnostic && <code>{diagnostic}</code>}
          </div>
        )}

        {/* Generic API Error */}
        {apiError && !isNotProvisioned && (
          <div
            id="onboarding-error"
            role="alert"
            className="mb-6 rounded-btn border border-red-interlock/40 bg-alert-red p-3.5 font-archivo text-[13px] font-semibold text-chip-error-text"
          >
            {t(`errors.${apiError}`)} {diagnostic && <code>{diagnostic}</code>}
          </div>
        )}

        {businessSaved && (
          <div className="mb-4 space-y-3 rounded-btn border border-line p-4">
            <p role="status">{t('saved')}</p>
            <button
              type="button"
              onClick={() => {
                void retryCreatedIdentity();
              }}
              disabled={isSubmitting || isResolving}
              className="font-semibold underline disabled:opacity-50"
            >
              {isResolving ? t('resolving') : t('retryIdentity')}
            </button>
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
              {t('name')} <span className="text-red-interlock">*</span>
            </label>
            <input
              id="name-input"
              type="text"
              {...register('name', { onChange: clearApiError })}
              aria-invalid={!!errors.name}
              aria-describedby={errors.name ? 'name-error' : undefined}
              placeholder={t('nameHint')}
              disabled={isSubmitting || businessSaved}
              className={`h-[44px] w-full rounded-btn border bg-white px-3.5 font-archivo text-[14px] text-ink transition-colors focus:outline-none ${
                errors.name
                  ? 'border-red-interlock focus:ring-2 focus:ring-red-interlock/20'
                  : 'focus:ring-brand-ring/20 border-line focus:border-rust focus:ring-2'
              }`}
            />
            {errors.name && (
              <p
                id="name-error"
                role="alert"
                className="mt-1 font-archivo text-[12px] font-semibold text-red-interlock"
              >
                {t(`errors.${onboardingErrorKey(errors.name.message)}`)}
              </p>
            )}
          </div>

          {/* Contact Person Name */}
          <div>
            <label
              htmlFor="contact-input"
              className="mb-1.5 block font-mono text-[11px] font-semibold tracking-[0.08em] text-ink-muted uppercase"
            >
              {t('contact')}
            </label>
            <input
              id="contact-input"
              type="text"
              {...register('contactPersonName', { onChange: clearApiError })}
              aria-invalid={!!errors.contactPersonName}
              aria-describedby={
                errors.contactPersonName ? 'contactPersonName-error' : undefined
              }
              placeholder={t('contactHint')}
              disabled={isSubmitting || businessSaved}
              className={`h-[44px] w-full rounded-btn border bg-white px-3.5 font-archivo text-[14px] text-ink transition-colors focus:outline-none ${
                errors.contactPersonName
                  ? 'border-red-interlock focus:ring-2 focus:ring-red-interlock/20'
                  : 'focus:ring-brand-ring/20 border-line focus:border-rust focus:ring-2'
              }`}
            />
            {errors.contactPersonName && (
              <p
                id="contactPersonName-error"
                role="alert"
                className="mt-1 font-archivo text-[12px] font-semibold text-red-interlock"
              >
                {t(
                  `errors.${onboardingErrorKey(errors.contactPersonName.message)}`,
                )}
              </p>
            )}
          </div>

          {/* Operating Phone */}
          <div>
            <label
              htmlFor="phone-input"
              className="mb-1.5 block font-mono text-[11px] font-semibold tracking-[0.08em] text-ink-muted uppercase"
            >
              {t('phone')} <span className="text-red-interlock">*</span>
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
                aria-describedby={errors.phone ? 'phone-error' : undefined}
                placeholder="9823044812"
                disabled={isSubmitting || businessSaved}
                className={`h-[44px] w-full rounded-r-btn border bg-white px-3.5 font-mono text-[14px] text-ink transition-colors focus:outline-none ${
                  errors.phone
                    ? 'border-red-interlock focus:ring-2 focus:ring-red-interlock/20'
                    : 'focus:ring-brand-ring/20 border-line focus:border-rust focus:ring-2'
                }`}
              />
            </div>
            {errors.phone && (
              <p
                id="phone-error"
                role="alert"
                className="mt-1 font-archivo text-[12px] font-semibold text-red-interlock"
              >
                {t(`errors.${onboardingErrorKey(errors.phone.message)}`)}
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
                {t('city')}
              </label>
              <input
                id="city-input"
                type="text"
                {...register('city', { onChange: clearApiError })}
                aria-invalid={!!errors.city}
                aria-describedby={errors.city ? 'city-error' : undefined}
                placeholder={t('cityHint')}
                disabled={isSubmitting || businessSaved}
                className={`h-[44px] w-full rounded-btn border bg-white px-3.5 font-archivo text-[14px] text-ink transition-colors focus:outline-none ${
                  errors.city
                    ? 'border-red-interlock focus:ring-2 focus:ring-red-interlock/20'
                    : 'focus:ring-brand-ring/20 border-line focus:border-rust focus:ring-2'
                }`}
              />
              {errors.city && (
                <p
                  id="city-error"
                  role="alert"
                  className="mt-1 font-archivo text-[12px] font-semibold text-red-interlock"
                >
                  {t(`errors.${onboardingErrorKey(errors.city.message)}`)}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="state-select"
                className="mb-1.5 block font-mono text-[11px] font-semibold tracking-[0.08em] text-ink-muted uppercase"
              >
                {t('state')} <span className="text-red-interlock">*</span>
              </label>
              <select
                id="state-select"
                {...register('state', { onChange: clearApiError })}
                aria-invalid={!!errors.state}
                aria-describedby={errors.state ? 'state-error' : undefined}
                disabled={isSubmitting || businessSaved}
                className={`h-[44px] w-full cursor-pointer rounded-btn border bg-white px-3.5 font-archivo text-[13.5px] text-ink transition-colors focus:outline-none ${
                  errors.state
                    ? 'border-red-interlock focus:ring-2 focus:ring-red-interlock/20'
                    : 'focus:ring-brand-ring/20 border-line focus:border-rust focus:ring-2'
                }`}
              >
                <option value="">{t('selectState')}</option>
                {onboardingStates.map((st) => (
                  <option key={st} value={st}>
                    {t(`states.${st}`)}
                  </option>
                ))}
              </select>
              {errors.state && (
                <p
                  id="state-error"
                  role="alert"
                  className="mt-1 font-archivo text-[12px] font-semibold text-red-interlock"
                >
                  {t(`errors.${onboardingErrorKey(errors.state.message)}`)}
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
              <span className="font-normal text-ink-muted">
                {t('optional')}
              </span>
            </label>
            <input
              id="gstin-input"
              type="text"
              maxLength={15}
              {...register('gstin', { onChange: clearApiError })}
              aria-invalid={!!errors.gstin}
              aria-describedby={errors.gstin ? 'gstin-error' : undefined}
              placeholder={t('gstinHint')}
              disabled={isSubmitting || businessSaved}
              className={`h-[44px] w-full rounded-btn border bg-white px-3.5 font-mono text-[14px] text-ink uppercase transition-colors focus:outline-none ${
                errors.gstin
                  ? 'border-red-interlock focus:ring-2 focus:ring-red-interlock/20'
                  : 'focus:ring-brand-ring/20 border-line focus:border-rust focus:ring-2'
              }`}
            />
            {errors.gstin && (
              <p
                id="gstin-error"
                role="alert"
                className="mt-1 font-archivo text-[12px] font-semibold text-red-interlock"
              >
                {t(`errors.${onboardingErrorKey(errors.gstin.message)}`)}
              </p>
            )}
          </div>

          {/* Transparency Disclaimer regarding backend schema */}
          <div className="rounded-btn border border-line bg-surface-subtle p-3.5 font-archivo text-[12px] leading-relaxed text-ink-muted">
            <span className="mr-1 font-mono text-[11px] font-bold text-ink uppercase">
              {t('noticeTitle')}
            </span>
            {t('notice')}
          </div>

          {/* Submit Button */}
          <div className="pt-2">
            <button
              type="submit"
              disabled={isSubmitting || businessSaved}
              className="flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-btn bg-rust font-archivo text-[13.5px] font-bold text-white shadow-sm transition-colors hover:bg-primary-hover disabled:opacity-50"
            >
              {isSubmitting ? (
                <>
                  <span className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                  <span>{t('creating')}</span>
                </>
              ) : (
                <span>{t('create')}</span>
              )}
            </button>
          </div>
        </form>
      </div>

      {/* Footer Branding */}
      <div className="mt-4 w-full max-w-[620px] text-center">
        <p className="font-mono text-[11px] text-ink-muted">
          {t('footer', { brand: BRAND_CONFIG.systemTitle })}
        </p>
      </div>
    </div>
  );
};
export default OnboardingPage;
