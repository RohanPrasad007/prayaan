'use client';

import React from 'react';
import Link from 'next/link';
import { ProductListing } from '@/types/product';
import {
  Card,
  CardContent,
  CardFooter,
  CardHeader,
} from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  MapPin,
  TrendingUp,
  TrendingDown,
  ShoppingCart,
  Eye,
  Edit3,
  Truck,
  Sparkles,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useWorkspace } from '@/features/workspace/workspace-context';
import { NegotiationModal } from '@/features/catalogue/components/negotiation-modal';
import { formatInr, formatQuantity } from '@vt/ui/lib/format';

export function EditListingButton({ productId }: { productId: string }) {
  return (
    <Button
      asChild
      size="sm"
      className="flex-1 bg-primary font-mono text-xs font-semibold text-primary-foreground shadow-xs hover:bg-[#104426]"
    >
      <Link href="/listings">
        <Edit3 className="mr-1 h-3.5 w-3.5" />
        Edit Daily Rate / Update Stock
      </Link>
    </Button>
  );
}

export function RequestQuoteButton({
  productId,
  disabled,
  onAddToCart,
}: {
  productId: string;
  disabled?: boolean;
  onAddToCart?: (productId: string) => void;
}) {
  return (
    <Button
      size="sm"
      className="shadow-stamp-sm flex-1 bg-[#165B33] font-mono text-xs font-bold text-white hover:bg-[#104426]"
      disabled={disabled}
      onClick={() => onAddToCart?.(productId)}
    >
      <ShoppingCart className="mr-1 h-3.5 w-3.5" />
      Request Quote
    </Button>
  );
}

interface ProductCardProps {
  product: ProductListing;
  isHighlighted?: boolean;
  onAddToCart?: (productId: string) => void;
  onViewDetails?: (productId: string) => void;
  onNegotiate?: (productId: string) => void;
}

