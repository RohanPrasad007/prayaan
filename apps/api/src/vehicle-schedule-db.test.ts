import { randomUUID } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import { afterAll, expect, it } from 'vitest';
import { actorContext, adminPool, authPool, pool, transaction } from './db.js';
import { VEHICLE_FIT_PREVIEW_SQL } from './transport-static-fit.js';
import {
  lockVehicleSchedules,
  releaseVehicleHoldForRequest,
} from './vehicle-schedule.js';

afterAll(async () => {
  await Promise.all([adminPool.end(), authPool.end(), pool.end()]);
});

it('serializes concurrent scheduling writers for the same vehicle', async () => {
  const first = await adminPool.connect();
  const second = await adminPool.connect();
  const vehicleId = randomUUID();
  try {
    await first.query('begin');
    await second.query('begin');
    await lockVehicleSchedules(first, [vehicleId]);
    let acquired = false;
    const waiting = lockVehicleSchedules(second, [vehicleId]).then(() => {
      acquired = true;
    });
    await delay(100);
    expect(acquired).toBe(false);
    await first.query('commit');
    await waiting;
    expect(acquired).toBe(true);
  } finally {
    await first.query('rollback');
    await second.query('rollback');
    first.release();
    second.release();
  }
});

it('keeps hold evidence private and immutable under the restricted runtime role', async () => {
  const userId = randomUUID();
  const businessId = randomUUID();
  const vehicleId = randomUUID();
  const orderId = randomUUID();
  const consignmentId = randomUUID();
  const requestId = randomUUID();
  const otherConsignmentId = randomUUID();
  const otherRequestId = randomUUID();
  const start = '2026-12-15T10:00:00+05:30';
  const end = '2026-12-15T18:00:00+05:30';
  try {
    await adminPool.query(
      'insert into better_auth."user"(id,name,email) values($1,$2,$3)',
      [userId, 'Hold fixture', `${userId}@example.test`],
    );
    await adminPool.query(
      `insert into app.businesses(id,public_ref,name,kind,created_by)
      values($1,$2,'Hold fixture','FLEET_OWNER',$3)`,
      [businessId, `HOLD-${businessId}`, userId],
    );
    await adminPool.query(
      `insert into app.business_memberships(business_id,auth_user_id,role)
      values($1,$2,'OWNER')`,
      [businessId, userId],
    );
    await adminPool.query(
      `insert into app.business_capabilities(business_id,capability)
      values($1,'FLEET_OPERATOR')`,
      [businessId],
    );
    await adminPool.query(
      `insert into app.vehicles(id,public_ref,owner_business_id,registration_number,
      body_type,payload_kg,volume_m3,package_capacity)
      values($1,$2,$3,$4,'OPEN',1000,10,10)`,
      [
        vehicleId,
        `HOLD-VEH-${vehicleId}`,
        businessId,
        `RJ14${vehicleId.replaceAll('-', '').slice(0, 8).toUpperCase()}`,
      ],
    );
    await adminPool.query(
      `insert into app.orders(id,public_ref,buyer_business_id,status,
      goods_subtotal_minor,total_minor,advance_due_minor)
      values($1,$2,$3,'CONFIRMED',0,0,0)`,
      [orderId, `HOLD-ORD-${orderId}`, businessId],
    );
    await adminPool.query(
      `insert into app.consignments(id,public_ref,order_id,seller_business_id)
      values($1,$2,$3,$4)`,
      [consignmentId, `HOLD-CON-${consignmentId}`, orderId, businessId],
    );
    await adminPool.query(
      `insert into app.consignment_packing_versions
      (consignment_id,version,lines,package_count,gross_weight_kg_upper_bound,
       volume_m3,non_stackable_floor_m2,has_partial_pack,declared_by)
      values($1,1,'[{}]'::jsonb,1,1,1,0,false,$2)`,
      [consignmentId, userId],
    );
    await adminPool.query(
      'update app.consignments set packing_version=1 where id=$1',
      [consignmentId],
    );
    await adminPool.query(
      `insert into app.transport_requests
      (id,public_ref,consignment_id,owner_business_id,status,accepted_at,accepted_by_auth_user_id)
      values($1,$2,$3,$4,'ACCEPTED',now(),$5)`,
      [requestId, `HOLD-REQ-${requestId}`, consignmentId, businessId, userId],
    );
    await adminPool.query(
      `insert into app.consignments(id,public_ref,order_id,seller_business_id)
      values($1,$2,$3,$4)`,
      [
        otherConsignmentId,
        `HOLD-CON-${otherConsignmentId}`,
        orderId,
        businessId,
      ],
    );
    await adminPool.query(
      `insert into app.consignment_packing_versions
      (consignment_id,version,lines,package_count,gross_weight_kg_upper_bound,
       volume_m3,non_stackable_floor_m2,has_partial_pack,declared_by)
      values($1,1,'[{}]'::jsonb,1,1,1,0,false,$2)`,
      [otherConsignmentId, userId],
    );
    await adminPool.query(
      'update app.consignments set packing_version=1 where id=$1',
      [otherConsignmentId],
    );
    await adminPool.query(
      `insert into app.transport_requests
      (id,public_ref,consignment_id,owner_business_id,status,accepted_at,accepted_by_auth_user_id)
      values($1,$2,$3,$4,'ACCEPTED',now(),$5)`,
      [
        otherRequestId,
        `HOLD-REQ-${otherRequestId}`,
        otherConsignmentId,
        businessId,
        userId,
      ],
    );

    const inserted = await actorContext.run(userId, () =>
      pool.query(
        `insert into app.vehicle_capacity_holds
      (transport_request_id,fleet_business_id,vehicle_id,during,cargo_version,
       packing_version,expires_at,claimed_by_auth_user_id)
      values($1,$2,$3,tstzrange($4,$5,'[)'),1,1,now()+interval '10 minutes',$6)
      returning id`,
        [requestId, businessId, vehicleId, start, end, userId],
      ),
    );
    const holdId = inserted.rows[0]?.id;
    expect(holdId).toBeTruthy();
    const heldPreview = await actorContext.run(userId, () =>
      pool.query(VEHICLE_FIT_PREVIEW_SQL, [businessId, start, end]),
    );
    expect(
      heldPreview.rows.find((row) => row.id === vehicleId)?.held_in_window,
    ).toBe(true);
    await expect(
      actorContext.run(userId, () =>
        pool.query(
          `insert into app.vehicle_capacity_holds
      (transport_request_id,fleet_business_id,vehicle_id,during,cargo_version,
       packing_version,expires_at,claimed_by_auth_user_id)
      values($1,$2,$3,tstzrange($4,$5,'[)'),1,1,now()+interval '10 minutes',$6)`,
          [otherRequestId, businessId, vehicleId, start, end, userId],
        ),
      ),
    ).rejects.toMatchObject({ code: '23P01' });
    await expect(
      actorContext.run(userId, () =>
        pool.query(
          'update app.vehicle_capacity_holds set qualification=\'{"operatorReviewConfirmed":true}\' where id=$1',
          [holdId],
        ),
      ),
    ).rejects.toMatchObject({ code: '23514' });
    const outsider = await actorContext.run(randomUUID(), () =>
      pool.query('select id from app.vehicle_capacity_holds where id=$1', [
        holdId,
      ]),
    );
    expect(outsider.rowCount).toBe(0);
    await expect(
      actorContext.run(userId, () =>
        transaction((client) =>
          client.query(
            'update app.vehicle_capacity_holds set cargo_version=2 where id=$1',
            [holdId],
          ),
        ),
      ),
    ).rejects.toMatchObject({ code: '23514' });
    await actorContext.run(userId, () =>
      transaction(async (client) => {
        await client.query(
          "update app.transport_requests set status='REJECTED' where id=$1",
          [requestId],
        );
        await releaseVehicleHoldForRequest(client, requestId);
      }),
    );
    const released = await actorContext.run(userId, () =>
      pool.query('select status from app.vehicle_capacity_holds where id=$1', [
        holdId,
      ]),
    );
    expect(released.rows[0]?.status).toBe('RELEASED');
    const releasedPreview = await actorContext.run(userId, () =>
      pool.query(VEHICLE_FIT_PREVIEW_SQL, [businessId, start, end]),
    );
    expect(
      releasedPreview.rows.find((row) => row.id === vehicleId)?.held_in_window,
    ).toBe(false);
    const replacement = await actorContext.run(userId, () =>
      pool.query(
        `insert into app.vehicle_capacity_holds
      (transport_request_id,fleet_business_id,vehicle_id,during,cargo_version,
       packing_version,expires_at,claimed_by_auth_user_id)
      values($1,$2,$3,tstzrange($4,$5,'[)'),1,1,now()+interval '10 minutes',$6)
      returning id`,
        [otherRequestId, businessId, vehicleId, start, end, userId],
      ),
    );
    expect(replacement.rowCount).toBe(1);
  } finally {
    await adminPool.query(
      'delete from app.vehicle_capacity_holds where transport_request_id=$1',
      [otherRequestId],
    );
    await adminPool.query(
      'delete from app.vehicle_capacity_holds where transport_request_id=$1',
      [requestId],
    );
    await adminPool.query('delete from app.transport_requests where id=$1', [
      otherRequestId,
    ]);
    await adminPool.query('delete from app.transport_requests where id=$1', [
      requestId,
    ]);
    await adminPool.query(
      'update app.consignments set packing_version=null where id=$1',
      [otherConsignmentId],
    );
    await adminPool.query(
      'update app.consignments set packing_version=null where id=$1',
      [consignmentId],
    );
    await adminPool.query(
      'delete from app.consignment_packing_versions where consignment_id=$1',
      [otherConsignmentId],
    );
    await adminPool.query(
      'delete from app.consignment_packing_versions where consignment_id=$1',
      [consignmentId],
    );
    await adminPool.query('delete from app.consignments where id=$1', [
      otherConsignmentId,
    ]);
    await adminPool.query('delete from app.consignments where id=$1', [
      consignmentId,
    ]);
    await adminPool.query('delete from app.orders where id=$1', [orderId]);
    await adminPool.query('delete from app.vehicles where id=$1', [vehicleId]);
    await adminPool.query(
      'delete from app.business_capabilities where business_id=$1',
      [businessId],
    );
    await adminPool.query(
      'delete from app.business_memberships where business_id=$1',
      [businessId],
    );
    await adminPool.query('delete from app.businesses where id=$1', [
      businessId,
    ]);
    await adminPool.query('delete from better_auth."user" where id=$1', [
      userId,
    ]);
  }
});
