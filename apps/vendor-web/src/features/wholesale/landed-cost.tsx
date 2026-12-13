'use client';
import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';
import { useAuth } from '@/features/auth/auth-context';
import { useWorkspace } from '@/features/workspace/workspace-context';
import { vtFetch } from '@/lib/api-client';
import {
  acceptedLandedTotal,
  freightLabel,
} from '@/features/orders/freight-view';
import { checkoutMoney } from '@/features/checkout/price-format';
import type { AggregateOrder } from '@/types/order';
import { Button } from '@/components/ui/button';
const money = z.string().regex(/^\d+$/);
const readiness = z.object({
  orderId: z.string(),
  goodsSubtotalMinor: money.optional(),
  freightTotalMinor: money.optional(),
  totalMinor: money.optional(),
  freightByConsignment: z.array(
    z.object({
      consignmentId: z.string(),
      state: z.enum(['ACCEPTED', 'ESTIMATED', 'UNKNOWN']),
      estimateId: z.string().nullable(),
      amountMinor: money.nullable(),
    }),
  ),
});
export function LandedCost({ order }: { order: AggregateOrder }) {
  const { user, status } = useAuth(),
    { activeBusinessId, activeWorkspace } = useWorkspace();
  const viewer = status === 'authenticated' ? (user?.id ?? '') : '';
  const allowed = Boolean(
    viewer && activeBusinessId === order.buyerId && activeWorkspace === 'BUYER',
  );
  const ids = order.consignments
      .filter((c) => c.status !== 'cancelled')
      .map((c) => c.consignmentId),
    signature = [...ids].sort().join(':');
  const query = useQuery({
    queryKey: [
      'landed-cost',
      viewer,
      activeBusinessId,
      order.orderId,
      signature,
    ],
    enabled: allowed,
    retry: false,
    queryFn: async () => {
      const result = await vtFetch(
        `/api/v1/orders/${order.orderId}/payment-readiness`,
        { cache: 'no-store' },
      );
      const parsed = readiness.safeParse(result.data);
      if (!parsed.success || parsed.data.orderId !== order.orderId)
        throw Error('Current landed-cost components are incomplete.');
      const rows = parsed.data.freightByConsignment;
      if (
        rows.length !== ids.length ||
        new Set(rows.map((r) => r.consignmentId)).size !== ids.length ||
        rows.some(
          (r) =>
            !ids.includes(r.consignmentId) ||
            (r.state === 'UNKNOWN'
              ? r.amountMinor !== null || r.estimateId !== null
              : r.amountMinor === null || !r.estimateId),
        )
      )
        throw Error(
          'Freight components do not match the active consignments. Refresh before interpreting a total.',
        );
      return parsed.data;
    },
  });
  if (!allowed) return null;
  const data = query.isError ? undefined : query.data,
    complete = Boolean(
      data &&
      ids.length &&
      data.freightByConsignment.every((r) => r.state === 'ACCEPTED'),
    );
  const price = (value: unknown) =>
    typeof value === 'string' && /^\d+$/.test(value)
      ? checkoutMoney(value)
      : typeof value === 'number' && Number.isSafeInteger(value) && value >= 0
        ? checkoutMoney(String(value))
        : 'Unavailable';
  const charges =
    typeof order.chargesMinor === 'string' && /^\d+$/.test(order.chargesMinor)
      ? BigInt(order.chargesMinor)
      : typeof order.chargesMinor === 'number' &&
          Number.isSafeInteger(order.chargesMinor) &&
          order.chargesMinor >= 0
        ? BigInt(order.chargesMinor)
        : null;
  const totalReady =
    complete && data
      ? acceptedLandedTotal({
          goods: data.goodsSubtotalMinor,
          charges: charges?.toString(),
          freight: data.freightTotalMinor,
          total: data.totalMinor,
          components: data.freightByConsignment,
        }) !== null
      : false;
  return (
    <section
      aria-label="Landed cost components"
      className="flex flex-col gap-3 rounded border p-4"
    >
      <h3 className="font-semibold">Landed cost components</h3>
      <p>
        Catalogue goods, estimated freight and accepted freight are separate.
        Unknown is never zero; an estimate is not an accepted landed price. This
        view does not accept a quote or change a payment.
      </p>
      <Button
        type="button"
        variant="outline"
        disabled={query.isFetching}
        onClick={() => {
          void query.refetch();
        }}
      >
        Refresh cost components
      </Button>
      <p>
        Order’s recorded historical total: {price(order.totalMinor)} · Other
        recorded charges: {price(order.chargesMinor)}
      </p>
      {query.isPending ? (
        <p role="status">Loading current freight components…</p>
      ) : query.isError ? (
        <p role="alert">{query.error.message}</p>
      ) : data ? (
        <>
          <p>Server goods subtotal: {price(data.goodsSubtotalMinor)}</p>
          {data.freightByConsignment.map((row) => (
            <p key={row.consignmentId}>
              Consignment {row.consignmentId} · {row.state} ·{' '}
              {freightLabel(row)}
              {row.estimateId
                ? ` · Quote / tariff reference ${row.estimateId}`
                : ''}
              {row.state === 'ESTIMATED'
                ? ' · Proposal only; excluded from accepted totals.'
                : ''}
            </p>
          ))}
          {ids.length === 0 ? (
            <p>No active consignments require a current freight component.</p>
          ) : totalReady ? (
            <p>
              Recorded current goods/freight total: {price(data.totalMinor)}.
              All required freight components are accepted.
            </p>
          ) : (
            <p>
              A complete current landed total is unavailable until all required
              freight is accepted and the server supplies matching totals.
              Estimated amounts are shown separately.
            </p>
          )}
          <p>
            Tax/issuer-invoice details are separate; no tax or extra fee is
            inferred from freight. Historical amounts remain the purchase record
            even if a current quote is missing or expires.
          </p>
        </>
      ) : null}
    </section>
  );
}
