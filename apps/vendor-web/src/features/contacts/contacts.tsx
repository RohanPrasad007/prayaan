'use client';
import { requiresMutationReconciliation } from '@vt/api-contract/mutation-outcome';
import { useEffect, useId, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { z } from 'zod';
import { useAuth } from '@/features/auth/auth-context';
import { useWorkspace } from '@/features/workspace/workspace-context';
import { ApiError } from '@/lib/api-client';
import { Button } from '@vt/ui/components/button';
import { Input } from '@vt/ui/components/input';
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from '@vt/ui/components/field';
import { Alert, AlertDescription } from '@vt/ui/components/alert';
import {
  contactFields,
  contactInput,
  contactService,
  normalizePhone,
  type ContactInput,
  type ContactKind,
  type ContactSnapshot,
} from './service';

export function useContactScope() {
  const { user, status } = useAuth(),
    { activeBusinessId } = useWorkspace();
  const business = user?.businesses?.find((b) => b.id === activeBusinessId);
  const viewer =
    status === 'authenticated' && user ? `${user.id}:${user.email ?? ''}` : '';
  return {
    user,
    viewer,
    businessId: activeBusinessId ?? '',
    owner: business?.role === 'OWNER',
    capabilities: (business?.capabilities ?? []) as string[],
  };
}
export function ContactDetails({
  value,
  title,
}: {
  value?: ContactSnapshot | null;
  title: string;
}) {
  return (
    <section
      aria-label={title}
      className="flex flex-col gap-1 rounded border p-3 text-sm"
    >
      <h3 className="font-semibold">{title}</h3>
      <p>Name: {value?.contactName ?? 'Missing / withheld'}</p>
      <p>Phone: {value?.contactPhone ?? 'No callable phone recorded'}</p>
      <p>
        Role: {value?.contactRole ?? 'Unavailable'} · Source:{' '}
        {value?.contactSource ?? 'MISSING'}
      </p>
      <p>
        {value?.contactPhoneVerification === 'ACCOUNT_MATCH'
          ? 'Account phone match at capture only; contact identity/reachability is not verified.'
          : value?.contactPhoneVerification === 'UNVERIFIED'
            ? 'Supplied phone is unverified.'
            : 'No phone verification is available.'}
      </p>
      <p>
        Captured: {value?.contactCapturedAt ?? 'Not recorded'}. Business/profile
        edits do not replace this booked snapshot.
      </p>
    </section>
  );
}
export function BusinessContactEditor({ kind }: { kind: ContactKind }) {
  const scope = useContactScope();
  if (!scope.viewer || !scope.businessId) return null;
  if (!scope.capabilities.includes(kind === 'PICKUP' ? 'SELLER' : 'BUYER'))
    return null;
  return (
    <ScopedBusinessEditor
      key={`${scope.viewer}:${scope.businessId}:${kind}`}
      {...scope}
      kind={kind}
    />
  );
}
function ScopedBusinessEditor({
  viewer,
  businessId,
  owner,
  user,
  kind,
}: {
  viewer: string;
  businessId: string;
  owner: boolean;
  user: ReturnType<typeof useContactScope>['user'];
  kind: ContactKind;
}) {
  const query = useQuery({
    queryKey: ['vendor', 'business-contact', viewer, businessId, kind],
    queryFn: () => contactService.readDefault(businessId, kind),
    retry: false,
    refetchOnWindowFocus: false,
  });
  const [generation, setGeneration] = useState(0),
    [editing, setEditing] = useState(false),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [notice, setNotice] = useState('');
  const lock = useRef(false),
    life = useRef({ active: true });
  useEffect(() => {
    const active = life.current;
    active.active = true;
    return () => {
      active.active = false;
    };
  }, []);
  return (
    <section
      aria-label={`Business ${kind.toLowerCase()} contact`}
      className="flex flex-col gap-3 rounded border p-4"
    >
      <h2 className="font-semibold">
        Business {kind === 'PICKUP' ? 'pickup / dispatch' : 'delivery receiver'}{' '}
        contact
      </h2>
      <Button
        type="button"
        variant="outline"
        disabled={busy || query.isFetching}
        onClick={async () => {
          const result = await query.refetch();
          if (life.current.active && !result.error) {
            setGeneration((g) => g + 1);
            setError('');
          }
        }}
      >
        Reload {kind.toLowerCase()} contact and discard draft
      </Button>
      {query.isPending ? (
        <p role="status">Loading confirmed contact…</p>
      ) : query.isError ? (
        <Alert variant="destructive">
          <AlertDescription>
            Could not load the saved {kind.toLowerCase()} contact.{' '}
            {query.error.message} Use Reload to retry; this does not mean your
            contact is missing.
          </AlertDescription>
        </Alert>
      ) : (
        <>
          {query.data ? (
            <dl className="grid min-w-0 gap-2 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-muted-foreground">Name</dt>
                <dd className="break-words">{query.data.contact_name}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Operational phone</dt>
                <dd className="break-all">
                  {query.data.phone_e164 ?? 'No callable phone recorded'}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Role</dt>
                <dd>
                  {kind === 'PICKUP'
                    ? 'Pickup / dispatch contact'
                    : 'Delivery receiver default'}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Phone declaration</dt>
                <dd>
                  {query.data.phone_verification === 'ACCOUNT_MATCH'
                    ? 'Matched account phone at capture; identity and reachability are not verified.'
                    : query.data.phone_verification === 'UNVERIFIED'
                      ? 'Supplied operational phone; identity and reachability are not verified.'
                      : 'No callable phone supplied.'}
                </dd>
              </div>
            </dl>
          ) : (
            <p>
              No {kind.toLowerCase()} business default is saved.{' '}
              {owner
                ? 'Set up this contact below.'
                : 'Ask a business owner to set it up.'}
            </p>
          )}
          {owner && (
            <Button
              type="button"
              variant="outline"
              aria-expanded={editing}
              disabled={busy || query.isFetching}
              onClick={() => setEditing((value) => !value)}
            >
              {editing ? 'Close' : query.data ? 'Edit' : 'Set up'}{' '}
              {kind.toLowerCase()} contact
            </Button>
          )}
          {owner && editing ? (
            <ContactForm
              key={generation}
              revision={query.data?.updated_at ?? null}
              initial={{
                contactName:
                  query.data?.contact_name ?? user?.contactPerson ?? '',
                contactPhone: query.data
                  ? (query.data.phone_e164 ?? '')
                  : (user?.phone ?? ''),
              }}
              accountPhone={user?.phone ?? ''}
              busy={busy || query.isFetching}
              label={`Save ${kind.toLowerCase()} business contact`}
              onSave={async (input, expected) => {
                if (lock.current) return;
                lock.current = true;
                setBusy(true);
                setError('');
                setNotice('');
                try {
                  const saved = await contactService.saveDefault(
                    businessId,
                    kind,
                    input,
                    expected ?? null,
                  );
                  if (!life.current.active) return;
                  const refreshed = await query.refetch();
                  if (!life.current.active) return;
                  if (
                    refreshed.error ||
                    refreshed.data?.updated_at !== saved.updated_at
                  )
                    throw Error(
                      'Contact saved, but current readback changed or is unavailable. Refresh before another edit.',
                    );
                  setGeneration((g) => g + 1);
                  setNotice(
                    'Contact saved and read back from the API. Future bookings only; existing snapshots are unchanged.',
                  );
                } catch (reason) {
                  if (life.current.active)
                    setError(
                      reason instanceof Error
                        ? reason.message
                        : 'Contact could not be confirmed.',
                    );
                } finally {
                  lock.current = false;
                  if (life.current.active) setBusy(false);
                }
              }}
            />
          ) : !owner ? (
            <p>
              Only a business owner can edit this default. Ask an owner to
              correct a missing contact.
            </p>
          ) : null}
        </>
      )}
      {error && (
        <Alert variant="destructive">
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
      {notice && <p role="status">{notice}</p>}
    </section>
  );
}
function ContactForm({
  revision,
  initial,
  accountPhone,
  busy,
  label,
  onSave,
}: {
  revision?: string | null;
  initial: z.infer<typeof contactFields>;
  accountPhone: string;
  busy: boolean;
  label: string;
  onSave: (input: ContactInput, revision?: string | null) => Promise<void>;
}) {
  const id = useId(),
    form = useForm<z.infer<typeof contactFields>>({
      resolver: zodResolver(contactFields),
      defaultValues: initial,
    });
  const [originalRevision] = useState(revision);
  const stale = revision !== originalRevision;
  const phone = useWatch({ control: form.control, name: 'contactPhone' }),
    matched =
      phone &&
      normalizePhone(phone) !== null &&
      normalizePhone(phone) === normalizePhone(accountPhone);
  return (
    <form
      aria-label={label}
      onSubmit={(e) => {
        if (stale) {
          e.preventDefault();
          return;
        }
        void form.handleSubmit((values) =>
          onSave(contactInput(values), originalRevision),
        )(e);
      }}
      className="flex flex-col gap-2"
    >
      <FieldGroup>
        <Field
          data-invalid={Boolean(form.formState.errors.contactName)}
          data-disabled={busy}
        >
          <FieldLabel htmlFor={`${id}-name`}>
            Operational contact name
          </FieldLabel>
          <Input
            id={`${id}-name`}
            {...form.register('contactName')}
            disabled={busy}
            autoComplete="off"
            aria-invalid={Boolean(form.formState.errors.contactName)}
            aria-describedby={
              form.formState.errors.contactName ? `${id}-name-error` : undefined
            }
          />
          {form.formState.errors.contactName && (
            <FieldError id={`${id}-name-error`}>
              {form.formState.errors.contactName.message}
            </FieldError>
          )}
        </Field>
        <Field
          data-invalid={Boolean(form.formState.errors.contactPhone)}
          data-disabled={busy}
        >
          <FieldLabel htmlFor={`${id}-phone`}>
            Operational contact phone (optional)
          </FieldLabel>
          <Input
            id={`${id}-phone`}
            {...form.register('contactPhone')}
            disabled={busy}
            inputMode="tel"
            autoComplete="off"
            aria-invalid={Boolean(form.formState.errors.contactPhone)}
            aria-describedby={`${id}-phone-help${form.formState.errors.contactPhone ? ` ${id}-phone-error` : ''}`}
          />
          <FieldDescription id={`${id}-phone-help`}>
            {matched
              ? 'Account phone suggestion / match; API determines capture provenance.'
              : phone
                ? 'Alternate contact; no account phone or login identity is changed.'
                : 'No callable phone will be recorded.'}
          </FieldDescription>
          {form.formState.errors.contactPhone && (
            <FieldError id={`${id}-phone-error`}>
              {form.formState.errors.contactPhone.message}
            </FieldError>
          )}
        </Field>
      </FieldGroup>
      {stale && (
        <p role="alert">
          Contact changed while editing. Reload explicitly before replacing the
          saved contact; this draft was not silently rebased.
        </p>
      )}
      <Button type="submit" disabled={busy || stale}>
        {label}
      </Button>
    </form>
  );
}
export function DeliveryContactSelector({
  value,
  onChange,
}: {
  value?: ContactInput;
  onChange: (value?: ContactInput) => void;
}) {
  const scope = useContactScope();
  if (!scope.viewer || !scope.businessId)
    return <p>Select the Buyer business before confirming a receiver.</p>;
  return (
    <ScopedReceiver
      key={`${scope.viewer}:${scope.businessId}`}
      {...scope}
      value={value}
      onChange={onChange}
    />
  );
}
function ScopedReceiver({
  viewer,
  businessId,
  user,
  value,
  onChange,
}: {
  viewer: string;
  businessId: string;
  user: ReturnType<typeof useContactScope>['user'];
  value?: ContactInput;
  onChange: (value?: ContactInput) => void;
}) {
  const query = useQuery({
    queryKey: ['vendor', 'business-contact', viewer, businessId, 'DELIVERY'],
    queryFn: () => contactService.readDefault(businessId, 'DELIVERY'),
    retry: false,
  });
  const [generation, setGeneration] = useState(0);
  return (
    <section
      aria-label="Delivery receiver confirmation"
      className="flex flex-col gap-2 rounded border p-3"
    >
      <h3 className="font-semibold">
        Confirm this booking’s delivery receiver
      </h3>
      <p>
        A receiver or warehouse override is private shipment data. Confirmation
        copies the exact values into this booking; it does not update login
        identity or an already-booked order. The saved geographic gate alone
        does not designate a contact.
      </p>
      {query.isPending ? (
        <p role="status">Loading business delivery default…</p>
      ) : (
        <>
          {query.isError && (
            <p role="alert">
              Saved contact could not be loaded. Retry or explicitly enter an
              alternate receiver; no default is invented.
            </p>
          )}
          <Button
            type="button"
            variant="outline"
            onClick={async () => {
              onChange(undefined);
              const result = await query.refetch();
              if (!result.error) setGeneration((g) => g + 1);
            }}
          >
            Reload saved receiver and discard this draft
          </Button>
          <ReceiverFields
            key={generation}
            initial={{
              contactName:
                query.data?.contact_name ?? user?.contactPerson ?? '',
              contactPhone: query.data
                ? (query.data.phone_e164 ?? '')
                : (user?.phone ?? ''),
            }}
            accountPhone={user?.phone ?? ''}
            confirmed={Boolean(value)}
            onChange={onChange}
          />
        </>
      )}
      {value && (
        <p role="status">
          Confirmed for this booking: {value.contactName} ·{' '}
          {value.contactPhone ?? 'No callable phone'} · Unverified operational
          declaration; server records actual provenance.
        </p>
      )}
    </section>
  );
}
function ReceiverFields({
  initial,
  accountPhone,
  confirmed,
  onChange,
}: {
  initial: z.infer<typeof contactFields>;
  accountPhone: string;
  confirmed: boolean;
  onChange: (value?: ContactInput) => void;
}) {
  const id = useId(),
    form = useForm<z.infer<typeof contactFields>>({
      resolver: zodResolver(contactFields),
      defaultValues: initial,
    });
  const name = form.register('contactName'),
    phone = form.register('contactPhone');
  return (
    <FieldSet>
      <FieldLegend className="sr-only">Delivery receiver details</FieldLegend>
      <FieldGroup>
        <Field data-invalid={Boolean(form.formState.errors.contactName)}>
          <FieldLabel htmlFor={`${id}-receiver`}>Receiver name</FieldLabel>
          <Input
            id={`${id}-receiver`}
            {...name}
            onChange={(e) => {
              void name.onChange(e);
              onChange(undefined);
            }}
            autoComplete="off"
            aria-invalid={Boolean(form.formState.errors.contactName)}
            aria-describedby={
              form.formState.errors.contactName
                ? `${id}-receiver-error`
                : undefined
            }
          />
          {form.formState.errors.contactName && (
            <FieldError id={`${id}-receiver-error`}>
              {form.formState.errors.contactName.message}
            </FieldError>
          )}
        </Field>
        <Field data-invalid={Boolean(form.formState.errors.contactPhone)}>
          <FieldLabel htmlFor={`${id}-phone`}>
            Receiver phone (optional)
          </FieldLabel>
          <Input
            id={`${id}-phone`}
            {...phone}
            onChange={(e) => {
              void phone.onChange(e);
              onChange(undefined);
            }}
            inputMode="tel"
            autoComplete="off"
            aria-invalid={Boolean(form.formState.errors.contactPhone)}
            aria-describedby={`${id}-phone-help${form.formState.errors.contactPhone ? ` ${id}-phone-error` : ''}`}
          />
          <FieldDescription id={`${id}-phone-help`}>
            Registered phone suggestion: {accountPhone || 'No account phone'}.
            An alternate receiver remains unverified. Blank phone explicitly
            records missing callable contact.
          </FieldDescription>
          {form.formState.errors.contactPhone && (
            <FieldError id={`${id}-phone-error`}>
              {form.formState.errors.contactPhone.message}
            </FieldError>
          )}
        </Field>
      </FieldGroup>
      <Button
        type="button"
        disabled={confirmed}
        onClick={() => {
          void form.handleSubmit((values) => onChange(contactInput(values)))();
        }}
      >
        Confirm receiver for this booking
      </Button>
    </FieldSet>
  );
}
export function BookingContactEditor({
  consignmentId,
  kind,
  value,
  version,
  readValid,
  owner,
  onSaved,
}: {
  consignmentId: string;
  kind: ContactKind;
  value?: ContactSnapshot;
  version?: number;
  readValid: boolean;
  owner: boolean;
  onSaved: () => Promise<void>;
}) {
  const { user, viewer, businessId } = useContactScope();
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [notice, setNotice] = useState(''),
    [editing, setEditing] = useState(false),
    [uncertain, setUncertain] = useState(false);
  const [draftVersion, setDraftVersion] = useState<number>();
  const lock = useRef(false),
    life = useRef({ active: true });
  useEffect(() => {
    const active = life.current;
    active.active = true;
    return () => {
      active.active = false;
    };
  }, []);
  if (!viewer || !businessId) return null;
  return (
    <section className="flex flex-col gap-2">
      <ContactDetails
        title={
          kind === 'PICKUP'
            ? 'Booked Seller pickup contact'
            : 'Booked Buyer delivery contact'
        }
        value={value}
      />
      {owner && (
        <Button
          type="button"
          variant="outline"
          disabled={busy || !readValid || !version || uncertain}
          onClick={() => {
            setDraftVersion(version);
            setEditing((v) => !v);
          }}
        >
          Edit booked {kind.toLowerCase()} contact
        </Button>
      )}
      {editing && owner && (
        <ContactForm
          key={`${viewer}:${businessId}:${consignmentId}:${kind}`}
          revision={String(version)}
          initial={{
            contactName: value?.contactName ?? user?.contactPerson ?? '',
            contactPhone: value?.contactPhone ?? user?.phone ?? '',
          }}
          accountPhone={user?.phone ?? ''}
          busy={busy || !readValid || uncertain}
          label={`Update booked ${kind.toLowerCase()} contact`}
          onSave={async (input) => {
            if (
              lock.current ||
              uncertain ||
              !draftVersion ||
              draftVersion !== version ||
              !readValid
            )
              return;
            lock.current = true;
            setBusy(true);
            setError('');
            setNotice('');
            let accepted = false;
            try {
              await contactService.updateBooking(
                consignmentId,
                kind,
                input,
                draftVersion,
              );
              accepted = true;
              if (!life.current.active) return;
              await onSaved();
              if (!life.current.active) return;
              setEditing(false);
              setNotice(
                'Booked contact updated and refreshed. Default/profile contacts are unchanged.',
              );
            } catch (reason) {
              if (life.current.active) {
                setUncertain(
                  accepted ||
                    !(
                      reason instanceof ApiError &&
                      reason.status < 500 &&
                      reason.status !== 408 &&
                      !requiresMutationReconciliation(reason)
                    ),
                );
                setError(
                  accepted
                    ? 'Contact was saved but current readback is unavailable. Refresh before another edit.'
                    : reason instanceof Error
                      ? reason.message
                      : 'Contact update could not be confirmed.',
                );
              }
            } finally {
              lock.current = false;
              if (life.current.active) setBusy(false);
            }
          }}
        />
      )}{' '}
      {!owner && (
        <p>
          Only the owning business owner may correct this active shipment
          contact.
        </p>
      )}
      {error && <p role="alert">{error}</p>}
      {uncertain && (
        <Button
          type="button"
          variant="outline"
          disabled={busy}
          onClick={async () => {
            if (lock.current) return;
            lock.current = true;
            setBusy(true);
            try {
              await onSaved();
              if (life.current.active) {
                setUncertain(false);
                setError('');
                setNotice(
                  'Shipment reloaded. Review the current version before retrying; a changed draft still requires explicit close and reopen.',
                );
              }
            } catch {
              if (life.current.active)
                setError(
                  'Current shipment contact is unavailable. Refresh before another write.',
                );
            } finally {
              lock.current = false;
              if (life.current.active) setBusy(false);
            }
          }}
        >
          Refresh shipment contacts before retrying
        </Button>
      )}
      {notice && <p role="status">{notice}</p>}
    </section>
  );
}
