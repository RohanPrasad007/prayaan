'use client';

import React from 'react';
import Link from 'next/link';
import {
  Boxes,
  Eye,
  DollarSign,
  Edit,
  TrendingUp,
  TrendingDown,
  ShieldCheck,
  AlertCircle,
  Clock,
} from 'lucide-react';
import { ProductListing } from '@/types/product';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from '@/components/ui/table';
import { EmptyState } from '@/components/ui/empty-state';
import { PriceEditDialog } from './price-edit-dialog';
import { EditListingDialog } from './edit-listing-dialog';
import { listingService } from '@/services';
import { toast } from 'sonner';

interface ListingTableProps {
  listings: ProductListing[];
  allowance: {
    usedToday: number;
    remainingToday: number;
    limit: number;
  };
  onRefresh: () => void;
  onCreateNewClick?: () => void;
}

export function ListingTable({
  listings,
  allowance,
  onRefresh,
  onCreateNewClick,
}: ListingTableProps) {
  if (listings.length === 0) {
    return (
      <div className="py-8">
        <EmptyState
          icon={Boxes}
          title="No Published Commodity Listings"
          description="You currently have no active or draft wholesale listings in the marketplace feed. Publish your first lot to start receiving buyer consignments."
          action={
            onCreateNewClick && (
              <Button
                onClick={onCreateNewClick}
                className="shadow-stamp font-bold"
              >
                Create First Listing
              </Button>
            )
          }
        />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Desktop / Tablet Table */}
      <div className="hidden md:block">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="font-mono text-xs font-bold text-[#526A5B] uppercase">
                Commodity &amp; Title
              </TableHead>
              <TableHead className="font-mono text-xs font-bold text-[#526A5B] uppercase">
                Stock &amp; MOQ
              </TableHead>
              <TableHead className="font-mono text-xs font-bold text-[#526A5B] uppercase">
                Asking Price &amp; Benchmark
              </TableHead>
              <TableHead className="font-mono text-xs font-bold text-[#526A5B] uppercase">
                Marketplace Status
              </TableHead>
              <TableHead className="text-right font-mono text-xs font-bold text-[#526A5B] uppercase">
                Actions
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {listings.map((product) => {
              const isOutOfStock =
                product.availableQuantity <= 0 ||
                product.status === 'out_of_stock';
              const benchmarkDiff = product.marketBenchmark
                ? ((product.sellerAskingPricePerUnit -
                    product.marketBenchmark.pricePerUnit) /
                    product.marketBenchmark.pricePerUnit) *
                  100
                : null;

              return (
                <TableRow
                  key={product.id}
                  className="transition-colors hover:bg-[#F6F9F7]/80"
                >
                  {/* Commodity & Title */}
                  <TableCell className="py-3.5 align-top">
                    <div className="space-y-1">
                      <div className="flex items-center gap-1.5">
                        <Badge
                          variant="secondary"
                          className="border border-[#165B33] bg-[#E6F4EC] font-mono text-[10px] font-bold text-[#104426] uppercase"
                        >
                          {product.commodity}
                        </Badge>
                        {product.variety && (
                          <span className="font-mono text-xs text-[#526A5B]">
                            ({product.variety})
                          </span>
                        )}
                      </div>
                      <div className="font-space text-sm font-bold text-[#112218]">
                        {product.title}
                      </div>
                      <div className="flex items-center gap-2 font-mono text-xs text-[#475D50]">
                        <span>
                          {product.originLocation || 'Origin not recorded'}
                        </span>
                        {product.packagingType && (
                          <>
                            <span>•</span>
                            <span>{product.packagingType}</span>
                          </>
                        )}
                      </div>
                    </div>
                  </TableCell>

                  {/* Stock & MOQ */}
                  <TableCell className="py-3.5 align-top font-mono text-xs">
                    <div className="space-y-1">
                      <div>
                        <span className="block text-[10px] text-[#526A5B] uppercase">
                          Available:
                        </span>
                        <span
                          className={`num-tabular text-sm font-bold ${isOutOfStock ? 'text-[#DC2626]' : 'text-[#112218]'}`}
                        >
                          {product.availableQuantity.toLocaleString()}{' '}
                          {product.unit}
                        </span>
                      </div>
                      <div>
                        <span className="block text-[10px] text-[#526A5B] uppercase">
                          Min. Order:
                        </span>
                        <span className="num-tabular text-[#475D50]">
                          {product.minimumOrderQuantity.toLocaleString()}{' '}
                          {product.unit}
                        </span>
                      </div>
                    </div>
                  </TableCell>

                  {/* Asking Price & Benchmark */}
                  <TableCell className="py-3.5 align-top font-mono text-xs">
                    <div className="space-y-1">
                      <div>
                        <span className="block text-[10px] text-[#526A5B] uppercase">
                          Asking Price:
                        </span>
                        <span className="font-space num-tabular text-base font-bold text-[#112218]">
                          ₹{product.sellerAskingPricePerUnit.toLocaleString()}
                        </span>
                        <span className="text-[11px] text-[#475D50]">
                          {' '}
                          / {product.unit}
                        </span>
                      </div>

                      {product.marketBenchmark ? (
                        <div className="flex items-center gap-1 text-[11px]">
                          <span className="text-[#526A5B]">
                            APMC: ₹
                            {product.marketBenchmark.pricePerUnit.toLocaleString()}
                          </span>
                          {benchmarkDiff !== null && (
                            <span
                              className={`rounded px-1 text-[10px] font-bold ${
                                benchmarkDiff > 0
                                  ? 'bg-[#FFFBEB] text-[#B45309]'
                                  : benchmarkDiff < 0
                                    ? 'bg-[#F4F9F4] text-[#15803D]'
                                    : 'text-[#475D50]'
                              }`}
                            >
                              {benchmarkDiff > 0
                                ? `+${benchmarkDiff.toFixed(1)}%`
                                : `${benchmarkDiff.toFixed(1)}%`}
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="text-[10px] text-[#526A5B] italic">
                          Unbenchmarked
                        </span>
                      )}
                    </div>
                  </TableCell>

                  {/* Marketplace Status */}
                  <TableCell className="py-3.5 align-top">
                    <Badge
                      variant={
                        product.status === 'active'
                          ? 'outline'
                          : product.status === 'out_of_stock'
                            ? 'destructive'
                            : 'secondary'
                      }
                      className="font-mono text-xs uppercase"
                    >
                      {product.status === 'active'
                        ? 'Active'
                        : product.status === 'out_of_stock'
                          ? 'Out of Stock'
                          : product.status}
                    </Badge>
                  </TableCell>

                  {/* Actions */}
                  <TableCell className="py-3.5 text-right align-top">
                    <div className="flex items-center justify-end gap-1.5">
                      {product.status === 'draft' && (
                        <Button
                          variant="default"
                          size="sm"
                          className="shadow-stamp-sm h-8 bg-[#15803D] px-2.5 text-xs font-bold text-white hover:bg-[#166534]"
                          onClick={async () => {
                            try {
                              await listingService.publishListing(product.id);
                              onRefresh();
                            } catch (e: any) {
                              toast.error(
                                e?.message || 'Failed to publish listing.',
                              );
                            }
                          }}
                        >
                          Publish
                        </Button>
                      )}

                      <PriceEditDialog
                        product={product}
                        allowance={allowance}
                        onPriceUpdated={onRefresh}
                      />

                      <EditListingDialog
                        product={product}
                        onListingUpdated={onRefresh}
                      />

                      <Button
                        asChild
                        variant="outline"
                        size="sm"
                        className="h-8 border-[#D7E4DC] px-2"
                      >
                        <Link
                          href={`/catalogue/${product.id}`}
                          title="View buyer card in catalogue"
                        >
                          <Eye className="h-3.5 w-3.5" />
                        </Link>
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>

      {/* Mobile Card List (< md screens) */}
      <div className="space-y-3 md:hidden">
        {listings.map((product) => {
          const isOutOfStock =
            product.availableQuantity <= 0 || product.status === 'out_of_stock';

          return (
            <div
              key={product.id}
              className="shadow-earth-sm space-y-3 rounded-lg border border-[#D7E4DC] bg-white p-4"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <Badge
                    variant="secondary"
                    className="mb-1 border border-[#165B33] bg-[#E6F4EC] font-mono text-[10px] font-bold text-[#104426] uppercase"
                  >
                    {product.commodity}
                  </Badge>
                  <h4 className="font-space text-sm font-bold text-[#112218]">
                    {product.title}
                  </h4>
                  <div className="font-mono text-xs text-[#475D50]">
                    {product.originLocation || 'Origin not recorded'}
                  </div>
                </div>

                <Badge
                  variant={isOutOfStock ? 'destructive' : 'outline'}
                  className="font-mono text-[10px] uppercase"
                >
                  {isOutOfStock ? 'Out of Stock' : product.status}
                </Badge>
              </div>

              <div className="grid grid-cols-2 gap-2 rounded border border-[#D7E4DC] bg-[#F0F5F2] p-2.5 font-mono text-xs">
                <div>
                  <span className="block text-[10px] text-[#526A5B] uppercase">
                    Asking Price
                  </span>
                  <strong className="text-sm text-[#112218]">
                    ₹{product.sellerAskingPricePerUnit.toLocaleString()} /{' '}
                    {product.unit}
                  </strong>
                </div>
                <div>
                  <span className="block text-[10px] text-[#526A5B] uppercase">
                    Stock / MOQ
                  </span>
                  <span className="font-bold text-[#112218]">
                    {product.availableQuantity} / {product.minimumOrderQuantity}{' '}
                    {product.unit}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2 border-t border-[#D7E4DC] pt-1">
                {product.status === 'draft' && (
                  <Button
                    variant="default"
                    size="sm"
                    className="shadow-stamp-sm h-8 bg-[#15803D] px-2.5 text-xs font-bold text-white hover:bg-[#166534]"
                    onClick={async () => {
                      try {
                        await listingService.publishListing(product.id);
                        onRefresh();
                      } catch (e: any) {
                        toast.error(e?.message || 'Failed to publish listing.');
                      }
                    }}
                  >
                    Publish
                  </Button>
                )}
                <PriceEditDialog
                  product={product}
                  allowance={allowance}
                  onPriceUpdated={onRefresh}
                />
                <EditListingDialog
                  product={product}
                  onListingUpdated={onRefresh}
                />
                <Button
                  asChild
                  variant="outline"
                  size="sm"
                  className="h-8 border-[#D7E4DC] px-2"
                >
                  <Link href={`/catalogue/${product.id}`}>
                    <Eye className="h-3.5 w-3.5" />
                  </Link>
                </Button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
