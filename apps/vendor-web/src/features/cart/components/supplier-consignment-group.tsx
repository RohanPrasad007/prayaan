'use client';

import Link from 'next/link';
import {
  MapPin,
  Truck,
  Minus,
  Plus,
  Trash2,
  AlertTriangle,
} from 'lucide-react';
import { SupplierCartGroup } from '@/types/cart';
import { SaleUnitDetails } from '@/features/wholesale/sale-unit-details';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';

interface SupplierConsignmentGroupProps {
  group: SupplierCartGroup;
  onUpdateQuantity: (cartItemId: string, newQuantity: number) => void;
  onRemoveItem: (cartItemId: string) => void;
  updatingItemId?: string | null;
}

export function SupplierConsignmentGroup({
  group,
  onUpdateQuantity,
  onRemoveItem,
  updatingItemId,
}: SupplierConsignmentGroupProps) {
  return (
    <div className="shadow-earth-sm overflow-hidden rounded-lg border border-[#D7E4DC] bg-white">
      {/* Supplier & Origin Mandi Header */}
      <div className="flex flex-col justify-between gap-2 border-b-2 border-[#D7E4DC] bg-[#F0F5F2] p-4 sm:flex-row sm:items-center">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2">
            <span className="font-mono text-[10px] font-bold tracking-wider text-[#165B33] uppercase">
              Consignment Group
            </span>
          </div>
          <h3 className="font-space flex items-center gap-1.5 text-base font-bold text-[#112218]">
            {group.sellerBusinessName}
          </h3>
          <div className="flex items-center gap-1 font-mono text-xs text-[#475D50]">
            <MapPin className="h-3.5 w-3.5 text-[#165B33]" />
            <span>Pickup origin: {group.originLocation || 'Not provided'}</span>
          </div>
        </div>

        <div className="text-right sm:self-center">
          <span className="block font-mono text-[10px] text-[#526A5B] uppercase">
            Supplier Goods Subtotal
          </span>
          <span className="font-space num-tabular text-lg font-bold text-[#104426]">
            ₹{group.supplierGoodsSubtotal.toLocaleString()}
          </span>
        </div>
      </div>

      {/* Consignment Items */}
      <div className="divide-y divide-[#D7E4DC]">
        {group.items.map((item) => {
          const isUpdating = updatingItemId === item.id;

          return (
            <div key={item.id} className="space-y-3 p-4 sm:p-5">
              {/* Validation Warning Alert if changed price or stock issues */}
              {item.validationIssue && (
                <Alert
                  variant="warning"
                  className="border border-[#D97706] bg-[#FFFBEB]"
                >
                  <AlertTriangle className="h-4 w-4 text-[#D97706]" />
                  <div className="flex flex-1 flex-col justify-between gap-2 sm:flex-row sm:items-center">
                    <div>
                      <AlertTitle className="font-mono text-xs font-bold text-[#B45309] uppercase">
                        Action Required:{' '}
                        {item.validationIssue.type.replace('_', ' ')}
                      </AlertTitle>
                      <AlertDescription className="text-xs text-[#475D50]">
                        {item.validationIssue.message}
                      </AlertDescription>
                    </div>

                    <div className="flex shrink-0 items-center gap-2">
                      {item.validationIssue.type === 'stock_exceeded' && (
                        <Button
                          size="sm"
                          disabled={isUpdating}
                          onClick={() =>
                            onUpdateQuantity(item.id, item.availableQuantity)
                          }
                          className="h-7 bg-[#165B33] font-mono text-xs font-bold text-white hover:bg-[#104426]"
                        >
                          Adjust to {item.availableQuantity} {item.unit}
                        </Button>
                      )}
                      {(item.validationIssue.type === 'out_of_stock' ||
                        item.validationIssue.type === 'listing_removed') && (
                        <Button
                          size="sm"
                          variant="destructive"
                          onClick={() => onRemoveItem(item.id)}
                          className="h-7 font-mono text-xs font-bold"
                        >
                          Remove Item
                        </Button>
                      )}
                    </div>
                  </div>
                </Alert>
              )}

              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                {/* Item title and tags */}
                <div className="flex-1 space-y-1">
                  <div className="flex items-center gap-1.5">
                    <Badge
                      variant="secondary"
                      className="border border-[#165B33] bg-[#E6F4EC] font-mono text-[10px] font-bold text-[#104426] uppercase"
                    >
                      {item.commodity}
                    </Badge>
                    {item.variety && (
                      <span className="font-mono text-xs text-[#526A5B]">
                        ({item.variety})
                      </span>
                    )}
                  </div>

                  <Link
                    href={`/catalogue/${item.listingId}`}
                    className="font-space block text-base font-bold text-[#112218] transition-colors hover:text-[#165B33]"
                  >
                    {item.title}
                  </Link>
                  <SaleUnitDetails
                    unit={item.unit}
                    unitsPerPack={item.unitsPerPack}
                    quantity={item.quantityText ?? item.quantity}
                  />

                  <div className="flex items-center gap-2 pt-0.5 font-mono text-xs text-[#475D50]">
                    <span>
                      Asking Price:{' '}
                      <strong>₹{item.unitPrice.toLocaleString()}</strong> /{' '}
                      {item.unit}
                    </span>
                    <span>•</span>
                    <span>
                      MOQ: {item.minimumOrderQuantity} {item.unit}
                    </span>
                  </div>
                </div>

                {/* Quantity Controls & Line Subtotal */}
                <div className="flex flex-row items-center justify-between gap-3 sm:flex-col sm:items-end sm:justify-start">
                  <div className="text-right">
                    <span className="block font-mono text-[10px] text-[#526A5B] uppercase">
                      Line Subtotal
                    </span>
                    <span className="font-space num-tabular text-lg font-bold text-[#112218]">
                      ₹{item.lineSubtotal.toLocaleString()}
                    </span>
                  </div>

                  {/* Quantity Stepper */}
                  <div className="flex items-center gap-1.5">
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      className="h-8 w-8 border border-[#D7E4DC]"
                      onClick={() =>
                        onUpdateQuantity(item.id, item.quantity - 1)
                      }
                      disabled={
                        isUpdating || item.quantity <= item.minimumOrderQuantity
                      }
                      aria-label="Decrease quantity"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </Button>

                    <div className="relative">
                      <input
                        type="number"
                        min={item.minimumOrderQuantity}
                        max={
                          item.supplyMode === 'ON_DEMAND'
                            ? undefined
                            : item.availableQuantity
                        }
                        value={item.quantity}
                        onChange={(e) => {
                          const val = Number(e.target.value);
                          if (!isNaN(val)) onUpdateQuantity(item.id, val);
                        }}
                        className="h-8 w-16 rounded border border-[#D7E4DC] bg-white text-center font-mono text-xs font-bold text-[#112218] focus:border-[#165B33] focus:outline-none"
                      />
                    </div>

                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      className="h-8 w-8 border border-[#D7E4DC]"
                      onClick={() =>
                        onUpdateQuantity(item.id, item.quantity + 1)
                      }
                      disabled={
                        isUpdating ||
                        (item.supplyMode !== 'ON_DEMAND' &&
                          item.quantity >= item.availableQuantity)
                      }
                      aria-label="Increase quantity"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </Button>

                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      className="ml-1 h-8 w-8 border-[#D7E4DC] text-[#526A5B] hover:border-[#DC2626] hover:text-[#DC2626]"
                      onClick={() => onRemoveItem(item.id)}
                      disabled={isUpdating}
                      aria-label="Remove item"
                      title="Remove consignment item"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Consignment Footer / Freight Note */}
      <div className="flex items-center justify-between border-t border-[#D7E4DC] bg-[#F0F5F2] p-3 font-mono text-xs text-[#475D50]">
        <div className="flex items-center gap-1.5 text-[11px]">
          <Truck className="h-3.5 w-3.5 text-[#165B33]" />
          <span>Carrier freight is quoted separately</span>
        </div>
        <span className="text-[11px] text-[#526A5B]">
          {group.items.length} {group.items.length === 1 ? 'Lot' : 'Lots'} in
          this consignment
        </span>
      </div>
    </div>
  );
}
