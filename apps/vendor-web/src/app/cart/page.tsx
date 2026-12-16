'use client';
import { useWorkflowMessages } from '@/i18n/workflow-messages';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { ShoppingCart, RefreshCw } from 'lucide-react';
import { cartService } from '@/services';
import { useAuth } from '@/features/auth/auth-context';
import { useWorkspace } from '@/features/workspace/workspace-context';
import { vendorQueryKeys } from '@/features/query/keys';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@vt/ui/components/skeleton';
import { toast } from 'sonner';
import {
  SupplierConsignmentGroup,
  cartMoney,
} from '@/features/cart/components/supplier-consignment-group';
import { CartOrderSummary } from '@/features/cart/components/cart-order-summary';
import { CartEmptyState } from '@/features/cart/components/cart-empty-state';
import { buildFilteredCartState } from '@/features/cart/utils';
import { ConfirmationDialog } from '@/components/ui/confirmation-dialog';
import type { CartItem } from '@/types/cart';

type CartAction = {
  kind: 'quantity' | 'remove' | 'clear';
  itemId?: string;
  quantity?: number;
  userId: string;
  businessId: string;
};
export default function CartPage() {
  const vt = useWorkflowMessages();

  const { user, status } = useAuth();
  const { activeBusinessId } = useWorkspace();
  const businessId = activeBusinessId || user?.business?.id || '';
  if (status !== 'authenticated' || !user?.id || !businessId)
    return <p className="p-6">{vt('mda122c490d3b')} </p>;
  return (
    <ScopedCart
      key={`${user.id}:${businessId}`}
      userId={user.id}
      businessId={businessId}
    />
  );
}
function ScopedCart({
  userId,
  businessId,
}: {
  userId: string;
  businessId: string;
}) {
  const vt = useWorkflowMessages();
  const queryClient = useQueryClient();
  const cartKey = vendorQueryKeys.cartValidation(userId, businessId);
  const [error, setError] = useState('');
  const [dirty, setDirty] = useState<Record<string, boolean>>({});
  const [clearOpen, setClearOpen] = useState(false);
  const running = useRef(false);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);
  const onDirtyChange = useCallback(
    (id: string, value: boolean) =>
      setDirty((previous) =>
        previous[id] === value ? previous : { ...previous, [id]: value },
      ),
    [],
  );
  const query = useQuery({
    queryKey: cartKey,
    queryFn: () => cartService.validateCart(businessId),
    refetchOnMount: 'always',
    retry: false,
  });
  const cart = query.data?.cart;
  const refreshCart = async () => {
    const result = await query.refetch();
    if (!result.isError) setError('');
  };
  const invalidate = async (action: CartAction) => {
    await Promise.all([
      queryClient.invalidateQueries({
        queryKey: vendorQueryKeys.cartValidation(
          action.userId,
          action.businessId,
        ),
      }),
      queryClient.invalidateQueries({
        queryKey: vendorQueryKeys.cart(action.userId, action.businessId),
      }),
    ]);
  };
  const mutation = useMutation({
    retry: false,
    mutationFn: async (action: CartAction) => {
      if (action.kind === 'clear')
        return cartService.clearCart(action.businessId);
      const result =
        action.kind === 'quantity'
          ? await cartService.updateQuantity(
              action.itemId!,
              action.quantity!,
              action.businessId,
            )
          : await cartService.removeItem(action.itemId!, action.businessId);
      if (
        action.kind === 'quantity' &&
        !result.items.some(
          (i) => i.id === action.itemId && i.quantity === action.quantity,
        )
      )
        throw new Error(
          'The saved quantity could not be confirmed. Refresh the cart before retrying.',
        );
      if (
        action.kind === 'remove' &&
        result.items.some((i) => i.id === action.itemId)
      )
        throw new Error(
          'Removal could not be confirmed. Refresh the cart before retrying.',
        );
      return result;
    },
    onSuccess: async (_result, action) => {
      await invalidate(action);
      if (alive.current) setError('');
    },
    onError: async (reason, action) => {
      if (alive.current) {
        const message =
          reason instanceof Error
            ? reason.message
            : 'The cart update could not be confirmed.';
        setError(message);
        toast.error(message);
      }
      // A failed response can follow a committed update or partial clear. Read the server; never replay a write automatically.
      await invalidate(action);
    },
  });
  const act = async (
    kind: CartAction['kind'],
    itemId?: string,
    quantity?: number,
  ) => {
    if (running.current || query.isFetching || query.isError) return;
    running.current = true;
    setError('');
    try {
      await mutation.mutateAsync({
        kind,
        itemId,
        quantity,
        userId,
        businessId,
      });
      if (kind === 'clear' && alive.current) setClearOpen(false);
    } catch {
      /* inline recovery retains current input */
    } finally {
      running.current = false;
    }
  };
  const pending = mutation.isPending;
  const negotiated =
    cart?.items.filter((i) => i.offerId || i.isNegotiated) ?? [];
  const standard =
    cart?.items.filter((i) => !i.offerId && !i.isNegotiated) ?? [];
  const standardCart = cart
    ? buildFilteredCartState(cart, standard)
    : undefined;
  const notices = standard.filter(
    (i) => i.validationIssue || i.sellerId === businessId,
  ).length;
  const unsaved = standard.some((i) => dirty[i.id]);
  const paused = pending || query.isFetching || query.isError;
  const agreements = new Map<string, CartItem[]>();
  for (const item of negotiated) {
    const key = item.offerId || `missing:${item.id}`;
    agreements.set(key, [...(agreements.get(key) ?? []), item]);
  }
  const blocker = query.isError
    ? 'Refresh the cart to confirm current quantities and prices.'
    : pending
      ? 'Saving your cart. Wait for confirmation.'
      : query.isFetching
        ? 'Checking current prices and stock…'
        : unsaved
          ? 'Save or discard your quantity edits before checkout.'
          : notices
            ? 'Resolve the item notices beside each quantity.'
            : undefined;
  return (
    <div className="container mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      <nav
        aria-label={vt('m2bd873d6c734')}
        className="flex gap-2 text-xs text-[#526A5B]"
      >
        <Link href="/dashboard">{vt('m67b696468610')}</Link>
        <span>/</span>
        <span>{vt('m6d2d59aed44f')}</span>
      </nav>
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 text-3xl font-semibold tracking-tight text-[#112218]">
            <ShoppingCart aria-hidden className="h-7 w-7 text-[#165B33]" />
            {vt('m7eb1262c5ccc')}{' '}
          </h1>
          <p className="mt-2 text-sm text-[#526A5B]">{vt('m2343f0a5ad36')} </p>
        </div>
        <Button
          type="button"
          variant="outline"
          className="h-11"
          disabled={query.isFetching || pending}
          onClick={() => void refreshCart()}
        >
          <RefreshCw
            aria-hidden
            className={`mr-2 h-4 w-4 ${query.isFetching ? 'animate-spin' : ''}`}
          />
          {query.isFetching ? vt('m1c0def7be060') : vt('m5bb0b78101ce')}
        </Button>
      </header>
      {query.isError && (
        <div
          role="alert"
          className="space-y-2 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900"
        >
          <p>
            {vt('mcf81976db461')}{' '}
            {cart ? vt('mad0019931d76') : vt('m481859b689b0')}
          </p>
          <Button
            type="button"
            variant="outline"
            className="h-11"
            onClick={() => void refreshCart()}
          >
            {vt('mef3f5ab2ba19')}
          </Button>
        </div>
      )}
      {error && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
        >
          <p>{error}</p>
          <p className="mt-1">{vt('m8e1129d939b0')} </p>
        </div>
      )}
      {query.isPending && query.isFetching ? (
        <div
          role="status"
          aria-label={vt('m09354909deae')}
          className="grid gap-6 lg:grid-cols-3"
        >
          <Skeleton className="h-64 lg:col-span-2" />
          <Skeleton className="h-64" />
        </div>
      ) : !cart ? null : cart.itemCount === 0 ? (
        <CartEmptyState />
      ) : (
        <>
          {standardCart && standard.length > 0 && (
            <section
              aria-label={vt('mb7d6eddfd62b')}
              className="grid items-start gap-6 lg:grid-cols-3"
            >
              <div className="space-y-4 lg:col-span-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="text-lg font-semibold">
                    {vt('m0e2f0cc93f58')}
                  </h2>
                  <p role="status" className="text-sm text-[#526A5B]">
                    {standardCart.supplierGroups.length} {vt('m63f44c86815a')}{' '}
                    {standard.length} {vt('m5f3c4f8580d3')}{' '}
                    {notices ? vt('m6c9c1b69265c', { v0: notices }) : ''}
                  </p>
                </div>
                {standardCart.supplierGroups.map((group) => (
                  <SupplierConsignmentGroup
                    key={group.sellerId}
                    group={group}
                    ownSeller={group.sellerId === businessId}
                    onDirtyChange={onDirtyChange}
                    onUpdateQuantity={(id, qty) =>
                      void act('quantity', id, qty)
                    }
                    onRemoveItem={(id) => void act('remove', id)}
                    actionError={error}
                    errorItemId={mutation.variables?.itemId}
                    updatingItemId={pending ? mutation.variables?.itemId : null}
                    disabled={paused}
                  />
                ))}
              </div>
              <CartOrderSummary
                cart={standardCart}
                hasIssues={notices > 0 || unsaved || paused}
                blocker={blocker}
                disabled={paused}
                onClearCart={() => setClearOpen(true)}
                checkoutHref={
                  negotiated.length ? '/checkout?mode=standard' : '/checkout'
                }
              />
            </section>
          )}
          {negotiated.length > 0 && (
            <section
              data-testid="negotiated-offers-section"
              aria-label={vt('m3176bd564a01')}
              className="space-y-4"
            >
              <div>
                <h2 className="text-lg font-semibold">
                  {vt('m6452c3f5086e')}
                  {agreements.size})
                </h2>
                <p className="mt-1 text-sm text-[#526A5B]">
                  {vt('m0a15a642d2b6')}{' '}
                </p>
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                {[...agreements.entries()].map(([key, items]) => {
                  const own = items.some((i) => i.sellerId === businessId);
                  const offerId = items[0].offerId;
                  const mixed = items.some(
                    (i) => i.sellerId !== items[0].sellerId,
                  );
                  const blocked = own || !offerId || mixed || paused;
                  return (
                    <article
                      key={key}
                      className="space-y-4 rounded-xl border border-[#D7E4DC] bg-white p-5 shadow-sm"
                    >
                      <div>
                        <p className="text-xs text-[#526A5B]">
                          {vt('maeca948c1ee5')} {items.length}{' '}
                          {items.length === 1
                            ? vt('m4a33eacd5fa6')
                            : vt('m5f3c4f8580d3')}
                        </p>
                        <h3 className="mt-1 text-lg font-semibold">
                          {items[0].sellerBusinessName}
                        </h3>
                      </div>
                      <ul className="space-y-3">
                        {items.map((item) => (
                          <li
                            key={item.id}
                            className="flex flex-wrap justify-between gap-2 border-t border-[#D7E4DC] pt-3"
                          >
                            <div>
                              <p className="font-medium">{item.title}</p>
                              <p className="text-sm text-[#526A5B]">
                                {item.quantityText ?? item.quantity} {item.unit}{' '}
                                × {cartMoney(item.unitPrice)}{' '}
                                {vt('mb427c3dec904')} {item.unit}
                              </p>
                            </div>
                            <Button
                              variant="ghost"
                              type="button"
                              className="h-11 text-[#526A5B]"
                              disabled={paused}
                              aria-label={vt('m86790c6d4f11', {
                                v0: item.title,
                              })}
                              onClick={() => void act('remove', item.id)}
                            >
                              {vt('mc3812fc4acb8')}{' '}
                            </Button>
                          </li>
                        ))}
                      </ul>
                      <p className="text-sm text-[#526A5B]">
                        {vt('mabc950982615')}{' '}
                        <strong className="ml-1 text-lg text-[#104426] tabular-nums">
                          {cartMoney(
                            items.reduce((sum, i) => sum + i.lineSubtotal, 0),
                          )}
                        </strong>
                      </p>
                      {own ? (
                        <p role="alert" className="text-sm text-amber-900">
                          {vt('md28cb9c5de91')}{' '}
                        </p>
                      ) : !offerId || mixed ? (
                        <p role="alert" className="text-sm text-amber-900">
                          {vt('m755a6eb26072')}{' '}
                        </p>
                      ) : null}
                      {blocked ? (
                        <Button className="h-11 w-full" disabled>
                          {vt('m9916d31bf6d0')}{' '}
                        </Button>
                      ) : (
                        <Button asChild className="h-11 w-full">
                          <Link
                            href={`/checkout?offerId=${encodeURIComponent(offerId!)}`}
                          >
                            {vt('m9916d31bf6d0')}{' '}
                          </Link>
                        </Button>
                      )}
                      <Link
                        href={
                          offerId
                            ? `/negotiations?offer=${encodeURIComponent(offerId)}`
                            : '/negotiations'
                        }
                        className="inline-flex min-h-11 items-center text-sm text-[#165B33] underline underline-offset-4"
                      >
                        {vt('m03fa50c6293f')}{' '}
                      </Link>
                    </article>
                  );
                })}
              </div>
            </section>
          )}
          {!standard.length && (
            <Button
              type="button"
              variant="ghost"
              className="h-11"
              disabled={paused}
              onClick={() => setClearOpen(true)}
            >
              {vt('mc01a11968643')}{' '}
            </Button>
          )}
        </>
      )}
      <ConfirmationDialog
        open={clearOpen}
        onOpenChange={setClearOpen}
        title={vt('m9ace2e5060dc')}
        description={vt('m36f058195b6f')}
        confirmLabel={vt('m51af4658edc0')}
        isDestructive
        isLoading={pending}
        onConfirm={() => void act('clear')}
      />
    </div>
  );
}
