import { splitRemainingCargo } from './split-delivery.js';
import type { Pool } from 'pg';

export type SplitDrop = {
  id: string;
  sequence: number;
  address: Record<string, unknown>;
  plannedWeightKg: string;
  plannedVolumeM3: string;
  plannedPackageCount: number;
  items: { orderItemId: string; quantity: string }[];
};
export type SplitPlan = {
  id: string;
  consignmentId: string;
  version: number;
  approvedAt: string;
  drops: SplitDrop[];
};
export async function readSplitPlans(
  q: Pick<Pool, 'query'>,
  consignmentIds: readonly string[],
): Promise<SplitPlan[]> {
  if (!consignmentIds.length) return [];
  const result = await q.query<SplitPlan>(
    `select p.id,p.consignment_id as "consignmentId",p.version,p.approved_at as "approvedAt",
      coalesce(jsonb_agg(jsonb_build_object('id',d.id,'sequence',d.sequence,'address',d.address,
        'plannedWeightKg',d.planned_weight_kg::text,'plannedVolumeM3',d.planned_volume_m3::text,
        'plannedPackageCount',d.planned_package_count,'items',d.items) order by d.sequence)
        filter(where d.id is not null),'[]') as drops
     from app.consignment_split_plans p left join app.consignment_split_drops d on d.plan_id=p.id
     where p.consignment_id=any($1::uuid[]) and p.status='ACTIVE' group by p.id`,
    [consignmentIds],
  );
  return result.rows;
}

/** The first release freezes plans before payment; every later physical change
 * still invalidates the existing freight fingerprint and requires reapproval. */
export async function invalidateSplitFreight(
  q: Pick<Pool, 'query'>,
  consignmentId: string,
) {
  await q.query(
    'update app.freight_estimates set superseded_at=now() where consignment_id=$1 and superseded_at is null',
    [consignmentId],
  );
}

export async function readSplitExecution(
  q: Pick<Pool, 'query'>,
  tripId: string,
  consignmentId: string,
) {
  const plan = (await readSplitPlans(q, [consignmentId]))[0];
  if (!plan) return null;
  const events = await q.query(
    `select e.id,e.kind,e.split_drop_id as "splitDropId",e.status,e.evidence_id as "evidenceId",
    e.correction_revision as revision,e.actual_weight_kg::text as "weightKg",e.actual_package_count as "packageCount",
    coalesce((select jsonb_agg(jsonb_build_object('orderItemId',i.order_item_id,'quantity',i.actual_quantity::text,'title',coalesce((select oi.title_snapshot from app.order_items oi where oi.id=i.order_item_id),'Item '||i.order_item_id::text)) order by i.order_item_id)
     from app.load_event_items i where i.load_event_id=e.id),'[]') as items
    from app.load_events e where e.trip_id=$1 and e.consignment_id=$2 order by e.created_at,e.id`,
    [tripId, consignmentId],
  );
  const handoffs = await q.query(
    `select split_drop_id as "splitDropId",consumed_at as "verifiedAt",evidence_id as "evidenceId"
    from app.split_drop_receipts_view($1,$2)`,
    [tripId, consignmentId],
  );
  const prepared = await q.query(
    `select details from app.trip_events where trip_id=$1 and kind='POOL_STOP_PREPARED'
    and details->>'consignmentId'=$2 order by created_at desc`,
    [tripId, consignmentId],
  );
  const state = (
    await q.query(
      `select app.split_measurement_fingerprint($1,$2) as fingerprint,
    app.split_delivery_balanced($1,$2) as balanced`,
      [tripId, consignmentId],
    )
  ).rows[0];
  const reconciliations = await q.query(
    `select id,loss_weight_kg::text as "weightKg",loss_package_count as "packageCount",loss_items as items,reason,accounted_at as "accountedAt"
    from app.split_delivery_reconciliations where trip_id=$1 and consignment_id=$2 and measurement_fingerprint=$3`,
    [tripId, consignmentId, state.fingerprint],
  );
  const loaded = events.rows.find((e) => e.kind === 'LOAD');
  const unloaded = events.rows.filter(
    (e) => e.kind === 'UNLOAD' && e.splitDropId,
  );
  const remaining = loaded ? splitRemainingCargo(loaded, unloaded) : null;
  const parent = (
    await q.query('select status from app.consignments where id=$1', [
      consignmentId,
    ])
  ).rows[0];
  return {
    ...plan,
    tripId,
    parentStatus: parent?.status,
    unloaded:
      loaded && remaining ? splitRemainingCargo(loaded, [remaining]) : null,
    loaded: loaded ?? null,
    remaining,
    balanced: state.balanced,
    fingerprint: state.fingerprint,
    reconciliation: reconciliations.rows[0] ?? null,
    drops: plan.drops.map((d) => ({
      ...d,
      measurement: unloaded.find((e) => e.splitDropId === d.id) ?? null,
      prepared:
        prepared.rows.find((e) => e.details?.splitDropId === d.id)?.details ??
        null,
      receipt: handoffs.rows.find((h) => h.splitDropId === d.id) ?? null,
    })),
  };
}
