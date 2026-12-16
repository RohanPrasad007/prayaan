'use client';
import { useEffect, useRef, useState, type FormEvent } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import type { ProductListing } from '@/types/product';
import { useAuth } from '@/features/auth/auth-context';
import { useWorkspace } from '@/features/workspace/workspace-context';
import { catalogueApiService } from '@/services/api/catalogue-api.service';
import { vtFetch } from '@/lib/api-client';
import { declaredPack } from '@/lib/sale-units';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Field, FieldError, FieldLabel } from '@/i18n/field';
import { useListingEditorState } from '@/features/listings/components/listing-editor-state';
import {
  useWorkflowError,
  useWorkflowMessages,
  useWorkflowPresentation,
} from '@/i18n/workflow-messages';

const schema = z.object({
  pack: z
    .string()
    .trim()
    .refine((value) => {
      try {
        declaredPack(value);
        return true;
      } catch {
        return false;
      }
    }, 'Enter a positive decimal with at most four places, or clear it to record unknown.'),
});
export function SalePackEditor({
  product,
  onSaved,
}: {
  product: ProductListing;
  onSaved: () => void;
}) {
  const vt = useWorkflowMessages();

  const { user, status } = useAuth(),
    { activeBusinessId } = useWorkspace();
  const viewer = status === 'authenticated' ? (user?.id ?? '') : '';
  if (!viewer || activeBusinessId !== product.sellerId)
    return <p>{vt('m6fd89220ac4e')}</p>;
  return (
    <ScopedEditor
      key={`${viewer}:${activeBusinessId}:${product.id}`}
      product={product}
      viewer={viewer}
      businessId={activeBusinessId}
      onSaved={onSaved}
    />
  );
}
function ScopedEditor({
  product,
  viewer,
  businessId,
  onSaved,
}: {
  product: ProductListing;
  viewer: string;
  businessId: string;
  onSaved: () => void;
}) {
  const workflowError = useWorkflowError();
  const workflowText = useWorkflowPresentation();

  const vt = useWorkflowMessages();

  const running = useRef(false),
    lifetime = useRef({ active: true });
  useEffect(() => {
    const current = lifetime.current;
    current.active = true;
    return () => {
      current.active = false;
    };
  }, []);
  const [generation, setGeneration] = useState(0),
    [error, setError] = useState(''),
    [notice, setNotice] = useState(''),
    [busy, setBusy] = useState(false);
  const query = useQuery({
    queryKey: ['sale-pack-edit', viewer, businessId, product.id],
    queryFn: async () => {
      const value = await catalogueApiService.getProductById(product.id);
      if (
        value.sellerId !== businessId ||
        !Number.isInteger(value.version) ||
        !value.version
      )
        throw Error(
          'Current listing version is unavailable for the selected business.',
        );
      return value;
    },
    retry: false,
  });
  const save = async (pack: string, version: number) => {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setError('');
    setNotice('');
    let confirmed = false;
    try {
      const value = declaredPack(pack);
      const result = await vtFetch<{ id: string; version: number }>(
        `/api/v1/lots/${product.id}/pack-size`,
        {
          method: 'PUT',
          body: JSON.stringify({
            unitsPerPack: value === null ? null : Number(value),
            expectedVersion: version,
          }),
        },
      );
      if (!lifetime.current.active) return;
      if (
        result.data.id !== product.id ||
        !Number.isInteger(result.data.version) ||
        result.data.version <= version
      )
        throw Error(
          'Pack update outcome could not be confirmed. Refresh before another write.',
        );
      confirmed = true;
      const refreshed = await query.refetch();
      if (!lifetime.current.active) return;
      if (refreshed.error) throw refreshed.error;
      setGeneration((g) => g + 1);
      setNotice(
        'Sale-pack declaration updated. Historical purchase snapshots are unchanged.',
      );
      onSaved();
    } catch (e) {
      if (lifetime.current.active) {
        setError(
          confirmed
            ? 'The declaration was saved, but current readback is unavailable. Refresh before another edit.'
            : e instanceof Error
              ? e.message
              : 'Pack declaration could not be confirmed.',
        );
        if (!confirmed) await query.refetch();
      }
    } finally {
      running.current = false;
      if (lifetime.current.active) setBusy(false);
    }
  };
  return (
    <section
      aria-label={vt('m4f7c5b0f5d67')}
      className="mt-4 flex flex-col gap-3 rounded border p-3"
    >
      <h3 className="font-semibold">{vt('m454b1832d3ff')}</h3>
      <p>{vt('m7b6fa060a16c')}</p>
      <Button
        type="button"
        variant="outline"
        disabled={busy || query.isFetching}
        onClick={async () => {
          const next = await query.refetch();
          if (next.data && !next.error) {
            setGeneration((g) => g + 1);
            setError('');
          }
        }}
      >
        {vt('meb451b32b303')}
      </Button>
      {query.isPending ? (
        <p role="status">{vt('m5e9956eae600')}</p>
      ) : query.isError ? (
        <p role="alert">{workflowError(query.error.message)}</p>
      ) : query.data ? (
        <PackForm
          key={generation}
          product={query.data}
          busy={busy || query.isFetching}
          save={save}
        />
      ) : null}
      {error && <p role="alert">{workflowError(error)}</p>}
      {notice && <p role="status">{workflowText(notice)}</p>}
    </section>
  );
}
function PackForm({
  product,
  busy,
  save,
}: {
  product: ProductListing;
  busy: boolean;
  save: (value: string, version: number) => Promise<void>;
}) {
  const vt = useWorkflowMessages();

  const [initial] = useState(() => ({
    version: product.version!,
    unit: product.unit,
  }));
  const form = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: { pack: product.unitsPerPack ?? '' },
  });
  useListingEditorState('Commercial pack', form.formState.isDirty, busy);
  const stale =
    product.version !== initial.version || product.unit !== initial.unit;
  return (
    <form
      aria-label={vt('m1662d390d22b')}
      className="flex flex-col gap-3"
      onSubmit={(e: FormEvent<HTMLFormElement>) => {
        if (stale) {
          e.preventDefault();
          return;
        }
        void form.handleSubmit((v) => save(v.pack, initial.version))(e);
      }}
    >
      {stale && <p role="alert">{vt('mfb9f12bb1ba1')}</p>}
      <Field>
        <FieldLabel htmlFor={`sale-pack-${product.id}`}>
          {vt('m9501618d7112')}
          {initial.unit})
        </FieldLabel>
        <Input
          id={`sale-pack-${product.id}`}
          {...form.register('pack')}
          inputMode="decimal"
          disabled={busy || stale}
        />
        <FieldError errors={[form.formState.errors.pack]} />
      </Field>
      <Button type="submit" disabled={busy || stale}>
        {vt('me5df7b8fb38d')}
      </Button>
    </form>
  );
}
