'use client';

import { useState, type ReactNode } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import type { ProductListing } from '@/types/product';
import { listingApiService } from '@/services/api/listing-api.service';
import { useWorkspace } from '@/features/workspace/workspace-context';
import { Field, FieldError, FieldLabel } from '@vt/ui/components/field';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

const stockSchema = z.object({
  availableQuantity: z
    .number()
    .nonnegative('Stock cannot be negative.')
    .multipleOf(0.0001, 'Use at most four decimal places.'),
});
type StockValues = z.infer<typeof stockSchema>;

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
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { activeBusinessId } = useWorkspace();
  const form = useForm<StockValues>({
    resolver: zodResolver(stockSchema),
    defaultValues: { availableQuantity: product.availableQuantity },
  });
  const handleSubmit = form.handleSubmit(async ({ availableQuantity }) => {
    if (saving) return;
    if (availableQuantity === product.availableQuantity) {
      form.setError('availableQuantity', {
        message: 'Enter a changed stock quantity.',
      });
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await listingApiService.updateAvailableQuantity(
        product.id,
        availableQuantity,
        activeBusinessId,
      );
      onListingUpdated();
      setOpen(false);
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : 'Stock could not be updated.',
      );
    } finally {
      setSaving(false);
    }
  });

  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (nextOpen) {
          form.reset({ availableQuantity: product.availableQuantity });
          setError(null);
        }
        setOpen(nextOpen);
      }}
    >
      <DialogTrigger asChild>
        {trigger || (
          <Button variant="outline" size="sm">
            {packingEditor ? 'Edit Listing' : 'Adjust Stock'}
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] max-w-lg grid-cols-1 overflow-y-auto border border-[#165B33] bg-[#F6F9F7] [&>*]:min-w-0">
        <DialogHeader>
          <DialogTitle>
            {packingEditor ? 'Edit listing' : 'Adjust stock'} for{' '}
            {product.title}
          </DialogTitle>
        </DialogHeader>
        <p className="text-sm text-[#475D50]">
          Stock and listing packing are saved separately. Price changes use the
          price editor. Pickup gates can be saved separately below; existing
          booked shipments keep their recorded addresses.
        </p>
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <Field
            data-invalid={Boolean(form.formState.errors.availableQuantity)}
          >
            <FieldLabel htmlFor={`stock-${product.id}`}>
              Available stock ({product.unit})
            </FieldLabel>
            <Input
              id={`stock-${product.id}`}
              type="number"
              min="0"
              step="0.0001"
              aria-invalid={Boolean(form.formState.errors.availableQuantity)}
              {...form.register('availableQuantity', { valueAsNumber: true })}
            />
            {form.formState.errors.availableQuantity && (
              <FieldError>
                {form.formState.errors.availableQuantity.message}
              </FieldError>
            )}
          </Field>
          <div className="flex gap-2">
            <Button type="submit" disabled={saving}>
              {saving ? 'Saving stock…' : 'Save stock'}
            </Button>
            <Button
              type="button"
              variant="outline"
              disabled={saving}
              onClick={() => setOpen(false)}
            >
              Cancel
            </Button>
          </div>
        </form>
        {packingEditor}
      </DialogContent>
    </Dialog>
  );
}
