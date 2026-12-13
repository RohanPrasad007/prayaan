import { randomUUID } from 'node:crypto';
import express from 'express';
import { afterAll, expect, it } from 'vitest';
import { actorContext, adminPool, authPool, pool } from './db.js';
import { errorHandler, type AuthedRequest } from './http.js';
import weightPolicy from './routes/weight-policy.js';
import execution from './routes/execution.js';
import weightAdjustments from './routes/weight-adjustments.js';

afterAll(async () => {
  await Promise.all([pool.end(), authPool.end(), adminPool.end()]);
});

it('requires both transaction owners to approve a versioned commodity policy', async () => {
  const users = [
    randomUUID(),
    randomUUID(),
    randomUUID(),
    randomUUID(),
    randomUUID(),
  ];
  const businesses = [randomUUID(), randomUUID()];
  const category = randomUUID(),
    commodity = randomUUID(),
    lot = randomUUID(),
    secondLot = randomUUID();
  const order = randomUUID(),
    item = randomUUID(),
    secondItem = randomUUID(),
    consignment = randomUUID();
  const fleet = randomUUID(),
    driver = randomUUID(),
    vehicle = randomUUID(),
    trip = randomUUID();
  const session = randomUUID(),
    mediaLoad = randomUUID(),
    mediaUnload = randomUUID();
  const evidenceLoad = randomUUID(),
    evidenceUnload = randomUUID();
  const app = express();
  app.use(express.json());
  app.use((request, _response, next) => {
    const index = Number(request.header('x-test-actor') ?? 0);
    actorContext.run(users[index]!, () => {
      (request as AuthedRequest).actor = {
        userId: users[index]!,
        sessionId: session,
        sessionCreatedAt: new Date(),
      };
      next();
    });
  });
  app.use(weightPolicy, execution, weightAdjustments, errorHandler);
  const server = app.listen(0);
  try {
    for (const [index, user] of users.entries()) {
      await adminPool.query(
        'insert into better_auth."user" (id,name,email) values ($1,$2,$3)',
        [user, `Weight policy test ${index}`, `${user}@example.test`],
      );
    }
    for (const [index, business] of businesses.entries()) {
      await adminPool.query(
        `insert into app.businesses (id,public_ref,name,kind,created_by)
         values ($1,$2,$3,'VENDOR',$4)`,
        [business, `WEIGHT-${business}`, `Weight test ${index}`, users[index]],
      );
      await adminPool.query(
        "insert into app.business_memberships (business_id,auth_user_id,role) values ($1,$2,'OWNER')",
        [business, users[index]],
      );
    }
    await adminPool.query(
      'insert into app.commodity_categories (id,code,name) values ($1,$2,$3)',
      [category, `WEIGHT-${category}`, `Weight test category ${category}`],
    );
    await adminPool.query(
      'insert into app.commodities (id,category_id,code,name) values ($1,$2,$3,$4)',
      [
        commodity,
        category,
        `WEIGHT-${commodity}`,
        `Weight test commodity ${commodity}`,
      ],
    );
    await adminPool.query(
      `insert into app.product_lots
        (id,public_ref,seller_business_id,title,unit_code,asking_price_minor,available_qty,minimum_order_qty,commodity_id)
       values ($1,$2,$3,'Weight test lot','KG',100,10,1,$4)`,
      [lot, `WEIGHT-LOT-${lot}`, businesses[1], commodity],
    );
    await adminPool.query(
      `insert into app.product_lots
        (id,public_ref,seller_business_id,title,unit_code,asking_price_minor,available_qty,minimum_order_qty,commodity_id)
       values ($1,$2,$3,'Second weight test line','LITRE',100,10,1,$4)`,
      [secondLot, `WEIGHT-LOT-${secondLot}`, businesses[1], commodity],
    );
    await adminPool.query(
      `insert into app.orders (id,public_ref,buyer_business_id,goods_subtotal_minor,total_minor,advance_due_minor,status)
       values ($1,$2,$3,100,100,0,'CONFIRMED')`,
      [order, `WEIGHT-ORDER-${order}`, businesses[0]],
    );
    await adminPool.query(
      `insert into app.order_items (id,order_id,seller_business_id,lot_id,title_snapshot,unit_code,quantity,unit_price_minor,line_total_minor)
       values ($1,$2,$3,$4,'Weight test lot','KG',1,100,100)`,
      [item, order, businesses[1], lot],
    );
    await adminPool.query(
      `insert into app.order_items (id,order_id,seller_business_id,lot_id,title_snapshot,unit_code,quantity,unit_price_minor,line_total_minor)
       values ($1,$2,$3,$4,'Second weight test line','LITRE',2.5,100,250)`,
      [secondItem, order, businesses[1], secondLot],
    );
    await adminPool.query(
      `insert into app.consignments (id,public_ref,order_id,seller_business_id,weight_kg,package_count,status,is_cargo_ready)
       values ($1,$2,$3,$4,100,1,'IN_TRANSIT',true)`,
      [consignment, `WEIGHT-CONS-${consignment}`, order, businesses[1]],
    );
    const address = server.address();
    if (!address || typeof address === 'string')
      throw new Error('No test port');
    const base = `http://127.0.0.1:${address.port}/consignments/${consignment}/weight-policies`;
    const post = (url: string, body: object, actor = 0, key?: string) =>
      fetch(url, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'x-test-actor': String(actor),
          ...(key ? { 'Idempotency-Key': key } : {}),
        },
        body: JSON.stringify(body),
      });
    const first = await post(base, {
      businessId: businesses[0],
      orderedToLoadedBp: 200,
      loadedToUnloadedBp: 100,
    });
    expect(first.status, await first.clone().text()).toBe(201);
    const proposed = (await first.json()).data;
    expect(proposed).toMatchObject({
      status: 'PENDING',
      version: 1,
      commodity_id: commodity,
    });
    expect(
      (
        await post(base, {
          businessId: businesses[0],
          orderedToLoadedBp: 300,
          loadedToUnloadedBp: 100,
        })
      ).status,
    ).toBe(409);
    expect(
      (
        await post(
          base,
          {
            businessId: businesses[0],
            orderedToLoadedBp: 200,
            loadedToUnloadedBp: 100,
          },
          2,
        )
      ).status,
    ).toBe(404);
    const approved = await post(
      `${base}/${proposed.id}/approve`,
      { businessId: businesses[1] },
      1,
    );
    expect(approved.status, await approved.clone().text()).toBe(200);
    expect((await approved.json()).data.status).toBe('ACTIVE');
    const second = await post(
      base,
      {
        businessId: businesses[1],
        orderedToLoadedBp: 150,
        loadedToUnloadedBp: 75,
      },
      1,
    );
    expect(second.status).toBe(201);
    const replacement = (await second.json()).data;
    expect(replacement.version).toBe(2);
    expect(
      (
        await post(`${base}/${replacement.id}/approve`, {
          businessId: businesses[0],
        })
      ).status,
    ).toBe(200);
    const list = await fetch(base);
    expect(list.status).toBe(200);
    const history = (await list.json()).data;
    expect(history.map((row: { status: string }) => row.status)).toEqual([
      'ACTIVE',
      'SUPERSEDED',
    ]);
    await adminPool.query(
      `insert into app.businesses (id,public_ref,name,kind,created_by)
       values ($1,$2,'Weight test fleet','FLEET_OWNER',$3)`,
      [fleet, `WEIGHT-FLEET-${fleet}`, users[2]],
    );
    await adminPool.query(
      "insert into app.business_memberships (business_id,auth_user_id,role) values ($1,$2,'OWNER')",
      [fleet, users[2]],
    );
    await adminPool.query(
      `insert into app.drivers (id,public_ref,owner_business_id,auth_user_id,full_name,phone_e164,status,kyc_status)
       values ($1,$2,$3,$4,'Weight test driver',$5,'ACTIVE','APPROVED')`,
      [
        driver,
        `WEIGHT-DRIVER-${driver}`,
        fleet,
        users[3],
        `+91${String(Math.floor(Math.random() * 9000000000) + 1000000000)}`,
      ],
    );
    await adminPool.query(
      'insert into app.driver_sessions (driver_id,auth_session_id) values ($1,$2)',
      [driver, session],
    );
    await adminPool.query(
      `insert into app.vehicles (id,public_ref,owner_business_id,registration_number,body_type,payload_kg,volume_m3,package_capacity)
       values ($1,$2,$3,$4,'OPEN',1000,10,100)`,
      [
        vehicle,
        `WEIGHT-VEHICLE-${vehicle}`,
        fleet,
        `WT${vehicle.replaceAll('-', '').slice(0, 12).toUpperCase()}`,
      ],
    );
    await adminPool.query(
      `insert into app.trips (id,public_ref,owner_business_id,planned_vehicle_id,status,planned_start_at,planned_end_at)
       values ($1,$2,$3,$4,'IN_PROGRESS',now()+interval '1 day',now()+interval '2 days')`,
      [trip, `WEIGHT-TRIP-${trip}`, fleet, vehicle],
    );
    await adminPool.query(
      'insert into app.trip_consignments (trip_id,consignment_id) values ($1,$2)',
      [trip, consignment],
    );
    await adminPool.query(
      `insert into app.driver_assignments (trip_id,driver_id,vehicle_id,status,acknowledgement_due_at,assigned_by)
       values ($1,$2,$3,'ACKNOWLEDGED',now()+interval '1 day',$4)`,
      [trip, driver, vehicle, users[2]],
    );
    await adminPool.query(
      `insert into app.freight_estimates
         (consignment_id,amount_minor,source,carrier_business_id,quote_terms,expires_at,accepted_at)
       values ($1,50000,'CARRIER_QUOTE',$2,'Test weight policy quote',now()+interval '1 day',now())`,
      [consignment, fleet],
    );
    await actorContext.run(users[1]!, () =>
      pool.query(
        `insert into app.pickup_handoff_codes
         (trip_id,consignment_id,issued_by_auth_user_id,code_hash,expires_at,consumed_at,verified_by_driver_id)
       values ($1,$2,$3,'weight-policy-test',now()+interval '1 day',now(),$4)`,
        [trip, consignment, users[1], driver],
      ),
    );
    const driverPolicies = await actorContext.run(users[3]!, () =>
      pool.query(
        "select id from app.consignment_weight_policies where consignment_id=$1 and status='ACTIVE'",
        [consignment],
      ),
    );
    expect(driverPolicies.rows[0]?.id).toBe(replacement.id);
    for (const [media, evidence, kind] of [
      [mediaLoad, evidenceLoad, 'LOADING'],
      [mediaUnload, evidenceUnload, 'UNLOADING'],
    ]) {
      await adminPool.query(
        `insert into app.media_assets (id,trip_id,driver_id,storage_path,mime_type,max_bytes,status)
         values ($1,$2,$3,$4,'image/jpeg',1000,'READY')`,
        [media, trip, driver, `weight-test/${media}`],
      );
      await adminPool.query(
        `insert into app.evidence_records (id,trip_id,driver_id,kind,storage_path,media_asset_id)
         values ($1,$2,$3,$4,$5,$6)`,
        [evidence, trip, driver, kind, `weight-test/${media}`, media],
      );
    }
    const endpoint = `http://127.0.0.1:${address.port}/driver/trips/${trip}/load-events`;
    const manifestUrl = `http://127.0.0.1:${address.port}/driver/trips/${trip}/load-manifest`;
    const manifestBefore = await fetch(manifestUrl, {
      headers: { 'x-test-actor': '3' },
    });
    expect(manifestBefore.status, await manifestBefore.clone().text()).toBe(
      200,
    );
    const before = (await manifestBefore.json()).data.consignments;
    expect(before).toHaveLength(1);
    expect(before[0]).toMatchObject({
      consignmentId: consignment,
      sellerBusinessId: businesses[1],
    });
    expect(before[0].items).toHaveLength(2);
    expect(before[0].items).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          orderItemId: item,
          label: 'Weight test lot',
          unitCode: 'KG',
          orderedQuantity: '1.0000',
          loadedQuantity: null,
        }),
        expect.objectContaining({
          orderItemId: secondItem,
          label: 'Second weight test line',
          unitCode: 'LITRE',
          orderedQuantity: '2.5000',
          loadedQuantity: null,
        }),
      ]),
    );
    expect(
      (await fetch(manifestUrl, { headers: { 'x-test-actor': '4' } })).status,
    ).toBe(403);
    expect(
      (
        await post(
          endpoint,
          {
            consignmentId: consignment,
            kind: 'UNLOAD',
            actualWeightKg: 100,
            actualPackageCount: 1,
            evidenceId: evidenceUnload,
          },
          3,
        )
      ).status,
    ).toBe(409);
    expect(
      (
        await post(
          endpoint,
          {
            consignmentId: consignment,
            kind: 'LOAD',
            actualWeightKg: 101,
            grossWeightKg: 111,
            actualPackageCount: 1,
            evidenceId: evidenceLoad,
          },
          3,
        )
      ).status,
    ).toBe(400);
    expect(
      (
        await post(
          endpoint,
          {
            consignmentId: consignment,
            kind: 'LOAD',
            actualWeightKg: 101,
            grossWeightKg: 111,
            tareWeightKg: 9,
            actualPackageCount: 1,
            evidenceId: evidenceLoad,
          },
          3,
        )
      ).status,
    ).toBe(400);
    const itemCounts = [
      { orderItemId: item, actualQuantity: 1 },
      { orderItemId: secondItem, actualQuantity: 2.5 },
    ];
    for (const invalid of [
      [itemCounts[0]],
      [itemCounts[0], itemCounts[0]],
      [itemCounts[0], { orderItemId: randomUUID(), actualQuantity: 2 }],
    ]) {
      expect(
        (
          await post(
            endpoint,
            {
              consignmentId: consignment,
              kind: 'LOAD',
              actualWeightKg: 101,
              actualPackageCount: 1,
              evidenceId: evidenceLoad,
              items: invalid,
            },
            3,
          )
        ).status,
      ).toBe(400);
    }
    expect(
      (
        await post(
          endpoint,
          {
            consignmentId: consignment,
            kind: 'LOAD',
            actualWeightKg: 101,
            actualPackageCount: 1,
            evidenceId: evidenceLoad,
          },
          3,
        )
      ).status,
    ).toBe(400);
    const loadInput = {
      consignmentId: consignment,
      kind: 'LOAD',
      actualWeightKg: 101,
      actualPackageCount: 1,
      evidenceId: evidenceLoad,
      items: itemCounts,
      varianceNote: 'Scale shows a one kilogram loading difference',
    };
    const loadKey = randomUUID();
    const loading = await post(endpoint, loadInput, 3, loadKey);
    expect(loading.status, await loading.clone().text()).toBe(201);
    const loadedData = (await loading.json()).data;
    expect(loadedData).toMatchObject({
      status: 'RECORDED',
      variance_note: 'Scale shows a one kilogram loading difference',
      weightAssessment: {
        classification: 'WITHIN',
        policyId: replacement.id,
        policyVersion: replacement.version,
        baselineKind: 'ORDERED',
        deltaKg: '1.000',
      },
    });
    const replay = await post(endpoint, loadInput, 3, loadKey);
    expect(replay.status).toBe(201);
    expect((await replay.json()).data.id).toBe(loadedData.id);
    expect(
      (
        await post(
          endpoint,
          { ...loadInput, varianceNote: 'Different explanation' },
          3,
          loadKey,
        )
      ).status,
    ).toBe(409);
    expect(
      (
        await post(
          endpoint,
          { ...loadInput, grossWeightKg: 111, tareWeightKg: 10 },
          3,
          loadKey,
        )
      ).status,
    ).toBe(409);
    const manifestAfter = await fetch(manifestUrl, {
      headers: { 'x-test-actor': '3' },
    });
    expect(manifestAfter.status).toBe(200);
    expect((await manifestAfter.json()).data.consignments[0].items).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          orderItemId: item,
          loadedQuantity: '1.0000',
        }),
        expect.objectContaining({
          orderItemId: secondItem,
          loadedQuantity: '2.5000',
        }),
      ]),
    );
    const unloading = await post(
      endpoint,
      {
        consignmentId: consignment,
        kind: 'UNLOAD',
        actualWeightKg: 100.5,
        actualPackageCount: 1,
        evidenceId: evidenceUnload,
        items: [
          { orderItemId: item, actualQuantity: 1 },
          { orderItemId: secondItem, actualQuantity: 0 },
        ],
        varianceNote: 'Liquid volume was zero at delivery',
      },
      3,
    );
    expect(unloading.status, await unloading.clone().text()).toBe(201);
    expect((await unloading.json()).data).toMatchObject({
      status: 'REVIEW_REQUIRED',
      weightAssessment: {
        classification: 'WITHIN',
        policyId: replacement.id,
        policyVersion: replacement.version,
        baselineKind: 'LOADED',
        deltaKg: '-0.500',
      },
    });
    const readback = await fetch(
      `http://127.0.0.1:${address.port}/consignments/${consignment}/load-events`,
      { headers: { 'x-test-actor': '3' } },
    );
    expect(readback.status, await readback.clone().text()).toBe(200);
    const loadEvents = (await readback.json()).data;
    expect(
      loadEvents.map(
        (event: { weight_assessment: { policy_version: number } }) =>
          event.weight_assessment.policy_version,
      ),
    ).toEqual([replacement.version, replacement.version]);
    expect(loadEvents[0].variance_note).toBe(
      'Scale shows a one kilogram loading difference',
    );
    expect(loadEvents[1].variance_note).toBe(
      'Liquid volume was zero at delivery',
    );
    const adjustments = `http://127.0.0.1:${address.port}/consignments/${consignment}/weight-adjustments`;
    const proposal = {
      businessId: businesses[0],
      loadEventId: loadedData.id,
      amountMinor: '25000',
      reason: 'Buyer and seller review the 1 kg loading difference',
    };
    expect((await post(adjustments, proposal, 2)).status).toBe(404);
    const competing = await Promise.all([
      post(adjustments, proposal),
      post(adjustments, proposal),
    ]);
    expect(competing.map((result) => result.status).sort()).toEqual([201, 409]);
    const proposedAdjustment = competing.find(
      (result) => result.status === 201,
    )!;
    expect(
      proposedAdjustment.status,
      await proposedAdjustment.clone().text(),
    ).toBe(201);
    const agreement = (await proposedAdjustment.json()).data;
    expect(agreement).toMatchObject({
      status: 'PROPOSED',
      version: 1,
      amount_minor: '25000',
      buyer_approved_by: users[0],
    });
    expect((await post(adjustments, proposal)).status).toBe(409);
    const agreementApproved = await post(
      `${adjustments}/${agreement.id}/approve`,
      { businessId: businesses[1] },
      1,
    );
    expect(
      agreementApproved.status,
      await agreementApproved.clone().text(),
    ).toBe(200);
    expect((await agreementApproved.json()).data.status).toBe('CONFIRMED');
    expect(
      (
        await post(
          `${adjustments}/${agreement.id}/approve`,
          { businessId: businesses[1] },
          1,
        )
      ).status,
    ).toBe(200);
    const disputed = await post(`${adjustments}/${agreement.id}/dispute`, {
      businessId: businesses[0],
      note: 'Buyer contests the agreed commercial impact',
    });
    expect(disputed.status).toBe(200);
    expect((await disputed.json()).data.status).toBe('DISPUTED');
    const replacementAdjustment = await post(
      adjustments,
      {
        ...proposal,
        businessId: businesses[1],
        amountMinor: '-1000',
        reason: 'Revised jointly reviewed credit for weight difference',
      },
      1,
    );
    expect(replacementAdjustment.status).toBe(201);
    const secondAgreement = (await replacementAdjustment.json()).data;
    expect(secondAgreement.version).toBe(2);
    expect(
      (
        await post(`${adjustments}/${secondAgreement.id}/approve`, {
          businessId: businesses[0],
        })
      ).status,
    ).toBe(200);
    const thirdProposal = await post(adjustments, {
      ...proposal,
      amountMinor: '0',
      reason: 'Both owners agree no further price change after reconciliation',
    });
    expect(thirdProposal.status).toBe(201);
    const thirdAgreement = (await thirdProposal.json()).data;
    expect(
      (
        await post(
          `${adjustments}/${thirdAgreement.id}/approve`,
          { businessId: businesses[1] },
          1,
        )
      ).status,
    ).toBe(200);
    const historyResponse = await fetch(adjustments);
    expect(historyResponse.status).toBe(200);
    const adjustmentHistory = (await historyResponse.json()).data;
    expect(adjustmentHistory).toHaveLength(3);
    expect(
      adjustmentHistory
        .find((row: { id: string }) => row.id === agreement.id)
        .events.map((row: { kind: string }) => row.kind),
    ).toEqual(['PROPOSED', 'APPROVED', 'CONFIRMED', 'DISPUTED']);
    const previous = adjustmentHistory.find(
      (row: { id: string }) => row.id === secondAgreement.id,
    );
    expect(previous.status).toBe('SUPERSEDED');
    expect(previous.events.at(-1).kind).toBe('SUPERSEDED');
    expect(
      (await fetch(adjustments, { headers: { 'x-test-actor': '4' } })).status,
    ).toBe(404);
    await adminPool.query(
      "update app.driver_assignments set status='CANCELLED' where trip_id=$1",
      [trip],
    );
    expect(
      (await fetch(manifestUrl, { headers: { 'x-test-actor': '3' } })).status,
    ).toBe(403);
    expect(
      (
        await post(
          endpoint,
          {
            consignmentId: consignment,
            kind: 'LOAD',
            actualWeightKg: 101,
            actualPackageCount: 1,
            evidenceId: evidenceLoad,
            items: itemCounts,
          },
          3,
        )
      ).status,
    ).toBe(403);
    await adminPool.query(
      "update app.consignments set status='DELIVERED' where id=$1",
      [consignment],
    );
    expect(
      (
        await post(base, {
          businessId: businesses[0],
          orderedToLoadedBp: 0,
          loadedToUnloadedBp: 0,
        })
      ).status,
    ).toBe(409);
  } finally {
    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await adminPool.query('delete from app.trip_events where trip_id=$1', [
      trip,
    ]);
    await adminPool.query(
      'delete from app.weight_adjustment_events where agreement_id in (select id from app.weight_adjustment_agreements where consignment_id=$1)',
      [consignment],
    );
    await adminPool.query(
      'delete from app.weight_adjustment_agreements where consignment_id=$1',
      [consignment],
    );
    await adminPool.query(
      'delete from app.load_event_items where load_event_id in (select id from app.load_events where trip_id=$1)',
      [trip],
    );
    await adminPool.query(
      'delete from app.load_weight_assessments where load_event_id in (select id from app.load_events where trip_id=$1)',
      [trip],
    );
    await adminPool.query('delete from app.load_events where trip_id=$1', [
      trip,
    ]);
    await adminPool.query('delete from app.evidence_records where trip_id=$1', [
      trip,
    ]);
    await adminPool.query('delete from app.media_assets where trip_id=$1', [
      trip,
    ]);
    await adminPool.query(
      'delete from app.pickup_handoff_codes where trip_id=$1',
      [trip],
    );
    await adminPool.query(
      'delete from app.freight_estimates where consignment_id=$1',
      [consignment],
    );
    await adminPool.query(
      'delete from app.driver_assignments where trip_id=$1',
      [trip],
    );
    await adminPool.query(
      'delete from app.driver_sessions where driver_id=$1',
      [driver],
    );
    await adminPool.query(
      'delete from app.trip_consignments where trip_id=$1',
      [trip],
    );
    await adminPool.query('delete from app.trips where id=$1', [trip]);
    await adminPool.query('delete from app.drivers where id=$1', [driver]);
    await adminPool.query('delete from app.vehicles where id=$1', [vehicle]);
    await adminPool.query(
      'delete from app.business_memberships where business_id=$1',
      [fleet],
    );
    await adminPool.query('delete from app.businesses where id=$1', [fleet]);
    await adminPool.query(
      'delete from app.consignment_weight_policies where consignment_id=$1',
      [consignment],
    );
    await adminPool.query('delete from app.consignments where id=$1', [
      consignment,
    ]);
    await adminPool.query(
      'delete from app.order_items where id = any($1::uuid[])',
      [[item, secondItem]],
    );
    await adminPool.query('delete from app.orders where id=$1', [order]);
    await adminPool.query(
      'delete from app.product_lots where id = any($1::uuid[])',
      [[lot, secondLot]],
    );
    await adminPool.query(
      "delete from app.idempotency_records where actor_user_id=$1 and operation='DRIVER_LOAD_EVENT'",
      [users[3]],
    );
    await adminPool.query('delete from app.commodities where id=$1', [
      commodity,
    ]);
    await adminPool.query('delete from app.commodity_categories where id=$1', [
      category,
    ]);
    await adminPool.query(
      'delete from app.business_memberships where business_id = any($1::uuid[])',
      [businesses],
    );
    await adminPool.query(
      'delete from app.businesses where id = any($1::uuid[])',
      [businesses],
    );
    await adminPool.query(
      'delete from better_auth."user" where id = any($1::text[])',
      [users],
    );
  }
}, 30_000);
