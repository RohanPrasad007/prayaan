import { randomUUID } from 'node:crypto';
import express from 'express';
import { afterAll, expect, it } from 'vitest';
import { actorContext, adminPool, authPool, pool } from './db.js';
import { errorHandler, type AuthedRequest } from './http.js';
import packingProfiles from './routes/packing-profiles.js';
import consignmentPacking from './routes/consignment-packing.js';
import catalogue from './routes/catalogue.js';
import consignments from './routes/consignments.js';

afterAll(async () => {
  await Promise.all([pool.end(), authPool.end(), adminPool.end()]);
});

it('confirms conservative partial-pack allowances from immutable saved versions with replay and Seller-only guards', async () => {
  const users = [randomUUID(), randomUUID()];
  const businesses = [randomUUID(), randomUUID()];
  const lotId = randomUUID(),
    orderId = randomUUID(),
    itemId = randomUUID(),
    consignmentId = randomUUID();
  let profileId: string | undefined;
  let extraProfileId: string | undefined;
  const fleetBusiness = randomUUID(),
    peerBusiness = randomUUID(),
    vehicleId = randomUUID(),
    tripId = randomUUID(),
    peerId = randomUUID(),
    stopIds = [randomUUID(), randomUUID()],
    legId = randomUUID();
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
  app.use(packingProfiles, consignmentPacking, catalogue, consignments);
  app.use(errorHandler);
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
       values ($1,$2,$3,$4,'Carton goods','KG',100,100,10000)`,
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
    const send = (
      method: string,
      path: string,
      actor: number,
      body?: object,
      key?: string,
    ) =>
      fetch(root + path, {
        method,
        headers: {
          'x-test-actor': String(actor),
          'content-type': 'application/json',
          'idempotency-key': key ?? randomUUID(),
        },
        ...(body ? { body: JSON.stringify(body) } : {}),
      });
    const declaration = {
      packageType: 'carton',
      unitsPerPack: '30',
      lengthMm: 1000,
      widthMm: 600,
      heightMm: 400,
      grossWeightGrams: 30000,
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
      quantity: '100.0000',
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
      package_count: 4,
      gross_weight_kg_upper_bound: '120.000',
      volume_m3: '0.9600',
      finalPackedMeasurementRequired: false,
    });
    const path = `/consignments/${consignmentId}/ready`;
    await adminPool.query(`update app.consignments set origin=$2 where id=$1`, [
      consignmentId,
      JSON.stringify({
        city: 'pune',
        address: 'Controlled booked gate',
        latitude: 18.5,
        longitude: 73.8,
      }),
    ]);
    let confirm = {
      mode: 'PROFILE',
      expectedConsignmentVersion: 2,
      expectedPackingVersion: 1,
      sellerConfirmed: true,
      requiredBodyType: null,
      requiresRefrigeration: false,
      isHazmat: false,
    };
    expect(
      (await send('POST', path, 0, { ...confirm, weightKg: 300 })).status,
    ).toBe(400);
    expect(
      (await send('POST', path, 0, { ...confirm, sellerConfirmed: false }))
        .status,
    ).toBe(400);
    expect(
      (await send('POST', path, 0, { ...confirm, expectedPackingVersion: 2 }))
        .status,
    ).toBe(409);
    expect(
      (
        await send('POST', path, 0, {
          ...confirm,
          expectedConsignmentVersion: 3,
        })
      ).status,
    ).toBe(409);
    expect((await send('POST', path, 1, confirm)).status).toBe(403);
    await adminPool.query(
      'update app.seller_packing_profiles set archived_at=now() where id=$1',
      [profileId],
    );
    const archived = await send('POST', path, 0, confirm);
    expect(archived.status, await archived.clone().text()).toBe(409);
    await adminPool.query(
      'update app.seller_packing_profiles set archived_at=null where id=$1',
      [profileId],
    );
    const changedDeclaration = {
      packageType: 'sack',
      unitsPerPack: '20',
      lengthMm: 1000,
      widthMm: 600,
      heightMm: 400,
      grossWeightGrams: 21000,
      stackable: false,
    };
    const changed = await send(
      'PUT',
      `/consignments/${consignmentId}/packing-plan`,
      0,
      {
        expectedConsignmentVersion: 2,
        lines: [{ ...line, shipmentDeclaration: changedDeclaration }],
      },
    );
    expect(changed.status, await changed.clone().text()).toBe(200);
    const changedPlan = (await changed.json()).data;
    expect(changedPlan).toMatchObject({
      version: 2,
      consignmentVersion: 3,
      package_count: 5,
      gross_weight_kg_upper_bound: '105.000',
      volume_m3: '1.2000',
    });
    expect(changedPlan.lines[0].source).toBe('SHIPMENT_SPECIFIC');
    const unchangedProfile = await adminPool.query(
      'select units_per_pack,gross_weight_grams from app.seller_packing_profile_versions where profile_id=$1 and version=1',
      [profileId],
    );
    expect(unchangedProfile.rows[0].gross_weight_grams).toBe(30000);
    expect(Number(unchangedProfile.rows[0].units_per_pack)).toBe(30);
    const shipmentReady = await send('POST', path, 0, {
      ...confirm,
      expectedConsignmentVersion: 3,
      expectedPackingVersion: 2,
    });
    expect(shipmentReady.status, await shipmentReady.clone().text()).toBe(200);
    expect((await shipmentReady.json()).data.cargo_measurement_source).toBe(
      'SELLER_SHIPMENT_PACKING_CONFIRMED',
    );
    // Controlled fixture reset for the following independent assignment scenarios.
    await adminPool.query(
      `update app.consignments set is_cargo_ready=false,status='PENDING',cargo_measurement_source='SELLER_DECLARED_PLANNING',packing_confirmed_at=null,packing_confirmed_by=null,version=version+1 where id=$1`,
      [consignmentId],
    );
    const restored = await send(
      'PUT',
      `/consignments/${consignmentId}/packing-plan`,
      0,
      { expectedConsignmentVersion: 5, lines: [line] },
    );
    expect(restored.status, await restored.clone().text()).toBe(200);
    confirm = {
      ...confirm,
      expectedConsignmentVersion: 6,
      expectedPackingVersion: 3,
    };
    const reusable = await send('POST', '/packing/profiles', 0, {
      sellerBusinessId: businesses[0],
      saleUnitCode: 'KG',
      name: 'Separate shipment reusable',
      declaration: changedDeclaration,
    });
    expect(reusable.status).toBe(201);
    extraProfileId = (await reusable.json()).data.id;
    const links = await adminPool.query(
      'select profile_id from app.lot_packing_profiles where lot_id=$1',
      [lotId],
    );
    expect(links.rows.map((row) => row.profile_id)).toEqual([profileId]);
    await adminPool.query(
      `insert into app.freight_estimates(consignment_id,distance_m,amount_minor,source,accepted_at,pricing_snapshot,route_duration_seconds,route_provider,route_profile,route_observed_at,quote_terms,expires_at)values($1,1000,600,'PLATFORM_TARIFF',now(),'{}',100,'GEOAPIFY','truck',now(),'{}',now()+interval '1 hour')`,
      [consignmentId],
    );
    const priceBlocked = await send('POST', path, 0, confirm);
    expect(priceBlocked.status, await priceBlocked.clone().text()).toBe(409);
    expect((await priceBlocked.json()).error.code).toBe(
      'FREIGHT_REVIEW_REQUIRED',
    );
    const frozen = await adminPool.query(
      'select amount_minor from app.freight_estimates where consignment_id=$1',
      [consignmentId],
    );
    expect(Number(frozen.rows[0].amount_minor)).toBe(600);
    await adminPool.query(
      'delete from app.freight_estimates where consignment_id=$1',
      [consignmentId],
    );
    businesses.push(fleetBusiness, peerBusiness);
    for (const [bid, kind] of [
      [fleetBusiness, 'FLEET_OWNER'],
      [peerBusiness, 'VENDOR'],
    ]) {
      await adminPool.query(
        `insert into app.businesses(id,public_ref,name,kind,created_by)values($1,$2,'Capacity fixture',$3,$4)`,
        [bid, `PROFILE-${bid}`, kind, users[1]],
      );
      await adminPool.query(
        `insert into app.business_memberships(business_id,auth_user_id,role)values($1,$2,'OWNER')`,
        [bid, users[1]],
      );
      await adminPool.query(
        `insert into app.business_capabilities(business_id,capability)values($1,$2)`,
        [bid, kind === 'VENDOR' ? 'SELLER' : 'FLEET_OPERATOR'],
      );
    }
    await adminPool.query(
      `insert into app.vehicles(id,public_ref,owner_business_id,registration_number,body_type,payload_kg,volume_m3,package_capacity,max_cargo_length_m,refrigerated,hazmat_permitted)values($1,$2,$3,$4,'OPEN',119,2,1,5,false,false)`,
      [
        vehicleId,
        `PROFILE-${vehicleId}`,
        fleetBusiness,
        `QA${vehicleId.replaceAll('-', '').slice(0, 10).toUpperCase()}`,
      ],
    );
    await adminPool.query(
      `insert into app.trips(id,public_ref,owner_business_id,planned_vehicle_id,planned_start_at,planned_end_at)values($1,$2,$3,$4,now()+interval '1 day',now()+interval '2 day')`,
      [tripId, `PROFILE-${tripId}`, fleetBusiness, vehicleId],
    );
    await adminPool.query(
      'insert into app.trip_consignments(trip_id,consignment_id)values($1,$2)',
      [tripId, consignmentId],
    );
    await adminPool.query(
      `update app.consignments set status='ASSIGNED' where id=$1`,
      [consignmentId],
    );
    let failure = await send('POST', path, 0, confirm);
    expect(failure.status, await failure.clone().text()).toBe(409);
    expect((await failure.json()).error.message).toContain('Weight 120 kg');
    await adminPool.query(
      'update app.vehicles set payload_kg=1000,volume_m3=0.5 where id=$1',
      [vehicleId],
    );
    failure = await send('POST', path, 0, confirm);
    expect((await failure.json()).error.message).toContain('Volume 0.96 m³');
    await adminPool.query('update app.vehicles set volume_m3=2 where id=$1', [
      vehicleId,
    ]);
    for (const [extra, word] of [
      [{ requiredBodyType: 'CLOSED' }, 'body'],
      [{ requiresRefrigeration: true }, 'refrigerated'],
      [{ isHazmat: true }, 'hazardous'],
    ] as const) {
      failure = await send('POST', path, 0, { ...confirm, ...extra });
      expect(failure.status).toBe(409);
      expect((await failure.json()).error.message).toContain(word);
    }
    await adminPool.query(
      'update app.vehicles set max_cargo_length_m=0.5 where id=$1',
      [vehicleId],
    );
    failure = await send('POST', path, 0, confirm);
    expect((await failure.json()).error.message).toContain(
      'usable cargo length',
    );
    await adminPool.query(
      'update app.vehicles set max_cargo_length_m=5 where id=$1',
      [vehicleId],
    );
    failure = await send('POST', path, 0, confirm);
    expect((await failure.json()).error.code).toBe('CARGO_FIT_REVIEW_REQUIRED');
    for (const [i, sid] of stopIds.entries())
      await adminPool.query(
        `insert into app.route_stops(id,trip_id,sequence,kind,address)values($1,$2,$3,$4,'{}')`,
        [sid, tripId, i, i === 0 ? 'PICKUP' : 'DROP'],
      );
    await adminPool.query(
      'insert into app.route_legs(id,trip_id,sequence,from_stop_id,to_stop_id,distance_m,cost_minor)values($1,$2,0,$3,$4,1000,0)',
      [legId, tripId, stopIds[0], stopIds[1]],
    );
    await adminPool.query(
      'insert into app.trip_leg_consignments(leg_id,consignment_id,allocated_minor)values($1,$2,0)',
      [legId, consignmentId],
    );
    failure = await send('POST', path, 0, confirm);
    expect((await failure.json()).error.code).toBe('CARGO_FIT_REVIEW_REQUIRED');
    await adminPool.query(
      'update app.route_legs set cargo_fit_reviewed_at=now(),cargo_fit_reviewed_by=$2 where id=$1',
      [legId, users[1]],
    );
    await adminPool.query(
      `insert into app.consignments(id,public_ref,order_id,seller_business_id,weight_kg,volume_m3,package_count,package_equivalent)values($1,$2,$3,$4,900,0.5,1,1)`,
      [peerId, `PROFILE-${peerId}`, orderId, peerBusiness],
    );
    await adminPool.query(
      'insert into app.trip_leg_consignments(leg_id,consignment_id,allocated_minor)values($1,$2,0)',
      [legId, peerId],
    );
    failure = await send('POST', path, 0, confirm);
    expect((await failure.json()).error.message).toContain('route leg 1');
    await adminPool.query(
      'update app.consignments set weight_kg=800,volume_m3=1.5 where id=$1',
      [peerId],
    );
    failure = await send('POST', path, 0, confirm);
    expect((await failure.json()).error.message).toContain(
      'Volume 0.96 m³ exceeds available capacity 0.5',
    );
    await adminPool.query(
      'update app.consignments set volume_m3=0.5 where id=$1',
      [peerId],
    );
    // A readiness already in flight must observe a vehicle edit committed under its lock.
    const vehicleWriter = await adminPool.connect();
    try {
      await vehicleWriter.query('begin');
      await vehicleWriter.query(
        'select id from app.vehicles where id=$1 for update',
        [vehicleId],
      );
      const pending = send('POST', path, 0, confirm);
      await vehicleWriter.query(
        'update app.vehicles set payload_kg=100 where id=$1',
        [vehicleId],
      );
      await vehicleWriter.query('commit');
      const concurrent = await pending;
      expect(concurrent.status, await concurrent.clone().text()).toBe(409);
      expect((await concurrent.json()).error.message).toContain(
        'Weight 120 kg',
      );
    } finally {
      await vehicleWriter.query('rollback');
      vehicleWriter.release();
    }
    await adminPool.query(
      'update app.vehicles set payload_kg=1000 where id=$1',
      [vehicleId],
    );
    const key = randomUUID();
    const ready = await send('POST', path, 0, confirm, key);
    expect(ready.status, await ready.clone().text()).toBe(200);
    expect((await ready.json()).data).toMatchObject({
      is_cargo_ready: true,
      weight_kg: '120.000',
      volume_m3: '0.9600',
      package_count: 4,
      package_equivalent: null,
      cargo_measurement_source: 'SELLER_PROFILE_CONFIRMED',
      packing_confirmed_by: users[0],
    });
    expect((await send('POST', path, 0, confirm, key)).status).toBe(200);
    const current = await adminPool.query(
      'select version from app.consignments where id=$1',
      [consignmentId],
    );
    expect(current.rows[0].version).toBe(
      confirm.expectedConsignmentVersion + 1,
    );
    await adminPool.query(
      "update app.business_memberships set status='REVOKED' where business_id=$1 and auth_user_id=$2",
      [businesses[0], users[0]],
    );
    expect([403, 404]).toContain(
      (await send('POST', path, 0, confirm, key)).status,
    );
    await adminPool.query(
      "update app.business_memberships set status='ACTIVE' where business_id=$1 and auth_user_id=$2",
      [businesses[0], users[0]],
    );
    const quantity = await adminPool.query(
      'select quantity from app.order_items where id=$1',
      [itemId],
    );
    expect(Number(quantity.rows[0].quantity)).toBe(100);
  } finally {
    const cleanup = await adminPool.connect();
    try {
      await cleanup.query('begin');
      await cleanup.query(
        'delete from app.freight_estimates where consignment_id=$1',
        [consignmentId],
      );
      if (extraProfileId) {
        await cleanup.query(
          'delete from app.seller_packing_profile_versions where profile_id=$1',
          [extraProfileId],
        );
        await cleanup.query(
          'delete from app.seller_packing_profiles where id=$1',
          [extraProfileId],
        );
      }
      await cleanup.query(
        'delete from app.outbox_events where aggregate_id=$1',
        [consignmentId],
      );
      await cleanup.query(
        'delete from app.trip_leg_consignments where leg_id=$1',
        [legId],
      );
      await cleanup.query('delete from app.route_legs where id=$1', [legId]);
      await cleanup.query('delete from app.route_stops where trip_id=$1', [
        tripId,
      ]);
      await cleanup.query(
        'delete from app.trip_consignments where trip_id=$1',
        [tripId],
      );
      await cleanup.query('delete from app.trips where id=$1', [tripId]);
      await cleanup.query('delete from app.vehicles where id=$1', [vehicleId]);
      await cleanup.query('delete from app.consignments where id=$1', [peerId]);
      await cleanup.query(
        'delete from app.idempotency_records where actor_user_id=any($1::text[])',
        [users],
      );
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
