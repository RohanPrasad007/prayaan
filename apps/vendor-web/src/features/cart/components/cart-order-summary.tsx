'use client';
import { BRAND_CONFIG } from '@/config/brand';

import React from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Lock,
  ShoppingBag,
  ShieldCheck,
  AlertCircle,
  Trash2,
} from 'lucide-react';
import { CartState } from '@/types/cart';
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  CardFooter,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';

interface CartOrderSummaryProps {
  cart: CartState;
  hasIssues?: boolean;
  onClearCart?: () => void;
  checkoutHref?: string;
}

export function CartOrderSummary({
  cart,
  hasIssues = false,
  onClearCart,
  checkoutHref = '/checkout',
}: CartOrderSummaryProps) {
  const advanceGoodsAmount = Math.round(cart.totalGoodsAmount * 0.2); // 20% simulated advance
  const balanceAmount = cart.totalGoodsAmount - advanceGoodsAmount; // 80% balance

  return (
    <Card className="shadow-earth sticky top-24 overflow-hidden border border-[#165B33] bg-white">
      <CardHeader className="border-b-2 border-[#D7E4DC] bg-[#F0F5F2] p-4 pb-3 sm:p-5">
        <div className="flex items-center justify-between">
          <CardTitle className="font-space flex items-center gap-2 text-base font-bold tracking-wide text-[#112218] uppercase">
            <ShoppingBag className="h-4 w-4 text-[#165B33]" />
            Order Summary
          </CardTitle>
          <Badge
            variant="outline"
            className="border-[#D7E4DC] bg-white font-mono text-[10px] font-bold"
          >
            {cart.supplierGroups.length}{' '}
            {cart.supplierGroups.length === 1 ? 'Consignment' : 'Consignments'}
          </Badge>
        </div>
      </CardHeader>

      <CardContent className="space-y-4 p-4 sm:p-5">
        {/* Goods Subtotal & Breakdown */}
        <div className="space-y-2 font-mono text-xs">
          <div className="flex items-center justify-between text-[#475D50]">
            <span>Aggregate Goods Amount:</span>
            <span className="num-tabular text-sm font-bold text-[#112218]">
              ₹{cart.totalGoodsAmount.toLocaleString()}
            </span>
          </div>

          <div className="flex items-center justify-between text-[#475D50]">
            <span>Consignment Suppliers:</span>
            <span className="font-bold text-[#112218]">
              {cart.supplierGroups.length} Mandi Origin Sources
            </span>
          </div>

          <div className="flex items-center justify-between text-[#475D50]">
            <span>Total Wholesale Lots:</span>
            <span className="font-bold text-[#112218]">
              {cart.itemCount} Lots
            </span>
          </div>

          {/* 20% Advance Calculation Box */}
          <div className="mt-2 space-y-2 rounded border border-[#D7E4DC] bg-[#F0F5F2] p-3 pt-2.5">
            <div className="flex items-center justify-between text-sm font-bold text-[#104426]">
              <span className="flex items-center gap-1.5">
                <Lock className="h-3.5 w-3.5 text-[#165B33]" />
                20% Advance Required:
              </span>
              <span className="num-tabular text-base text-[#104426]">
                ₹{advanceGoodsAmount.toLocaleString()}
              </span>
            </div>

            <div className="flex items-center justify-between border-t border-[#D7E4DC] pt-1 text-[11px] text-[#475D50]">
              <span>80% Balance on Delivery:</span>
              <span className="num-tabular">
                ₹{balanceAmount.toLocaleString()}
              </span>
            </div>

            <p className="text-[10px] text-[#526A5B] italic">
              *Standard {BRAND_CONFIG.name} terms: 20% simulated advance upon
              order placement, 80% balance upon verified APMC dispatch arrival.
            </p>
          </div>
        </div>

        {/* Validation Warning Alert */}
        {hasIssues && (
          <Alert
            variant="warning"
            className="border border-[#D97706] bg-[#FFFBEB]"
          >
            <AlertCircle className="h-4 w-4 text-[#D97706]" />
            <div>
              <AlertTitle className="font-mono text-xs font-bold text-[#B45309] uppercase">
                Pending Consignment Notices
              </AlertTitle>
              <AlertDescription className="text-xs text-[#475D50]">
                Review the listing and quantity notices above before proceeding
                to checkout.
              </AlertDescription>
            </div>
          </Alert>
        )}
      </CardContent>

      <CardFooter className="flex flex-col gap-2.5 p-4 pt-0 sm:p-5">
        {hasIssues || cart.itemCount === 0 ? (
          <Button
            className="shadow-stamp h-11 w-full text-sm font-bold"
            disabled
          >
            Proceed to Freight &amp; Checkout
          </Button>
        ) : (
          <Button
            asChild
            className="shadow-stamp h-11 w-full text-sm font-bold"
          >
            <Link href={checkoutHref}>
              <span>Proceed to Freight &amp; Checkout</span>
              <ArrowRight className="ml-2 h-4 w-4" />
            </Link>
          </Button>
        )}

        <Button
          asChild
          variant="outline"
          className="w-full border border-[#D7E4DC] text-xs font-bold"
        >
          <Link href="/catalogue">Continue Sourcing from Catalogue</Link>
        </Button>

        {onClearCart && cart.itemCount > 0 && (
          <button
            type="button"
            onClick={onClearCart}
            className="flex items-center justify-center gap-1 pt-1 font-mono text-[11px] text-[#526A5B] transition-colors hover:text-[#DC2626]"
          >
            <Trash2 className="h-3 w-3" />
            Clear Wholesale Cart
          </button>
        )}
      </CardFooter>
    </Card>
  );
}