export function ProductCard({
  product,
  isHighlighted = false,
  onAddToCart,
  onViewDetails,
  onNegotiate,
}: ProductCardProps) {
  const { activeBusinessId } = useWorkspace();
  const isOutOfStock =
    product.availableQuantity <= 0 || product.status === 'out_of_stock';

  const isOwnListing =
    Boolean(activeBusinessId) && product.sellerId === activeBusinessId;

  const benchmarkDiff = product.marketBenchmark
    ? ((product.sellerAskingPricePerUnit -
        product.marketBenchmark.pricePerUnit) /
        product.marketBenchmark.pricePerUnit) *
      100
    : null;

  return (
    <Card
      className={cn(
        'flex w-full max-w-full min-w-0 flex-col justify-between overflow-hidden bg-card transition-all duration-200',
        isHighlighted
          ? 'border border-[#16A34A] bg-[#F6F9F7] shadow-md ring-2 ring-[#16A34A]/20'
          : 'hover:shadow-earth hover:border-primary/40',
      )}
    >
      {isHighlighted && (
        <div className="flex items-center justify-between border-b border-primary/20 bg-accent px-4 py-1.5 font-mono text-[11px] font-semibold text-primary">
          <span className="flex items-center gap-1.5">
            <Sparkles className="h-3.5 w-3.5 text-[#16A34A]" />
            Requested Inquiry from Home
          </span>
          <span className="rounded-full bg-[#16A34A] px-2 py-0.5 text-[9px] text-white uppercase">
            Active Focus
          </span>
        </div>
      )}
      <CardHeader className="space-y-2 p-4 pb-2">
        <div className="flex min-w-0 items-start justify-between gap-2">
          <div className="min-w-0 flex-1 space-y-0.5">
            <span className="block truncate font-mono text-[10px] font-bold tracking-wider text-primary uppercase">
              {product.category ? `${product.category} › ` : ''}
              {product.commodity}
            </span>
            <h4 className="font-space line-clamp-1 text-base font-bold text-foreground">
              <Link
                href={`/catalogue/${product.id}`}
                className="transition-colors hover:text-primary hover:underline"
              >
                {product.title}
              </Link>
            </h4>
          </div>
          <div className="flex max-w-full shrink-0 flex-wrap items-center justify-end gap-1.5">
            {isOwnListing && (
              <Badge
                variant="default"
                className="font-mono text-[9px] font-bold"
              >
                Your Listing
              </Badge>
            )}
            <Badge
              variant={isOutOfStock ? 'destructive' : 'success'}
              className="shrink-0 text-[10px]"
            >
              {isOutOfStock ? 'Out of Stock' : 'In Stock'}
            </Badge>
          </div>
        </div>

        <div className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
          <MapPin className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
          <span className="truncate">{product.originLocation}</span>
          <span className="text-border">•</span>
          <span className="flex min-w-0 flex-1 items-center gap-1 truncate font-medium text-foreground">
            {isOwnListing
              ? `${product.sellerBusinessName} (You)`
              : product.sellerBusinessName}
          </span>
        </div>
      </CardHeader>

      <CardContent className="space-y-3 p-4 pt-1 pb-3">
        {/* Quantity Details */}
        <div className="grid min-w-0 grid-cols-2 gap-2 rounded-lg border border-border bg-muted/60 p-2.5 text-xs">
          <div>
            <span className="block font-mono text-[10px] text-muted-foreground uppercase">
              Available
            </span>
            <span className="num-tabular font-bold text-foreground">
              {formatQuantity(product.availableQuantity)} {product.unit}
            </span>
          </div>
          <div>
            <span className="block font-mono text-[10px] text-muted-foreground uppercase">
              Min. Order
            </span>
            <span className="num-tabular font-bold text-foreground">
              {formatQuantity(product.minimumOrderQuantity)} {product.unit}
            </span>
          </div>
        </div>

        {/* Pricing & Benchmark */}
        <div className="space-y-1.5 pt-1">
          <div className="flex items-baseline justify-between">
            <span className="font-mono text-xs text-muted-foreground">
              Asking Price
            </span>
            <div className="text-right">
              <span className="font-space num-tabular text-lg font-bold text-foreground">
                {formatInr(product.sellerAskingPricePerUnit)}
              </span>
              <span className="font-mono text-xs text-muted-foreground">
                {' '}
                / {product.unit}
              </span>
            </div>
          </div>

          {/* Market benchmark */}
          {product.marketBenchmark && (
            <div className="min-w-0 space-y-1 rounded-lg border border-border bg-muted/60 p-2.5 font-mono text-xs">
              <div className="flex min-w-0 flex-wrap items-center justify-between gap-1">
                <span className="text-[11px] text-muted-foreground">
                  Benchmark: {formatInr(product.marketBenchmark.pricePerUnit)} /{' '}
                  {product.marketBenchmark.unit}
                </span>

                {benchmarkDiff !== null && (
                  <span
                    className={
                      benchmarkDiff > 0
                        ? 'flex items-center gap-0.5 rounded-full border border-[#FCD34D] bg-[#FEF3C7] px-2 py-0.5 text-[10px] font-semibold text-[#B45309]'
                        : benchmarkDiff < 0
                          ? 'flex items-center gap-0.5 rounded-full border border-[#86EFAC] bg-[#DCFCE7] px-2 py-0.5 text-[10px] font-semibold text-[#15803D]'
                          : 'text-[10px] font-semibold text-muted-foreground'
                    }
                  >
                    {benchmarkDiff > 0 ? (
                      <>
                        <TrendingUp className="h-2.5 w-2.5" /> +
                        {benchmarkDiff.toFixed(1)}%
                      </>
                    ) : benchmarkDiff < 0 ? (
                      <>
                        <TrendingDown className="h-2.5 w-2.5" />{' '}
                        {benchmarkDiff.toFixed(1)}%
                      </>
                    ) : (
                      'At Par'
                    )}
                  </span>
                )}
              </div>

              <div className="flex min-w-0 flex-wrap items-center justify-between gap-1 text-[10px] text-muted-foreground">
                <span>{product.marketBenchmark.source}</span>
                <span>{product.marketBenchmark.marketLocation}</span>
              </div>
            </div>
          )}
        </div>
      </CardContent>

      <CardFooter className="flex min-w-0 flex-wrap items-stretch gap-2 p-3 pt-0 sm:flex-nowrap sm:p-4">
        {/* Smart Vendor ID Detection Action (Directive 4) */}
        {isOwnListing ? (
          <EditListingButton productId={product.id} />
        ) : (
          <NegotiationModal
            product={product}
            initialQuantity={product.minimumOrderQuantity}
            trigger={
              <Button
                size="sm"
                className="flex-1 bg-primary font-mono text-xs font-semibold text-primary-foreground shadow-xs hover:bg-[#104426]"
                disabled={isOutOfStock}
              >
                <ShoppingCart className="mr-1 h-3.5 w-3.5" />
                Request Quote
              </Button>
            }
          />
        )}

        {onViewDetails ? (
          <Button
            size="sm"
            variant="outline"
            className="font-mono text-xs font-semibold"
            onClick={() => onViewDetails(product.id)}
          >
            <Eye className="mr-1 h-3.5 w-3.5" />
            View Details
          </Button>
        ) : (
          <Button
            asChild
            size="sm"
            variant="outline"
            className="font-mono text-xs font-semibold"
          >
            <Link href={`/catalogue/${product.id}`}>
              <Eye className="mr-1 h-3.5 w-3.5" />
              View Details
            </Link>
          </Button>
        )}
      </CardFooter>
    </Card>
  );
}
