import type pg from 'pg';
import { cargoPriceFingerprint } from './platform-tariff.js';

/** Owner-only maintenance. Never infer that an unknown historical date is safe to clear in normal booking/planning. */
export function assertGeneratedPickupRepair(
  cargo: Record<string, any>,
  expectedTarget: string,
  leadTimes: unknown[],
  linked: boolean,
) {
  const target = new Date(cargo.target_pickup_at).getTime();
  if (!Number.isFinite(target) || target !== Date.parse(expectedTarget))
    throw new Error('Saved pickup target changed; inspect again.');
  if (
    cargo.pickup_timing_source !== 'LEGACY_UNSPECIFIED' ||
    !['PENDING', 'READY'].includes(cargo.status) ||
    linked
  )
    throw new Error(
      'Only unassigned legacy cargo before pickup can be repaired.',
    );
  if (!leadTimes.length || leadTimes.some((x) => x != null && Number(x) !== 0))
    throw new Error(
      'Declared or unknown listing lead time prevents automatic-default repair.',
    );
  const delta = target - new Date(cargo.created_at).getTime();
  if (Math.abs(delta - 86400000) > 60000)
    throw new Error('Target does not match the old generated one-day default.');
}

export async function repairGeneratedPickup(
  client: pg.Client,
  args: {
    consignmentId: string;
    expectedTarget: string;
    reason: string;
    apply: boolean;
  },
) {
  if (args.reason.trim().length < 20 || args.reason.length > 1000)
    throw new Error(
      'Provide a 20–1000 character explanation confirming immediate pickup intent.',
    );
  await client.query('begin');
  try {
    const cargo = (
      await client.query(
        'select * from app.consignments where id=$1 for update',
        [args.consignmentId],
      )
    ).rows[0];
    if (!cargo) throw new Error('Consignment not found.');
    const lots = await client.query(
      `select pl.lead_time_days from app.order_items i join app.product_lots pl on pl.id=i.lot_id where i.order_id=$1 and i.seller_business_id=$2 for share of i,pl`,
      [cargo.order_id, cargo.seller_business_id],
    );
    const linked =
      (
        await client.query(
          'select 1 from app.trip_consignments where consignment_id=$1',
          [cargo.id],
        )
      ).rowCount !== 0;
    assertGeneratedPickupRepair(
      cargo,
      args.expectedTarget,
      lots.rows.map((x) => x.lead_time_days),
      linked,
    );
    const beforeFingerprint = cargoPriceFingerprint(cargo);
    const result = {
      consignmentId: cargo.id,
      previousTarget: cargo.target_pickup_at,
      previousSource: cargo.pickup_timing_source,
      replacementTarget: null,
      replacementSource: 'UNSCHEDULED',
      applied: args.apply,
    };
    if (args.apply) {
      const updated = (
        await client.query(
          `update app.consignments set target_pickup_at=null,pickup_timing_source='UNSCHEDULED',version=version+1 where id=$1 returning *`,
          [cargo.id],
        )
      ).rows[0];
      if (cargoPriceFingerprint(updated) !== beforeFingerprint)
        throw new Error('Repair changed accepted freight inputs; rolled back.');
      await client.query(
        `insert into app.consignment_pickup_timing_audits(consignment_id,previous_target,previous_source,replacement_target,replacement_source,reason) values($1,$2,$3,null,'UNSCHEDULED',$4)`,
        [
          cargo.id,
          cargo.target_pickup_at,
          cargo.pickup_timing_source,
          args.reason.trim(),
        ],
      );
    }
    await client.query(args.apply ? 'commit' : 'rollback');
    return result;
  } catch (error) {
    await client.query('rollback');
    throw error;
  }
}
