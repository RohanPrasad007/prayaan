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
} from '@/i18n/field';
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
import {
  useWorkflowError,
  useWorkflowMessages,
  useWorkflowPresentation,
} from '@/i18n/workflow-messages';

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
  const vt = useWorkflowMessages();

  return (
    <section
      aria-label={title}
      className="flex flex-col gap-1 rounded border p-3 text-sm"
    >
      <h3 className="font-semibold">{title}</h3>
      <p>
        {vt('m2683cad48a14')} {value?.contactName ?? vt('m5265f3ca2fe8')}
      </p>
      <p>
        {vt('m3305eb58093d')} {value?.contactPhone ?? vt('ma7a774f4498f')}
      </p>
      <p>
        {vt('m44dd5f163cba')} {value?.contactRole ?? vt('mca1844969742')}{' '}
        {vt('m8a02cbb790af')} {value?.contactSource ?? vt('m8af1d328d75e')}
      </p>
      <p>
        {value?.contactPhoneVerification === 'ACCOUNT_MATCH'
          ? vt('m130657e16ae9')
          : value?.contactPhoneVerification === 'UNVERIFIED'
            ? vt('m77a011037a9d')
            : vt('mc61b43f7c7d8')}
      </p>
      <p>
        {vt('mc419034ca8a9')} {value?.contactCapturedAt ?? vt('mb37c7879f6c3')}
        {vt('m0e589ff04b41')}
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
  const workflowError = useWorkflowError();
  const workflowText = useWorkflowPresentation();

  const vt = useWorkflowMessages();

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
      aria-label={vt('m60d49f0eee98', { v0: kind.toLowerCase() })}
      className="flex flex-col gap-3 rounded border p-4"
    >
      <h2 className="font-semibold">
        {vt('m76f68a75f01e')}{' '}
        {kind === 'PICKUP' ? vt('mb881b89c989a') : vt('m7248d9d437cd')}{' '}
        {vt('m093e7d5fdbaa')}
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
        {vt('mbdc090ec61e3')} {kind.toLowerCase()} {vt('m4c5b6cb49ded')}
      </Button>
      {query.isPending ? (
        <p role="status">{vt('m58bc512bb875')}</p>
      ) : query.isError ? (
        <Alert variant="destructive">
          <AlertDescription>
            {vt('m32f67c8405be')} {kind.toLowerCase()} {vt('m1ff71202f99d')}{' '}
            {workflowError(query.error.message)} {vt('md9ccbc8899f0')}
          </AlertDescription>
        </Alert>
      ) : (
        <>
          {query.data ? (
            <dl className="grid min-w-0 gap-2 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-muted-foreground">{vt('mdcd1d5223f73')}</dt>
                <dd className="break-words">{query.data.contact_name}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">{vt('m35e33489b6ac')}</dt>
                <dd className="break-all">
                  {query.data.phone_e164 ?? vt('ma7a774f4498f')}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">{vt('m14736a2eb9f4')}</dt>
                <dd>
                  {kind === 'PICKUP'
                    ? vt('m8cff0596a07c')
                    : vt('m12c77113ab4c')}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">{vt('m42ec18c19a80')}</dt>
                <dd>
                  {query.data.phone_verification === 'ACCOUNT_MATCH'
                    ? vt('m1efeb75dd578')
                    : query.data.phone_verification === 'UNVERIFIED'
                      ? vt('m65a7d6e76730')
                      : vt('m1bb38a6bd1a3')}
                </dd>
              </div>
            </dl>
          ) : (
            <p>
              {vt('m1ea442a134b2')} {kind.toLowerCase()} {vt('mef4dd3fae730')}{' '}
              {owner ? vt('mb31abb79380b') : vt('mfd44ab352543')}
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
              {editing
                ? vt('m7d9eb7acb13e')
                : query.data
                  ? vt('m464c4ffd019e')
                  : vt('m4da10f1fbb17')}{' '}
              {kind.toLowerCase()} {vt('m093e7d5fdbaa')}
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
              label={vt('mab468be78b61', { v0: kind.toLowerCase() })}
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
            <p>{vt('mfbfa48d3e4f6')}</p>
          ) : null}
        </>
      )}
      {error && (
        <Alert variant="destructive">
          <AlertDescription>{workflowError(error)}</AlertDescription>
        </Alert>
      )}
      {notice && <p role="status">{workflowText(notice)}</p>}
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
  const vt = useWorkflowMessages();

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
          <FieldLabel htmlFor={`${id}-name`}>{vt('m501fdcc13fbb')}</FieldLabel>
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
          <FieldLabel htmlFor={`${id}-phone`}>{vt('mf73222b854ea')}</FieldLabel>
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
              ? vt('mb05306feb854')
              : phone
                ? vt('m80ee10dc1bed')
                : vt('m9fe3bcc09ecf')}
          </FieldDescription>
          {form.formState.errors.contactPhone && (
            <FieldError id={`${id}-phone-error`}>
              {form.formState.errors.contactPhone.message}
            </FieldError>
          )}
        </Field>
      </FieldGroup>
      {stale && <p role="alert">{vt('m082fd22bd351')}</p>}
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
  const vt = useWorkflowMessages();

  const scope = useContactScope();
  if (!scope.viewer || !scope.businessId) return <p>{vt('m7c423d3e8675')}</p>;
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
  const vt = useWorkflowMessages();

  const query = useQuery({
    queryKey: ['vendor', 'business-contact', viewer, businessId, 'DELIVERY'],
    queryFn: () => contactService.readDefault(businessId, 'DELIVERY'),
    retry: false,
  });
  const [generation, setGeneration] = useState(0);
  return (
    <section
      aria-label={vt('m3cc20cda629e')}
      className="flex flex-col gap-2 rounded border p-3"
    >
      <h3 className="font-semibold">{vt('m6b70a399acfc')}</h3>
      <p>{vt('mab6e0b47eec7')}</p>
      {query.isPending ? (
        <p role="status">{vt('m6050a976b53f')}</p>
      ) : (
        <>
          {query.isError && <p role="alert">{vt('mb7b3d138d2b4')}</p>}
          <Button
            type="button"
            variant="outline"
            onClick={async () => {
              onChange(undefined);
              const result = await query.refetch();
              if (!result.error) setGeneration((g) => g + 1);
            }}
          >
            {vt('m2eee0b9c1a8f')}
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
          {vt('m885530751852')} {value.contactName} ·{' '}
          {value.contactPhone ?? vt('m55e42b960375')} {vt('m98ec0de79c94')}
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
  const vt = useWorkflowMessages();

  const id = useId(),
    form = useForm<z.infer<typeof contactFields>>({
      resolver: zodResolver(contactFields),
      defaultValues: initial,
    });
  const name = form.register('contactName'),
    phone = form.register('contactPhone');
  return (
    <FieldSet>
      <FieldLegend className="sr-only">{vt('m0a5e981b5ee9')}</FieldLegend>
      <FieldGroup>
        <Field data-invalid={Boolean(form.formState.errors.contactName)}>
          <FieldLabel htmlFor={`${id}-receiver`}>
            {vt('m69083b7fe01a')}
          </FieldLabel>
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
          <FieldLabel htmlFor={`${id}-phone`}>{vt('m2b8b8da07fdf')}</FieldLabel>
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
            {vt('mb9195448fc3a')} {accountPhone || vt('m27b448af4342')}
            {vt('mc29cdf9a5b9f')}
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
        {vt('m643733dd4b99')}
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
  const workflowError = useWorkflowError();
  const workflowText = useWorkflowPresentation();

  const vt = useWorkflowMessages();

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
        title={kind === 'PICKUP' ? vt('m4eac962488b2') : vt('m70ea156765db')}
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
          {vt('mc00aada13fd0')} {kind.toLowerCase()} {vt('m093e7d5fdbaa')}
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
          label={vt('m0b5b0a5fffe4', { v0: kind.toLowerCase() })}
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
      {!owner && <p>{vt('m50f285a53bdb')}</p>}
      {error && <p role="alert">{workflowError(error)}</p>}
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
          {vt('ma4c22bbb11aa')}
        </Button>
      )}
      {notice && <p role="status">{workflowText(notice)}</p>}
    </section>
  );
}
