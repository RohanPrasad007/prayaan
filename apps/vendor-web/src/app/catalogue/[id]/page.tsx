'use client';
import { BusinessReviews } from '@/features/reviews/business-reviews';

import React, { use } from 'react';
import Link from 'next/link';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowLeft,
  MapPin,
  ShieldCheck,
  Truck,
  Boxes,
  Calendar,
  Clock,
  Package,
  Loader2,
} from 'lucide-react';
import { catalogueService } from '@/services';
import { vendorPublicEnv } from '@/env/client';
import { useAuth } from '@/features/auth/auth-context';
import { useWorkspace } from '@/features/workspace/workspace-context';
import { vendorQueryKeys } from '@/features/query/keys';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { BenchmarkComparisonCard } from '@/features/catalogue/components/benchmark-comparison-card';
import { OfficialMandiReference } from '@/features/catalogue/components/official-mandi-reference';
import { ProductProcurementCard } from '@/features/catalogue/components/product-procurement-card';
import { UnitConversion } from '@/features/wholesale/unit-conversion';
import { SaleUnitDetails } from '@/features/wholesale/sale-unit-details';

interface ProductDetailPageProps {
  params: Promise<{ id: string }>;
}

export default function ProductDetailPage({ params }: ProductDetailPageProps) {
  const { id } = use(params);
  const { user, status } = useAuth();
  const { activeBusinessId } = useWorkspace();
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
        Sign in to view this lot.{' '}
        <Link href="/login" className="underline">
          Go to sign in
        </Link>
      </p>
    );
  }
  if (status === 'authenticated' && !businessId) {
    return (
      <p role="alert" className="container mx-auto px-4 py-8">
        Select an active business to view this lot.
      </p>
    );
  }
  if (productQuery.isPending) {
    return (
      <div className="container mx-auto space-y-3 px-4 py-24 text-center">
        <Loader2 className="mx-auto h-8 w-8 animate-spin text-primary" />
        <p className="font-mono text-sm text-muted-foreground">
          Loading consignment details...
        </p>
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
            ? 'Lot unavailable'
            : 'Lot Not Found'}
        </h2>
        <p className="font-sans text-sm text-muted-foreground">
          {productQuery.isError && !notFound ? (
            productQuery.error.message
          ) : (
            <>
              The requested agricultural listing with reference code{' '}
              <code className="font-mono text-primary">&ldquo;{id}&rdquo;</code>{' '}
              could not be located in the current mandi feed.
            </>
          )}
        </p>
        {productQuery.isError && !notFound && (
          <Button onClick={() => void productQuery.refetch()}>Retry</Button>
        )}
        <Button asChild variant="outline">
          <Link href="/catalogue">
            <ArrowLeft className="mr-1.5 h-4 w-4" /> Return to Catalogue
          </Link>
        </Button>
      </div>
    );
  }

  const product = productQuery.data;
  const isOutOfStock =
    product.supplyMode !== 'ON_DEMAND' &&
    (product.availableQuantity <= 0 || product.status === 'out_of_stock');

  return (
    <div className="container mx-auto max-w-6xl space-y-6 px-4 py-6 sm:px-6 sm:py-8">
      {/* Breadcrumb Navigation & Back Link */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <nav
          aria-label="Breadcrumb"
          className="flex items-center gap-2 font-mono text-xs text-muted-foreground"
        >
          <Link
            href="/dashboard"
            className="transition-colors hover:text-primary"
          >
            Dashboard
          </Link>
          <span>/</span>
          <Link
            href="/catalogue"
            className="transition-colors hover:text-primary"
          >
            Catalogue
          </Link>
          <span>/</span>
          <span className="font-bold text-[#165B33] uppercase">
            {product.commodity}
          </span>
          <span>/</span>
          <span className="max-w-xs truncate font-bold text-[#112218]">
            {product.title}
          </span>
        </nav>

        <Button
          asChild
          variant="outline"
          size="sm"
          className="h-8 self-start border border-[#D7E4DC] font-mono text-xs font-bold sm:self-auto"
        >
          <Link href="/catalogue">
            <ArrowLeft className="mr-1.5 h-3.5 w-3.5" /> Back to Catalogue
          </Link>
        </Button>
      </div>

      {/* Hero Title & Seller Header */}
      <div className="space-y-3 border-b-2 border-[#D7E4DC] pb-4">
        <div className="flex flex-wrap items-center gap-2">
          <Badge
            variant="secondary"
            className="border border-[#165B33] bg-[#E6F4EC] font-mono text-xs font-bold text-[#104426] uppercase"
          >
            {product.commodity}
          </Badge>
          {product.variety && (
            <Badge
              variant="outline"
              className="border-[#D7E4DC] bg-white font-mono text-xs text-[#475D50]"
            >
              Variety: {product.variety}
            </Badge>
          )}
          <Badge
            variant={isOutOfStock ? 'destructive' : 'outline'}
            className="font-mono text-xs uppercase"
          >
            {product.supplyMode === 'ON_DEMAND'
              ? 'Declared on-demand supply'
              : isOutOfStock
                ? 'Lot Exhausted (0 Available)'
                : 'Active Mandi Lot'}
          </Badge>
        </div>

        <h1 className="font-space text-2xl font-bold tracking-tight text-[#112218] sm:text-4xl">
          {product.title}
        </h1>

        {/* Origin and Verified Merchant Info */}
        <div className="flex flex-wrap items-center gap-3 text-xs text-[#475D50] sm:text-sm">
          <div className="flex items-center gap-1.5 font-medium">
            <MapPin className="h-4 w-4 shrink-0 text-[#165B33]" />
            <span>{product.originLocation}</span>
          </div>

          <span className="text-[#D7E4DC]">•</span>

          <div className="flex items-center gap-1.5 font-medium text-[#112218]">
            <ShieldCheck className="h-4 w-4 shrink-0 text-[#15803D]" />
            <span>
              Supplier: <strong>{product.sellerBusinessName}</strong>
            </span>
          </div>

          <span className="text-[#D7E4DC]">•</span>

          {/* Merchant Verification Badge */}
          <Badge
            variant="outline"
            className="border-[#15803D] bg-[#F4F9F4] px-2 py-0 font-mono text-[10px] text-[#15803D]"
          >
            Listed Supplier
          </Badge>
        </div>
      </div>

      <BusinessReviews
        businessId={product.sellerId}
        label={product.sellerBusinessName || 'Seller business'}
      />
      {/* Main Two-Column Layout */}
      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-3">
        {/* Left Column (Specs, Benchmark, Logistics) */}
        <div className="space-y-6 lg:col-span-2">
          {/* APMC Benchmark Segregated Presentation */}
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
          <SaleUnitDetails
            unit={product.unit}
            unitsPerPack={product.unitsPerPack}
            quantity={product.minimumOrderQuantity}
          />
          <UnitConversion
            unit={product.unit}
            quantity={product.minimumOrderQuantity}
            userId={status === 'authenticated' ? (user?.id ?? '') : ''}
            businessId={businessId}
          />

          {/* Specification Details Card */}
          <Card className="shadow-earth-sm border border-[#D7E4DC] bg-white">
            <CardHeader className="border-b border-[#D7E4DC] p-4 pb-3">
              <CardTitle className="font-space flex items-center gap-2 text-base font-bold text-[#112218]">
                <Boxes className="h-4 w-4 text-[#165B33]" />
                Commodity &amp; Packaging Specifications
              </CardTitle>
            </CardHeader>

            <CardContent className="space-y-4 p-4">
              {product.description && (
                <div className="rounded border border-[#D7E4DC] p-3 text-sm">
                  <h3 className="font-bold">Seller listing notes</h3>
                  <p className="whitespace-pre-wrap">{product.description}</p>
                </div>
              )}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {product.category && (
                  <div className="rounded border border-[#D7E4DC] bg-[#F0F5F2] p-3 font-mono">
                    <span className="block text-[10px] text-[#526A5B] uppercase">
                      B2B Category
                    </span>
                    <span className="block truncate text-sm font-bold text-[#112218]">
                      {product.category}
                    </span>
                  </div>
                )}

                {product.subcategory && (
                  <div className="rounded border border-[#D7E4DC] bg-[#F0F5F2] p-3 font-mono">
                    <span className="block text-[10px] text-[#526A5B] uppercase">
                      Subcategory
                    </span>
                    <span className="block truncate text-sm font-bold text-[#112218]">
                      {product.subcategory}
                    </span>
                  </div>
                )}

                <div className="rounded border border-[#D7E4DC] bg-[#F0F5F2] p-3 font-mono">
                  <span className="block text-[10px] text-[#526A5B] uppercase">
                    Standardized Unit
                  </span>
                  <span className="text-sm font-bold text-[#112218]">
                    {product.unit}
                  </span>
                </div>

                <div className="rounded border border-[#D7E4DC] bg-[#F0F5F2] p-3 font-mono">
                  <span className="block text-[10px] text-[#526A5B] uppercase">
                    Quality Grade
                  </span>
                  <span className="text-sm font-bold text-[#112218]">
                    {product.grade || 'Not provided'}
                  </span>
                </div>

                <div className="rounded border border-[#D7E4DC] bg-[#F0F5F2] p-3 font-mono">
                  <span className="block text-[10px] text-[#526A5B] uppercase">
                    Packaging Type
                  </span>
                  <span className="text-sm font-bold text-[#112218]">
                    {product.packagingType}
                  </span>
                </div>

                <div className="rounded border border-[#D7E4DC] bg-[#F0F5F2] p-3 font-mono">
                  <span className="block text-[10px] text-[#526A5B] uppercase">
                    Available Volume
                  </span>
                  <span className="num-tabular text-sm font-bold text-[#112218]">
                    {product.availableQuantity.toLocaleString()} {product.unit}
                  </span>
                </div>

                <div className="rounded border border-[#D7E4DC] bg-[#F0F5F2] p-3 font-mono">
                  <span className="block text-[10px] text-[#526A5B] uppercase">
                    Minimum Order (MOQ)
                  </span>
                  <span className="num-tabular text-sm font-bold text-[#112218]">
                    {product.minimumOrderQuantity.toLocaleString()}{' '}
                    {product.unit}
                  </span>
                </div>

                <div className="rounded border border-[#D7E4DC] bg-[#F0F5F2] p-3 font-mono">
                  <span className="block text-[10px] text-[#526A5B] uppercase">
                    Listing Reference
                  </span>
                  <span className="text-sm font-bold text-[#104426]">
                    {product.id}
                  </span>
                </div>
              </div>

              {/* Pack details & handling specs */}
              {(product.recommendedPack || product.handlingStorage) && (
                <div className="space-y-2 rounded border border-[#D7E4DC] bg-[#F0F5F2] p-3 font-mono text-xs">
                  {product.recommendedPack && (
                    <div>
                      <span className="block text-[10px] font-bold text-[#104426] uppercase">
                        Standard Packaging Configuration:
                      </span>
                      <span className="text-[#112218]">
                        {product.recommendedPack}
                      </span>
                    </div>
                  )}
                  {product.handlingStorage && (
                    <div>
                      <span className="block text-[10px] font-bold text-[#104426] uppercase">
                        Handling &amp; Storage Protocols:
                      </span>
                      <span className="text-[#475D50]">
                        {product.handlingStorage}
                      </span>
                    </div>
                  )}
                </div>
              )}

              {/* Timestamp & Feed verification */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#D7E4DC] pt-2 font-mono text-xs text-[#526A5B]">
                <div className="flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5" />
                  <span>
                    Listed:{' '}
                    {new Date(product.createdAt).toLocaleDateString('en-IN', {
                      dateStyle: 'medium',
                    })}
                  </span>
                </div>
                {product.lastPriceUpdatedAt && (
                  <div className="flex items-center gap-1.5">
                    <Clock className="h-3.5 w-3.5" />
                    <span>
                      Price Updated:{' '}
                      {new Date(product.lastPriceUpdatedAt).toLocaleTimeString(
                        'en-IN',
                        { hour: '2-digit', minute: '2-digit' },
                      )}
                    </span>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Freight & Pooled Consignment Eligibility Card */}
          <Card className="shadow-earth-sm border border-[#D7E4DC] bg-white">
            <CardHeader className="border-b border-[#D7E4DC] p-4 pb-3">
              <CardTitle className="font-space flex items-center gap-2 text-base font-bold text-[#112218]">
                <Truck className="h-4 w-4 text-[#165B33]" />
                Corridor Freight &amp; Transport Coordination
              </CardTitle>
            </CardHeader>

            <CardContent className="space-y-3 p-4">
              <div className="flex items-start gap-3 rounded border border-[#D7E4DC] bg-[#F0F5F2] p-3">
                <div className="mt-0.5 shrink-0 rounded border border-[#165B33] bg-[#E6F4EC] p-1.5 text-[#104426]">
                  <Truck className="h-4 w-4" />
                </div>
                <div className="space-y-1 text-xs">
                  <span className="font-space block font-bold text-[#112218]">
                    Shared transport subject to route check
                  </span>
                  <p className="leading-relaxed text-[#475D50]">
                    Pooling eligibility is checked after booking against the
                    confirmed gates, cargo readiness, compatible vehicle
                    capacity and current truck route. Listing availability alone
                    does not confirm an available carrier.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2 font-mono text-xs text-[#475D50] sm:grid-cols-2">
                <div className="flex items-center justify-between rounded border border-[#D7E4DC] bg-white p-2.5">
                  <span>Dispatch Point:</span>
                  <strong className="text-[#112218]">
                    {product.originLocation}
                  </strong>
                </div>
                <div className="flex items-center justify-between rounded border border-[#D7E4DC] bg-white p-2.5">
                  <span>Transit Readiness:</span>
                  <strong className="text-[#15803D]">
                    Seller confirmation required
                  </strong>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Right Column (Procurement, Order Stepper & Negotiation) */}
        <div className="space-y-4">
          <ProductProcurementCard product={product} />
        </div>
      </div>
    </div>
  );
}
