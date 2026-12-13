'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useEffect, useRef, useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { vendorQueryKeys } from '@/features/query/keys';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { Button } from '@vt/ui/components/button';
import { Field, FieldError, FieldLabel } from '@vt/ui/components/field';
import { Input } from '@vt/ui/components/input';
import { useAuth } from '@/features/auth/auth-context';
import { vendorPublicEnv } from '@/env/client';
import { vtFetch } from '@/lib/api-client';
import { useWorkspace } from '@/features/workspace/workspace-context';
import { BusinessReviews } from '@/features/reviews/business-reviews';
import { BusinessContactEditor } from '@/features/contacts/contacts';
import { BankBeneficiary } from '@/features/direct-bank/bank-beneficiary';
import { BusinessGates } from '@/features/locations/business-gates';

const profileSchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(2, 'Enter at least two characters.')
    .max(160),
});

type ProfileValues = z.infer<typeof profileSchema>;

export default function ProfilePage() {
  const { user, status } = useAuth();
  const { activeBusinessId } = useWorkspace();
  return (
    <ScopedProfilePage key={`${status}:${user?.id}:${activeBusinessId}`} />
  );
}
function ScopedProfilePage() {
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

  return (
    <main className="mx-auto max-w-3xl space-y-6 px-4 py-8">
      <div>
        <h1 className="text-2xl font-bold">Profile &amp; business access</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Your profile name can be updated here. Business details reflect your
          current membership.
        </p>
      </div>

      <section
        className="rounded-lg border bg-card p-5"
        aria-labelledby="profile-heading"
      >
        <h2 id="profile-heading" className="mb-4 text-lg font-semibold">
          Your account
        </h2>
        <form onSubmit={save} className="space-y-4">
          <Field data-invalid={Boolean(form.formState.errors.displayName)}>
            <FieldLabel htmlFor="display-name">Display name</FieldLabel>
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
              <span className="text-muted-foreground">Email</span>
              <p className="break-all">{user?.email || 'Not available'}</p>
            </div>
            <div>
              <span className="text-muted-foreground">Account/login phone</span>
              <p>
                {user?.phone || 'Account phone not set — sign-in uses email.'}
              </p>
            </div>
          </div>
          {saveError && (
            <p role="alert" className="text-sm text-destructive">
              {saveError}
            </p>
          )}
          {saved && (
            <p role="status" className="text-sm">
              Profile saved.
            </p>
          )}
          <Button type="submit" disabled={form.formState.isSubmitting}>
            {form.formState.isSubmitting ? 'Saving…' : 'Save display name'}
          </Button>
        </form>
      </section>

      <section
        className="rounded-lg border bg-card p-5"
        aria-labelledby="business-heading"
      >
        <h2 id="business-heading" className="mb-4 text-lg font-semibold">
          Current business
        </h2>
        {business ? (
          <dl className="grid gap-4 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-muted-foreground">Name</dt>
              <dd>{business.name}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Reference</dt>
              <dd>{business.public_ref}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Status</dt>
              <dd>{business.status}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Capabilities</dt>
              <dd>
                {capabilities.length
                  ? capabilities.join(', ')
                  : 'None assigned'}
              </dd>
            </div>
          </dl>
        ) : (
          <p className="text-sm text-muted-foreground">
            No active business membership is selected.
          </p>
        )}
        <p className="mt-5 text-sm text-muted-foreground">
          Tax registration, legal/billing address, licence verification, and
          notification preferences are not managed on this page yet.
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
              Operational contacts
            </h2>
            <p className="text-sm text-muted-foreground">
              Private contact defaults for the selected business, separate from
              your account/login phone. Bookings use their own confirmed contact
              snapshots; changing a default does not change existing bookings.
            </p>
          </div>
          <BusinessContactEditor kind="PICKUP" />
          <BusinessContactEditor kind="DELIVERY" />
        </section>
      )}
      {activeBusinessId && (
        <BusinessReviews
          businessId={activeBusinessId}
          label="Selected business"
        />
      )}
      {activeBusinessId && <BusinessGates />}
      <BankBeneficiary />
    </main>
  );
}
