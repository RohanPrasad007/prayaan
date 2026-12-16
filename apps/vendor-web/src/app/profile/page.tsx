'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { BusinessSetupProgress } from '@/components/shared/business-setup-progress';
import { zodResolver } from '@hookform/resolvers/zod';
import { Suspense, useEffect, useRef, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { vendorQueryKeys } from '@/features/query/keys';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Button } from '@vt/ui/components/button';
import { Field, FieldError, FieldLabel } from '@/i18n/field';
import { Input } from '@vt/ui/components/input';
import { useAuth } from '@/features/auth/auth-context';
import { vendorPublicEnv } from '@/env/client';
import { vtFetch } from '@/lib/api-client';
import { useWorkspace } from '@/features/workspace/workspace-context';
import { BusinessReviews } from '@/features/reviews/business-reviews';
import { BusinessContactEditor } from '@/features/contacts/contacts';
import { BankBeneficiary } from '@/features/direct-bank/bank-beneficiary';
import { BusinessGates } from '@/features/locations/business-gates';
import { useWorkflowMessages } from '@/i18n/workflow-messages';
import type { VtLanguage } from '@vt/i18n';
import { RecipientLanguagePreference } from '@vt/ui/components/recipient-language';

const profileSchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(2, 'Enter at least two characters.')
    .max(160),
});

type ProfileValues = z.infer<typeof profileSchema>;

