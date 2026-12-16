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
import {
  useWorkflowError,
  useWorkflowMessages,
  useWorkflowPresentation,
} from '@/i18n/workflow-messages';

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
  const workflowText = useWorkflowPresentation();

  const workflowError = useWorkflowError();

  const vt = useWorkflowMessages();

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
      aria-label={vt('m78525ecfe392')}
      className="flex flex-col gap-3 rounded border p-4"
    >
      <h3 className="font-semibold">{vt('m78525ecfe392')}</h3>
      <p>{vt('mfa7849deaa2b')}</p>
      <Button
        type="button"
        variant="outline"
        disabled={query.isFetching}
        onClick={() => {
          void query.refetch();
        }}
      >
        {vt('m448fe4b304d3')}
      </Button>
      <p>
        {vt('m9579752c1e17')} {price(order.totalMinor)} {vt('m8c76b39cdbd8')}{' '}
        {price(order.chargesMinor)}
      </p>
      {query.isPending ? (
        <p role="status">{vt('ma10ed1d4f479')}</p>
      ) : query.isError ? (
        <p role="alert">{workflowError(query.error.message)}</p>
      ) : data ? (
        <>
          <p>
            {vt('mba9199fec9a4')} {price(data.goodsSubtotalMinor)}
          </p>
          {data.freightByConsignment.map((row) => (
            <p key={row.consignmentId}>
              {vt('mb7b3ed2060cd')} {row.consignmentId} · {row.state} ·{' '}
              {workflowText(freightLabel(row))}
              {row.estimateId
                ? vt('ma987fcfa0e78', { v0: row.estimateId })
                : ''}
              {row.state === 'ESTIMATED' ? vt('m8a83f2f2eb2e') : ''}
            </p>
          ))}
          {ids.length === 0 ? (
            <p>{vt('mf8cb1a9ea13f')}</p>
          ) : totalReady ? (
            <p>
              {vt('m3de0080ec130')} {price(data.totalMinor)}
              {vt('m79c2b347a9c7')}
            </p>
          ) : (
            <p>{vt('m58b9ccd6ae03')}</p>
          )}
          <p>{vt('m882bb4d0c483')}</p>
        </>
      ) : null}
    </section>
  );
}
