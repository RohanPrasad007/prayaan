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
import { Field, FieldError, FieldLabel } from '@vt/ui/components/field';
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
  const { user, status } = useAuth(),
    { activeBusinessId } = useWorkspace();
  const viewer = status === 'authenticated' ? (user?.id ?? '') : '';
  if (!viewer || activeBusinessId !== product.sellerId)
    return (
      <p>
        Select the listing’s Seller business to edit its sale-pack declaration.
      </p>
    );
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
      aria-label="Sale pack declaration"
      className="mt-4 flex flex-col gap-3 rounded border p-3"
    >
      <h3 className="font-semibold">Sale units per declared pack</h3>
      <p>
        This nullable sales declaration is independent of measured packing
        profiles. Clearing it records unknown, never one pack or a guessed
        weight.
      </p>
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
        Reload pack declaration and discard unsaved edits
      </Button>
      {query.isPending ? (
        <p role="status">Loading current declaration…</p>
      ) : query.isError ? (
        <p role="alert">{query.error.message}</p>
      ) : query.data ? (
        <PackForm
          key={generation}
          product={query.data}
          busy={busy || query.isFetching}
          save={save}
        />
      ) : null}
      {error && <p role="alert">{error}</p>}
      {notice && <p role="status">{notice}</p>}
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
  const [initial] = useState(() => ({
    version: product.version!,
    unit: product.unit,
  }));
  const form = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: { pack: product.unitsPerPack ?? '' },
  });
  const stale =
    product.version !== initial.version || product.unit !== initial.unit;
  return (
    <form
      aria-label="Edit sale pack declaration"
      className="flex flex-col gap-3"
      onSubmit={(e: FormEvent<HTMLFormElement>) => {
        if (stale) {
          e.preventDefault();
          return;
        }
        void form.handleSubmit((v) => save(v.pack, initial.version))(e);
      }}
    >
      {stale && (
        <p role="alert">
          Listing changed while editing. Reload explicitly before saving; the
          original version has not been silently replaced.
        </p>
      )}
      <Field>
        <FieldLabel htmlFor={`sale-pack-${product.id}`}>
          Sale units per pack ({initial.unit})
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
        Save sale-pack declaration
      </Button>
    </form>
  );
}
