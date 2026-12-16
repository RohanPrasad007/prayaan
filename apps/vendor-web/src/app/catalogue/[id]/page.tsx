'use client';
import { use } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { ArrowLeft, MapPin, Package, Loader2 } from 'lucide-react';
import { catalogueService } from '@/services';
import { useAuth } from '@/features/auth/auth-context';
import { useWorkspace } from '@/features/workspace/workspace-context';
import { vendorQueryKeys } from '@/features/query/keys';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { BusinessReviews } from '@/features/reviews/business-reviews';
import { BenchmarkComparisonCard } from '@/features/catalogue/components/benchmark-comparison-card';
import { OfficialMandiReference } from '@/features/catalogue/components/official-mandi-reference';
import { ProductProcurementCard } from '@/features/catalogue/components/product-procurement-card';
import { UnitConversion } from '@/features/wholesale/unit-conversion';
import {
  safeCatalogueReturn,
  shippingPacking,
} from '@/features/catalogue/catalogue-view';
import {
  useWorkflowError,
  useWorkflowLocale,
  useWorkflowMessages,
  useWorkflowPresentation,
} from '@/i18n/workflow-messages';

interface ProductDetailPageProps {
  params: Promise<{ id: string }>;
}
export default function ProductDetailPage({ params }: ProductDetailPageProps) {
  const workflowError = useWorkflowError();

  const workflowText = useWorkflowPresentation();

  const workflowLocale = useWorkflowLocale();

  const vt = useWorkflowMessages();

  const { id } = use(params);
  const { user, status } = useAuth();
  const { activeBusinessId } = useWorkspace();
  const searchParams = useSearchParams();
  const returnTo = safeCatalogueReturn(searchParams.get('returnTo'));
  const businessId = activeBusinessId || user?.business?.id || '';
  const productQuery = useQuery({
    queryKey: vendorQueryKeys.catalogueProduct(user?.id ?? '', businessId, id),
    queryFn: () => catalogueService.getProductById(id),
    enabled: status === 'authenticated' && Boolean(user?.id && businessId),
    refetchOnMount: 'always',
    retry: false,
  });

  if (status === 'unauthenticated' || status === 'expired') {
    return (
      <p className="container mx-auto px-4 py-8">
        {vt('m60da928e97a3')}{' '}
        <Link href="/login" className="underline">
          {vt('m27a0d553bf29')}
        </Link>
      </p>
    );
  }
  if (status === 'authenticated' && !businessId) {
    return (
      <p role="alert" className="container mx-auto px-4 py-8">
        {vt('m417c9abd084c')}
      </p>
    );
  }
  if (productQuery.isPending) {
    return (
      <div className="container mx-auto space-y-3 px-4 py-24 text-center">
        <Loader2 className="mx-auto h-8 w-8 animate-spin text-primary" />
        <p className="text-sm text-muted-foreground">{vt('m8402c61dae01')}</p>
      </div>
    );
  }

  const notFound =
    productQuery.error &&
    typeof productQuery.error === 'object' &&
    'status' in productQuery.error &&
    productQuery.error.status === 404;
  if (productQuery.isError || !productQuery.data) {
    return (
      <div className="container mx-auto max-w-xl space-y-4 px-4 py-16 text-center">
        <div className="shadow-stamp-sm mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-primary/25 bg-accent text-primary">
          <Package className="h-6 w-6" />
        </div>
        <h2 className="font-space text-2xl font-bold text-foreground">
          {productQuery.isError && !notFound
            ? vt('mebce1277cb84')
            : vt('m0a4613db0e15')}
        </h2>
        <p className="font-sans text-sm text-muted-foreground">
          {productQuery.isError && !notFound ? (
            workflowError(productQuery.error)
          ) : (
            <>
              {vt('m59761e3503a9')}{' '}
              <code className="font-mono text-primary">
                {vt('mc2dcdc8db2cd')}
                {id}
                {vt('md1fc8381e22d')}
              </code>{' '}
              {vt('m0b44b4d395da')}
            </>
          )}
        </p>
        {productQuery.isError && !notFound && (
          <Button onClick={() => void productQuery.refetch()}>
            {vt('m942087cc2d41')}
          </Button>
        )}
        <Button asChild variant="outline">
          <Link href={returnTo}>
            <ArrowLeft className="mr-1.5 h-4 w-4" /> {vt('m795d6fc9bcf5')}
          </Link>
        </Button>
      </div>
    );
  }

  const product = productQuery.data;
  const packing = shippingPacking(product),
    pickup = product.pickupLocation;
  const date = Date.parse(product.createdAt);
  const availability =
    product.status === 'draft'
      ? 'Draft'
      : product.status === 'inactive'
        ? 'Unavailable'
        : product.supplyMode === 'ON_DEMAND'
          ? 'Made to order'
          : product.availableQuantity < product.minimumOrderQuantity
            ? 'Out of stock'
            : 'In stock';
  return (
    <div className="mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      <Button asChild variant="ghost" className="min-h-11 px-0">
        <Link href={returnTo}>
          <ArrowLeft className="mr-2 h-4 w-4" />
          {vt('m76a2f669b43a')}
        </Link>
      </Button>
      <header className="space-y-3">
        <div className="flex flex-wrap gap-2">
          <Badge variant="outline">{workflowText(availability)}</Badge>
          {product.productType && (
            <Badge variant="secondary">{product.productType}</Badge>
          )}
        </div>
        <h1 className="text-3xl font-semibold tracking-tight break-words sm:text-4xl">
          {product.title}
        </h1>
        <p className="text-base">
          {vt('m928a5282613b')}{' '}
          <strong>{product.sellerBusinessName || vt('m065580b69530')}</strong>
        </p>
        <p className="flex items-start gap-2 text-sm text-muted-foreground">
          <MapPin className="mt-0.5 h-4 w-4 shrink-0" />
          {product.originLocation || vt('mfafe35aa9525')}
        </p>
      </header>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0 lg:col-start-2 lg:row-start-1">
          <ProductProcurementCard
            product={product}
            fresh={!productQuery.isFetching}
          />
        </div>
        <div className="min-w-0 space-y-5 lg:col-start-1 lg:row-start-1">
          <section
            aria-label={vt('m5dd0e61daaf1')}
            className="space-y-4 rounded-xl border bg-white p-5"
          >
            <h2 className="text-lg font-semibold">{vt('m5ea44e2223c4')}</h2>
            <div className="rounded-lg bg-[#F0F5F2] p-4">
              <p className="font-semibold">
                {vt('m928a5282613b')} {product.unit}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                {vt('mf15f3738efd9')}
              </p>
            </div>
            <h3 className="font-medium">{workflowText(packing.title)}</h3>
            <p className="text-sm">{workflowText(packing.detail)}</p>
            {packing.measurements && (
              <p className="text-sm text-muted-foreground">
                {workflowText(packing.measurements)}
              </p>
            )}
            <p className="text-sm text-muted-foreground">
              {vt('m39b806ff6e71')}
            </p>
          </section>
          <section
            aria-label={vt('mb6b4d72ca299')}
            className="space-y-4 rounded-xl border bg-white p-5"
          >
            <h2 className="text-lg font-semibold">{vt('m14392fbf1bf7')}</h2>
            <p className="font-medium">
              {pickup?.address || product.originLocation || vt('mdec97bb9b1aa')}
            </p>
            {pickup?.city &&
              pickup.city !== (pickup.address || product.originLocation) && (
                <p className="text-sm text-muted-foreground">{pickup.city}</p>
              )}
            <p className="text-sm">
              {pickup?.confirmed
                ? vt('m8b62b67b0235', {
                    v0: pickup.gateVersion
                      ? ` · gate version ${pickup.gateVersion}`
                      : '',
                  })
                : vt('mca550f336f83')}
            </p>
            <div className="border-t pt-4">
              <h3 className="font-medium">{vt('me4fa8d6cc7f6')}</h3>
              <p className="mt-2 text-sm text-muted-foreground">
                {vt('mdf8b6754f3e6')}
              </p>
              <p className="mt-2 text-sm">
                {vt('m33fc1ec608ab')} <strong>{vt('m07bac7c1925d')}</strong>
              </p>
            </div>
          </section>
          {product.description && (
            <section className="space-y-3 rounded-xl border bg-white p-5">
              <h2 className="text-lg font-semibold">{vt('m6de2d3c4af70')}</h2>
              <p className="text-sm break-words whitespace-pre-wrap">
                {product.description}
              </p>
            </section>
          )}
          <details className="rounded-xl border bg-white p-5">
            <summary className="min-h-6 cursor-pointer font-semibold">
              {vt('m4c246c633818')}
            </summary>
            <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-2">
              {[
                ['Category', product.category || 'Not recorded'],
                ['Subcategory', product.subcategory || 'Not recorded'],
                ['Variety', product.variety || 'Not recorded'],
                ['Grade', product.grade || 'Not recorded'],
                [
                  'Listed',
                  Number.isFinite(date)
                    ? new Date(date).toLocaleDateString(workflowLocale, {
                        dateStyle: 'medium',
                      })
                    : 'Date unavailable',
                ],
                ['Listing reference', product.id],
              ].map(([label, value]) => (
                <div key={label}>
                  <dt className="text-muted-foreground">
                    {workflowText(label)}
                  </dt>
                  <dd className="mt-1 font-medium break-words">{value}</dd>
                </div>
              ))}
            </dl>
            {product.handlingStorage && (
              <p className="mt-4 text-sm">
                {vt('m803717a6c355')} {product.handlingStorage}
              </p>
            )}
          </details>
          <details className="rounded-xl border bg-white p-5">
            <summary className="min-h-6 cursor-pointer font-semibold">
              {vt('m7aa1ced19f77')}
            </summary>
            <div className="mt-4 space-y-4">
              <BenchmarkComparisonCard
                askingPrice={product.sellerAskingPricePerUnit}
                unit={product.unit}
                benchmark={product.marketBenchmark}
              />
              <OfficialMandiReference
                commodityId={product.commodityId}
                state={product.originState}
                unit={product.unit}
                userId={user?.id ?? ''}
                businessId={businessId}
              />
              <UnitConversion
                unit={product.unit}
                quantity={product.minimumOrderQuantity}
                userId={status === 'authenticated' ? (user?.id ?? '') : ''}
                businessId={businessId}
              />
            </div>
          </details>
          <details className="rounded-xl border bg-white p-5">
            <summary className="min-h-6 cursor-pointer font-semibold">
              {vt('m4cb862a77ede')}
            </summary>
            <div className="mt-4">
              <BusinessReviews
                businessId={product.sellerId}
                label={product.sellerBusinessName || vt('me4581e4d0bd9')}
              />
            </div>
          </details>
        </div>
      </div>
    </div>
  );
}
