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
export function BankBeneficiary() {
  const s = useContactScope();
  if (!s.viewer || !s.businessId) return null;
  if (!s.owner)
    return (
      <p>
        Only this business owner can manage private bank beneficiary details.
      </p>
    );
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
  const query = useQuery({
    queryKey: ['vendor', 'bank-beneficiary', viewer, businessId],
    queryFn: () => bankService.beneficiary(businessId),
    retry: false,
    gcTime: 0,
  });
  const [generation, setGeneration] = useState(0);
  return (
    <section
      aria-label="Private bank beneficiary"
      className="flex flex-col gap-3 rounded border p-4"
    >
      <h2 className="font-semibold">Private bank beneficiary</h2>
      <p>
        For direct bank payment records only. {BRAND_CONFIG.name} does not move
        money or verify this bank account. A bank change voids unclaimed
        instructions; unresolved claims/disputes must be reconciled first.
      </p>
      <Button
        variant="outline"
        disabled={query.isFetching}
        onClick={async () => {
          const result = await query.refetch();
          if (!result.error) setGeneration((v) => v + 1);
        }}
      >
        Refresh bank beneficiary
      </Button>
      {query.isPending ? (
        <p role="status">Loading owner-only beneficiary…</p>
      ) : query.isError ? (
        <p role="alert">{query.error.message}</p>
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
          ? `Version ${current.version}: ${current.accountHolder} · IFSC ${current.ifsc} · account ending ${current.accountNumber.slice(-4)}. Updated ${current.updatedAt}.`
          : 'No beneficiary configured.'}
      </p>
      {!open ? (
        <Button variant="outline" onClick={() => setOpen(true)}>
          {current ? 'Replace bank beneficiary' : 'Configure bank beneficiary'}
        </Button>
      ) : (
        <form
          aria-label="Save business bank beneficiary"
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
            I am authorized to record these beneficiary details and understand
            unclaimed instructions will be voided.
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
            Save and read back bank beneficiary
          </Button>
        </form>
      )}
      {stale && open && (
        <p role="alert">
          Bank details changed. Refresh explicitly before replacing them.
        </p>
      )}
      {error && (
        <p role="alert">
          {error} Refresh and inspect the beneficiary before another write; the
          draft is retained until refresh.
        </p>
      )}
      {success && (
        <p role="status">
          Beneficiary version confirmed by private API readback. This is not
          bank verification.
        </p>
      )}
    </>
  );
}
