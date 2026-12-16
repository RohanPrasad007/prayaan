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
import {
  useWorkflowMessages,
  useWorkflowLocale,
  useWorkflowPresentation,
} from '@/i18n/workflow-messages';

interface OrderSummaryDialogProps {
  order: AggregateOrder;
  businessId: string;
  trigger?: React.ReactNode;
}

function rawAmount(amount: number | undefined, locale: string): string {
  return amount === undefined || !Number.isFinite(amount)
    ? 'Unavailable'
    : `\u20b9${amount.toLocaleString(locale)}`;
}

export function OrderSummaryDialog({
  order,
  businessId,
  trigger,
}: OrderSummaryDialogProps) {
  const vt = useWorkflowMessages();
  const workflowLocale = useWorkflowLocale();
  const workflowText = useWorkflowPresentation();
  const formatAmount = (amount: number | undefined) =>
    workflowText(rawAmount(amount, workflowLocale));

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
            {vt('m6c200a8a390e')}
          </Button>
        )}
      </DialogTrigger>

      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto border border-[#165B33] bg-white p-6">
        <DialogHeader className="flex flex-row items-center justify-between border-b border-[#D7E4DC] pb-4">
          <DialogTitle className="font-space text-lg font-bold text-[#112218]">
            {vt('m6c200a8a390e')}
          </DialogTitle>

          <Button
            size="sm"
            onClick={handlePrint}
            className="shadow-stamp h-8 shrink-0 bg-[#165B33] font-mono text-xs font-bold hover:bg-[#104426]"
          >
            <Printer className="mr-1 h-3.5 w-3.5" /> {vt('md2f8237fcb81')}
          </Button>
        </DialogHeader>

        <dl className="grid grid-cols-1 gap-3 rounded-lg border border-border bg-muted p-3 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-muted-foreground">{vt('m04db5ae332e5')}</dt>
            <dd className="font-semibold">{order.orderReference}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">{vt('ma2a54d668c45')}</dt>
            <dd>{order.buyerBusinessName}</dd>
          </div>
        </dl>

        {/* Consignment Loading Dock Gate Pass QR */}
        {consignments.length > 0 && (
          <div className="space-y-2 rounded-lg border border-[#D7E4DC] bg-[#F0F5F2] p-3">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 font-mono text-[10px] font-bold text-[#165B33] uppercase">
                <QrCode className="h-3.5 w-3.5" />
                {vt('m7e1e072dc324')}
              </span>
              <span className="font-mono text-[10px] text-[#526A5B]">
                {vt('m4eaa8c30693c')}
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
                        alt={vt('mde152ff5edae', { v0: c.consignmentId })}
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
                        {vt('m823960a09c43')} {c.consignmentId.slice(0, 14)}...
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
                          ? vt('meeebf968bfcc')
                          : vt('mb8daab0c417f')}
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
            {vt('meaccdaa58ff8')}
          </span>

          <table className="w-full border-collapse border border-[#D7E4DC] font-mono text-xs">
            <thead>
              <tr className="bg-[#F0F5F2] text-[10px] font-bold text-[#475D50] uppercase">
                <th className="border border-[#D7E4DC] p-2 text-left">
                  {vt('m89d8df231198')}
                </th>
                <th className="border border-[#D7E4DC] p-2 text-left">
                  {vt('m6c270ddfa226')}
                </th>
                <th className="border border-[#D7E4DC] p-2 text-right">
                  {vt('ma9be9c3e9ab6')}
                </th>
                <th className="border border-[#D7E4DC] p-2 text-right">
                  {vt('m57b7bf4bbe52')}
                </th>
                <th className="border border-[#D7E4DC] p-2 text-right">
                  {vt('mc33067c9a5d6')}
                </th>
              </tr>
            </thead>
            <tbody>
              {!hasItems ? (
                <tr>
                  <td colSpan={5} className="p-3 text-muted-foreground">
                    {vt('m4cb614b8e8aa')}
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
                            vt('m408dc31734b8')}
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

        <OrderFinancials order={order} businessId={businessId} expandDetails />
      </DialogContent>
    </Dialog>
  );
}
