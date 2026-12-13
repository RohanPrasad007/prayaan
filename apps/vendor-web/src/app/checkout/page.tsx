'use client';
import { BRAND_CONFIG } from '@/config/brand';

import { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useRouter, useSearchParams } from 'next/navigation';
import { orderApiService } from '@/services/api/order-api.service';
import { removeNegotiatedCartItems } from '@/services/api/negotiated-cart-storage';
import Link from 'next/link';
import { Truck, ArrowLeft, ShoppingBag } from 'lucide-react';
import { cartService } from '@/services';
import { useAuth } from '@/features/auth/auth-context';
import { useWorkspace } from '@/features/workspace/workspace-context';
import { vendorQueryKeys } from '@/features/query/keys';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  CardFooter,
} from '@/components/ui/card';
import { Skeleton } from '@vt/ui/components/skeleton';
import { DestinationSelector } from '@/features/checkout/components/destination-selector';
import { SimulatedAdvanceModal } from '@/features/checkout/components/simulated-advance-modal';
import { buildFilteredCartState } from '@/features/cart/utils';
import type { CheckoutDestination } from '@/types/service-contracts';
import { NegotiatedOrderCheckout } from '@/features/checkout/components/negotiated-order-checkout';
import { checkoutMoney } from '@/features/checkout/price-format';
import { CheckoutPackingSummary } from '@/features/packing/checkout-packing-summary';

