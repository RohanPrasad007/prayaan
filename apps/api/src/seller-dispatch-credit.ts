import type { PoolClient } from 'pg';
import { ApiError } from './errors.js';

/** Goods credit for this seller, never a payer claim or another seller's receipt.
 * Caller holds the order and consignment locks. The direct-bank release already
 * confirms full goods credit before release; recheck that it remains current.
 * Legacy simulated advance records remain an explicitly separate compatibility path.
 */
export async function requireSellerDispatchCredit(
  client: PoolClient,
  consignmentId: string,
): Promise<void> {
  const cargo = await client.query(
    `select c.order_id,c.seller_business_id,o.buyer_business_id,o.version,
    (select coalesce(sum(i.line_total_minor),0)::text from app.order_items i
     where i.order_id=c.order_id and i.seller_business_id=c.seller_business_id) as goods_minor
    from app.consignments c join app.orders o on o.id=c.order_id where c.id=$1`,
    [consignmentId],
  );
  const row = cargo.rows[0];
  if (!row) throw new ApiError(404, 'NOT_FOUND', 'Consignment not found');
  const bank = await client.query(
    `select status,payer_business_id,payee_business_id,amount_minor::text,order_version
    from app.direct_bank_instructions where consignment_id=$1 and purpose='GOODS' order by id for share`,
    [consignmentId],
  );
  // A disputed or incomplete current direct-bank instruction cannot fall back to
  // an unrelated historical simulated receipt.
  if (bank.rowCount) {
    const credit = bank.rows.find(
      (entry) => !['VOIDED', 'REVERSED'].includes(entry.status),
    );
    if (
      !credit ||
      credit.status !== 'PAYEE_CONFIRMED' ||
      credit.payer_business_id !== row.buyer_business_id ||
      credit.payee_business_id !== row.seller_business_id ||
      BigInt(row.goods_minor) <= 0n ||
      BigInt(credit.amount_minor) !== BigInt(row.goods_minor) ||
      credit.order_version >= row.version
    )
      throw new ApiError(
        409,
        'BANK_CREDIT_NOT_CONFIRMED',
        'This seller must confirm the released order goods credit',
      );
    return;
  }
  const legacy = await client.query(
    "select 1 from app.order_payment_records where order_id=$1 and purpose='ADVANCE' and status='SUCCEEDED_DEMO'",
    [row.order_id],
  );
  if (!legacy.rowCount)
    throw new ApiError(
      409,
      'ADVANCE_REQUIRED',
      'Seller-confirmed direct-bank goods credit or a legacy advance record is required',
    );
}
