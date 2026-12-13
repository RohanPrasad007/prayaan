'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  ShoppingCart,
  Minus,
  Plus,
  AlertCircle,
  CheckCircle2,
  Lock,
  ArrowRight,
  ShieldCheck,
  Truck,
} from 'lucide-react';
import { ProductListing } from '@/types/product';
import { SaleUnitDetails } from '@/features/wholesale/sale-unit-details';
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
import { useCartAddition } from '@/features/query/use-cart-addition';
import { NegotiationModal } from './negotiation-modal';
import { useWorkspace } from '@/features/workspace/workspace-context';
import { Edit3 } from 'lucide-react';

interface ProductProcurementCardProps {
  product: ProductListing;
}

export function ProductProcurementCard({
  product,
}: ProductProcurementCardProps) {
  const { activeBusinessId } = useWorkspace();
  const addToCart = useCartAddition();
  const isOwnListing =
    Boolean(activeBusinessId) && product.sellerId === activeBusinessId;

  const isOutOfStock =
    product.supplyMode !== 'ON_DEMAND' &&
    (product.availableQuantity <= 0 || product.status === 'out_of_stock');
  const [quantity, setQuantity] = useState<number>(
    isOutOfStock ? 0 : product.minimumOrderQuantity,
  );
  const [addingToCart, setAddingToCart] = useState(false);
  const [cartSuccess, setCartSuccess] = useState<string | null>(null);
  const [cartError, setCartError] = useState<string | null>(null);

  if (isOwnListing) {
    return (
      <Card className="shadow-earth sticky top-24 overflow-hidden border border-[#165B33] bg-white">
        <CardHeader className="border-b-2 border-[#D7E4DC] bg-[#E6F4EC] p-5 pb-3">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] font-bold tracking-wider text-[#104426] uppercase">
              Seller Lot Management
            </span>
            <Badge className="bg-[#165B33] text-[10px] font-bold text-white uppercase">
              Your Listed Lot
            </Badge>
          </div>

          <div className="flex items-baseline gap-1.5 pt-1">
            <span className="font-space num-tabular text-3xl font-bold text-[#112218]">
              ₹{product.sellerAskingPricePerUnit.toLocaleString()}
            </span>
            <span className="font-mono text-sm text-[#475D50]">
              / {product.unit}
            </span>
          </div>

          <div className="flex justify-between pt-1 font-mono text-[11px] text-[#526A5B]">
            <span>
              MOQ: {product.minimumOrderQuantity} {product.unit}
            </span>
            <span>
              Current Stock: {product.availableQuantity} {product.unit}
            </span>
          </div>
        </CardHeader>

        <CardContent className="space-y-4 p-5">
          <div className="space-y-2 rounded border border-[#D7E4DC] bg-[#F0F5F2] p-3 font-mono text-xs">
            <div className="flex items-center gap-2 font-bold text-[#15803D]">
              <ShieldCheck className="h-4 w-4" />
              <span>Smart Vendor ID Verified (Your Ownership)</span>
            </div>
            <p className="text-[#475D50]">
              This lot belongs to the selected business. Use seller management
              to update it; a business cannot buy from itself.
            </p>
            <div className="flex justify-between border-t border-[#D7E4DC] pt-1 text-[11px] text-[#104426]">
              <span>Daily Rate Updates Left:</span>
              <strong className="text-[#165B33]">Check seller dashboard</strong>
            </div>
          </div>
        </CardContent>

        <CardFooter className="flex flex-col gap-2.5 p-5 pt-0">
          <Button
            asChild
            className="shadow-stamp h-11 w-full bg-[#165B33] text-sm font-bold text-white hover:bg-[#104426]"
          >
            <Link href="/listings">
              <Edit3 className="mr-2 h-4 w-4" />
              Edit Daily Rate / Update Stock
            </Link>
          </Button>

          <Button
            asChild
            variant="outline"
            className="w-full border border-[#D7E4DC] text-xs font-bold"
          >
            <Link href="/dashboard/seller">
              Go to Supplier Hub Dashboard
              <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
            </Link>
          </Button>
        </CardFooter>
      </Card>
    );
  }

  const subtotal = quantity * product.sellerAskingPricePerUnit;
  const advanceRequired = Math.round(subtotal * 0.2); // 20% Advance Requirement

  const isOnDemand =
    (product as any).supplyMode === 'ON_DEMAND' ||
    (product as any).supply_mode === 'ON_DEMAND';
  const isBelowMOQ = !isOutOfStock && quantity < product.minimumOrderQuantity;
  const isAboveAvailable =
    !isOutOfStock &&
    product.supplyMode !== 'ON_DEMAND' &&
    quantity > product.availableQuantity;
  // Stocked supply must stay within recorded stock; declared on-demand supply is separate.
  const isValidQuantity =
    !isOutOfStock && !isBelowMOQ && !isAboveAvailable && quantity > 0;

  const handleDecrement = () => {
    if (quantity > product.minimumOrderQuantity) {
      setQuantity((prev) => Math.max(product.minimumOrderQuantity, prev - 1));
    }
  };

  const handleIncrement = () => {
    setQuantity((prev) => prev + 1);
  };

  const handleAddToCart = async () => {
    if (!isValidQuantity) return;
    if (!activeBusinessId) {
      setCartError('Select an active Buyer business before adding a listing.');
      return;
    }

    try {
      setAddingToCart(true);
      setCartError(null);
      const cart = await addToCart.mutateAsync({
        productId: product.id,
        quantity,
      });
      setCartSuccess(
        `Added ${quantity} ${product.unit} to your wholesale cart (${cart.itemCount} distinct lots).`,
      );
      setTimeout(() => setCartSuccess(null), 6000);
    } catch (err: any) {
      setCartError(err?.message || 'Failed to add consignment to cart.');
    } finally {
      setAddingToCart(false);
    }
  };

  return (
    <Card className="shadow-earth sticky top-24 overflow-hidden border border-[#165B33] bg-white">
      <CardHeader className="border-b-2 border-[#D7E4DC] bg-[#F0F5F2] p-5 pb-3">
        <div className="flex items-center justify-between">
          <span className="font-mono text-[10px] font-bold tracking-wider text-[#526A5B] uppercase">
            Vendor Asking Price
          </span>
          <Badge
            variant={isOutOfStock ? 'destructive' : 'outline'}
            className="text-[10px] font-bold uppercase"
          >
            {product.supplyMode === 'ON_DEMAND'
              ? 'Declared on-demand supply'
              : isOutOfStock
                ? 'Exhausted Lot'
                : 'Available to Order'}
          </Badge>
        </div>

        <div className="flex items-baseline gap-1.5 pt-1">
          <span className="font-space num-tabular text-3xl font-bold text-[#112218]">
            ₹{product.sellerAskingPricePerUnit.toLocaleString()}
          </span>
          <span className="font-mono text-sm text-[#475D50]">
            / {product.unit}
          </span>
        </div>

        <div className="flex justify-between pt-1 font-mono text-[11px] text-[#526A5B]">
          <span>
            MOQ: {product.minimumOrderQuantity} {product.unit}
          </span>
          <span>
            {product.supplyMode === 'ON_DEMAND'
              ? 'Supply is on demand; quantity is not reserved.'
              : `Recorded stock: ${product.availableQuantity} ${product.unit}`}
          </span>
        </div>
      </CardHeader>

      <CardContent className="space-y-4 p-5">
        {/* Out of Stock Notice */}
        {isOutOfStock ? (
          <Alert variant="destructive" className="bg-[#FEF2F2]">
            <AlertCircle className="h-4 w-4" />
            <div>
              <AlertTitle className="font-mono text-xs font-bold uppercase">
                Lot Exhausted
              </AlertTitle>
              <AlertDescription className="text-xs">
                This lot currently has 0 {product.unit} available. You can
                browse other live listings in the catalogue.
              </AlertDescription>
            </div>
          </Alert>
        ) : (
          <>
            {/* Quantity Selector */}
            <div className="space-y-1.5">
              <label className="block font-mono text-xs font-bold text-[#475D50] uppercase">
                Order Quantity ({product.unit})
              </label>

              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="h-10 w-10 shrink-0 border border-[#D7E4DC]"
                  onClick={handleDecrement}
                  disabled={quantity <= product.minimumOrderQuantity}
                  aria-label="Decrease quantity"
                >
                  <Minus className="h-4 w-4" />
                </Button>

                <div className="relative flex-1">
                  <input
                    type="number"
                    min={product.minimumOrderQuantity}
                    value={quantity}
                    onChange={(e) =>
                      setQuantity(Math.max(0, Number(e.target.value)))
                    }
                    className="h-10 w-full rounded border border-[#D7E4DC] bg-white text-center font-mono text-base font-bold text-[#112218] focus:border-[#165B33] focus:outline-none"
                  />
                  <span className="absolute top-2.5 right-3 font-mono text-xs text-[#526A5B]">
                    {product.unit}
                  </span>
                </div>

                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="h-10 w-10 shrink-0 border border-[#D7E4DC]"
                  onClick={handleIncrement}
                  aria-label="Increase quantity"
                >
                  <Plus className="h-4 w-4" />
                </Button>
              </div>

              <SaleUnitDetails
                unit={product.unit}
                unitsPerPack={product.unitsPerPack}
                quantity={quantity}
              />
              {/* Quantity validation messages */}
              {isBelowMOQ && (
                <p className="flex items-center gap-1 font-mono text-[11px] text-[#DC2626]">
                  <AlertCircle className="h-3 w-3 shrink-0" />
                  Quantity is below minimum order size (
                  {product.minimumOrderQuantity} {product.unit})
                </p>
              )}
              {isAboveAvailable && (
                <p className="flex items-center gap-1.5 rounded border border-[#16A34A]/30 bg-[#E6F4EC] p-1.5 font-mono text-[11px] text-[#165B33]">
                  <Truck className="h-3.5 w-3.5 shrink-0 text-[#165B33]" />
                  <span>
                    Requested quantity exceeds recorded stock. Reduce it or
                    request new terms; no vendor-network stock is inferred.
                  </span>
                </p>
              )}
            </div>

            {/* Price Calculations */}
            <div className="space-y-2 rounded border border-[#D7E4DC] bg-[#F0F5F2] p-3 font-mono text-xs">
              <div className="flex items-center justify-between">
                <span className="text-[#526A5B]">Consignment Subtotal:</span>
                <span className="num-tabular font-bold text-[#112218]">
                  ₹{subtotal.toLocaleString()}
                </span>
              </div>

              <div className="flex items-center justify-between border-t border-[#D7E4DC] pt-1.5 font-bold text-[#104426]">
                <span className="flex items-center gap-1">
                  <Lock className="h-3 w-3 text-[#165B33]" />
                  Simulated 20% Advance:
                </span>
                <span className="num-tabular text-sm">
                  ₹{advanceRequired.toLocaleString()}
                </span>
              </div>

              <p className="text-[10px] text-[#526A5B] italic">
                *Remaining 80% payable on verified APMC dispatch arrival.
              </p>
            </div>
          </>
        )}

        {/* Feedback alerts */}
        {cartSuccess && (
          <Alert
            variant="success"
            className="border border-[#15803D] bg-[#F4F9F4]"
          >
            <CheckCircle2 className="h-4 w-4 text-[#15803D]" />
            <div className="flex-1">
              <AlertTitle className="font-mono text-xs font-bold text-[#15803D] uppercase">
                Added to Cart
              </AlertTitle>
              <AlertDescription className="text-xs text-[#112218]">
                {cartSuccess}
              </AlertDescription>
            </div>
          </Alert>
        )}

        {cartError && (
          <Alert variant="destructive">
            <AlertCircle className="h-4 w-4" />
            <div className="flex-1">
              <AlertTitle className="font-mono text-xs font-bold uppercase">
                Cart Error
              </AlertTitle>
              <AlertDescription className="text-xs">
                {cartError}
              </AlertDescription>
            </div>
          </Alert>
        )}
      </CardContent>

      <CardFooter className="flex flex-col gap-2.5 p-5 pt-0">
        <Button
          className="shadow-stamp h-11 w-full text-sm font-bold"
          disabled={!isValidQuantity || addingToCart || isOutOfStock}
          onClick={handleAddToCart}
        >
          <ShoppingCart className="mr-2 h-4 w-4" />
          {addingToCart
            ? 'Adding to Cart...'
            : `Add ${quantity} ${product.unit} to Cart`}
        </Button>

        {/* Secondary Negotiation Entry Point */}
        <NegotiationModal product={product} initialQuantity={quantity} />

        {cartSuccess && (
          <Button
            asChild
            variant="outline"
            className="w-full border border-[#D7E4DC] text-xs font-bold"
          >
            <Link href="/cart">
              Go to Cart &amp; Checkout
              <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
            </Link>
          </Button>
        )}
      </CardFooter>
    </Card>
  );
}
