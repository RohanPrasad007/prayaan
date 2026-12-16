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
import { Skeleton } from '@vt/ui/components/skeleton';
import { DestinationSelector } from '@/features/checkout/components/destination-selector';
import { SimulatedAdvanceModal } from '@/features/checkout/components/simulated-advance-modal';
import { buildFilteredCartState } from '@/features/cart/utils';
import type { CheckoutDestination } from '@/types/service-contracts';
import { NegotiatedOrderCheckout } from '@/features/checkout/components/negotiated-order-checkout';
import {
  checkoutPreviewState,
  checkoutRecovery,
} from '@/features/checkout/preview-state';
import { destinationRequirements } from '@/features/checkout/action-guidance';
import { checkoutMoney } from '@/features/checkout/price-format';
import { CheckoutPackingSummary } from '@/features/packing/checkout-packing-summary';
import {
  useWorkflowError,
  useWorkflowLocale,
  useWorkflowMessages,
} from '@/i18n/workflow-messages';

export default function CheckoutPage() {
  const vt = useWorkflowMessages();
  const { user, status } = useAuth();
  const { activeBusinessId } = useWorkspace();
  const params = useSearchParams();
  const businessId = activeBusinessId || user?.business?.id || '';
  if (status !== 'authenticated' || !user?.id || !businessId)
    return <p className="p-6">{vt('m794b1279823a')} </p>;
  return (
    <ScopedCheckoutPage
      key={`${user.id}:${businessId}:${params?.get('offerId') ?? ''}:${params?.get('mode') ?? ''}`}
    />
  );
}
function ScopedCheckoutPage() {
  const vt = useWorkflowMessages();
  const searchParams = useSearchParams();
  const router = useRouter();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 15000);
    return () => clearInterval(timer);
  }, []);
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
      cart?.items.map((i) => [
        i.listingId,
        i.quantity,
        i.unitPriceMinor ?? i.unitPrice,
        i.lineSubtotalMinor ?? i.lineSubtotal,
        i.unitsPerPack,
      ]),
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
        <h2 className="font-space text-2xl font-bold">{vt('m3d9697f4729a')}</h2>
        <p>{vt('mb5ccb4983fcc')}</p>
        <Link href={`/orders/${existingOrder.orderId}`}>
          {vt('m45bf20b33411')}
        </Link>
      </div>
    );
  if (agreementId && existingOrderQuery.isError)
    return (
      <div
        role="alert"
        className="container mx-auto max-w-xl space-y-4 px-4 py-16 text-center"
      >
        <p>{vt('m8c4c582defb4')}</p>
        <Button onClick={() => void existingOrderQuery.refetch()}>
          {vt('m87cf4c59799f')}
        </Button>
      </div>
    );
  if (agreementId && existingOrderQuery.isPending)
    return (
      <p role="status" className="p-8">
        {vt('mea40f3abd7fd')}
      </p>
    );

  if (cartQuery.isPending) {
    return (
      <div className="container mx-auto max-w-5xl space-y-4 px-4 py-8">
        <Skeleton className="h-8 w-48" />
        <p role="status">{vt('m75ab2e8713e6')}</p>
        <Link href="/cart" className="underline">
          {vt('m8635bc473294')}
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
        {vt('m164b5a302e9b')}{' '}
        <Button
          type="button"
          variant="outline"
          onClick={() => void cartQuery.refetch()}
        >
          {vt('m942087cc2d41')}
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
          {vt('m05a83f185925')}
        </h2>
        <p className="text-sm text-[#475D50]">{vt('m7a6eb263eb37')}</p>
        <Button asChild className="shadow-stamp font-bold">
          <Link href="/catalogue">{vt('mf31826fb7d53')}</Link>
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
        <h2 className="font-space text-2xl font-bold">{vt('m43a548941b71')}</h2>
        <p>{vt('maa421d5c5533')}</p>
        <Button asChild variant="outline">
          <Link href="/cart">{vt('m8ff6dab5eafa')}</Link>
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
        <h2 className="font-space text-2xl font-bold">{vt('m695d1ccf0ed8')}</h2>
        <p>{vt('m2e7fbba1b1a1')}</p>
        <Button asChild>
          <Link href="/cart">{vt('m8ff6dab5eafa')}</Link>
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
        <h2 className="font-space text-2xl font-bold">{vt('m2c1f2b1701a8')}</h2>
        <p>{vt('m5b6a01f4bb13')}</p>
        <Button asChild>
          <Link href="/cart">{vt('m8ff6dab5eafa')}</Link>
        </Button>
      </div>
    );
  }

  const gateReady = destinationRequirements(destination).length === 0;
  const previewState = checkoutPreviewState(
    previewQuery.data,
    businessId,
    previewQuery.isFetching,
    previewQuery.isError || cartQuery.isError,
    now,
  );
  const currentPreview =
    previewState === 'ready' && !cartQuery.isFetching
      ? previewQuery.data
      : undefined;
  const previewReady = Boolean(currentPreview);
  const goodsMoney = new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
  }).format(cart.totalGoodsAmount);
  const confirmationReady =
    gateReady &&
    !cartQuery.isError &&
    !cartQuery.isFetching &&
    (Boolean(agreementId) || previewReady);
  const steps = [
    {
      title: 'Delivery',
      detail: gateReady
        ? 'Gate & receiver confirmed'
        : 'Confirm gate & receiver',
      done: gateReady,
    },
    {
      title: 'Goods & freight',
      detail: agreementId
        ? 'Accepted terms retained'
        : previewReady
          ? 'Current preview ready'
          : 'Review packing & road preview',
      done: agreementId ? gateReady : previewReady,
    },
    {
      title: agreementId ? 'Open order' : 'Confirm demo advance',
      detail: confirmationReady ? 'Ready to review' : 'Finish the checks first',
      done: false,
    },
  ];
  const currentStep = steps.findIndex((s) => !s.done);
  return (
    <div className="container mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      <nav
        aria-label={vt('m2bd873d6c734')}
        className="flex gap-2 text-xs text-[#526A5B]"
      >
        <Link href="/dashboard">{vt('m67b696468610')}</Link>
        <span>/</span>
        <Link href="/cart">{vt('m6d2d59aed44f')}</Link>
        <span>/</span>
        <span>{vt('m99e71f48c48f')}</span>
      </nav>
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-[#112218]">
            {vt('m99e71f48c48f')}{' '}
          </h1>
          <p className="mt-2 text-sm text-[#526A5B]">
            {agreementId ? vt('mbd331d5ede44') : vt('mceaabf8fac2e')}
          </p>
        </div>
        <Button asChild variant="outline" className="h-11">
          <Link href="/cart">
            <ArrowLeft aria-hidden className="mr-1 h-4 w-4" />
            {vt('m3f1098bd0f49')}{' '}
          </Link>
        </Button>
      </header>
      <ol aria-label={vt('m556239c480cd')} className="grid grid-cols-3 gap-2">
        {steps.map((step, index) => (
          <li
            key={step.title}
            aria-current={currentStep === index ? 'step' : undefined}
            aria-label={`${step.title}: ${step.detail}`}
            className={`flex flex-col items-start gap-2 rounded-xl border p-3 sm:flex-row sm:items-center sm:gap-3 ${currentStep === index ? 'border-[#165B33] bg-[#E6F4EC]' : 'border-[#D7E4DC] bg-white'}`}
          >
            <span
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#D7E4DC] text-sm font-semibold text-[#104426]"
              aria-hidden
            >
              {step.done ? '✓' : index + 1}
            </span>
            <div>
              <p className="text-sm font-semibold">
                {index + 1}. {step.title}
              </p>
              <p className="mt-0.5 hidden text-xs text-[#526A5B] sm:block">
                {step.detail}
              </p>
            </div>
          </li>
        ))}
      </ol>
      {cartQuery.isError && (
        <div
          role="alert"
          className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm"
        >
          <p>{vt('me0f7d598b746')} </p>
          <Button
            type="button"
            variant="outline"
            className="mt-2 h-11"
            onClick={() => void cartQuery.refetch()}
          >
            {vt('m809a84751516')}
          </Button>
        </div>
      )}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-3">
        <div className="min-w-0 space-y-6 lg:col-span-2">
          <section aria-labelledby="checkout-delivery">
            <h2 id="checkout-delivery" className="mb-3 text-lg font-semibold">
              {vt('me0dca23fbc67')}{' '}
            </h2>
            <DestinationSelector
              businessId={businessId}
              destination={destination}
              onDestinationChange={setDestination}
            />
          </section>
          <section aria-labelledby="checkout-review" className="space-y-4">
            <h2 id="checkout-review" className="text-lg font-semibold">
              {vt('m1c2a104ae47f')}{' '}
            </h2>
            <div className="overflow-hidden rounded-xl border border-[#D7E4DC] bg-white">
              <div className="border-b bg-[#F0F5F2] p-4">
                <h3 className="font-semibold">
                  {agreementId ? vt('m4e9acf04fb0b') : vt('m4a6982abd382')}
                </h3>
                <p className="mt-1 text-xs text-[#526A5B]">
                  {agreementId ? vt('mbc1bd5053d31') : vt('mf7b10f8385b8')}
                </p>
              </div>
              <ul className="divide-y divide-[#D7E4DC]">
                {cart.items.map((item) => (
                  <li
                    key={item.id}
                    className="flex flex-wrap justify-between gap-3 p-4"
                  >
                    <div className="min-w-0">
                      <p className="font-medium break-words">
                        {item.title || vt('m873bedbd7b73')}
                      </p>
                      <p className="mt-1 text-sm text-[#526A5B]">
                        {item.sellerBusinessName || vt('m065580b69530')} ·{' '}
                        {item.quantityText ?? item.quantity}{' '}
                        {item.unit || vt('mdf74dfc6040f')}
                      </p>
                    </div>
                    <p className="font-medium tabular-nums">
                      {typeof item.lineSubtotal === 'number'
                        ? new Intl.NumberFormat('en-IN', {
                            style: 'currency',
                            currency: 'INR',
                          }).format(item.lineSubtotal)
                        : vt('m076fbbcd4bf5')}
                    </p>
                  </li>
                ))}
              </ul>
            </div>
            <div className="space-y-3 rounded-xl border border-[#D7E4DC] bg-white p-4 text-sm">
              <h3 className="flex items-center gap-2 font-semibold">
                <Truck aria-hidden className="h-4 w-4 text-[#165B33]" />
                {agreementId ? vt('m7036b8a83803') : vt('m9d26dcc1f02c')}
              </h3>
              {agreementId ? (
                <p className="text-[#526A5B]">{vt('m1997f09c1f55')} </p>
              ) : !destination.pin ? (
                <p>{vt('m82a754fbe9e3')}</p>
              ) : previewState === 'refreshing' ? (
                <p role="status">{vt('maee3fb7aaabb')} </p>
              ) : previewQuery.isError ? (
                <div
                  role="alert"
                  className="space-y-2 rounded-lg bg-amber-50 p-3 text-amber-900"
                >
                  <p>{previewQuery.error.message}</p>
                  <p>{checkoutRecovery(previewQuery.error.message)}</p>
                </div>
              ) : previewState === 'expired' ? (
                <p role="status" className="text-amber-900">
                  {vt('m646127bfde16')}{' '}
                </p>
              ) : previewState === 'scope_mismatch' ? (
                <p role="alert">{vt('m9ccf5812a997')} </p>
              ) : currentPreview ? (
                <>
                  <p className="text-[#526A5B]">{vt('ma7981366f2d8')} </p>
                  <details className="text-xs text-[#526A5B]">
                    <summary className="cursor-pointer py-1">
                      {vt('mf187ff32e5b8')}{' '}
                    </summary>
                    <p className="mt-2">
                      {BRAND_CONFIG.name} {vt('mbb66ea255d68')}{' '}
                    </p>
                  </details>
                </>
              ) : null}
              {!agreementId && destination.pin && (
                <Button
                  type="button"
                  variant="outline"
                  className="h-11"
                  disabled={
                    previewQuery.isFetching ||
                    cartQuery.isFetching ||
                    cartQuery.isError
                  }
                  onClick={() => void previewQuery.refetch()}
                >
                  {vt('me7400171b97f')}{' '}
                </Button>
              )}
            </div>
            {currentPreview && (
              <CheckoutPackingSummary
                preview={currentPreview}
                productNames={Object.fromEntries(
                  cart.items.map((i) => [i.listingId, i.title]),
                )}
                sellerNames={Object.fromEntries(
                  cart.items.map((i) => [i.sellerId, i.sellerBusinessName]),
                )}
              />
            )}
          </section>
        </div>
        <aside
          aria-labelledby="checkout-confirm"
          className="min-w-0 space-y-4 rounded-xl border border-[#D7E4DC] bg-white p-5 shadow-sm lg:sticky lg:top-24"
        >
          <h2 id="checkout-confirm" className="text-lg font-semibold">
            3. {agreementId ? vt('m71a3ab346cdf') : vt('mda29bde12009')}
          </h2>
          <p className="text-xs text-[#526A5B]">
            {agreementId ? vt('mff2cbb2a816d') : vt('m7328d05a4944')}
          </p>
          <dl className="space-y-3 border-y border-[#D7E4DC] py-4 text-sm">
            <div className="flex justify-between gap-3">
              <dt>{vt('m735935e2a82e')}</dt>
              <dd className="font-semibold tabular-nums">
                {currentPreview
                  ? checkoutMoney(currentPreview.goodsSubtotalMinor)
                  : goodsMoney}
              </dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt>{vt('mb38a55cc96bc')}</dt>
              <dd className="text-right font-medium tabular-nums">
                {currentPreview
                  ? checkoutMoney(currentPreview.freightTotalMinor)
                  : agreementId
                    ? vt('m7d3d2196fcca')
                    : previewState === 'expired'
                      ? vt('m3ce68316f440')
                      : vt('mce73adb41056')}
              </dd>
            </div>
            <div className="flex justify-between gap-3 border-t border-[#D7E4DC] pt-3">
              <dt>{vt('m4261e7b57995')}</dt>
              <dd className="text-lg font-semibold text-[#104426] tabular-nums">
                {currentPreview
                  ? checkoutMoney(currentPreview.totalMinor)
                  : vt('mca1844969742')}
              </dd>
            </div>
            {currentPreview && (
              <div className="flex justify-between gap-3">
                <dt>{vt('mefc36edb295a')}</dt>
                <dd className="font-semibold tabular-nums">
                  {checkoutMoney(currentPreview.advanceDueMinor)}
                </dd>
              </div>
            )}
          </dl>
          {agreementId ? (
            <>
              <p role="status" className="text-sm text-[#526A5B]">
                {gateReady ? vt('m1f7e88d96bd2') : vt('mfffce28b4ecf')}
              </p>
              <Button
                className="min-h-11 w-full whitespace-normal"
                disabled={!confirmationReady}
                onClick={() => setAgreementOpen(true)}
              >
                {vt('m5a31e405f989')}{' '}
              </Button>
              <NegotiatedOrderCheckout
                agreementId={agreementId}
                businessId={businessId}
                open={agreementOpen}
                onOpenChange={setAgreementOpen}
                confirmedDestination={destination}
              />
            </>
          ) : (
            <SimulatedAdvanceModal
              key={viewerScope}
              cart={cart}
              businessId={businessId}
              destination={destination}
              preview={previewQuery.data ?? null}
              compactHelp
              disabled={
                cartQuery.isError ||
                cartQuery.isFetching ||
                previewQuery.isError ||
                previewQuery.isFetching
              }
              disabledReasons={[
                ...(cartQuery.isFetching
                  ? ['Buyer: wait for the current cart prices and quantities.']
                  : []),
                ...(cartQuery.isError
                  ? ['Buyer: retry cart refresh before checkout.']
                  : []),
                ...(previewQuery.isFetching
                  ? ['Freight calculation is in progress.']
                  : []),
                ...(previewQuery.isError
                  ? [checkoutRecovery(previewQuery.error.message)]
                  : []),
              ]}
            />
          )}
          <Button asChild variant="outline" className="h-11 w-full">
            <Link href="/cart">{vt('mfb8d252850f3')}</Link>
          </Button>
        </aside>
      </div>
    </div>
  );
}
