'use client';
import { BRAND_CONFIG } from '@/config/brand';
import { useEffect, useId, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useContactScope } from '@/features/contacts/contacts';
import {
  bankService,
  beneficiaryFields,
  type Beneficiary,
  type BeneficiaryFields,
} from './service';
import {
  useWorkflowError,
  useWorkflowMessages,
} from '@/i18n/workflow-messages';

export function BankBeneficiary() {
  const vt = useWorkflowMessages();

  const s = useContactScope();
  if (!s.viewer || !s.businessId) return null;
  if (!s.owner) return <p>{vt('m97a4f850d719')}</p>;
  return (
    <ScopedBeneficiary
      key={`${s.viewer}:${s.businessId}`}
      viewer={s.viewer}
      businessId={s.businessId}
    />
  );
}
function ScopedBeneficiary({
  viewer,
  businessId,
}: {
  viewer: string;
  businessId: string;
}) {
  const workflowError = useWorkflowError();

  const vt = useWorkflowMessages();

  const query = useQuery({
    queryKey: ['vendor', 'bank-beneficiary', viewer, businessId],
    queryFn: () => bankService.beneficiary(businessId),
    retry: false,
    gcTime: 0,
  });
  const [generation, setGeneration] = useState(0);
  return (
    <section
      aria-label={vt('m3634b7b7f4df')}
      className="flex flex-col gap-3 rounded border p-4"
    >
      <h2 className="font-semibold">{vt('m3634b7b7f4df')}</h2>
      <p>
        {vt('m93d3a81a3b78')} {BRAND_CONFIG.name} {vt('mbcea9080d422')}
      </p>
      <Button
        variant="outline"
        disabled={query.isFetching}
        onClick={async () => {
          const result = await query.refetch();
          if (!result.error) setGeneration((v) => v + 1);
        }}
      >
        {vt('mea7cd3cb4418')}
      </Button>
      {query.isPending ? (
        <p role="status">{vt('m18560db49e76')}</p>
      ) : query.isError ? (
        <p role="alert">{workflowError(query.error.message)}</p>
      ) : (
        <BeneficiaryForm
          key={generation}
          businessId={businessId}
          current={query.data ?? null}
          disabled={query.isFetching}
          reload={async () => {
            const result = await query.refetch();
            if (result.error) throw result.error;
          }}
        />
      )}
    </section>
  );
}
function BeneficiaryForm({
  businessId,
  current,
  disabled,
  reload,
}: {
  businessId: string;
  current: Beneficiary | null;
  disabled: boolean;
  reload: () => Promise<void>;
}) {
  const workflowError = useWorkflowError();

  const vt = useWorkflowMessages();

  const [version] = useState(current?.version ?? 0),
    [open, setOpen] = useState(false),
    [confirmed, setConfirmed] = useState(false),
    [error, setError] = useState(''),
    [success, setSuccess] = useState(false),
    [uncertain, setUncertain] = useState(false);
  const id = useId(),
    lifetime = useRef({ active: true, busy: false });
  useEffect(() => {
    const value = lifetime.current;
    value.active = true;
    return () => {
      value.active = false;
    };
  }, []);
  const form = useForm<BeneficiaryFields>({
    resolver: zodResolver(beneficiaryFields),
    defaultValues: {
      accountHolder: current?.accountHolder ?? '',
      accountNumber: '',
      ifsc: current?.ifsc ?? '',
    },
  });
  const stale = version !== (current?.version ?? 0);
  return (
    <>
      <p>
        {current
          ? vt('mb51a70226998', {
              v0: current.version,
              v1: current.accountHolder,
              v2: current.ifsc,
              v3: current.accountNumber.slice(-4),
              v4: current.updatedAt,
            })
          : vt('m4d66d147338f')}
      </p>
      {!open ? (
        <Button variant="outline" onClick={() => setOpen(true)}>
          {current ? vt('m5a9ee6f95b4d') : vt('m34ee1e48b040')}
        </Button>
      ) : (
        <form
          aria-label={vt('mb54289dfeca4')}
          onChange={(event) => {
            if (!(
              event.target instanceof HTMLInputElement &&
              event.target.type === 'checkbox'
            ))
              setConfirmed(false);
          }}
          className="flex flex-col gap-2"
          onSubmit={(event) =>
            void form.handleSubmit(async (fields) => {
              const life = lifetime.current;
              if (life.busy || !confirmed || stale || disabled || uncertain)
                return;
              life.busy = true;
              setError('');
              setSuccess(false);
              try {
                await bankService.saveBeneficiary(
                  businessId,
                  fields,
                  version,
                  () => life.active,
                );
                if (!life.active) return;
                await reload();
                if (!life.active) return;
                form.reset({
                  accountHolder: fields.accountHolder,
                  accountNumber: '',
                  ifsc: fields.ifsc,
                });
                setOpen(false);
                setSuccess(true);
              } catch (e) {
                if (life.active) {
                  setError((e as Error).message);
                  setUncertain(true);
                }
              } finally {
                life.busy = false;
              }
            })(event)
          }
        >
          {(['accountHolder', 'accountNumber', 'ifsc'] as const).map(
            (name, i) => (
              <div key={name}>
                <label htmlFor={`${id}-${name}`}>
                  {
                    [
                      'Legal bank account holder',
                      'Bank account number',
                      'IFSC',
                    ][i]
                  }
                </label>
                <Input
                  id={`${id}-${name}`}
                  type={name === 'accountNumber' ? 'password' : 'text'}
                  autoComplete="off"
                  {...form.register(name)}
                  disabled={
                    disabled ||
                    uncertain ||
                    stale ||
                    form.formState.isSubmitting
                  }
                />
                {form.formState.errors[name] && (
                  <p role="alert">{form.formState.errors[name]?.message}</p>
                )}
              </div>
            ),
          )}
          <label className="flex gap-2">
            <input
              type="checkbox"
              checked={confirmed}
              onChange={(e) => setConfirmed(e.target.checked)}
              disabled={
                disabled || uncertain || stale || form.formState.isSubmitting
              }
            />
            {vt('m4890c486b443')}
          </label>
          <Button
            type="submit"
            disabled={
              !confirmed ||
              disabled ||
              uncertain ||
              stale ||
              form.formState.isSubmitting
            }
          >
            {vt('m45b233ba99d7')}
          </Button>
        </form>
      )}
      {stale && open && <p role="alert">{vt('m32db45abd89b')}</p>}
      {error && (
        <p role="alert">
          {workflowError(error)} {vt('mdae7d47debc1')}
        </p>
      )}
      {success && <p role="status">{vt('m70253fb819dc')}</p>}
    </>
  );
}
