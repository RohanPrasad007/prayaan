'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { ProductListing } from '@/types/product';
import { listingService } from '@/services';
import { listingApiService } from '@/services/api/listing-api.service';
import { useWorkspace } from '@/features/workspace/workspace-context';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { rupeesToMinor } from '@/lib/money-adapter';
import { useListingEditorState } from './listing-editor-state';
import {
  useWorkflowError,
  useWorkflowLocale,
  useWorkflowMessages,
} from '@/i18n/workflow-messages';

interface PriceEditDialogProps {
  product: ProductListing;
  allowance: { usedToday: number; remainingToday: number; limit: number };
  onPriceUpdated: () => void;
  trigger?: ReactNode;
  embedded?: boolean;
}
export function PriceEditDialog(props: PriceEditDialogProps) {
  const { activeBusinessId } = useWorkspace();
  return (
    <ScopedPriceEditor
      key={`${activeBusinessId}:${props.product.id}`}
      {...props}
    />
  );
}
function ScopedPriceEditor({
  product,
  allowance,
  onPriceUpdated,
  trigger,
  embedded = false,
}: PriceEditDialogProps) {
  const workflowLocale = useWorkflowLocale();

  const workflowError = useWorkflowError();

  const vt = useWorkflowMessages();

  const { activeBusinessId } = useWorkspace();
  const [open, setOpen] = useState(false),
    [discard, setDiscard] = useState(false),
    [newPrice, setNewPrice] = useState(
      String(product.sellerAskingPricePerUnit),
    ),
    [baseline, setBaseline] = useState(product.sellerAskingPricePerUnit),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(''),
    [success, setSuccess] = useState('');
  const lock = useRef(false),
    alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  const [needsRefresh, setNeedsRefresh] = useState(false);
  const dirty = String(baseline) !== newPrice;
  useListingEditorState('Price', dirty, busy);
  const close = (next: boolean) => {
    if (busy) return;
    if (!next && dirty) {
      setDiscard(true);
      return;
    }
    if (next) {
      setNewPrice(String(product.sellerAskingPricePerUnit));
      setBaseline(product.sellerAskingPricePerUnit);
      setSuccess('');
      setError('');
    }
    setOpen(next);
  };
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (lock.current || needsRefresh) return;
    setError('');
    let value: number;
    try {
      value = rupeesToMinor(newPrice);
      if (value <= 0) throw Error('Asking price must be greater than zero.');
    } catch (reason) {
      setError(
        reason instanceof Error ? reason.message : 'Enter a valid price.',
      );
      return;
    }
    if (Number(newPrice) === baseline) {
      setError('New price must be different from the current asking price.');
      return;
    }
    if (
      !Number.isFinite(allowance.remainingToday) ||
      allowance.remainingToday <= 0
    ) {
      setError(
        'No price edits are available. Refresh the allowance before retrying.',
      );
      return;
    }
    if (activeBusinessId !== product.sellerId) {
      setError('Select this listing’s Seller business before saving.');
      return;
    }
    lock.current = true;
    setBusy(true);
    setSuccess('');
    try {
      const saved = await listingService.updateListingPrice(
        product.id,
        Number(newPrice),
        activeBusinessId,
      );
      if (!alive.current) return;
      if (
        saved.id !== product.id ||
        saved.sellerId !== activeBusinessId ||
        saved.sellerAskingPricePerUnit !== Number(newPrice)
      )
        throw Error(
          'Price outcome could not be confirmed. Refresh before retrying.',
        );
      setBaseline(saved.sellerAskingPricePerUnit);
      setNewPrice(String(saved.sellerAskingPricePerUnit));
      setSuccess(
        `Updated asking price to ₹${saved.sellerAskingPricePerUnit.toLocaleString()} / ${product.unit}.`,
      );
      onPriceUpdated();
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
            : 'Price could not be confirmed.',
        );
    } finally {
      lock.current = false;
      if (alive.current) setBusy(false);
    }
  };
  const content = (
    <div className="space-y-5">
      <p className="text-sm">
        {allowance.remainingToday} / {allowance.limit} {vt('m2e54e0c8840a')}
      </p>
      <p className="rounded-lg bg-green-50 p-3">
        {vt('m52e2a1b1cc79')}{' '}
        <strong>
          ₹{baseline.toLocaleString(workflowLocale)} / {product.unit}
        </strong>
      </p>
      {allowance.remainingToday <= 0 && (
        <p role="status" className="text-sm">
          {vt('m185d25314ee6')}
        </p>
      )}
      <form noValidate onSubmit={submit} className="space-y-4">
        <label
          htmlFor={`price-${product.id}`}
          className="block text-sm font-semibold"
        >
          {vt('m1ac65ed646f0')} {product.unit})
        </label>
        <Input
          id={`price-${product.id}`}
          type="number"
          min="0"
          step="0.01"
          inputMode="decimal"
          value={newPrice}
          onChange={(event) => setNewPrice(event.target.value)}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `price-error-${product.id}` : undefined}
        />
        {error && (
          <p
            id={`price-error-${product.id}`}
            role="alert"
            className="text-sm text-destructive"
          >
            {workflowError(error)}
          </p>
        )}
        <p role="status" className="text-sm">
          {busy
            ? vt('m4f5dbddf2582')
            : dirty
              ? vt('mccb79d980077')
              : success || vt('m9262935ab05d')}
        </p>
        <Button
          type="submit"
          disabled={busy || needsRefresh || allowance.remainingToday <= 0}
        >
          {busy ? vt('mf8a56837235b') : vt('mcf7c46ea4f06')}
        </Button>
        {needsRefresh && (
          <Button
            type="button"
            variant="outline"
            disabled={busy}
            onClick={async () => {
              if (lock.current) return;
              lock.current = true;
              setBusy(true);
              try {
                const current = await listingApiService.getListingForManagement(
                  product.id,
                  activeBusinessId,
                );
                if (!alive.current) return;
                setBaseline(current.sellerAskingPricePerUnit);
                setNewPrice(String(current.sellerAskingPricePerUnit));
                setNeedsRefresh(false);
                setError('');
                setSuccess(
                  'Current server price loaded. Review the allowance before saving again.',
                );
                onPriceUpdated();
              } catch (reason) {
                if (alive.current)
                  setError(
                    reason instanceof Error
                      ? reason.message
                      : 'Refresh failed.',
                  );
              } finally {
                lock.current = false;
                if (alive.current) setBusy(false);
              }
            }}
          >
            {vt('mae6eccf8dd0f')}
          </Button>
        )}
      </form>
    </div>
  );
  if (embedded) return content;
  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogTrigger asChild>
        {trigger || <Button variant="outline">{vt('m21b73bba5d7c')}</Button>}
      </DialogTrigger>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>
            {vt('m5782c5a214a7')} {product.title}
          </DialogTitle>
        </DialogHeader>
        {discard && (
          <section className="space-y-3 rounded-lg border bg-amber-50 p-4">
            <p>{vt('m579c5dabf38c')}</p>
            <Button onClick={() => setDiscard(false)}>
              {vt('me76fd2add010')}
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                setNewPrice(String(baseline));
                setDiscard(false);
                setOpen(false);
              }}
            >
              {vt('mf9bfa3dc7c8f')}
            </Button>
          </section>
        )}
        <div hidden={discard}>{content}</div>
        <Button variant="outline" onClick={() => close(false)} disabled={busy}>
          {vt('m11a6767d5674')}
        </Button>
      </DialogContent>
    </Dialog>
  );
}
