import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { expect, it } from 'vitest';
import { config } from './config.js';
import { assertIsolatedAdminFixture } from './isolated-admin-fixture.js';
import { repairGeneratedPickup } from './repair-pickup-timing.js';
import { cargoPriceFingerprint } from './platform-tariff.js';
it('repairs the approved old default atomically, preserving freight inputs and an owner-only audit', async () => {
  assertIsolatedAdminFixture();
  const db = new pg.Client({ connectionString: config.DATABASE_URL });
  const id = randomUUID(),
    lot = randomUUID(),
    order = randomUUID(),
    seller = randomUUID();
  const target = '2026-12-13T14:18:36.303Z';
  const args = {
    consignmentId: id,
    expectedTarget: target,
    reason:
      'Owner confirmed current-trip pickup as soon as Seller is ready; remove generated one-day default.',
    apply: false,
  };
  await db.connect();
  try {
    await db.query('begin');
    await db.query('set local session_replication_role=replica');
    await db.query(
      `insert into app.product_lots(id,public_ref,seller_business_id,title,unit_code,asking_price_minor,available_qty,minimum_order_qty) values($1::uuid,$1::text,$2,'Timing fixture','KG',100,2000,100)`,
      [lot, seller],
    );
    await db.query(
      `insert into app.order_items(order_id,seller_business_id,lot_id,title_snapshot,unit_code,quantity,unit_price_minor,line_total_minor) values($1,$2,$3,'Timing fixture','KG',1000,100,100000)`,
      [order, seller, lot],
    );
    await db.query(
      `insert into app.consignments(id,public_ref,order_id,seller_business_id,created_at,target_pickup_at,weight_kg,volume_m3,package_count,packing_version) values($1::uuid,$1::text,$2,$3,'2026-12-12T14:18:35.589Z',$4,1020,2,20,1)`,
      [id, order, seller, target],
    );
    await db.query('commit');
    const before = (
      await db.query('select * from app.consignments where id=$1', [id])
    ).rows[0];
    expect(before.pickup_timing_source).toBe('LEGACY_UNSPECIFIED');
    expect((await repairGeneratedPickup(db, args)).applied).toBe(false);
    expect(
      (await db.query('select * from app.consignments where id=$1', [id]))
        .rows[0].target_pickup_at,
    ).toEqual(before.target_pickup_at);
    await expect(
      repairGeneratedPickup(db, {
        ...args,
        expectedTarget: '2026-12-14T00:00:00Z',
        apply: true,
      }),
    ).rejects.toThrow('changed');
    await db.query('update app.product_lots set lead_time_days=2 where id=$1', [
      lot,
    ]);
    await expect(
      repairGeneratedPickup(db, { ...args, apply: true }),
    ).rejects.toThrow('lead time');
    await db.query(
      'update app.product_lots set lead_time_days=null where id=$1',
      [lot],
    );
    await repairGeneratedPickup(db, { ...args, apply: true });
    const after = (
      await db.query('select * from app.consignments where id=$1', [id])
    ).rows[0];
    expect(after.target_pickup_at).toBeNull();
    expect(after.pickup_timing_source).toBe('UNSCHEDULED');
    expect(after.version).toBe(before.version + 1);
    expect(cargoPriceFingerprint(after)).toBe(cargoPriceFingerprint(before));
    const audit = (
      await db.query(
        'select * from app.consignment_pickup_timing_audits where consignment_id=$1',
        [id],
      )
    ).rows;
    expect(audit).toHaveLength(1);
    expect(audit[0].previous_target).toEqual(before.target_pickup_at);
    await expect(
      repairGeneratedPickup(db, { ...args, apply: true }),
    ).rejects.toThrow();
    await db.query('begin');
    await db.query('set local role prayaan_api');
    await expect(
      db.query('select * from app.consignment_pickup_timing_audits'),
    ).rejects.toMatchObject({ code: '42501' });
    await db.query('rollback');
    await db.query('begin');
    await expect(
      db.query(
        'update app.consignments set target_pickup_at=now() where id=$1',
        [id],
      ),
    ).rejects.toMatchObject({ code: '23514' });
    await db.query('rollback');
  } finally {
    await db.query('rollback');
    await db.query('begin');
    await db.query('set local session_replication_role=replica');
    await db.query(
      'delete from app.consignment_pickup_timing_audits where consignment_id=$1',
      [id],
    );
    await db.query('delete from app.consignments where id=$1', [id]);
    await db.query('delete from app.order_items where order_id=$1', [order]);
    await db.query('delete from app.product_lots where id=$1', [lot]);
    await db.query('commit');
    await db.end();
  }
});
