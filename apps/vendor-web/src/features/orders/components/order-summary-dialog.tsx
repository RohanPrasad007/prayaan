'use client';
import { OrderFinancials } from './order-financials';

import Image from 'next/image';
import React, { useState } from 'react';
import { FileText, Printer, QrCode } from 'lucide-react';
import { AggregateOrder } from '@/types/order';
import { SaleUnitDetails } from '@/features/wholesale/sale-unit-details';
import { getApiBaseUrl } from '@/lib/api-client';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

interface OrderSummaryDialogProps {
  order: AggregateOrder;
  businessId: string;
  trigger?: React.ReactNode;
}

function formatAmount(amount: number | undefined): string {
  return amount === undefined || !Number.isFinite(amount)
    ? 'Unavailable'
    : `\u20b9${amount.toLocaleString('en-IN')}`;
}

export function OrderSummaryDialog({
  order,
  businessId,
  trigger,
}: OrderSummaryDialogProps) {
  const [open, setOpen] = useState(false);

  const handlePrint = () => {
    window.print();
  };

  const { consignments } = order;
  const hasItems = consignments.some(
    (consignment) => consignment.items.length > 0,
  );

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {trigger || (
          <Button
            variant="outline"
            size="sm"
            className="h-8 border border-[#D7E4DC] font-mono text-xs font-bold"
          >
            <FileText className="mr-1 h-3.5 w-3.5" />
            Order summary
          </Button>
        )}
      </DialogTrigger>

      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto border border-[#165B33] bg-white p-6">
        <DialogHeader className="flex flex-row items-center justify-between border-b border-[#D7E4DC] pb-4">
          <DialogTitle className="font-space text-lg font-bold text-[#112218]">
            Order summary
          </DialogTitle>

          <Button
            size="sm"
            onClick={handlePrint}
            className="shadow-stamp h-8 shrink-0 bg-[#165B33] font-mono text-xs font-bold hover:bg-[#104426]"
          >
            <Printer className="mr-1 h-3.5 w-3.5" /> Print summary
          </Button>
        </DialogHeader>

        <dl className="grid grid-cols-1 gap-3 rounded-lg border border-border bg-muted p-3 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-muted-foreground">Order reference</dt>
            <dd className="font-semibold">{order.orderReference}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Buyer</dt>
            <dd>{order.buyerBusinessName}</dd>
          </div>
        </dl>

        {/* Consignment Loading Dock Gate Pass QR */}
        {consignments.length > 0 && (
          <div className="space-y-2 rounded-lg border border-[#D7E4DC] bg-[#F0F5F2] p-3">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 font-mono text-[10px] font-bold text-[#165B33] uppercase">
                <QrCode className="h-3.5 w-3.5" />
                Consignment Dock Pass &amp; Gate Handover QR
              </span>
              <span className="font-mono text-[10px] text-[#526A5B]">
                Pickup reference
              </span>
            </div>
            <div className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-2">
              {consignments.map((c, i) => {
                const qrUrl = `${getApiBaseUrl()}/api/v1/consignments/${c.consignmentId}/qr.svg`;
                return (
                  <div
                    key={c.consignmentId || i}
                    className="flex items-center gap-3 rounded border border-[#D7E4DC] bg-white p-2.5"
                  >
                    <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded border border-[#D7E4DC] bg-[#F0F5F2] p-1">
                      <Image
                        unoptimized
                        width={64}
                        height={64}
                        src={qrUrl}
                        alt={`QR Code for consignment ${c.consignmentId}`}
                        className="h-full w-full object-contain"
                        onError={(e) => {
                          (e.currentTarget as HTMLElement).style.display =
                            'none';
                        }}
                      />
                    </div>
                    <div className="overflow-hidden font-mono text-[11px]">
                      <span className="block truncate font-bold text-[#112218]">
                        {c.supplierName}
                      </span>
                      <span className="block truncate font-mono text-[10px] text-[#526A5B]">
                        Ref: {c.consignmentId.slice(0, 14)}...
                      </span>
                      <span
                        className={`mt-0.5 block text-[10px] font-semibold ${
                          (c.status as string) === 'ready' ||
                          c.status === 'ready_for_dispatch'
                            ? 'text-[#15803D]'
                            : 'text-amber-700'
                        }`}
                      >
                        {(c.status as string) === 'ready' ||
                        c.status === 'ready_for_dispatch'
                          ? '✓ Staged at Dock'
                          : 'Staging in Progress'}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Itemized Table */}
        <div className="space-y-3">
          <span className="block font-mono text-[10px] font-bold text-[#526A5B] uppercase">
            Itemized Goods &amp; Consignments
          </span>

          <table className="w-full border-collapse border border-[#D7E4DC] font-mono text-xs">
            <thead>
              <tr className="bg-[#F0F5F2] text-[10px] font-bold text-[#475D50] uppercase">
                <th className="border border-[#D7E4DC] p-2 text-left">
                  Supplier &amp; Commodity
                </th>
                <th className="border border-[#D7E4DC] p-2 text-left">
                  Origin Mandi
                </th>
                <th className="border border-[#D7E4DC] p-2 text-right">Qty</th>
                <th className="border border-[#D7E4DC] p-2 text-right">
                  Rate (₹)
                </th>
                <th className="border border-[#D7E4DC] p-2 text-right">
                  Subtotal (₹)
                </th>
              </tr>
            </thead>
            <tbody>
              {!hasItems ? (
                <tr>
                  <td colSpan={5} className="p-3 text-muted-foreground">
                    Order line details are unavailable.
                  </td>
                </tr>
              ) : (
                consignments.flatMap((consignment) =>
                  consignment.items.map((item) => {
                    return (
                      <tr key={item.id} className="border-b border-[#D7E4DC]">
                        <td className="border border-[#D7E4DC] p-2">
                          <strong className="block text-[#112218]">
                            {item.productTitle}
                          </strong>
                          <span className="text-[10px] text-[#526A5B]">
                            {consignment.supplierName}
                          </span>
                        </td>
                        <td className="border border-[#D7E4DC] p-2 text-[#475D50]">
                          {consignment.originLocation?.split(',')[0] ||
                            'Pickup origin unavailable'}
                        </td>
                        <td className="border border-[#D7E4DC] p-2 text-right font-bold text-[#112218]">
                          {item.quantity} {item.unit}
                          <SaleUnitDetails
                            unit={item.unit}
                            unitsPerPack={item.unitsPerPackSnapshot}
                            quantity={item.quantityText ?? item.quantity}
                            historical
                          />
                        </td>
                        <td className="num-tabular border border-[#D7E4DC] p-2 text-right text-[#475D50]">
                          {formatAmount(item.pricePerUnit)}
                        </td>
                        <td className="num-tabular border border-[#D7E4DC] p-2 text-right font-bold text-[#112218]">
                          {formatAmount(item.subtotal)}
                        </td>
                      </tr>
                    );
                  }),
                )
              )}
            </tbody>
          </table>
        </div>

        <OrderFinancials order={order} businessId={businessId} />
      </DialogContent>
    </Dialog>
  );
}
