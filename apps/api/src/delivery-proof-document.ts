import { splitUnits, splitDecimal } from './split-delivery.js';
import { readSplitPlans } from './split-delivery-store.js';
import { config } from './config.js';
import { createHash } from 'node:crypto';
import type { PoolClient } from 'pg';
import { ApiError } from './errors.js';

/** Caller owns the transaction and authorization. A new snapshot emits its own mail event. */
export async function createDeliveryProofDocument(
  client: PoolClient,
  tripId: string,
  consignmentId: string,
  createdBy: string,
) {
  await client.query('select id from app.consignments where id=$1 for update', [
    consignmentId,
  ]);
  const cargo = await client.query(
    `select c.id,c.public_ref,c.status,c.order_id,c.seller_business_id,o.public_ref as order_ref,
       o.buyer_business_id,t.public_ref as trip_ref
     from app.trip_consignments tc join app.consignments c on c.id=tc.consignment_id
     join app.orders o on o.id=c.order_id join app.trips t on t.id=tc.trip_id
     where tc.trip_id=$1 and tc.consignment_id=$2`,
    [tripId, consignmentId],
  );
  const row = cargo.rows[0];
  if (!row || row.status !== 'DELIVERED')
    throw new ApiError(
      409,
      'DELIVERY_NOT_CONFIRMED',
      'Buyer-confirmed delivery is required',
    );
  const count = await client.query<{ count: string }>(
    'select count(*)::text as count from app.trip_consignments where trip_id=$1',
    [tripId],
  );
  const single = count.rows[0]?.count === '1';
  const handoff = await client.query(
    `select h.id,h.consumed_at,h.verified_evidence_id
     from app.delivery_handoff_codes h
     where h.trip_id=$1 and (h.consignment_id=$2 or ($3 and h.consignment_id is null))
       and h.consumed_at is not null and h.verified_evidence_id is not null
     order by h.consumed_at desc limit 1`,
    [tripId, consignmentId, single],
  );
  if (!handoff.rows[0])
    throw new ApiError(
      409,
      'DELIVERY_EVIDENCE_MISSING',
      'Verified delivery evidence is required',
    );
  const unload = await client.query(
    `select id,actual_weight_kg,actual_package_count,status,split_drop_id from app.load_events
     where trip_id=$1 and consignment_id=$2 and kind='UNLOAD'`,
    [tripId, consignmentId],
  );
  if (
    !unload.rows.length ||
    unload.rows.some((e) => !['RECORDED', 'RESOLVED'].includes(e.status))
  )
    throw new ApiError(
      409,
      'UNLOAD_REVIEW_REQUIRED',
      'Resolved unloading quantities are required',
    );
  const quantities = await client.query(
    `select i.order_item_id,i.actual_quantity,o.title_snapshot,o.unit_code
     from app.load_event_items i join app.order_items o on o.id=i.order_item_id
     where i.load_event_id=any($1::uuid[]) order by i.order_item_id,i.id`,
    [unload.rows.map((e) => e.id)],
  );
  const confirmation = await client.query(
    `select created_at,actor_user_id from app.trip_events
     where trip_id=$1 and kind='CONSIGNMENT_DELIVERY_CONFIRMED'
       and details->>'consignmentId'=$2 order by created_at desc limit 1`,
    [tripId, consignmentId],
  );
  if (!confirmation.rows[0])
    throw new ApiError(
      409,
      'BUYER_SIGNOFF_MISSING',
      'Buyer sign-off record is required',
    );
  const split = unload.rows.some((e) => e.split_drop_id)
    ? (await readSplitPlans(client, [consignmentId]))[0]
    : null;
  if (unload.rows.some((e) => e.split_drop_id) && !split)
    throw new ApiError(
      409,
      'SPLIT_RECEIPTS_INCOMPLETE',
      'Active split allocation history is required',
    );
  const receipts = split
    ? await client.query(
        `select d.id,d.sequence,d.address,d.planned_weight_kg::text as planned_weight_kg,d.planned_package_count,
    h.id as receipt_id,h.consumed_at,h.evidence_id as delivery_evidence_id,u.evidence_id as unloading_evidence_id,
    u.actual_weight_kg::text as actual_weight_kg,u.actual_package_count,
    (select jsonb_agg(jsonb_build_object('orderItemId',i.order_item_id,'quantity',i.actual_quantity::text) order by i.order_item_id)
     from app.load_event_items i where i.load_event_id=u.id) as items
    from app.consignment_split_drops d join app.load_events u on u.split_drop_id=d.id and u.trip_id=$2
    join app.split_drop_handoffs h on h.split_drop_id=d.id and h.trip_id=u.trip_id and h.consumed_at is not null and h.revoked_at is null
    where d.plan_id=$1 order by d.sequence`,
        [split.id, tripId],
      )
    : null;
  if (split && receipts?.rows.length !== split.drops.length)
    throw new ApiError(
      409,
      'SPLIT_RECEIPTS_INCOMPLETE',
      'Every split gate requires its own confirmed receipt',
    );
  const shortage = split
    ? ((
        await client.query(
          `select loss_weight_kg::text as "weightKg",loss_package_count as "packageCount",loss_items as items,reason,accounted_by as "accountedBy",accounted_at as "accountedAt"
    from app.split_delivery_reconciliations where plan_id=$1 and trip_id=$2 and measurement_fingerprint=app.split_measurement_fingerprint($2,$3)`,
          [split.id, tripId, consignmentId],
        )
      ).rows[0] ?? null)
    : null;
  const lines = new Map<
    string,
    { orderItemId: string; title: string; unit: string; quantity: string }
  >();
  for (const item of quantities.rows) {
    const previous = lines.get(item.order_item_id);
    lines.set(item.order_item_id, {
      orderItemId: item.order_item_id,
      title: item.title_snapshot,
      unit: item.unit_code,
      quantity: previous
        ? splitDecimal(
            splitUnits(previous.quantity, 4) +
              splitUnits(String(item.actual_quantity), 4),
            4,
          )
        : String(item.actual_quantity),
    });
  }
  const snapshot = {
    kind: 'VT_DELIVERY_PROOF',
    official: false,
    tripId,
    tripRef: row.trip_ref,
    consignmentId,
    consignmentRef: row.public_ref,
    orderId: row.order_id,
    orderRef: row.order_ref,
    buyerBusinessId: row.buyer_business_id,
    sellerBusinessId: row.seller_business_id,
    handoffId: handoff.rows[0].id,
    handoffVerifiedAt: handoff.rows[0].consumed_at,
    deliveryEvidenceId: handoff.rows[0].verified_evidence_id,
    buyerConfirmedAt: confirmation.rows[0].created_at,
    buyerConfirmedBy: confirmation.rows[0].actor_user_id,
    unloadedWeightKg: splitDecimal(
      unload.rows.reduce(
        (n, e) => n + splitUnits(String(e.actual_weight_kg), 3),
        0n,
      ),
      3,
    ),
    unloadedPackageCount: unload.rows.reduce(
      (n, e) => n + e.actual_package_count,
      0,
    ),
    lines: [...lines.values()],
    ...(split
      ? {
          splitPlanId: split.id,
          splitPlanVersion: split.version,
          drops: receipts!.rows,
          accountedShortage: shortage,
        }
      : {}),
    notice: `${config.APP_NAME} record of verified handoff and buyer confirmation; not a government-issued document.`,
  };
  const digest = createHash('sha256')
    .update(JSON.stringify(snapshot))
    .digest('hex');
  const existing = await client.query(
    `select * from app.delivery_proof_documents where trip_id=$1 and consignment_id=$2
     and snapshot_digest=$3`,
    [tripId, consignmentId, digest],
  );
  if (existing.rows[0]) return { row: existing.rows[0], created: false };
  const version = await client.query<{ version: number }>(
    `select coalesce(max(version),0)::int+1 as version from app.delivery_proof_documents
     where trip_id=$1 and consignment_id=$2`,
    [tripId, consignmentId],
  );
  const inserted = await client.query(
    `insert into app.delivery_proof_documents
       (trip_id,consignment_id,version,snapshot,snapshot_digest,created_by)
     values ($1,$2,$3,$4,$5,$6) returning *`,
    [
      tripId,
      consignmentId,
      version.rows[0]!.version,
      JSON.stringify(snapshot),
      digest,
      createdBy,
    ],
  );
  await client.query(
    "insert into app.outbox_events (kind,aggregate_id,payload) values ('E_POD_AVAILABLE',$1,$2)",
    [
      consignmentId,
      JSON.stringify({ tripId, documentId: inserted.rows[0].id }),
    ],
  );
  return { row: inserted.rows[0], created: true };
}
