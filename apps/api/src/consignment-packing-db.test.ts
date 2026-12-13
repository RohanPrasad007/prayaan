import { randomUUID } from 'node:crypto';
import express from 'express';
import { afterAll, expect, it } from 'vitest';
import { actorContext, adminPool, authPool, pool } from './db.js';
import { errorHandler, type AuthedRequest } from './http.js';
import packingProfiles from './routes/packing-profiles.js';
import consignmentPacking from './routes/consignment-packing.js';
import catalogue from './routes/catalogue.js';

afterAll(async () => {
  await Promise.all([pool.end(), authPool.end(), adminPool.end()]);
});

it('snapshots exact seller profile versions and order quantities without declaring cargo ready', async () => {
  const users = [randomUUID(), randomUUID()];
  const businesses = [randomUUID(), randomUUID()];
  const lotId = randomUUID(),
    orderId = randomUUID(),
    itemId = randomUUID(),
    consignmentId = randomUUID();
  let profileId: string | undefined;
  const app = express();
  app.use(express.json());
  app.use((request, _response, next) => {
    const index = Number(request.header('x-test-actor') ?? 0);
    actorContext.run(users[index]!, () => {
      (request as AuthedRequest).actor = {
        userId: users[index]!,
        sessionId: randomUUID(),
        sessionCreatedAt: new Date(),
      };
      next();
    });
  });
  app.use(packingProfiles, consignmentPacking, catalogue, errorHandler);
  const server = app.listen(0);
  try {
    for (const [index, user] of users.entries()) {
      await adminPool.query(
        'insert into better_auth."user" (id,name,email) values ($1,$2,$3)',
        [user, `Packing booking test ${index}`, `${user}@example.test`],
      );
      await adminPool.query(
        `insert into app.businesses (id,public_ref,name,kind,created_by)
         values ($1,$2,$3,'VENDOR',$4)`,
        [
          businesses[index],
          `PACK-BOOK-${businesses[index]}`,
          `Packing booking ${index}`,
          user,
        ],
      );
      await adminPool.query(
        "insert into app.business_memberships (business_id,auth_user_id,role) values ($1,$2,'OWNER')",
        [businesses[index], user],
      );
      await adminPool.query(
        'insert into app.business_capabilities (business_id,capability) values ($1,$2)',
        [businesses[index], index === 0 ? 'SELLER' : 'BUYER'],
      );
    }
    await adminPool.query(
      `insert into app.product_lots
        (id,public_ref,seller_business_id,title,unit_code,asking_price_minor,available_qty,minimum_order_qty)
       values ($1,$2,$3,'Carton goods','KG',100,100,1)`,
      [lotId, `PACK-LOT-${lotId}`, businesses[0]],
    );
    await adminPool.query(
      `insert into app.orders
        (id,public_ref,buyer_business_id,goods_subtotal_minor,total_minor,advance_due_minor)
       values ($1,$2,$3,2000,2000,0)`,
      [orderId, `PACK-ORD-${orderId}`, businesses[1]],
    );
    await adminPool.query(
      `insert into app.order_items
        (id,order_id,seller_business_id,lot_id,title_snapshot,unit_code,quantity,unit_price_minor,line_total_minor)
       values ($1,$2,$3,$4,'Carton goods','KG',20,100,2000)`,
      [itemId, orderId, businesses[0], lotId],
    );
    await adminPool.query(
      `insert into app.consignments (id,public_ref,order_id,seller_business_id)
       values ($1,$2,$3,$4)`,
      [consignmentId, `PACK-CON-${consignmentId}`, orderId, businesses[0]],
    );

    const address = server.address();
    if (!address || typeof address === 'string')
      throw new Error('No test port');
    const root = `http://127.0.0.1:${address.port}`;
    const send = (method: string, path: string, actor: number, body?: object) =>
      fetch(root + path, {
        method,
        headers: {
          'x-test-actor': String(actor),
          'content-type': 'application/json',
        },
        ...(body ? { body: JSON.stringify(body) } : {}),
      });
    const declaration = {
      packageType: 'carton',
      unitsPerPack: '1',
      lengthMm: 1000,
      widthMm: 600,
      heightMm: 400,
      grossWeightGrams: 12000,
      stackable: true,
    };
    const created = await send('POST', '/packing/profiles', 0, {
      sellerBusinessId: businesses[0],
      saleUnitCode: 'KG',
      name: 'Booking carton',
      declaration,
    });
    expect(created.status, await created.clone().text()).toBe(201);
    profileId = (await created.json()).data.id;
    const line = {
      orderItemId: itemId,
      profileId,
      profileVersion: 1,
      quantity: '20.0000',
    };
    const unlinked = await send(
      'PUT',
      `/consignments/${consignmentId}/packing-plan`,
      0,
      { expectedConsignmentVersion: 1, lines: [line] },
    );
    expect(unlinked.status).toBe(409);
    expect((await unlinked.json()).error.code).toBe(
      'PACKING_PROFILE_UNAVAILABLE',
    );
    const linked = await send('PATCH', `/lots/${lotId}`, 0, {
      expectedVersion: 1,
      packingProfiles: [{ profileId, profileVersion: 1, isDefault: true }],
    });
    expect(linked.status, await linked.clone().text()).toBe(200);
    const wrongQty = await send(
      'PUT',
      `/consignments/${consignmentId}/packing-plan`,
      0,
      {
        expectedConsignmentVersion: 1,
        lines: [{ ...line, quantity: '19' }],
      },
    );
    expect(wrongQty.status).toBe(409);
    const buyerWrite = await send(
      'PUT',
      `/consignments/${consignmentId}/packing-plan`,
      1,
      {
        expectedConsignmentVersion: 1,
        lines: [line],
      },
    );
    expect(buyerWrite.status).toBe(403);
    const saved = await send(
      'PUT',
      `/consignments/${consignmentId}/packing-plan`,
      0,
      {
        expectedConsignmentVersion: 1,
        lines: [line],
      },
    );
    expect(saved.status, await saved.clone().text()).toBe(200);
    expect((await saved.json()).data).toMatchObject({
      version: 1,
      status: 'SELLER_DECLARED_PLANNING',
      package_count: 20,
      gross_weight_kg_upper_bound: '240.000',
      volume_m3: '4.8000',
      finalPackedMeasurementRequired: false,
    });
    const cargo = await adminPool.query(
      'select version,packing_version,weight_kg,volume_m3,package_count,package_equivalent,is_cargo_ready,cargo_measurement_source from app.consignments where id=$1',
      [consignmentId],
    );
    expect(cargo.rows[0]).toMatchObject({
      version: 2,
      packing_version: 1,
      weight_kg: '240.000',
      volume_m3: '4.8000',
      package_count: 20,
      package_equivalent: null,
      is_cargo_ready: false,
      cargo_measurement_source: 'SELLER_DECLARED_PLANNING',
    });
    const profileEdit = await send('PUT', `/packing/profiles/${profileId}`, 0, {
      expectedVersion: 1,
      declaration: { ...declaration, grossWeightGrams: 13000 },
    });
    expect(profileEdit.status).toBe(200);
    const read = await send(
      'GET',
      `/consignments/${consignmentId}/packing-plan`,
      1,
    );
    expect(read.status).toBe(200);
    expect((await read.json()).data.lines[0]).toMatchObject({
      profileId,
      profileVersion: 1,
      grossWeightGrams: 12000,
    });
    const stale = await send(
      'PUT',
      `/consignments/${consignmentId}/packing-plan`,
      0,
      {
        expectedConsignmentVersion: 1,
        lines: [line],
      },
    );
    expect(stale.status).toBe(409);
    await adminPool.query(
      `insert into app.transport_requests
       (public_ref,consignment_id,status,accepted_at,accepted_by_auth_user_id)
       values ($1,$2,'ACCEPTED',now(),$3)`,
      [`PACK-REQ-${randomUUID()}`, consignmentId, users[1]],
    );
    const claimed = await send(
      'PUT',
      `/consignments/${consignmentId}/packing-plan`,
      0,
      {
        expectedConsignmentVersion: 2,
        lines: [{ ...line, profileVersion: 2 }],
      },
    );
    expect(claimed.status).toBe(409);
    expect((await claimed.json()).error.code).toBe('PACKING_PLAN_LOCKED');
  } finally {
    const cleanup = await adminPool.connect();
    try {
      await cleanup.query('begin');
      await cleanup.query(
        'delete from app.lot_packing_profiles where lot_id=$1',
        [lotId],
      );
      await cleanup.query(
        'delete from app.transport_requests where consignment_id=$1',
        [consignmentId],
      );
      await cleanup.query(
        'delete from app.consignment_packing_versions where consignment_id=$1',
        [consignmentId],
      );
      await cleanup.query('delete from app.consignments where id=$1', [
        consignmentId,
      ]);
      await cleanup.query('delete from app.order_items where id=$1', [itemId]);
      await cleanup.query('delete from app.orders where id=$1', [orderId]);
      await cleanup.query('delete from app.product_lots where id=$1', [lotId]);
      if (profileId) {
        await cleanup.query(
          'delete from app.seller_packing_profile_versions where profile_id=$1',
          [profileId],
        );
        await cleanup.query(
          'delete from app.seller_packing_profiles where id=$1',
          [profileId],
        );
      }
      await cleanup.query(
        'delete from app.business_capabilities where business_id=any($1::uuid[])',
        [businesses],
      );
      await cleanup.query(
        'delete from app.business_memberships where business_id=any($1::uuid[])',
        [businesses],
      );
      await cleanup.query(
        'delete from app.businesses where id=any($1::uuid[])',
        [businesses],
      );
      await cleanup.query(
        'delete from better_auth."user" where id=any($1::text[])',
        [users],
      );
      await cleanup.query('commit');
    } catch (error) {
      await cleanup.query('rollback');
      throw error;
    } finally {
      cleanup.release();
    }
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
