import type { PoolClient } from 'pg';
import { orderAdvanceMinor } from './domain.js';
import { ApiError } from './http.js';
import { createTransportRequest } from './transport-request.js';

/** Require seller credit and, when selected, carrier credit before release. */
export async function releaseDirectBankOrder(
  client: PoolClient,
  orderId: string,
  fleetBusinessId: string | null,
) {
  const orderResult = await client.query(
    'select * from app.orders where id=$1 for update',
    [orderId],
  );
  const order = orderResult.rows[0];
  if (!order) throw new ApiError(404, 'NOT_FOUND', 'Order not found');
  if (order.status !== 'PLACED')
    throw new ApiError(409, 'ORDER_NOT_PLACED', 'A placed order is required');
  if (BigInt(order.charges_minor) !== 0n)
    throw new ApiError(
      409,
      'UNALLOCATED_CHARGES',
      'Direct-bank release does not cover order charges',
    );

  const cargo = await client.query(
    `select c.id,c.seller_business_id,
       (select count(*)::int from app.consignments duplicate
        where duplicate.order_id=c.order_id and duplicate.seller_business_id=c.seller_business_id
          and duplicate.status<>'CANCELLED') as seller_consignment_count,
       coalesce((select sum(i.line_total_minor) from app.order_items i
        where i.order_id=c.order_id and i.seller_business_id=c.seller_business_id),0)::text as goods_minor,
       f.id as freight_estimate_id,f.source as freight_source,f.carrier_business_id,f.amount_minor::text as freight_minor
     from app.consignments c
     left join lateral (
       select id,carrier_business_id,amount_minor,source from app.freight_estimates
       where consignment_id=c.id and accepted_at is not null and superseded_at is null
         and source in ('CARRIER_QUOTE','PLATFORM_TARIFF') order by accepted_at desc,id desc limit 1
     ) f on true
     where c.order_id=$1 and c.status<>'CANCELLED' order by c.id`,
    [orderId],
  );
  if (!cargo.rowCount)
    throw new ApiError(
      409,
      'NO_ACTIVE_CONSIGNMENTS',
      'Order has no active cargo',
    );
  let goodsTotal = 0n;
  let freightTotal = 0n;
  for (const row of cargo.rows) {
    if (row.seller_consignment_count !== 1)
      throw new ApiError(
        409,
        'SELLER_ALLOCATION_AMBIGUOUS',
        'Seller allocation is ambiguous',
      );
    if (
      !row.freight_estimate_id ||
      (!row.carrier_business_id && row.freight_source !== 'PLATFORM_TARIFF')
    )
      throw new ApiError(
        409,
        'FREIGHT_NOT_ACCEPTED',
        'Accepted freight price required for each consignment',
      );
    const goods = BigInt(row.goods_minor);
    const freight = BigInt(row.freight_minor);
    if (goods <= 0n || freight <= 0n)
      throw new ApiError(
        409,
        'PAYMENT_AMOUNT_UNAVAILABLE',
        'Positive goods and freight amounts required',
      );
    const instructions = await client.query(
      `select purpose,payee_business_id,amount_minor::text,order_version,freight_estimate_id,status
       from app.direct_bank_instructions where consignment_id=$1 and purpose in ('GOODS','FREIGHT')
         and status not in ('VOIDED','REVERSED') for update`,
      [row.id],
    );
    const goodsPayment = instructions.rows.find(
      (entry) => entry.purpose === 'GOODS',
    );
    const freightPayment = instructions.rows.find(
      (entry) => entry.purpose === 'FREIGHT',
    );
    if (
      goodsPayment?.status !== 'PAYEE_CONFIRMED' ||
      goodsPayment.payee_business_id !== row.seller_business_id ||
      goodsPayment.order_version !== order.version ||
      BigInt(goodsPayment.amount_minor) !== goods ||
      (row.carrier_business_id &&
        (freightPayment?.status !== 'PAYEE_CONFIRMED' ||
          freightPayment.payee_business_id !== row.carrier_business_id ||
          freightPayment.freight_estimate_id !== row.freight_estimate_id ||
          freightPayment?.order_version !== order.version ||
          BigInt(freightPayment?.amount_minor ?? -1) !== freight))
    ) {
      throw new ApiError(
        409,
        'BANK_CREDIT_NOT_CONFIRMED',
        'Each current seller and carrier credit must be confirmed',
      );
    }
    goodsTotal += goods;
    freightTotal += freight;
  }
  const total = goodsTotal + freightTotal;
  if (goodsTotal !== BigInt(order.goods_subtotal_minor))
    throw new ApiError(409, 'ORDER_TOTAL_CHANGED', 'Order goods total changed');
  const updated = await client.query(
    `update app.orders set status='CONFIRMED',freight_total_minor=$2,total_minor=$3,
       advance_due_minor=$4,version=version+1 where id=$1 and status='PLACED' returning id,status`,
    [
      orderId,
      freightTotal.toString(),
      total.toString(),
      orderAdvanceMinor(
        goodsTotal,
        freightTotal,
        0n,
        order.advance_schedule,
      ).toString(),
    ],
  );
  if (!updated.rows[0])
    throw new ApiError(409, 'ORDER_NOT_PLACED', 'Order state changed');
  const transportRequests = [];
  for (const row of cargo.rows) {
    const result = await createTransportRequest(
      client,
      row.id,
      fleetBusinessId,
      orderId,
    );
    transportRequests.push(result.request);
  }
  await client.query(
    "insert into app.outbox_events(kind,aggregate_id,payload) values ('ORDER_ADVANCE_PAID',$1,$2)",
    [
      orderId,
      JSON.stringify({
        businessId: order.buyer_business_id,
        source: 'PAYEE_CONFIRMED_DIRECT_BANK',
      }),
    ],
  );
  return {
    orderId,
    status: updated.rows[0].status,
    totalMinor: total.toString(),
    transportRequests,
  };
}
