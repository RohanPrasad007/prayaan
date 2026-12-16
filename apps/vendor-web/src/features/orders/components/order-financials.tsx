'use client';
import { freightLabel, normalizeFreightView } from '../freight-view';
import { formatPaymentMinor } from '../payment-summary';
import type { ReactNode } from 'react';
import type { AggregateOrder } from '@/types/order';
import {
  useWorkflowLocale,
  useWorkflowMessages,
  useWorkflowPresentation,
} from '@/i18n/workflow-messages';

function formatMoney(
  value: number | string | null | undefined,
  minor = false,
  locale = 'en-IN',
) {
  if (value == null) return 'Unavailable';
  if (minor) return formatPaymentMinor(String(value));
  if (
    (typeof value === 'string' && !/^\d+(\.\d+)?$/.test(value)) ||
    !Number.isFinite(Number(value)) ||
    Number(value) < 0
  )
    return 'Unavailable';
  return `₹${Number(value).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
}
function AmountRow({
  label,
  children,
  emphasized = false,
}: {
  label: string;
  children: ReactNode;
  emphasized?: boolean;
}) {
  return (
    <div
      className={`grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] items-start gap-3 ${emphasized ? 'border-t border-[#D7E4DC] pt-3 font-semibold' : ''}`}
    >
      <dt className="text-[#475D50]">{label}</dt>
      <dd className="min-w-0 text-right break-words tabular-nums">
        {children}
      </dd>
    </div>
  );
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
  expandDetails = false,
}: {
  order: AggregateOrder;
  businessId: string;
  compact?: boolean;
  expandDetails?: boolean;
}) {
  const workflowText = useWorkflowPresentation();

  const vt = useWorkflowMessages();
  const workflowLocale = useWorkflowLocale();
  const money = (value: number | string | null | undefined, minor = false) =>
    workflowText(formatMoney(value, minor, workflowLocale));

  const buyer = isBuyerFinancialView(order, businessId);
  const own = order.consignments.filter((c) => c.supplierId === businessId);
  if (!buyer) {
    const seller = businessId !== order.buyerId && own.length > 0;
    return (
      <section aria-label={vt('m8926538ae4d0')} className="space-y-4 text-sm">
        <h3 className="font-semibold">
          {seller ? vt('m05c39f8e41b7') : vt('m334dcdddb343')}
        </h3>
        {seller && (
          <p>
            {vt('m787f165a7f80')}{' '}
            <strong>
              {order.financialScope === 'SELLER_GOODS' &&
              order.goodsSubtotalMinor != null
                ? money(order.goodsSubtotalMinor, true)
                : money(
                    own.every(
                      (c) =>
                        Number.isFinite(c.goodsSubtotal) &&
                        c.goodsSubtotal >= 0,
                    )
                      ? own.reduce((sum, c) => sum + c.goodsSubtotal, 0)
                      : undefined,
                  )}
            </strong>
          </p>
        )}
        <p>
          {workflowText(freightLabel({ state: 'WITHHELD', amountMinor: null }))}
        </p>
        <p role="status">
          {seller ? vt('m54b59e7fcb6c') : vt('m123db458757b')}
        </p>
        <p className="text-xs">{vt('m66e5343cf01d')}</p>
      </section>
    );
  }
  const summary = order.paymentSummary;
  const freight = normalizeFreightView(order.freightView, 'BUYER_ORDER');
  const acceptedTotal =
    freight.state === 'ACCEPTED' ? order.landedTotalMinor : null;
  return (
    <section aria-label={vt('m8926538ae4d0')} className="space-y-4 text-sm">
      <div>
        <h3 className="font-semibold">{vt('mceda9d9cd099')}</h3>
        <p className="mt-1 text-xs text-[#475D50]">{vt('mc5b74bc8f095')} </p>
      </div>
      <div className="space-y-3 rounded-xl border border-[#D7E4DC] bg-[#F6FAF7] p-4">
        <h4 className="font-semibold">{vt('m3e218da09ec9')}</h4>
        <dl className="space-y-3">
          <AmountRow label={vt('m9f26bcc62ba3')}>
            {money(order.goodsSubtotalMinor, true)}
          </AmountRow>
          <AmountRow label={vt('m21f00e65a584')}>
            {workflowText(freightLabel(freight))}
          </AmountRow>
          {!compact && (
            <AmountRow label={vt('m82d78dd6fc59')}>
              {money(order.chargesMinor, true)}
            </AmountRow>
          )}
          <AmountRow label={vt('m56c85682c5dc')} emphasized>
            {money(acceptedTotal, true)}
          </AmountRow>
        </dl>
        {acceptedTotal == null && (
          <p className="text-xs text-[#475D50]">{vt('ma11a2f4d8ae5')} </p>
        )}
      </div>
      <div className="space-y-3 rounded-xl border border-[#D7E4DC] bg-white p-4">
        <h4 className="font-semibold">{vt('m4ab15caab00d')}</h4>
        <p className="text-xs text-[#475D50]">{vt('mc97660ea67a9')} </p>
        {!summary || summary.state !== 'AVAILABLE' ? (
          <p
            role="status"
            className="rounded-lg border border-[#E6D5A8] bg-[#FFF9E9] p-3"
          >
            {vt('m59a1f69ada30')}{' '}
            {summary?.state === 'INCONSISTENT' ? vt('md0c38df09f21') : ''}
          </p>
        ) : (
          <dl className="space-y-3">
            <AmountRow label={vt('ma5b50f57d662')}>
              {summary.recordedAdvanceMinor === null
                ? vt('m9490534ea95c')
                : money(summary.recordedAdvanceMinor, true)}
            </AmountRow>
            <AmountRow label={vt('mf66e16c07303')}>
              {summary.recordedBalanceMinor === null
                ? vt('m9490534ea95c')
                : money(summary.recordedBalanceMinor, true)}
            </AmountRow>
            <AmountRow label={vt('mce629c5e6db5')} emphasized>
              {money(summary.remainingMinor, true)}
            </AmountRow>
          </dl>
        )}
      </div>
      <details
        open={expandDetails}
        className="rounded-xl border border-[#D7E4DC] bg-[#F8FAF9] px-4 print:break-inside-avoid"
      >
        <summary className="min-h-11 cursor-pointer py-3 font-medium">
          {vt('mfd13ab171f35')}{' '}
        </summary>
        <div className="space-y-3 pb-4">
          <p className="text-xs text-[#475D50]">{vt('mbaac5ac561c0')} </p>
          <dl className="space-y-3">
            <AmountRow label={vt('m6db9a9d6c179')}>
              {money(order.totalMinor, true)}
            </AmountRow>
            {summary?.state === 'AVAILABLE' && (
              <>
                <AmountRow label={vt('m16a7ca1cd802')}>
                  {money(summary.advanceDueMinor, true)}
                </AmountRow>
                {!compact && (
                  <AmountRow label={vt('m9894952cd4d0')}>
                    {money(summary.scheduledBalanceMinor, true)}
                  </AmountRow>
                )}
              </>
            )}
          </dl>
        </div>
      </details>
      {!compact && Boolean(order.paymentRecords?.length) && (
        <details
          open={expandDetails}
          className="rounded-xl border border-[#D7E4DC] px-4"
        >
          <summary className="min-h-11 cursor-pointer py-3 font-medium">
            {vt('m3f46b82c5207')}
            {order.paymentRecords!.length})
          </summary>
          <ul className="space-y-3 pb-4">
            {order.paymentRecords!.map((r) => (
              <li
                key={r.id}
                className="space-y-1 border-t border-[#D7E4DC] pt-3"
              >
                <p className="font-medium">
                  {vt('m31fe293b1b90')}{' '}
                  {r.purpose === 'order_advance'
                    ? vt('me40dfff1a71e')
                    : vt('m5751e048eb6f')}{' '}
                  · {money(r.amountMinor ?? r.amount, r.amountMinor != null)}
                </p>
                <p>
                  {r.method.toUpperCase()} ·{' '}
                  {r.status === 'simulated_success'
                    ? vt('m9e60ca4cad4a')
                    : vt('m7eb5af92e49c')}
                </p>
                <p className="text-xs break-all text-[#475D50]">
                  {vt('m823960a09c43')} {r.transactionReference}
                </p>
              </li>
            ))}
          </ul>
        </details>
      )}
    </section>
  );
}
