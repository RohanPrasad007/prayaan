import type { PoolClient } from 'pg';
import { z } from 'zod';
import { ApiError } from './errors.js';
import { cargoPriceFingerprint } from './platform-tariff.js';

export const orderDemoPaymentSchema = z.object({
  purpose: z.enum(['ADVANCE', 'BALANCE']),
  method: z.enum(['UPI_SIMULATED', 'NEFT_SIMULATED', 'RTGS_SIMULATED']),
  fleetBusinessId: z.uuid().optional(),
  expectedOrderVersion: z.number().int().positive().optional(),
  freightEstimateIds: z.array(z.uuid()).min(1).max(100).optional(),
  expectedTotalMinor: z
    .string()
    .regex(/^(0|[1-9]\d{0,18})$/)
    .optional(),
});

/** Called after the order lock. Bind explicit Buyer consent to the exact total,
 * current version and one valid platform quote per cargo; accept atomically with
 * the simulated payment and OPEN release, never as a claim of bank settlement. */
export async function acceptUpfrontFreight(
  client: PoolClient,
  order: Record<string, any>,
  input: z.infer<typeof orderDemoPaymentSchema>,
) {
  if (
    !input.expectedOrderVersion ||
    !input.expectedTotalMinor ||
    !input.freightEstimateIds
  )
    throw new ApiError(
      409,
      'CHECKOUT_CONSENT_REQUIRED',
      'Review the current order total and freight prices before paying the advance',
    );
  if (input.expectedOrderVersion !== order.version)
    throw new ApiError(409, 'ORDER_CHANGED', 'Order changed; refresh checkout');
  const ids = input.freightEstimateIds;
  const cargo = await client.query(
    "select * from app.consignments where order_id=$1 and status<>'CANCELLED' order by id for update",
    [order.id],
  );
  const quotes = await client.query(
    'select * from app.freight_estimates where id=any($1::uuid[]) order by id for update',
    [ids],
  );
  if (
    !cargo.rows.length ||
    ids.length !== cargo.rows.length ||
    new Set(ids).size !== ids.length ||
    quotes.rows.length !== cargo.rows.length ||
    new Set(quotes.rows.map((q) => q.consignment_id)).size !== cargo.rows.length
  )
    throw new ApiError(
      409,
      'INCOMPLETE_FREIGHT',
      'Select exactly one current platform price for every active consignment',
    );
  let freight = 0n;
  for (const quote of quotes.rows) {
    const c = cargo.rows.find((row) => row.id === quote.consignment_id);
    if (
      !c ||
      quote.source !== 'PLATFORM_TARIFF' ||
      quote.superseded_at ||
      !quote.expires_at ||
      (!quote.accepted_at &&
        new Date(quote.expires_at).getTime() <= Date.now()) ||
      !c.packing_version ||
      !['PENDING', 'READY'].includes(c.status) ||
      quote.pricing_snapshot?.cargoFingerprint !== cargoPriceFingerprint(c)
    )
      throw new ApiError(
        409,
        'CHECKOUT_FREIGHT_CHANGED',
        'Packing, gates or freight validity changed; refresh the platform price',
      );
    const accepted = await client.query(
      'select id from app.freight_estimates where consignment_id=$1 and accepted_at is not null and superseded_at is null',
      [c.id],
    );
    if (accepted.rows.some((row) => row.id !== quote.id))
      throw new ApiError(
        409,
        'FREIGHT_ALREADY_ACCEPTED',
        'Select the currently accepted freight price',
      );
    freight += BigInt(quote.amount_minor);
  }
  const total =
    BigInt(order.goods_subtotal_minor) + freight + BigInt(order.charges_minor);
  if (total.toString() !== input.expectedTotalMinor)
    throw new ApiError(
      409,
      'CHECKOUT_TOTAL_CHANGED',
      'Review the updated goods and freight total before paying',
    );
  await client.query(
    'update app.freight_estimates set accepted_at=now() where id=any($1::uuid[]) and accepted_at is null',
    [ids],
  );
  return { freight, total };
}
