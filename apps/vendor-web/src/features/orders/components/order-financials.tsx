import { freightLabel, normalizeFreightView } from '../freight-view';
import { formatPaymentMinor } from '../payment-summary';
import type { AggregateOrder } from '@/types/order';
function money(value: number | string | null | undefined, minor = false) {
  if (value == null) return 'Unavailable';
  if (minor) return formatPaymentMinor(String(value));
  return `\u20b9${Number(value).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
}
export function isBuyerFinancialView(
  order: AggregateOrder,
  businessId: string,
) {
  return Boolean(
    businessId &&
    businessId === order.buyerId &&
    order.financialScope === 'BUYER_ORDER',
  );
}
export function OrderFinancials({
  order,
  businessId,
  compact = false,
}: {
  order: AggregateOrder;
  businessId: string;
  compact?: boolean;
}) {
  const buyer = isBuyerFinancialView(order, businessId);
  const own = order.consignments.filter((c) => c.supplierId === businessId);
  if (!buyer) {
    const seller = businessId !== order.buyerId && own.length > 0;
    return (
      <section aria-label="Order financial scope" className="space-y-2 text-sm">
        <h3 className="font-semibold">
          {seller
            ? 'Seller goods receivable'
            : 'Financial projection unavailable'}
        </h3>
        {seller && (
          <p>
            Seller goods subtotal:{' '}
            <strong>
              {order.financialScope === 'SELLER_GOODS' &&
              order.goodsSubtotalMinor != null
                ? money(order.goodsSubtotalMinor, true)
                : money(own.reduce((sum, c) => sum + c.goodsSubtotal, 0))}
            </strong>
          </p>
        )}
        <p>{freightLabel({ state: 'WITHHELD', amountMinor: null })}</p>
        <p role="status">
          {seller
            ? 'Seller payment allocation and balance are unavailable. Whole-order buyer payments are not seller credit.'
            : 'Refresh this order to load its authorized financial projection.'}
        </p>
        <p className="text-xs">
          Use the separate direct-bank records for each consignment. Payer
          claims and payee-confirmed credit are separate from simulated
          receipts.
        </p>
      </section>
    );
  }
  const summary = order.paymentSummary;
  return (
    <section aria-label="Order financial scope" className="space-y-2 text-sm">
      <h3 className="font-semibold">Buyer whole-order totals</h3>
      <dl className="space-y-1">
        <div className="flex justify-between gap-3">
          <dt>Wholesale Goods:</dt>
          <dd>
            {money(
              order.goodsSubtotalMinor ?? order.aggregateGoodsAmount,
              order.goodsSubtotalMinor != null,
            )}
          </dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt>Current freight:</dt>
          <dd>
            {freightLabel(
              normalizeFreightView(order.freightView, 'BUYER_ORDER'),
            )}
          </dd>
        </div>
        {!compact && (
          <div className="flex justify-between gap-3">
            <dt>Additional charges:</dt>
            <dd>
              {money(
                order.chargesMinor ?? order.additionalCharges,
                order.chargesMinor != null,
              )}
            </dd>
          </div>
        )}
        <div className="flex justify-between gap-3 font-bold">
          <dt>Accepted landed total:</dt>
          <dd>{money(order.landedTotalMinor, true)}</dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt>Recorded order total (historical):</dt>
          <dd>
            {money(
              order.totalMinor ?? order.aggregateOrderTotal,
              order.totalMinor != null,
            )}
          </dd>
        </div>
      </dl>
      <p className="text-xs">
        Simulation only. These records do not establish bank credit, settlement
        or escrow. Direct-bank records are separate.
      </p>
      {!summary || summary.state !== 'AVAILABLE' ? (
        <p role="status">
          Buyer simulation balance unavailable — refresh order details.
          {summary?.state === 'INCONSISTENT'
            ? ' Recorded amounts require reconciliation.'
            : ''}
        </p>
      ) : (
        <dl className="space-y-1">
          <div className="flex justify-between gap-3">
            <dt>Demo-schedule advance:</dt>
            <dd>{money(summary.advanceDueMinor, true)}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt>Recorded demo advance:</dt>
            <dd>
              {summary.recordedAdvanceMinor === null
                ? 'No receipt'
                : money(summary.recordedAdvanceMinor, true)}
            </dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt>Demo Balance Recorded:</dt>
            <dd>
              {summary.recordedBalanceMinor === null
                ? 'No receipt'
                : money(summary.recordedBalanceMinor, true)}
            </dd>
          </div>
          {!compact && (
            <div className="flex justify-between gap-3">
              <dt>Scheduled balance (not a receipt):</dt>
              <dd>{money(summary.scheduledBalanceMinor, true)}</dd>
            </div>
          )}
          <div className="flex justify-between gap-3 font-bold">
            <dt>Simulation remaining:</dt>
            <dd>{money(summary.remainingMinor, true)}</dd>
          </div>
        </dl>
      )}
      {!compact &&
        order.paymentRecords?.map((r) => (
          <p key={r.id} className="text-xs break-words">
            Simulated {r.purpose === 'order_advance' ? 'advance' : 'balance'}:{' '}
            {money(r.amountMinor ?? r.amount, r.amountMinor != null)} ·{' '}
            {r.method.toUpperCase()} · Ref: {r.transactionReference}
          </p>
        ))}
    </section>
  );
}