export default function CheckoutPage() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const selectedOfferId = searchParams?.get('offerId') || null;
  const checkoutMode = searchParams?.get('mode') || null;
  const { user, status } = useAuth();
  const { activeBusinessId } = useWorkspace();
  const businessId = activeBusinessId || user?.business?.id || '';
  const cartQuery = useQuery({
    queryKey: vendorQueryKeys.cart(user?.id ?? '', businessId),
    queryFn: () => cartService.getCart(businessId),
    enabled: status === 'authenticated' && Boolean(user?.id),
    refetchOnMount: 'always',
  });
  const cart = useMemo(() => {
    const raw = cartQuery.data;
    if (!raw) return raw;
    if (selectedOfferId) {
      return buildFilteredCartState(
        raw,
        raw.items.filter((item) => item.offerId === selectedOfferId),
      );
    }
    if (checkoutMode === 'standard') {
      return buildFilteredCartState(
        raw,
        raw.items.filter((item) => !item.offerId && !item.isNegotiated),
      );
    }
    return raw;
  }, [cartQuery.data, selectedOfferId, checkoutMode]);
  const viewerScope = `${user?.id ?? ''}:${user?.email ?? ''}:${businessId}`;
  const [destinationDraft, setDestinationDraft] = useState<{
    scope: string;
    value: CheckoutDestination;
  }>();
  const destination =
    destinationDraft?.scope === viewerScope
      ? destinationDraft.value
      : { city: '', address: '' };
  const setDestination = (value: CheckoutDestination) =>
    setDestinationDraft({ scope: viewerScope, value });
  const agreementId =
    selectedOfferId ||
    (cart?.items.length === 1 ? cart.items[0].offerId : undefined);
  const [agreementOpen, setAgreementOpen] = useState(false);
  const previewQuery = useQuery({
    queryKey: [
      'vendor',
      'checkout-freight',
      user?.id,
      businessId,
      agreementId,
      cart?.items.map((i) => [i.listingId, i.quantity]),
      destination.pin,
    ],
    queryFn: () =>
      orderApiService.previewFreight({
        buyerBusinessId: businessId,
        items: cart!.items.map((i) => ({
          lotId: i.listingId,
          quantity: i.quantity,
        })),
        destination: destination.pin!,
      }),
    enabled:
      status === 'authenticated' &&
      Boolean(
        businessId && cart?.items.length && destination.pin && !agreementId,
      ) &&
      !cartQuery.isError &&
      !cart?.items.some((i) => i.validationIssue || i.sellerId === businessId),
    retry: false,
    staleTime: 300000,
    refetchOnWindowFocus: false,
  });
  const existingOrderQuery = useQuery({
    queryKey: [
      'vendor',
      'negotiated-checkout',
      user?.id,
      businessId,
      agreementId,
    ],
    queryFn: () =>
      orderApiService.findNegotiatedOrder(agreementId!, businessId),
    enabled: status === 'authenticated' && !!businessId && !!agreementId,
    refetchOnMount: 'always',
    retry: false,
    staleTime: 0,
  });
  const existingOrder = existingOrderQuery.data;
  useEffect(() => {
    if (existingOrder?.orderId && agreementId) {
      removeNegotiatedCartItems(businessId, [agreementId]);
      router.replace(`/orders/${existingOrder.orderId}`);
    }
  }, [existingOrder?.orderId, agreementId, businessId, router]);
  if (agreementId && existingOrder)
    return (
      <div
        role="status"
        className="container mx-auto max-w-xl space-y-4 px-4 py-16 text-center"
      >
        <h2 className="font-space text-2xl font-bold">
          This agreement already has an order
        </h2>
        <p>
          Opening the existing order. Its saved delivery details and payment
          status are preserved.
        </p>
        <Link href={`/orders/${existingOrder.orderId}`}>
          View existing order
        </Link>
      </div>
    );
  if (agreementId && existingOrderQuery.isError)
    return (
      <div
        role="alert"
        className="container mx-auto max-w-xl space-y-4 px-4 py-16 text-center"
      >
        <p>
          Could not check whether this agreement already has an order. Retry
          before continuing checkout.
        </p>
        <Button onClick={() => void existingOrderQuery.refetch()}>
          Retry order check
        </Button>
      </div>
    );
  if (agreementId && existingOrderQuery.isPending)
    return (
      <p role="status" className="p-8">
        Checking for an existing order…
      </p>
    );

  if (cartQuery.isPending) {
    return (
      <div className="container mx-auto max-w-5xl space-y-4 px-4 py-8">
        <Skeleton className="h-8 w-48" />
        <p role="status">
          Loading the current cart and prices. If the read fails or stalls,
          return to the cart and retry before continuing checkout.
        </p>
        <Link href="/cart" className="underline">
          Return to cart and retry
        </Link>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
          <div className="space-y-4 lg:col-span-2">
            <Skeleton className="h-44 w-full" />
            <Skeleton className="h-64 w-full" />
          </div>
          <div>
            <Skeleton className="h-72 w-full" />
          </div>
        </div>
      </div>
    );
  }

  if (cartQuery.isError && !cart) {
    return (
      <div
        role="alert"
        className="container mx-auto max-w-5xl px-4 py-8 text-sm text-[#104426]"
      >
        Could not load the cart for checkout.{' '}
        <Button
          type="button"
          variant="outline"
          onClick={() => void cartQuery.refetch()}
        >
          Retry
        </Button>
      </div>
    );
  }

  if (!cart || cart.itemCount === 0) {
    return (
      <div className="container mx-auto max-w-xl space-y-4 px-4 py-16 text-center">
        <div className="shadow-stamp-sm mx-auto flex h-12 w-12 items-center justify-center rounded border border-[#165B33] bg-[#E6F4EC] text-[#104426]">
          <ShoppingBag className="h-6 w-6" />
        </div>
        <h2 className="font-space text-2xl font-bold text-[#112218]">
          Wholesale Cart is Empty
        </h2>
        <p className="text-sm text-[#475D50]">
          There are no consignment lots staged for checkout. Browse the
          catalogue to add commodities.
        </p>
        <Button asChild className="shadow-stamp font-bold">
          <Link href="/catalogue">Browse Wholesale Catalogue</Link>
        </Button>
      </div>
    );
  }

  if (businessId && cart.items.some((item) => item.sellerId === businessId)) {
    return (
      <div
        role="alert"
        className="container mx-auto max-w-xl space-y-4 px-4 py-16 text-center"
      >
        <h2 className="font-space text-2xl font-bold">
          Your business owns this lot
        </h2>
        <p>
          Remove the owned lot from your cart or select a different buyer
          business. A business cannot check out its own listing.
        </p>
        <Button asChild variant="outline">
          <Link href="/cart">Return to cart</Link>
        </Button>
      </div>
    );
  }

  if (
    !selectedOfferId &&
    checkoutMode !== 'standard' &&
    cart.items.length > 1 &&
    cart.items.some((item) => item.offerId || item.isNegotiated)
  ) {
    return (
      <div
        role="alert"
        className="container mx-auto max-w-xl space-y-4 px-4 py-16 text-center"
      >
        <h2 className="font-space text-2xl font-bold">Choose one checkout</h2>
        <p>
          Checkout each negotiated agreement separately, or choose the standard
          cart.
        </p>
        <Button asChild>
          <Link href="/cart">Return to cart</Link>
        </Button>
      </div>
    );
  }

  if (cart.items.some((item) => item.validationIssue)) {
    return (
      <div
        role="alert"
        className="container mx-auto max-w-xl space-y-4 px-4 py-16 text-center"
      >
        <h2 className="font-space text-2xl font-bold">Review your cart</h2>
        <p>
          One or more listings changed. Review stock and minimum quantities
          before checkout.
        </p>
        <Button asChild>
          <Link href="/cart">Return to cart</Link>
        </Button>
      </div>
    );
  }

  const aggregateGoods = cart.totalGoodsAmount;
  return (
    <div className="container mx-auto max-w-5xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      {/* Breadcrumb Navigation */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <nav
          aria-label="Breadcrumb"
          className="flex items-center gap-2 font-mono text-xs text-[#526A5B]"
        >
          <Link href="/" className="transition-colors hover:text-[#104426]">
            Dashboard
          </Link>
          <span>/</span>
          <Link href="/cart" className="transition-colors hover:text-[#104426]">
            Cart
          </Link>
          <span>/</span>
          <span className="font-bold text-[#112218]">
            Checkout &amp; Freight
          </span>
        </nav>

        <Button
          asChild
          variant="outline"
          size="sm"
          className="h-8 self-start border border-[#D7E4DC] font-mono text-xs font-bold sm:self-auto"
        >
          <Link href="/cart">
            <ArrowLeft className="mr-1.5 h-3.5 w-3.5" /> Back to Cart
          </Link>
        </Button>
      </div>

      {/* Header */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-space flex items-center gap-2.5 text-2xl font-bold tracking-tight text-[#112218] sm:text-3xl">
            <Truck className="h-7 w-7 text-[#165B33]" />
            Checkout &amp; Freight Preview
          </h1>
          <p className="mt-1 font-sans text-sm text-[#475D50]">
            Review server-calculated Goods + Freight and 20% of the full total.
            Confirm the actual delivery gate before recording one simulated
            advance.
          </p>
        </div>
      </div>

      {/* Two-Column Grid */}
      {cartQuery.isError && (
        <div
          role="alert"
          className="rounded border border-[#D97706] bg-[#FFFBEB] p-3 text-sm"
        >
          Could not refresh the cart.{' '}
          <Button
            type="button"
            variant="outline"
            onClick={() => void cartQuery.refetch()}
          >
            Retry cart refresh
          </Button>
        </div>
      )}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-3">
        {/* Left Column: Destination & Consignments */}
        <div className="space-y-6 lg:col-span-2">
          {/* Destination Selector */}
          <DestinationSelector
            destination={destination}
            onDestinationChange={setDestination}
          />

          {/* Consignment Freight Breakdown */}
          <div className="rounded border border-border bg-card p-4 text-sm">
            {agreementId ? (
              <p>
                Accepted commercial prices are preserved. Open the priced order
                using your confirmed delivery gate, then approve its exact total
                and advance.
              </p>
            ) : !destination.pin ? (
              <p>Confirm your saved delivery gate to calculate freight.</p>
            ) : previewQuery.isFetching ? (
              <p role="status">
                Calculating freight from real road data and listing packing…
              </p>
            ) : previewQuery.isError ? (
              <p role="alert">
                Checkout is blocked: {previewQuery.error.message}
                {/packing/i.test(previewQuery.error.message)
                  ? ' The Seller must repair listing packing before checkout.'
                  : ''}
              </p>
            ) : previewQuery.data ? (
              <p>
                Nonbinding road-based preview; no stock or vehicle is reserved.
                {BRAND_CONFIG.name} pilot tariff is demo pricing, not truck
                certification. Final packed measurements are still required.
              </p>
            ) : null}
            {!agreementId && destination.pin && (
              <Button
                type="button"
                variant="outline"
                disabled={previewQuery.isFetching}
                onClick={() => void previewQuery.refetch()}
              >
                Refresh freight preview
              </Button>
            )}
          </div>
          {previewQuery.data &&
            !previewQuery.isFetching &&
            !previewQuery.isError && (
              <CheckoutPackingSummary preview={previewQuery.data} />
            )}
        </div>

        {/* Right Column: Financial Summary & Simulated Advance Action */}
        <div>
          <Card className="shadow-earth sticky top-24 overflow-hidden border border-[#165B33] bg-white">
            <CardHeader className="border-b-2 border-[#D7E4DC] bg-[#F0F5F2] p-4 pb-3">
              <div className="flex items-center justify-between">
                <CardTitle className="font-space text-base font-bold tracking-wide text-[#112218] uppercase">
                  Order Reconciliation
                </CardTitle>
              </div>
            </CardHeader>

            <CardContent className="space-y-3.5 p-4 font-mono text-xs">
              <div className="flex justify-between text-[#475D50]">
                <span>Wholesale Goods Subtotal:</span>
                <span className="num-tabular font-bold text-[#112218]">
                  {previewQuery.data
                    ? checkoutMoney(previewQuery.data.goodsSubtotalMinor)
                    : `₹${aggregateGoods.toLocaleString('en-IN')}`}
                </span>
              </div>

              <div className="flex justify-between text-[#104426]">
                <span className="flex items-center gap-1">
                  <Truck className="h-3.5 w-3.5 text-[#165B33]" />
                  Freight:
                </span>
                <span className="num-tabular font-bold">
                  {previewQuery.data
                    ? checkoutMoney(previewQuery.data.freightTotalMinor)
                    : 'Select delivery gate'}
                </span>
              </div>
              {previewQuery.data && (
                <>
                  <div className="flex justify-between">
                    <span>Total:</span>
                    <strong>
                      {checkoutMoney(previewQuery.data.totalMinor)}
                    </strong>
                  </div>
                  <div className="flex justify-between">
                    <span>20% Advance Due:</span>
                    <strong>
                      {checkoutMoney(previewQuery.data.advanceDueMinor)}
                    </strong>
                  </div>
                </>
              )}
            </CardContent>

            <CardFooter className="flex flex-col gap-2 p-4 pt-0">
              {agreementId ? (
                <>
                  <Button onClick={() => setAgreementOpen(true)}>
                    Open accepted order with freight
                  </Button>
                  <NegotiatedOrderCheckout
                    agreementId={agreementId}
                    businessId={businessId}
                    open={agreementOpen}
                    onOpenChange={setAgreementOpen}
                  />
                </>
              ) : (
                <SimulatedAdvanceModal
                  key={viewerScope}
                  cart={cart}
                  businessId={businessId}
                  destination={destination}
                  preview={previewQuery.data ?? null}
                  disabled={
                    cartQuery.isError ||
                    cartQuery.isFetching ||
                    previewQuery.isError ||
                    previewQuery.isFetching
                  }
                  disabledReasons={[
                    ...(cartQuery.isFetching
                      ? [
                          'The cart and prices are being refreshed. Wait for the current cart before continuing checkout.',
                        ]
                      : []),
                    ...(cartQuery.isError
                      ? [
                          'The cart could not be refreshed. Buyer: retry the cart read or return to the cart before checkout.',
                        ]
                      : []),
                    ...(previewQuery.isFetching
                      ? [
                          'Freight is being calculated. Wait for the current preview before checkout; if the request fails, use Refresh freight preview.',
                        ]
                      : []),
                    ...(previewQuery.isError
                      ? [
                          /packing/i.test(previewQuery.error.message)
                            ? 'Seller: repair and save the listing packing declaration. Buyer: refresh freight after the Seller confirms the correction.'
                            : 'Current freight is unavailable. Buyer: use Refresh freight preview and review the returned total before checkout.',
                        ]
                      : []),
                  ]}
                />
              )}

              <Button
                asChild
                variant="outline"
                className="w-full border border-[#D7E4DC] text-xs font-bold"
              >
                <Link href="/cart">Edit Cart Quantities</Link>
              </Button>
            </CardFooter>
          </Card>
        </div>
      </div>
    </div>
  );
}
