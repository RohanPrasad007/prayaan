'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import type { ProductListing } from '@/types/product';
import { listingApiService } from '@/services/api/listing-api.service';
import { useWorkspace } from '@/features/workspace/workspace-context';
import { Field, FieldError, FieldLabel } from '@/i18n/field';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useListingEditorState } from './listing-editor-state';
const stockSchema = z.object({
  availableQuantity: z
    .number()
    .nonnegative('Stock cannot be negative.')
    .multipleOf(0.0001, 'Use at most four decimal places.'),
});
type StockValues = z.infer<typeof stockSchema>;
export function StockEditor({
  product,
  onListingUpdated,
}: {
  product: ProductListing;
  onListingUpdated: () => void;
}) {
  const workflowError = useWorkflowError();

  const vt = useWorkflowMessages();

  const { activeBusinessId } = useWorkspace();
  const [saving, setSaving] = useState(false),
    [message, setMessage] = useState(''),
    [error, setError] = useState('');
  const [needsRefresh, setNeedsRefresh] = useState(false);
  const baseline = useRef(product.availableQuantity),
    lock = useRef(false),
    alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  const form = useForm<StockValues>({
    resolver: zodResolver(stockSchema),
    defaultValues: { availableQuantity: product.availableQuantity },
  });
  useListingEditorState('Stock', form.formState.isDirty, saving);
  const save = async ({ availableQuantity }: StockValues) => {
    if (lock.current || needsRefresh) return;
    if (availableQuantity === baseline.current) {
      form.setError('availableQuantity', {
        message: 'Enter a changed stock quantity.',
      });
      return;
    }
    if (activeBusinessId !== product.sellerId) {
      setError('Select this listing’s Seller business before saving.');
      return;
    }
    lock.current = true;
    setSaving(true);
    setMessage('');
    setError('');
    try {
      const saved = await listingApiService.updateAvailableQuantity(
        product.id,
        availableQuantity,
        activeBusinessId,
      );
      if (!alive.current) return;
      if (
        saved.id !== product.id ||
        saved.sellerId !== activeBusinessId ||
        saved.availableQuantity !== availableQuantity
      )
        throw Error(
          'Stock outcome could not be confirmed. Refresh the listing before retrying.',
        );
      baseline.current = saved.availableQuantity;
      form.reset({ availableQuantity: saved.availableQuantity });
      setMessage(`Stock saved: ${saved.availableQuantity} ${product.unit}.`);
      onListingUpdated();
    } catch (reason) {
      if (
        !(reason as { status?: number })?.status ||
        ((reason as { status?: number }).status ?? 0) >= 500
      )
        setNeedsRefresh(true);
      if (alive.current)
        setError(
          reason instanceof Error
            ? reason.message
            : 'Stock could not be confirmed.',
        );
    } finally {
      lock.current = false;
      if (alive.current) setSaving(false);
    }
  };
  return (
    <section className="space-y-4" aria-label={vt('m0e33a76c0e9e')}>
      <p className="text-sm text-muted-foreground">{vt('ma9296e3eeb47')}</p>
      <form
        onSubmit={(event) => void form.handleSubmit(save)(event)}
        noValidate
        className="space-y-4"
      >
        <Field data-invalid={Boolean(form.formState.errors.availableQuantity)}>
          <FieldLabel htmlFor={`stock-${product.id}`}>
            {vt('md55cc49aafe1')}
            {product.unit})
          </FieldLabel>
          <Input
            id={`stock-${product.id}`}
            type="number"
            min="0"
            step="0.0001"
            inputMode="decimal"
            aria-invalid={Boolean(form.formState.errors.availableQuantity)}
            aria-describedby={
              form.formState.errors.availableQuantity
                ? `stock-error-${product.id}`
                : undefined
            }
            {...form.register('availableQuantity', { valueAsNumber: true })}
          />
          {form.formState.errors.availableQuantity && (
            <FieldError id={`stock-error-${product.id}`}>
              {form.formState.errors.availableQuantity.message}
            </FieldError>
          )}
        </Field>
        <p className="text-sm text-muted-foreground" role="status">
          {saving
            ? vt('m9336f655c5de')
            : form.formState.isDirty
              ? vt('me6dcf394e8d7')
              : message || vt('mdc47984732ca')}
        </p>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {workflowError(error)}
          </p>
        )}
        <Button type="submit" disabled={saving || needsRefresh}>
          {vt('m13890b6170e0')}
        </Button>
        {needsRefresh && (
          <Button
            type="button"
            variant="outline"
            disabled={saving}
            onClick={async () => {
              if (lock.current) return;
              lock.current = true;
              setSaving(true);
              try {
                const current = await listingApiService.getListingForManagement(
                  product.id,
                  activeBusinessId,
                );
                if (!alive.current) return;
                baseline.current = current.availableQuantity;
                form.reset({ availableQuantity: current.availableQuantity });
                setNeedsRefresh(false);
                setError('');
                setMessage(
                  'Current server stock loaded. Review before saving again.',
                );
                onListingUpdated();
              } catch (reason) {
                if (alive.current)
                  setError(
                    reason instanceof Error
                      ? reason.message
                      : 'Refresh failed.',
                  );
              } finally {
                lock.current = false;
                if (alive.current) setSaving(false);
              }
            }}
          >
            {vt('m4a750abbc0ef')}
          </Button>
        )}
      </form>
    </section>
  );
}
export function ConnectedStockDialog({
  product,
  onListingUpdated,
  trigger,
  packingEditor,
}: {
  product: ProductListing;
  onListingUpdated: () => void;
  trigger?: ReactNode;
  packingEditor?: ReactNode;
}) {
  const vt = useWorkflowMessages();

  const [open, setOpen] = useState(false),
    [discard, setDiscard] = useState(false),
    [state, setState] = useState({ dirty: false, busy: false });
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (state.busy) return;
        if (!next && state.dirty) {
          setDiscard(true);
          return;
        }
        setOpen(next);
      }}
    >
      <DialogTrigger asChild>
        {trigger || <Button variant="outline">{vt('ma88e22c73a6b')}</Button>}
      </DialogTrigger>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>
            {vt('m07b508cc89b7')} {product.title}
          </DialogTitle>
        </DialogHeader>
        {discard && (
          <>
            <p>{vt('mb4a1f1b71d81')}</p>
            <Button onClick={() => setDiscard(false)}>
              {vt('me76fd2add010')}
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                setDiscard(false);
                setOpen(false);
                setState({ dirty: false, busy: false });
              }}
            >
              {vt('mf9bfa3dc7c8f')}
            </Button>
          </>
        )}
        <div hidden={discard}>
          <ListingStockState onState={setState}>
            <StockEditor
              product={product}
              onListingUpdated={onListingUpdated}
            />
            {packingEditor}
          </ListingStockState>
        </div>
      </DialogContent>
    </Dialog>
  );
}
import { ListingEditorState } from './listing-editor-state';
import { useCallback } from 'react';
import {
  useWorkflowError,
  useWorkflowMessages,
} from '@/i18n/workflow-messages';

function ListingStockState({
  children,
  onState,
}: {
  children: ReactNode;
  onState: (state: { dirty: boolean; busy: boolean }) => void;
}) {
  const report = useCallback(
    (_section: string, state: { dirty: boolean; busy: boolean }) =>
      onState(state),
    [onState],
  );
  return (
    <ListingEditorState.Provider value={report}>
      {children}
    </ListingEditorState.Provider>
  );
}
