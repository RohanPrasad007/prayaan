'use client';

import Link from 'next/link';
import { OrderFinancials } from './order-financials';
import { Truck, Eye, AlertTriangle } from 'lucide-react';
import { AggregateOrder } from '@/types/order';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardHeader, CardContent } from '@/components/ui/card';
import { OrderStatusBadge } from '@/components/shared/order-status-badge';
import { OrderSummaryDialog } from './order-summary-dialog';
import { SafeReorder } from '@/features/wholesale/safe-reorder';

interface OrderCardProps {
  order: AggregateOrder;
  businessId: string;
  onOrderUpdated?: () => void;
}

export function OrderCard({
  order,
  businessId,
  onOrderUpdated,
}: OrderCardProps) {
  const releasedForFulfilment =
    Boolean(order.advancePaymentRecord) ||
    [
      'confirmed',
      'assigned',
      'ready_for_dispatch',
      'in_transit',
      'delivery_pending_confirmation',
      'delivered',
    ].includes(order.status);
  const primaryConsignment = order.consignments[0];
  const allItems = order.consignments.flatMap((c) => c.items);

  return (
    <Card className="shadow-earth-sm overflow-hidden border border-[#D7E4DC] bg-white transition-colors hover:border-[#165B33]">
      <CardHeader className="flex flex-col justify-between gap-2 border-b border-[#D7E4DC] bg-[#F0F5F2] p-4 pb-2.5 sm:flex-row sm:items-center">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-space text-base font-bold text-[#112218]">
            {order.orderReference}
          </span>
          <OrderStatusBadge status={order.status} />
          {releasedForFulfilment &&
            order.consignments.some(
              (c) =>
                !c.isCargoReady &&
                (c.status === 'placed' ||
                  c.status === 'confirmed' ||
                  c.status === 'assigned'),
            ) && (
              <Badge
                variant="outline"
                className="border-[#D97706] bg-[#FFFBEB] font-mono text-[9px] text-[#B45309]"
              >
                Awaiting Cargo Staging
              </Badge>
            )}
          {order.contractTermsRef && (
            <Badge
              variant="outline"
              className="border-[#15803D] bg-white font-mono text-[9px] text-[#15803D]"
            >
              {order.contractTermsRef}
            </Badge>
          )}
        </div>

        <span className="font-mono text-xs text-[#526A5B]">
          Placed:{' '}
          {new Date(order.createdAt).toLocaleDateString('en-IN', {
            dateStyle: 'medium',
          })}
        </span>
      </CardHeader>

      <CardContent className="space-y-3.5 p-4 font-mono text-xs">
        {/* Main 3-Column Summary */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {/* Column 1: Consignments & Suppliers */}
          <div className="space-y-1">
            <span className="block text-[10px] text-[#526A5B] uppercase">
              Consignment Grouping
            </span>
            <div className="font-space text-sm font-bold text-[#112218]">
              {order.consignments.length} Supplier
              {order.consignments.length === 1 ? '' : 's'} ({allItems.length}{' '}
              Item{allItems.length === 1 ? '' : 's'})
            </div>
            <p className="line-clamp-1 text-[11px] text-[#475D50]">
              {order.consignments.map((c) => c.supplierName).join(', ')}
            </p>
          </div>

          <div className="sm:col-span-2">
            <OrderFinancials order={order} businessId={businessId} compact />
          </div>
        </div>

        {/* Commodity Line Previews */}
        <div className="space-y-1 rounded border border-[#D7E4DC] bg-[#F0F5F2] p-2.5">
          <div className="flex items-center justify-between text-[11px] text-[#526A5B] uppercase">
            <span>Manifest Items:</span>
            <span>Quantity &amp; Rate</span>
          </div>
          {allItems.slice(0, 2).map((item) => (
            <div
              key={item.id}
              className="flex items-center justify-between text-[#475D50]"
            >
              <span className="truncate pr-2 font-bold text-[#112218]">
                • {item.productTitle}
              </span>
              <span className="num-tabular shrink-0">
                {item.quantity} {item.unit} @ ₹
                {(item.pricePerUnit ?? 0).toLocaleString()}
              </span>
            </div>
          ))}
          {allItems.length > 2 && (
            <span className="block text-[10px] text-[#526A5B] italic">
              +{allItems.length - 2} more item(s)...
            </span>
          )}
        </div>

        {/* Issue Alert if Issue Raised */}
        {order.status === 'issue_raised' && order.issueDescription && (
          <div className="flex items-center gap-2 rounded border border-[#FCA5A5] bg-[#FEF2F2] p-2.5 text-xs text-[#DC2626]">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>
              <strong>Dispute Noted:</strong> {order.issueDescription}
            </span>
          </div>
        )}

        {/* Corridor & Action Bar */}
        <div className="flex flex-col justify-between gap-3 border-t border-[#D7E4DC] pt-2 sm:flex-row sm:items-center">
          <div className="flex items-center gap-1.5 truncate text-[11px] text-[#475D50]">
            <Truck className="h-3.5 w-3.5 shrink-0 text-[#165B33]" />
            <span className="truncate">
              Corridor:{' '}
              <strong>
                {primaryConsignment?.originLocation.split(',')[0]} ➔{' '}
                {primaryConsignment?.destinationLocation.split(',')[0]}
              </strong>
            </span>
            {primaryConsignment?.assignedTruck && (
              <span className="hidden text-[#526A5B] md:inline">
                ({primaryConsignment.assignedTruck.split(' (')[0]})
              </span>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-2 self-start sm:self-auto">
            <OrderSummaryDialog order={order} businessId={businessId} />

            <SafeReorder
              orderId={order.orderId}
              buyerBusinessId={order.buyerId}
            />

            <Button
              asChild
              size="sm"
              className="shadow-stamp h-8 text-xs font-bold"
            >
              <Link href={`/orders/${order.orderId}`}>
                <Eye className="mr-1 h-3.5 w-3.5" /> View Tracking
              </Link>
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