export default function ProfilePage() {
  const vt = useWorkflowMessages();

  return (
    <Suspense fallback={<p className="p-6">{vt('mf5d7beb0a27c')}</p>}>
      <ProfileContent />
    </Suspense>
  );
}
function ProfileContent() {
  const searchParams = useSearchParams();
  const setup = searchParams.get('setup') === 'gates';
  const { user, status } = useAuth();
  const { activeBusinessId } = useWorkspace();
  return (
    <ScopedProfilePage
      key={`${status}:${user?.id}:${activeBusinessId}:${setup}`}
      setup={setup}
    />
  );
}
function ScopedProfilePage({ setup }: { setup: boolean }) {
  const vt = useWorkflowMessages();

  const { user, refreshSession } = useAuth();
  const { activeBusinessId } = useWorkspace();
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const active = useRef(true);
  useEffect(() => {
    active.current = true;
    return () => {
      active.current = false;
    };
  }, []);
  const saveProfile = useMutation({
    mutationKey: vendorQueryKeys.profile(
      user?.id ?? '',
      activeBusinessId ?? '',
    ),
    retry: false,
    networkMode: 'always',
    mutationFn: async (displayName: string) => {
      if (!user?.id) throw new Error('Sign in before saving your profile.');
      await vtFetch('/api/v1/me/profile', {
        method: 'PATCH',
        body: JSON.stringify({ displayName }),
      });
      if (!active.current) return;
      await refreshSession();
    },
  });
  const form = useForm<ProfileValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: { displayName: user?.contactPerson || '' },
  });
  const { reset } = form;

  useEffect(() => {
    reset({ displayName: user?.contactPerson || '' });
  }, [reset, user?.contactPerson]);

  const save = (event: React.FormEvent<HTMLFormElement>) => {
    void form.handleSubmit(async ({ displayName }) => {
      setSaveError(null);
      setSaved(false);
      try {
        await saveProfile.mutateAsync(displayName);
        if (active.current) setSaved(true);
      } catch (error) {
        if (active.current)
          setSaveError(
            error instanceof Error
              ? error.message
              : 'Could not save the profile.',
          );
      }
    })(event);
  };

  const business = user?.business;
  const capabilities =
    user?.capabilities
      ?.filter((item) => item.status === 'ACTIVE')
      .map((item) => item.capability) ?? [];

  if (setup)
    return (
      <div className="mx-auto max-w-5xl space-y-6 px-4 py-8">
        <div className="space-y-2">
          <h1 className="text-3xl font-bold tracking-tight">
            {vt('mb1464bc9d8d5')}
          </h1>
          <p className="text-sm break-words text-muted-foreground">
            {business?.name ? `${business.name} · ` : ''}
            {vt('maada609fa2f2')}
          </p>
        </div>
        <BusinessSetupProgress step="locations" />
        {activeBusinessId ? (
          <BusinessGates />
        ) : (
          <p role="alert">{vt('mfd00843ae79e')}</p>
        )}
        <div className="flex flex-wrap items-center gap-4 rounded-xl border bg-card p-5">
          <p className="flex-1 text-sm text-muted-foreground">
            {vt('m502bd2b8c9ae')}
          </p>
          <Button asChild>
            <Link href="/dashboard">{vt('mb6041d9436bb')}</Link>
          </Button>
        </div>
        <p className="text-sm text-muted-foreground">
          {vt('mffcbd3c10387')}{' '}
          <Link
            href="/profile"
            className="font-semibold text-primary underline"
          >
            {vt('m96182369bf69')}
          </Link>
        </p>
      </div>
    );
  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-8">
      <RecipientLanguagePreference
        identity={user?.id ?? ''}
        save={(language) =>
          vtFetch<{ language: VtLanguage }>('/api/v1/me/language', {
            method: 'PATCH',
            body: JSON.stringify({ language }),
          }).then((result) => result.data)
        }
      />
      <div>
        <h1 className="text-2xl font-bold">{vt('mc290a91e07a5')}</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {vt('mc552ef735a9c')}
        </p>
      </div>
      <section
        className="rounded-lg border bg-card p-5"
        aria-labelledby="profile-heading"
      >
        <h2 id="profile-heading" className="mb-4 text-lg font-semibold">
          {vt('mdbb5f6371b6a')}
        </h2>
        <form onSubmit={save} className="space-y-4">
          <Field data-invalid={Boolean(form.formState.errors.displayName)}>
            <FieldLabel htmlFor="display-name">
              {vt('m2b7f6a84de91')}
            </FieldLabel>
            <Input
              id="display-name"
              autoComplete="name"
              aria-invalid={Boolean(form.formState.errors.displayName)}
              {...form.register('displayName')}
            />
            {form.formState.errors.displayName && (
              <FieldError>
                {form.formState.errors.displayName.message}
              </FieldError>
            )}
          </Field>
          <div className="grid gap-3 text-sm sm:grid-cols-2">
            <div>
              <span className="text-muted-foreground">
                {vt('m969ccbd3cf63')}
              </span>
              <p className="break-all">{user?.email || vt('m67a926f7008e')}</p>
            </div>
            <div>
              <span className="text-muted-foreground">
                {vt('mf7fb53f207a0')}
              </span>
              <p>{user?.phone || vt('ma993dd94528d')}</p>
            </div>
          </div>
          {saveError && (
            <p role="alert" className="text-sm text-destructive">
              {saveError}
            </p>
          )}
          {saved && (
            <p role="status" className="text-sm">
              {vt('mc1632eafd446')}
            </p>
          )}
          <Button type="submit" disabled={form.formState.isSubmitting}>
            {form.formState.isSubmitting
              ? vt('m23e39291d613')
              : vt('m344130447625')}
          </Button>
        </form>
      </section>

      <section
        className="rounded-lg border bg-card p-5"
        aria-labelledby="business-heading"
      >
        <h2 id="business-heading" className="mb-4 text-lg font-semibold">
          {vt('mb7b4d6ed55da')}
        </h2>
        {business ? (
          <dl className="grid gap-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-muted-foreground">{vt('mdcd1d5223f73')}</dt>
              <dd>{business.name}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">{vt('m71bf90935fc2')}</dt>
              <dd>{business.public_ref}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">{vt('m920e413c7d41')}</dt>
              <dd>{business.status}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">{vt('m9460f16ac9b5')}</dt>
              <dd>
                {capabilities.length
                  ? capabilities.join(', ')
                  : vt('mfe40c2ba3e03')}
              </dd>
            </div>
          </dl>
        ) : (
          <p className="text-sm text-muted-foreground">{vt('mb49b6e0f29d5')}</p>
        )}
        <p className="mt-5 text-sm text-muted-foreground">
          {vt('md1bef052931d')}
        </p>
      </section>
      {activeBusinessId && (
        <section
          aria-labelledby="operational-contacts-heading"
          className="space-y-4"
        >
          <div>
            <h2
              id="operational-contacts-heading"
              className="text-lg font-semibold"
            >
              {vt('md6220b871e2a')}
            </h2>
            <p className="text-sm text-muted-foreground">
              {vt('me0c14f44a288')}
            </p>
          </div>
          <BusinessContactEditor kind="PICKUP" />
          <BusinessContactEditor kind="DELIVERY" />
        </section>
      )}
      {activeBusinessId && (
        <BusinessReviews
          businessId={activeBusinessId}
          label={vt('m05b86df9d382')}
        />
      )}
      {activeBusinessId && !setup && <BusinessGates />}
      <BankBeneficiary />
    </div>
  );
}
