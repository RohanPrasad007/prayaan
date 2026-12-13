'use client';

import React from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import {
  ShoppingCart,
  ArrowLeft,
  Truck,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  ArrowRight,
  Trash2,
} from 'lucide-react';
import { cartService } from '@/services';
import { useAuth } from '@/features/auth/auth-context';
import { useWorkspace } from '@/features/workspace/workspace-context';
import { vendorQueryKeys } from '@/features/query/keys';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@vt/ui/components/skeleton';
import { toast } from 'sonner';
import { SupplierConsignmentGroup } from '@/features/cart/components/supplier-consignment-group';
import { CartOrderSummary } from '@/features/cart/components/cart-order-summary';
import { CartEmptyState } from '@/features/cart/components/cart-empty-state';
import { buildFilteredCartState } from '@/features/cart/utils';
import { ConfirmationDialog } from '@/components/ui/confirmation-dialog';

type CartAction = {
  kind: 'quantity' | 'remove' | 'clear';
  itemId?: string;
  quantity?: number;
  userId: string;
  businessId: string;
};

export default function CartPage() {
  const { user, status } = useAuth();
  const { activeBusinessId } = useWorkspace();
  const businessId = activeBusinessId || user?.business?.id || '';
  const queryClient = useQueryClient();
  const cartKey = vendorQueryKeys.cartValidation(user?.id ?? '', businessId);
  const cartQuery = useQuery({
    queryKey: cartKey,
    queryFn: () => cartService.validateCart(businessId),
    enabled: status === 'authenticated' && Boolean(user?.id),
    refetchOnMount: 'always',
  });
  const cart = cartQuery.data?.cart;
  const issuesCount = cartQuery.data?.issuesCount ?? 0;
  const loading = cartQuery.isPending && cartQuery.isFetching;
  const loadError = cartQuery.isError;
  const validating = cartQuery.isFetching;
  const cartMutation = useMutation({
    mutationFn: async (action: CartAction) => {
      switch (action.kind) {
        case 'quantity':
          return cartService.updateQuantity(
            action.itemId!,
            action.quantity!,
            action.businessId,
          );
        case 'remove':
          return cartService.removeItem(action.itemId!, action.businessId);
        case 'clear':
          return cartService.clearCart(action.businessId);
      }
    },
    onSuccess: async (_result, action) => {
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
    },
    onError: async (error, action) => {
      toast.error(
        error instanceof Error ? error.message : 'Failed to update cart.',
      );
      if (action.kind === 'clear') {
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
      }
    },
  });
  const updatingItemId = cartMutation.isPending
    ? cartMutation.variables?.itemId
    : null;
  const act = (
    kind: CartAction['kind'],
    itemId?: string,
    quantity?: number,
  ) => {
    if (cartMutation.isPending) return;
    cartMutation.mutate({
      kind,
      itemId,
      quantity,
      userId: user?.id ?? '',
      businessId,
    });
  };
  const [clearCartDialogOpen, setClearCartDialogOpen] = React.useState(false);

  const handleClearCart = () => {
    setClearCartDialogOpen(true);
  };

  return (
    <div className="container mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      {/* Breadcrumb & Header */}
      <div className="space-y-2">
        <nav
          aria-label="Breadcrumb"
          className="flex items-center gap-2 font-mono text-xs text-[#526A5B]"
        >
          <Link href="/" className="transition-colors hover:text-[#104426]">
            Dashboard
          </Link>
          <span>/</span>
          <Link
            href="/catalogue"
            className="transition-colors hover:text-[#104426]"
          >
            Catalogue
          </Link>
          <span>/</span>
          <span className="font-bold text-[#112218]">Wholesale Cart</span>
        </nav>

        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <h1 className="font-space flex items-center gap-2.5 text-2xl font-bold tracking-tight text-[#112218] sm:text-3xl">
              <ShoppingCart className="h-7 w-7 text-[#165B33]" />
              Wholesale Multi-Supplier Cart
            </h1>
            <p className="mt-1 font-sans text-sm text-[#475D50]">
              Review lots by supplier before requesting transport.
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <Badge
              variant="secondary"
              className="border border-[#D7E4DC] bg-[#F0F5F2] px-2.5 py-1 font-mono text-xs font-bold text-[#104426]"
            >
              <Truck className="mr-1.5 h-3.5 w-3.5 text-[#165B33]" />
              Freight quoted separately
            </Badge>
          </div>
        </div>
      </div>

      {/* Main Content Area */}
      {loading ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="space-y-4 lg:col-span-2">
            <Skeleton className="h-44 w-full" />
            <Skeleton className="h-44 w-full" />
          </div>
          <div>
            <Skeleton className="h-64 w-full" />
          </div>
        </div>
      ) : loadError ? (
        <div
          role="alert"
          className="rounded border border-[#D97706] bg-[#FFFBEB] p-4 text-sm text-[#475D50]"
        >
          <p>Could not load the cart. Check your connection and try again.</p>
          <Button
            type="button"
            variant="outline"
            className="mt-3"
            onClick={() => void cartQuery.refetch()}
          >
            Retry loading cart
          </Button>
        </div>
      ) : !cart || cart.itemCount === 0 ? (
        <CartEmptyState />
      ) : (
        (() => {
          const negotiatedItems = cart.items.filter(
            (item) => item.offerId || item.isNegotiated,
          );
          const standardItems = cart.items.filter(
            (item) => !item.offerId && !item.isNegotiated,
          );
          const standardCart = buildFilteredCartState(cart, standardItems);
          const standardIssuesCount = standardItems.filter(
            (item) => item.validationIssue,
          ).length;
          const ownStandardItems = standardItems.filter(
            (item) => Boolean(businessId) && item.sellerId === businessId,
          );

          return (
            <div className="space-y-6">
              {negotiatedItems.length > 0 && (
                <div
                  className="space-y-3"
                  data-testid="negotiated-offers-section"
                >
                  <div className="flex items-center justify-between">
                    <h2 className="font-space text-base font-bold tracking-wide text-[#112218] uppercase">
                      Negotiated Agreements ({negotiatedItems.length})
                    </h2>
                    <span className="font-mono text-xs text-[#526A5B]">
                      Each agreed offer checks out as its own order
                    </span>
                  </div>
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    {negotiatedItems.map((item) => {
                      const isOwnOffer =
                        Boolean(businessId) && item.sellerId === businessId;
                      const advanceAmt = Math.round(item.lineSubtotal * 0.2);
                      const checkoutUrl = item.offerId
                        ? `/checkout?offerId=${encodeURIComponent(item.offerId)}`
                        : '/checkout';
                      return (
                        <div
                          key={item.id}
                          className="shadow-earth-sm flex flex-col justify-between gap-3 rounded-xl border border-[#15803D] bg-white p-4"
                        >
                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between gap-2">
                              <Badge
                                variant="outline"
                                className="border-[#15803D] bg-[#F4F9F4] font-mono text-[10px] text-[#15803D]"
                              >
                                Offer{' '}
                                {item.offerId
                                  ? `#${item.offerId.slice(0, 8)}`
                                  : 'Agreement'}
                              </Badge>
                              <span className="font-mono text-xs text-[#475D50]">
                                {item.sellerBusinessName}
                              </span>
                            </div>
                            <h3 className="font-space text-base font-bold text-[#112218]">
                              {item.title}
                            </h3>
                            <p className="font-mono text-xs text-[#475D50]">
                              ₹{item.unitPrice.toLocaleString()} / {item.unit} ×{' '}
                              {item.quantity} {item.unit}
                            </p>
                          </div>

                          <div className="flex items-center justify-between border-t border-[#D7E4DC] pt-3">
                            <div>
                              <div className="font-space text-lg font-bold text-[#112218]">
                                ₹{item.lineSubtotal.toLocaleString()}
                              </div>
                              <div className="font-mono text-[11px] text-[#526A5B]">
                                20% Advance: ₹{advanceAmt.toLocaleString()}
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                disabled={updatingItemId === item.id}
                                onClick={() => act('remove', item.id)}
                                aria-label={`Remove ${item.title}`}
                                className="border-[#D7E4DC] text-[#526A5B] hover:text-red-700"
                              >
                                <Trash2 className="h-4 w-4" />
                              </Button>
                              {isOwnOffer ? (
                                <span className="text-xs text-amber-800" role="alert">
                                  This offer belongs to your selected business. Remove it or switch buyer business.
                                </span>
                              ) : (
                                <Button asChild size="sm" className="shadow-stamp font-bold">
                                  <Link href={checkoutUrl}>
                                    <span>Checkout this offer</span>
                                    <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
                                  </Link>
                                </Button>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {standardCart.itemCount > 0 && (
                <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-3">
                  {/* Left Column: Consignment Groups */}
                  <div className="space-y-6 lg:col-span-2">
                    {ownStandardItems.length > 0 && (
                      <div role="alert" className="rounded border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
                        {ownStandardItems.length} lot{ownStandardItems.length === 1 ? '' : 's'} belong to the selected business. Remove them or switch to a different buyer business before checkout.
                      </div>
                    )}
                    {/* Status bar */}
                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#D7E4DC] bg-[#F0F5F2] p-3 font-mono text-xs">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-[#112218]">
                          {standardCart.supplierGroups.length} Consignment{' '}
                          {standardCart.supplierGroups.length === 1
                            ? 'Group'
                            : 'Groups'}
                        </span>
                        <span>•</span>
                        <span className="text-[#475D50]">
                          {standardCart.itemCount} Wholesale{' '}
                          {standardCart.itemCount === 1 ? 'Lot' : 'Lots'}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        {standardIssuesCount > 0 ? (
                          <Badge
                            variant="destructive"
                            className="font-mono text-[10px]"
                          >
                            {standardIssuesCount} Notice
                            {standardIssuesCount > 1 ? 's' : ''} to Review
                          </Badge>
                        ) : (
                          <span className="flex items-center gap-1 font-bold text-[#15803D]">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Cart loaded
                          </span>
                        )}

                        <button
                          type="button"
                          onClick={() => void cartQuery.refetch()}
                          disabled={validating}
                          title="Recheck listing prices and stock"
                          className="rounded p-1 text-[#526A5B] transition-colors hover:text-[#104426]"
                        >
                          <RefreshCw
                            className={`h-3.5 w-3.5 ${validating ? 'animate-spin' : ''}`}
                          />
                        </button>
                      </div>
                    </div>

                    {/* List of Supplier Consignment Cards */}
                    <div className="space-y-5">
                      {standardCart.supplierGroups.map((group) => (
                        <SupplierConsignmentGroup
                          key={group.sellerId}
                          group={group}
                          onUpdateQuantity={(itemId, quantity) =>
                            act('quantity', itemId, quantity)
                          }
                          onRemoveItem={(itemId) => act('remove', itemId)}
                          updatingItemId={updatingItemId}
                        />
                      ))}
                    </div>
                  </div>

                  {/* Right Column: Order Summary & Checkout */}
                  <div>
                    <CartOrderSummary
                      cart={standardCart}
                      hasIssues={standardIssuesCount > 0 || ownStandardItems.length > 0}
                      onClearCart={handleClearCart}
                      checkoutHref={
                        negotiatedItems.length > 0
                          ? '/checkout?mode=standard'
                          : '/checkout'
                      }
                    />
                  </div>
                </div>
              )}
            </div>
          );
        })()
      )}

      <ConfirmationDialog
        open={clearCartDialogOpen}
        onOpenChange={setClearCartDialogOpen}
        title="Clear Wholesale Cart?"
        description="Are you sure you want to remove all lots from your cart? This action cannot be undone."
        confirmLabel="Remove All Lots"
        isDestructive
        isLoading={cartMutation.isPending}
        onConfirm={async () => {
          act('clear');
          setClearCartDialogOpen(false);
        }}
      />
    </div>
  );
}
