'use client';
import { useWorkflowPresentation } from '@/i18n/workflow-messages';

import { useWorkflowMessages } from '@/i18n/workflow-messages';

import Link from 'next/link';
import { Truck } from 'lucide-react';
import type { AggregateOrder } from '@/types/order';
import { Button } from '@/components/ui/button';
import { OrderFinancials } from './order-financials';
import { OrderSummaryDialog } from './order-summary-dialog';
import { SafeReorder } from '@/features/wholesale/safe-reorder';
import { checkoutMoney } from '@/features/checkout/price-format';
import {
  cargoStage,
  orderNextAction,
  orderStage,
  scopedGoodsMinor,
  visibleConsignments,
} from '../orders-list';
interface Props {
  order: AggregateOrder;
  businessId: string;
  returnTo?: string;
  onOrderUpdated?: () => void;
}
export function OrderCard({ order, businessId, returnTo }: Props) {
  const workflowText = useWorkflowPresentation();
  const vt = useWorkflowMessages();
  const cargo = visibleConsignments(order, businessId),
    buyer = order.buyerId === businessId;
  const ownOrder = buyer || cargo.length > 0;
  if (!ownOrder) return null;
  const items = cargo.flatMap((c) => c.items),
    names = [...new Set(items.map((i) => i.productTitle).filter(Boolean))];
  const next = orderNextAction(order, businessId),
    goods = scopedGoodsMinor(order, businessId);
  const date = Date.parse(order.createdAt);
  const viewOrder = buyer ? order : { ...order, consignments: cargo };
  const target = (href: string) => {
    if (!returnTo) return href;
    const [path, hash] = href.split('#');
    return `${path}?returnTo=${encodeURIComponent(returnTo)}${hash ? `#${hash}` : ''}`;
  };
  return (
    <article
      aria-label={vt('m1ecad60d83f7', {
        v0: order.orderReference || order.orderId,
      })}
      className="overflow-hidden rounded-xl border border-[#D7E4DC] bg-white shadow-sm"
    >
      <header className="flex flex-wrap items-center justify-between gap-2 border-b border-[#D7E4DC] bg-[#F0F5F2] px-4 py-3 sm:px-5">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-sm font-semibold">
            {order.orderReference || order.orderId}
          </h2>
          <span className="rounded-full border border-[#D7E4DC] bg-white px-2.5 py-1 text-xs">
            {vt('m40d6ecf00dc3')} {workflowText(orderStage(order.status))}
          </span>
        </div>
        <p className="text-xs text-[#526A5B]">
          {Number.isFinite(date) ? (
            <time dateTime={order.createdAt}>
              {new Date(date).toLocaleDateString(vt('mcc1e1f612bb4'), {
                dateStyle: 'medium',
              })}
            </time>
          ) : (
            vt('mf41419fb08be')
          )}
        </p>
      </header>
      <div className="space-y-4 p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-lg font-semibold break-words text-[#112218]">
              {names[0] || vt('m32e8f0809be8')}
              {names.length > 1
                ? vt('m8bbc118b76d0', { v0: names.length - 1 })
                : ''}
            </h3>
            <p className="mt-1 text-sm break-words text-[#526A5B]">
              {buyer
                ? [...new Set(cargo.map((c) => c.supplierName))].join(', ') ||
                  vt('mbadea4b07a63')
                : order.buyerBusinessName || vt('m99df15cb4cf9')}
            </p>
            <p className="mt-1 text-xs text-[#526A5B]">
              {cargo.length} {buyer ? vt('m580f3cccb40b') : vt('m48fe62928315')}{' '}
              · {items.length}{' '}
              {items.length === 1 ? vt('m4a33eacd5fa6') : vt('m5f3c4f8580d3')}
            </p>
          </div>
          <div>
            <p className="text-xs text-[#526A5B]">
              {buyer ? vt('m735935e2a82e') : vt('m6299dbb7597d')}
            </p>
            <p className="text-xl font-semibold text-[#104426] tabular-nums">
              {goods === undefined
                ? vt('mca1844969742')
                : checkoutMoney(goods.toString())}
            </p>
          </div>
        </div>
        <ul className="space-y-2">
          {cargo.slice(0, 3).map((c) => (
            <li
              key={c.consignmentId}
              className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#D7E4DC] px-3 py-2 text-sm"
            >
              <div className="flex min-w-0 items-start gap-2">
                <Truck
                  aria-hidden
                  className="mt-0.5 h-4 w-4 shrink-0 text-[#165B33]"
                />
                <span className="break-words">
                  {c.originLocation || vt('m4c16589ca6b9')} →{' '}
                  {c.destinationLocation || vt('mf55ae5c900dc')}
                </span>
              </div>
              <span className="text-xs font-medium text-[#526A5B]">
                {vt('m2027f9631869')} {workflowText(cargoStage(c))}
              </span>
            </li>
          ))}
        </ul>
        {cargo.length > 3 && (
          <p className="text-xs text-[#526A5B]">
            +{cargo.length - 3} {vt('mcb2bdfd7e451')}{' '}
          </p>
        )}
        {items.length > 0 && (
          <p className="text-sm text-[#526A5B]">
            {items
              .slice(0, 2)
              .map(
                (i) =>
                  `${i.quantityText ?? i.quantity} ${i.unit || 'unit unavailable'} ${i.productTitle}`,
              )
              .join(' · ')}
            {items.length > 2
              ? vt('m9587de795bad', { v0: items.length - 2 })
              : ''}
          </p>
        )}
        {order.status === 'issue_raised' && order.issueDescription && (
          <p
            role="status"
            className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900"
          >
            {order.issueDescription}
          </p>
        )}
        <div className="flex flex-col justify-between gap-3 border-t border-[#D7E4DC] pt-4 sm:flex-row sm:items-center">
          <p className="max-w-lg text-sm text-[#526A5B]">
            {workflowText(next.hint)}
          </p>
          <Button asChild className="min-h-11 shrink-0 whitespace-normal">
            <Link href={target(next.href)}>{workflowText(next.label)}</Link>
          </Button>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <details className="min-w-0 flex-1 text-sm text-[#526A5B]">
            <summary className="cursor-pointer py-3">
              {vt('ma8ab7079f49d')}
            </summary>
            <div className="mt-2 rounded-lg border border-[#D7E4DC] p-3">
              <OrderFinancials
                order={viewOrder}
                businessId={businessId}
                compact
              />
            </div>
          </details>
          <OrderSummaryDialog
            order={viewOrder}
            businessId={businessId}
            trigger={
              <Button variant="outline" className="h-11">
                {vt('m6c200a8a390e')}{' '}
              </Button>
            }
          />
          <SafeReorder
            orderId={order.orderId}
            buyerBusinessId={order.buyerId}
          />
        </div>
      </div>
    </article>
  );
}
