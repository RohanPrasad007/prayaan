import type { Pool } from 'pg';
import { z } from 'zod';
import { cargoPriceFingerprint } from './platform-tariff.js';
const minor = z.string().regex(/^\d+$/).nullable();
export const freightViewSchema = z.object({
  state: z.enum([
    'WITHHELD',
    'UNKNOWN',
    'ESTIMATED',
    'ACCEPTED',
    'NOT_REQUIRED',
  ]),
  amountMinor: minor,
});
export const consignmentFreightViewSchema = freightViewSchema.extend({
  estimateId: z.string().nullable(),
});
export type FreightView = z.infer<typeof freightViewSchema>;
type Row = Record<string, any>;
/** Shared current-quote policy used by payment readiness and order presentation. */
export async function readOrderFreight(
  client: Pick<Pool, 'query'>,
  order: Row,
) {
  const consignments = await client.query(
    `select c.*,accepted.id as accepted_estimate_id,
         accepted.amount_minor::text as accepted_amount_minor,
         accepted.pricing_snapshot as accepted_snapshot,
         candidate.id as estimated_estimate_id,
         candidate.pricing_snapshot as estimated_snapshot,
         candidate.amount_minor::text as estimated_amount_minor
       from app.consignments c
       left join lateral (
         select f.id,f.amount_minor,f.pricing_snapshot from app.freight_estimates f
         where f.consignment_id=c.id and f.accepted_at is not null
           and f.superseded_at is null and f.source in ('CARRIER_QUOTE','PLATFORM_TARIFF')
           and (not $2::boolean or f.source='PLATFORM_TARIFF')
         order by f.accepted_at desc,f.id desc limit 1
       ) accepted on true
       left join lateral (
         select f.id,f.amount_minor,f.pricing_snapshot from app.freight_estimates f
         where f.consignment_id=c.id and f.accepted_at is null
           and f.superseded_at is null and f.source in ('CARRIER_QUOTE','PLATFORM_TARIFF')
           and (not $2::boolean or f.source='PLATFORM_TARIFF')
           and (f.expires_at is null or f.expires_at>now())
         order by f.created_at desc,f.id desc limit 1
       ) candidate on true
       where c.order_id=$1 and c.status<>'CANCELLED' order by c.id`,
    [order.id, order.advance_schedule === 'UPFRONT_20_TOTAL'],
  );
  const activeRows = consignments.rows.filter(
    (row) => String(row.status).toUpperCase() !== 'CANCELLED',
  );
  const upfront = order.advance_schedule === 'UPFRONT_20_TOTAL';
  // A seller packing adjustment or gate amendment invalidates its old quote,
  // even before a replacement is calculated. Never advertise it as payable.
  if (upfront)
    for (const row of activeRows) {
      const snapshot = row.accepted_snapshot ?? row.estimated_snapshot;
      if (snapshot?.cargoFingerprint !== cargoPriceFingerprint(row)) {
        row.accepted_estimate_id = null;
        row.estimated_estimate_id = null;
        row.accepted_amount_minor = null;
        row.estimated_amount_minor = null;
      }
    }
  return { ...consignments, rows: activeRows };
}
export function freightComponent(row: Row) {
  const estimateId =
    row.accepted_estimate_id ?? row.estimated_estimate_id ?? null;
  const amount = row.accepted_estimate_id
    ? row.accepted_amount_minor
    : row.estimated_amount_minor;
  const known =
    estimateId &&
    !(typeof amount === 'number' && !Number.isSafeInteger(amount)) &&
    /^\d+$/.test(String(amount));
  return {
    consignmentId: row.id as string,
    state: known
      ? row.accepted_estimate_id
        ? ('ACCEPTED' as const)
        : ('ESTIMATED' as const)
      : ('UNKNOWN' as const),
    estimateId: known ? String(estimateId) : null,
    amountMinor: known ? String(amount) : null,
  };
}
export function orderFreightProjection(order: Row, rows: Row[]) {
  const components = rows
    .filter((row) => String(row.status).toUpperCase() !== 'CANCELLED')
    .map(freightComponent);
  const state: FreightView['state'] = !components.length
    ? 'NOT_REQUIRED'
    : components.some((r) => r.state === 'UNKNOWN')
      ? 'UNKNOWN'
      : components.some((r) => r.state === 'ESTIMATED')
        ? 'ESTIMATED'
        : 'ACCEPTED';
  const amountMinor = ['ACCEPTED', 'ESTIMATED'].includes(state)
    ? components.reduce((sum, r) => sum + BigInt(r.amountMinor!), 0n).toString()
    : null;
  const valid = (v: unknown) =>
    !(typeof v === 'number' && !Number.isSafeInteger(v)) &&
    /^\d+$/.test(String(v));
  const landedTotalMinor =
    state === 'ACCEPTED' &&
    [order.goods_subtotal_minor, order.charges_minor, order.total_minor].every(
      valid,
    ) &&
    BigInt(order.goods_subtotal_minor) +
      BigInt(amountMinor!) +
      BigInt(order.charges_minor) ===
      BigInt(order.total_minor)
      ? String(order.total_minor)
      : null;
  return { freightView: { state, amountMinor }, landedTotalMinor, components };
}
