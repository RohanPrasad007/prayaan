'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ShoppingCart, CheckCircle2, AlertCircle } from 'lucide-react';
import type { ProductListing } from '@/types/product';
import { SaleUnitDetails } from '@/features/wholesale/sale-unit-details';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useCartAddition } from '@/features/query/use-cart-addition';
import { NegotiationModal } from './negotiation-modal';
import { useWorkspace } from '@/features/workspace/workspace-context';
import { useAuth } from '@/features/auth/auth-context';
import { purchaseBlocker } from '../catalogue-view';
import {
  useWorkflowError,
  useWorkflowLocale,
  useWorkflowMessages,
} from '@/i18n/workflow-messages';

export function ProductProcurementCard({
  product,
  fresh = true,
}: {
  product: ProductListing;
  fresh?: boolean;
}) {
  const { user, status } = useAuth();
  const { activeBusinessId } = useWorkspace();
  return (
    <ScopedProcurement
      key={`${status}:${user?.id ?? ''}:${activeBusinessId}:${product.id}`}
      product={product}
      fresh={fresh}
    />
  );
}
function ScopedProcurement({
  product,
  fresh,
}: {
  product: ProductListing;
  fresh: boolean;
}) {
  const workflowLocale = useWorkflowLocale();

  const workflowError = useWorkflowError();

  const vt = useWorkflowMessages();

  const { activeBusinessId, hasCapability } = useWorkspace(),
    add = useCartAddition();
  const [quantity, setQuantity] = useState(
      String(product.minimumOrderQuantity),
    ),
    [busy, setBusy] = useState(false),
    [success, setSuccess] = useState(''),
    [error, setError] = useState(''),
    [uncertain, setUncertain] = useState(false);
  const lock = useRef(false),
    alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  const own =
      Boolean(activeBusinessId) && activeBusinessId === product.sellerId,
    blocker = purchaseBlocker(
      product,
      activeBusinessId,
      hasCapability('BUYER'),
      fresh,
    ),
    number = Number(quantity);
  const quantityError =
    !/^\d+(?:\.\d{1,4})?$/.test(quantity) ||
    !Number.isFinite(number) ||
    number <= 0
      ? vt('mfa252ff08e70')
      : number < product.minimumOrderQuantity
        ? vt('m6c5be3d1b4d3', {
            v0: product.minimumOrderQuantity,
            v1: product.unit,
          })
        : product.supplyMode !== 'ON_DEMAND' &&
            number > product.availableQuantity
          ? vt('mdbb21b481914', {
              v0: product.availableQuantity,
              v1: product.unit,
            })
          : '';
  const subtotal = number * product.sellerAskingPricePerUnit;
  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (lock.current || blocker || quantityError || uncertain) return;
    lock.current = true;
    setBusy(true);
    setError('');
    setSuccess('');
    const requested = number;
    try {
      const cart = await add.mutateAsync({
        productId: product.id,
        quantity: requested,
      });
      if (!alive.current) return;
      if (
        !Number.isInteger(cart.itemCount) ||
        !cart.items?.some(
          (item) =>
            item.listingId === product.id &&
            item.sellerId === product.sellerId &&
            item.unit.toLowerCase() === product.unit.toLowerCase() &&
            item.quantity === requested,
        )
      )
        throw Error(
          'Cart update could not be confirmed for this listing. Check your cart before adding again.',
        );
      setSuccess(
        `Your cart contains ${requested} ${product.unit} of this listing (${cart.itemCount} distinct listings).`,
      );
    } catch (reason) {
      if (!alive.current) return;
      const status = (reason as { status?: number })?.status;
      if (!status || status >= 500) setUncertain(true);
      setError(
        reason instanceof Error
          ? reason.message
          : 'Could not confirm the cart update.',
      );
    } finally {
      lock.current = false;
      if (alive.current) setBusy(false);
    }
  };
  return (
    <section
      aria-label={own ? vt('m8a0799132a4d') : vt('m56a9ea3286fa')}
      className="space-y-4 rounded-xl border border-green-800/30 bg-white p-4 shadow-sm sm:p-5 lg:sticky lg:top-24"
    >
      <div>
        <p className="text-sm text-muted-foreground">{vt('mdcd1c19b0fb8')}</p>
        <p className="mt-1">
          <strong className="text-3xl font-semibold">
            ₹
            {product.sellerAskingPricePerUnit.toLocaleString(workflowLocale, {
              maximumFractionDigits: 2,
            })}
          </strong>
          <span className="ml-2 text-sm text-muted-foreground">
            {vt('mb427c3dec904')} {product.unit}
          </span>
        </p>
        <p className="mt-3 text-sm">
          {vt('mb8eb770534f2')}{' '}
          <strong>
            {product.minimumOrderQuantity} {product.unit}
          </strong>
        </p>
        <p className="mt-1 text-sm text-muted-foreground">
          {product.supplyMode === 'ON_DEMAND'
            ? vt('m40786674757c')
            : vt('m8951c9c9eae3', {
                v0: product.availableQuantity,
                v1: product.unit,
              })}
        </p>
      </div>
      {own ? (
        <>
          <p className="rounded-lg bg-green-50 p-4 text-sm">
            {vt('m9778c78a847b')}
          </p>
          <Button asChild className="min-h-11 w-full">
            <Link href="/listings">{vt('m5ff00cd201d3')}</Link>
          </Button>
        </>
      ) : (
        <>
          <form noValidate onSubmit={submit} className="space-y-3">
            <label
              htmlFor={`order-quantity-${product.id}`}
              className="block text-sm font-semibold"
            >
              {vt('mc34b1ecfed91')}
              {product.unit})
            </label>
            <Input
              id={`order-quantity-${product.id}`}
              type="number"
              min={product.minimumOrderQuantity}
              step="0.0001"
              inputMode="decimal"
              value={quantity}
              onChange={(event) => {
                setQuantity(event.target.value);
                setSuccess('');
              }}
              disabled={busy || uncertain || Boolean(success)}
              aria-invalid={Boolean(quantityError)}
              aria-describedby={
                quantityError ? `quantity-error-${product.id}` : undefined
              }
              className="min-h-12 text-base"
            />
            {quantityError && (
              <p
                id={`quantity-error-${product.id}`}
                className="text-sm text-destructive"
              >
                {quantityError}
              </p>
            )}
            <p className="text-sm text-muted-foreground">
              {vt('mdc8659db6d41')} {product.unit} {vt('m4c7fa34b7593')}
            </p>
            <div className="rounded-lg bg-[#F0F5F2] p-3">
              <p className="flex justify-between gap-3 text-sm">
                <span>{vt('m23f8c271ba69')}</span>
                <strong>
                  {!quantityError && Number.isFinite(subtotal)
                    ? `₹${subtotal.toLocaleString(workflowLocale, { maximumFractionDigits: 2 })}`
                    : vt('m2040d0b34fb2')}
                </strong>
              </p>
              <p className="mt-2 text-sm text-muted-foreground">
                {vt('m60f05390b986')}
              </p>
            </div>
            {blocker && (
              <p
                role="status"
                className="rounded-lg border bg-muted/40 p-3 text-sm"
              >
                {blocker}
              </p>
            )}
            <Button
              type="submit"
              className="min-h-12 w-full"
              disabled={
                busy ||
                Boolean(blocker) ||
                Boolean(quantityError) ||
                uncertain ||
                Boolean(success)
              }
            >
              <ShoppingCart className="mr-2 h-4 w-4" />
              {busy
                ? vt('m28f74167a58f')
                : success
                  ? vt('m1b03d087daa8')
                  : vt('m7e7f92ebee31')}
            </Button>
            <p className="text-xs text-muted-foreground">
              {vt('ma1de781d6b98')}
            </p>
          </form>
          <details className="text-sm">
            <summary className="cursor-pointer text-muted-foreground">
              {vt('m8c401a553299')}
            </summary>
            <div className="mt-3">
              <SaleUnitDetails
                unit={product.unit}
                unitsPerPack={product.unitsPerPack}
                quantity={quantityError ? undefined : number}
              />
            </div>
          </details>
          <NegotiationModal
            product={product}
            initialQuantity={
              quantityError ? product.minimumOrderQuantity : number
            }
            trigger={
              <Button
                variant="outline"
                className="min-h-11 w-full"
                disabled={busy || Boolean(blocker) || uncertain}
              >
                {vt('md3464f1f1863')}
              </Button>
            }
          />
        </>
      )}
      {success && (
        <div
          role="status"
          className="space-y-3 rounded-lg border border-green-200 bg-green-50 p-4 text-sm"
        >
          <p className="flex gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            {success}
          </p>
          <Button asChild variant="outline" className="min-h-11 w-full">
            <Link href="/cart">{vt('m7912fb8a62da')}</Link>
          </Button>
        </div>
      )}
      {error && (
        <p role="alert" className="flex gap-2 text-sm text-destructive">
          <AlertCircle className="h-4 w-4 shrink-0" />
          {workflowError(error)}
        </p>
      )}
      {uncertain && (
        <div className="space-y-3 rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm">
          <p>{vt('ma9175ebb2b57')}</p>
          <Button asChild variant="outline" className="min-h-11 w-full">
            <Link href="/cart">{vt('m1e36814348b1')}</Link>
          </Button>
        </div>
      )}
    </section>
  );
}
