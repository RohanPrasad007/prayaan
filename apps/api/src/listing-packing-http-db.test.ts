import { readFileSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import express from 'express';
import pg from 'pg';
import { expect, it, vi } from 'vitest';
import { config } from './config.js';
const state = vi.hoisted(() => ({
  client: null as pg.Client | null,
  lastError: '',
}));
vi.mock('./db.js', async (original) => ({
  ...(await original<typeof import('./db.js')>()),
  pool: {
    query: (...args: unknown[]) =>
      Reflect.apply(state.client!.query, state.client, args),
  },
  transaction: async (run: (client: pg.Client) => Promise<unknown>) => {
    await state.client!.query('savepoint http_write');
    try {
      const result = await run(state.client!);
      await state.client!.query('release savepoint http_write');
      return result;
    } catch (error) {
      state.lastError = error instanceof Error ? error.message : String(error);
      await state.client!.query('rollback to savepoint http_write');
      await state.client!.query('release savepoint http_write');
      throw error;
    }
  },
}));
vi.mock('./road-routing.js', async (original) => ({
  ...(await original<typeof import('./road-routing.js')>()),
  roadRoute: vi.fn(async () => ({
    provider: 'OPENROUTESERVICE',
    profile: 'driving-car',
    distanceM: 250000,
    durationSeconds: 18000,
    observedAt: new Date().toISOString(),
    truckSafe: false,
  })),
}));
import checkout from './routes/checkout.js';
import catalogue from './routes/catalogue.js';
import profiles from './routes/packing-profiles.js';
import orders from './routes/orders.js';
import consignmentPacking from './routes/consignment-packing.js';
import offers from './routes/offers.js';
import rfqs from './routes/rfqs.js';
import commercial from './routes/commercial.js';
import dispatch from './routes/dispatch.js';
import freight from './routes/freight.js';
import { roadRoute } from './road-routing.js';
import { errorHandler } from './http.js';
it('versions multi-profile listing declarations and derives buyer booking cargo under runtime RLS without committing fixtures or DDL', async () => {
  const client = new pg.Client({
    connectionString: config.DATABASE_URL,
    connectionTimeoutMillis: 10000,
    query_timeout: 15000,
  });
  state.client = client;
  await client.connect();
  const users = [randomUUID(), randomUUID(), randomUUID(), randomUUID()],
    biz = [randomUUID(), randomUUID(), randomUUID()];
  let server: ReturnType<ReturnType<typeof express>['listen']> | undefined;
  try {
    await client.query('begin');
    await client.query("set local lock_timeout='5s'");
    await client.query("set local statement_timeout='15s'");
    if (process.env.VT_TEST_INSTALLED_MIGRATIONS === '1') {
      const installed = await client.query(
        "select count(*)::int as count from prayaan_meta.schema_migrations where version in ('20261211016800','20261211016900') and source='APPLIED'",
      );
      expect(installed.rows[0].count).toBe(2);
    } else
      await client.query(
        readFileSync(
          new URL(
            '../../../infra/database/migrations/20261211016800_listing_packing_profiles.sql',
            import.meta.url,
          ),
          'utf8',
        ),
      );
    await client.query('grant prayaan_api to current_user');
    if (process.env.VT_TEST_INSTALLED_MIGRATIONS !== '1')
      await client.query(
        readFileSync(
          new URL(
            '../../../infra/database/migrations/20261211016900_upfront_order_advance_schedule.sql',
            import.meta.url,
          ),
          'utf8',
        ),
      );
    for (const user of users)
      await client.query(
        `insert into better_auth."user"(id,name,email)values($1,'Listing packing HTTP fixture',$2)`,
        [user, `${user}@example.test`],
      );
    for (let i = 0; i < 2; i++) {
      await client.query(
        "insert into app.businesses(id,public_ref,name,kind,created_by)values($1,$2,'Listing packing HTTP fixture','VENDOR',$3)",
        [biz[i], `LOTPACK-${biz[i]}`, users[i]],
      );
      await client.query(
        "insert into app.business_memberships(business_id,auth_user_id,role)values($1,$2,'OWNER')",
        [biz[i], users[i]],
      );
      await client.query(
        'insert into app.business_capabilities(business_id,capability)values($1,$2)',
        [biz[i], i === 0 ? 'SELLER' : 'BUYER'],
      );
    }
    await client.query(
      "insert into app.businesses(id,public_ref,name,kind,created_by)values($1,$2,'Controlled fleet fixture','FLEET_OWNER',$3)",
      [biz[2], `FLEET-${biz[2]}`, users[3]],
    );
    await client.query(
      "insert into app.business_memberships(business_id,auth_user_id,role)values($1,$2,'OWNER')",
      [biz[2], users[3]],
    );
    await client.query(
      "insert into app.business_capabilities(business_id,capability)values($1,'FLEET_OPERATOR')",
      [biz[2]],
    );
    await client.query('set local role prayaan_api');
    const app = express();
    app.use(express.json());
    app.use((req, _res, next) => {
      const user = users[Number(req.header('x-fixture-actor') ?? 0)]!;
      Object.assign(req, { actor: { userId: user, sessionId: randomUUID() } });
      void client
        .query("select set_config('app.actor_user_id',$1,true)", [user])
        .then(() => next(), next);
    });
    app.use(
      catalogue,
      checkout,
      profiles,
      orders,
      consignmentPacking,
      offers,
      rfqs,
      commercial,
      dispatch,
      freight,
      errorHandler,
    );
    server = app.listen(0);
    await once(server, 'listening');
    const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    let seq = 0;
    const send = (path: string, method = 'GET', body?: unknown, actor = 0) =>
      fetch(base + path, {
        method,
        headers: {
          'content-type': 'application/json',
          'x-fixture-actor': String(actor),
          'idempotency-key': `lot-packing-fixture-${++seq}`,
        },
        ...(body === undefined ? {} : { body: JSON.stringify(body) }),
        signal: AbortSignal.timeout(20000),
      });
    const declaration = {
      unitsPerPack: '50',
      length: '0.6',
      width: '0.4',
      height: '0.3',
      dimensionUnit: 'm',
      grossWeight: '12.5',
      weightUnit: 'kg',
      stackable: true,
      packageType: 'SACK',
    };
    const first = await send('/packing/profiles', 'POST', {
      sellerBusinessId: biz[0],
      saleUnitCode: 'KG',
      name: `Bag ${randomUUID()}`,
      declaration,
    });
    expect(first.status).toBe(201);
    const profile = (await first.json()).data;
    expect(profile.declaration).toMatchObject({
      length_mm: 600,
      width_mm: 400,
      height_mm: 300,
      gross_weight_grams: 12500,
    });
    const second = await send('/packing/profiles', 'POST', {
      sellerBusinessId: biz[0],
      saleUnitCode: 'KG',
      name: `Carton ${randomUUID()}`,
      declaration: { ...declaration, unitsPerPack: '25' },
    });
    expect(second.status).toBe(201);
    const alternate = (await second.json()).data;
    const lotInput = {
      sellerBusinessId: biz[0],
      title: 'Physical fixture lot',
      unitCode: 'KG',
      askingPriceMinor: 100,
      availableQty: 1000,
      minimumOrderQty: 1,
      originLocation: {
        city: 'Pune',
        address: 'Fixture gate',
        latitude: 18.52,
        longitude: 73.85,
      },
    };
    expect((await send('/lots', 'POST', lotInput)).status).toBe(400);
    const linked = [
      { profileId: profile.id, profileVersion: 1, isDefault: true },
      { profileId: alternate.id, profileVersion: 1, isDefault: false },
    ];
    expect(
      (
        await send('/lots', 'POST', {
          ...lotInput,
          unitCode: 'BOX',
          packingProfiles: linked,
        })
      ).status,
    ).toBe(409);
    expect(
      (
        await send('/lots', 'POST', {
          ...lotInput,
          packingProfiles: linked.map((l) => ({ ...l, isDefault: true })),
        })
      ).status,
    ).toBe(400);
    expect(
      (
        await send('/lots', 'POST', {
          ...lotInput,
          packingProfiles: [
            { profileId: profile.id, profileVersion: 99, isDefault: true },
          ],
        })
      ).status,
    ).toBe(409);
    const created = await send('/lots', 'POST', {
      ...lotInput,
      packingProfiles: linked,
    });
    expect(created.status).toBe(201);
    const lot = (await created.json()).data;
    expect(lot.packing_profiles).toHaveLength(2);
    expect((await send(`/lots/${lot.id}`, 'GET', undefined, 2)).status).toBe(
      404,
    );
    expect(
      (
        await send(
          `/lots/${lot.id}`,
          'PATCH',
          { expectedVersion: lot.version, packingProfiles: linked },
          1,
        )
      ).status,
    ).toBe(404);
    await client.query('reset role');
    await client.query(
      "update app.product_lots set status='PUBLISHED' where id=$1",
      [lot.id],
    );
    await client.query('set local role prayaan_api');
    const catalogueRead = await send(
      '/lots?limit=50&page=1',
      'GET',
      undefined,
      1,
    );
    expect(catalogueRead.status, await catalogueRead.clone().text()).toBe(200);
    const publicLot = await send(`/lots/${lot.id}`, 'GET', undefined, 1);
    expect(publicLot.status).toBe(200);
    expect((await publicLot.json()).data.packing_profiles).toHaveLength(2);
    expect(
      (
        await send(
          `/packing/profiles?businessId=${biz[0]}`,
          'GET',
          undefined,
          1,
        )
      ).status,
    ).toBe(403);
    const previewRequest = {
      buyerBusinessId: biz[1],
      items: [{ lotId: lot.id, quantity: 125 }],
      destination: {
        city: 'Mumbai',
        address: 'Controlled buyer gate',
        latitude: 19.07,
        longitude: 72.87,
      },
    };
    // Controlled reproduction of the reported stale v1 dimensions. No existing
    // user listing/agreement is altered; all fixtures roll back with this test.
    await client.query('savepoint stale_packing_reproduction');
    const hugeResponse = await send('/packing/profiles', 'POST', {
      sellerBusinessId: biz[0],
      saleUnitCode: 'KG',
      name: 'Oversized regression fixture',
      declaration: {
        ...declaration,
        length: '800',
        width: '500',
        height: '250',
        dimensionUnit: 'cm',
        grossWeight: '51',
        weightUnit: 'kg',
      },
    });
    expect(hugeResponse.status).toBe(201);
    const huge = (await hugeResponse.json()).data;
    const badLotResponse = await send('/lots', 'POST', {
      ...lotInput,
      title: 'Oversized version regression fixture',
      packingProfiles: [
        { profileId: huge.id, profileVersion: 1, isDefault: true },
      ],
    });
    expect(badLotResponse.status).toBe(201);
    const badLot = (await badLotResponse.json()).data;
    await client.query('reset role');
    await client.query(
      "update app.product_lots set status='PUBLISHED' where id=$1",
      [badLot.id],
    );
    await client.query('set local role prayaan_api');
    vi.mocked(roadRoute).mockClear();
    const badPreview = await send(
      '/checkout/freight-preview',
      'POST',
      { ...previewRequest, items: [{ lotId: badLot.id, quantity: 1000 }] },
      1,
    );
    expect(badPreview.status).toBe(400);
    expect((await badPreview.json()).error).toMatchObject({
      code: 'PACKING_PLAN_TOO_LARGE',
      details: {
        metric: 'volumeM3',
        calculated: '2000.0000',
        limit: '1000',
        bindings: [{ lotId: badLot.id, profileId: huge.id, profileVersion: 1 }],
      },
    });
    const badOfferResponse = await send('/offers', 'POST', {
      lotId: badLot.id,
      buyerBusinessId: biz[1],
      validUntil: new Date(Date.now() + 86400000).toISOString(),
      items: [{ lotId: badLot.id, quantity: 1000, unitPriceMinor: 100 }],
    });
    expect(badOfferResponse.status).toBe(201);
    const badOffer = (await badOfferResponse.json()).data;
    expect(
      (await send(`/offers/${badOffer.id}/publish`, 'POST', {})).status,
    ).toBe(200);
    const blockedAcceptance = await send(
      `/offers/${badOffer.id}/respond`,
      'POST',
      { responseType: 'ACCEPT' },
      1,
    );
    expect(blockedAcceptance.status).toBe(400);
    expect(
      (await blockedAcceptance.json()).error.details.bindings[0].profileVersion,
    ).toBe(1);
    expect(roadRoute).not.toHaveBeenCalled();
    expect(
      (
        await send(`/packing/profiles/${huge.id}`, 'PUT', {
          expectedVersion: 1,
          declaration: {
            ...declaration,
            length: '80',
            width: '50',
            height: '25',
            dimensionUnit: 'cm',
            grossWeight: '51',
            weightUnit: 'kg',
          },
        })
      ).status,
    ).toBe(200);
    const stillPinned = (
      await (await send(`/lots/${badLot.id}`, 'GET', undefined, 1)).json()
    ).data;
    expect(stillPinned.packing_profiles[0].profileVersion).toBe(1);
    expect(stillPinned.packing_profiles[0].declaration.lengthMm).toBe(8000);
    expect(
      (
        await send(`/lots/${badLot.id}`, 'PATCH', {
          expectedVersion: badLot.version,
          packingProfiles: [
            { profileId: huge.id, profileVersion: 2, isDefault: true },
          ],
        })
      ).status,
    ).toBe(200);
    expect(
      (
        await send(
          `/offers/${badOffer.id}/respond`,
          'POST',
          { responseType: 'ACCEPT' },
          1,
        )
      ).status,
    ).toBe(200);
    const fixedPreview = await send(
      '/checkout/freight-preview',
      'POST',
      { ...previewRequest, items: [{ lotId: badLot.id, quantity: 1000 }] },
      1,
    );
    expect(fixedPreview.status).toBe(200);
    expect(
      (await fixedPreview.json()).data.consignments[0].packing,
    ).toMatchObject({
      packageCount: 20,
      volumeM3: '2.0000',
      grossWeightKgUpperBound: '1020.000',
      finalPackedMeasurementRequired: true,
    });
    const fixedOrder = await send(
      `/offers/${badOffer.id}/convert-to-order`,
      'POST',
      { destination: previewRequest.destination },
      1,
    );
    expect(fixedOrder.status).toBe(201);
    const fixedOrderId = (await fixedOrder.json()).data.id;
    const fixedRepeatedConversion = await send(
      `/offers/${badOffer.id}/convert-to-order`,
      'POST',
      { destination: previewRequest.destination },
      1,
    );
    expect(fixedRepeatedConversion.status).toBeLessThan(300);
    expect((await fixedRepeatedConversion.json()).data.id).toBe(fixedOrderId);
    await client.query('rollback to savepoint stale_packing_reproduction');
    await client.query('release savepoint stale_packing_reproduction');
    expect(
      (await send('/checkout/freight-preview', 'POST', previewRequest, 2))
        .status,
    ).toBe(403);
    const preview = await send(
      '/checkout/freight-preview',
      'POST',
      previewRequest,
      1,
    );
    const previewBody = await preview.json();
    expect(preview.status, JSON.stringify(previewBody)).toBe(200);
    expect(previewBody.data).toMatchObject({
      goodsSubtotalMinor: '12500',
      freightTotalMinor: '18750',
      totalMinor: '31250',
      advanceDueMinor: '6250',
      previewOnly: true,
      reservesStock: false,
      reservesVehicle: false,
      advanceSchedule: 'UPFRONT_20_TOTAL',
    });
    expect(previewBody.data.consignments[0].packing).toMatchObject({
      packageCount: 3,
      grossWeightKgUpperBound: '37.500',
      volumeM3: '0.2160',
    });
    expect(preview.headers.get('cache-control')).toBe('private, no-store');
    expect(
      (
        await client.query(
          'select count(*)::int as n from app.orders where buyer_business_id=$1',
          [biz[1]],
        )
      ).rows[0].n,
    ).toBe(0);
    vi.mocked(roadRoute).mockResolvedValueOnce(null);
    const unavailableRoad = await send('/orders', 'POST', previewRequest, 1);
    expect(unavailableRoad.status, state.lastError).toBe(503);
    expect((await unavailableRoad.json()).error.code).toBe('ROUTE_UNAVAILABLE');
    expect(
      (
        await client.query(
          'select count(*)::int as n from app.orders where buyer_business_id=$1',
          [biz[1]],
        )
      ).rows[0].n,
    ).toBe(0);
    const placed = await send(
      '/orders',
      'POST',
      {
        buyerBusinessId: biz[1],
        items: [{ lotId: lot.id, quantity: 125 }],
        destination: {
          city: 'Mumbai',
          address: 'Fixture buyer gate',
          latitude: 19.07,
          longitude: 72.87,
        },
      },
      1,
    );
    const placedBody = await placed.json();
    expect(placed.status, JSON.stringify(placedBody) + state.lastError).toBe(
      201,
    );
    const order = placedBody.data;
    const unrelatedOrderRead = await send(
      `/orders/${order.id}`,
      'GET',
      undefined,
      2,
    );
    expect(unrelatedOrderRead.status).toBe(404);
    const orderRead = await send(`/orders/${order.id}`, 'GET', undefined, 1);
    expect(orderRead.status, await orderRead.clone().text()).toBe(200);
    expect(order).toMatchObject({
      advance_schedule: 'UPFRONT_20_TOTAL',
      goods_subtotal_minor: '12500',
      freight_total_minor: '18750',
      total_minor: '31250',
      advance_due_minor: '6250',
    });
    const cargo = (
      await client.query(
        'select id,version,packing_version,weight_kg,volume_m3,package_count,is_cargo_ready,cargo_measurement_source from app.consignments where order_id=$1',
        [order.id],
      )
    ).rows[0];
    expect(cargo).toMatchObject({
      packing_version: 1,
      weight_kg: '37.500',
      volume_m3: '0.2160',
      package_count: 3,
      is_cargo_ready: false,
      cargo_measurement_source: 'SELLER_DECLARED_PLANNING',
    });
    const plan = (
      await client.query(
        'select lines,has_partial_pack from app.consignment_packing_versions where consignment_id=$1',
        [cargo.id],
      )
    ).rows[0];
    expect(plan.has_partial_pack).toBe(true);
    expect(plan.lines[0]).toMatchObject({
      profileId: profile.id,
      profileVersion: 1,
      source: 'LISTING_DEFAULT',
    });
    const item = (
      await client.query('select id from app.order_items where order_id=$1', [
        order.id,
      ])
    ).rows[0];
    const revisedProfile = await send(
      `/packing/profiles/${alternate.id}`,
      'PUT',
      {
        expectedVersion: 1,
        declaration: { ...declaration, unitsPerPack: '25', grossWeight: '15' },
      },
    );
    expect(revisedProfile.status).toBe(200);
    // Keeping an already linked older version while saving another selection is
    // intentional pinning, not permission to newly select arbitrary old versions.
    const unchangedLot = (await (await send(`/lots/${lot.id}`)).json()).data;
    const retained = await send(`/lots/${lot.id}`, 'PATCH', {
      expectedVersion: unchangedLot.version,
      packingProfiles: linked,
    });
    expect(retained.status, state.lastError).toBe(200);
    expect(
      (await retained.json()).data.packing_profiles.find(
        (p: any) => p.profileId === alternate.id,
      ).profileVersion,
    ).toBe(1);
    // Explicit lot version pinning survives edits to a reusable profile.
    const adjusted = await send(
      `/consignments/${cargo.id}/packing-plan`,
      'PUT',
      {
        expectedConsignmentVersion: cargo.version,
        lines: [
          {
            orderItemId: item.id,
            profileId: alternate.id,
            profileVersion: 1,
            quantity: '125',
          },
        ],
      },
    );
    const adjustedBody = await adjusted.json();
    expect(
      adjusted.status,
      JSON.stringify(adjustedBody) + state.lastError,
    ).toBe(200);
    expect(adjustedBody.data).toMatchObject({
      version: 2,
      package_count: 5,
      gross_weight_kg_upper_bound: '62.500',
      volume_m3: '0.3600',
    });
    const stalePrice = await send(
      `/orders/${order.id}/payment-readiness`,
      'GET',
      undefined,
      1,
    );
    expect((await stalePrice.json()).data).toMatchObject({
      canPayAdvance: false,
      missingFreightConsignmentIds: [cargo.id],
    });
    const reprice = await send(
      `/orders/${order.id}/platform-freight`,
      'POST',
      {},
      1,
    );
    expect(reprice.status, state.lastError).toBe(201);
    const repriced = await send(
      `/orders/${order.id}/payment-readiness`,
      'GET',
      undefined,
      1,
    );
    expect((await repriced.json()).data).toMatchObject({
      canPayAdvance: true,
      freightTotalMinor: '25000',
      totalMinor: '37500',
      advanceDueMinor: '7500',
    });
    // Selecting the newly edited version requires explicitly relinking the lot first.
    expect(
      (
        await send(`/consignments/${cargo.id}/packing-plan`, 'PUT', {
          expectedConsignmentVersion: adjustedBody.data.consignmentVersion,
          lines: [
            {
              orderItemId: item.id,
              profileId: alternate.id,
              profileVersion: 2,
              quantity: '125',
            },
          ],
        })
      ).status,
    ).toBe(409);
    // Change the listing default; immutable booked declarations must remain unchanged.
    const currentLot = (await send(`/lots/${lot.id}`)).status;
    expect(currentLot).toBe(200);
    await client.query("select set_config('app.actor_user_id',$1,true)", [
      users[0],
    ]);
    const version = (
      await client.query('select version from app.product_lots where id=$1', [
        lot.id,
      ])
    ).rows[0].version;
    const changed = await send(`/lots/${lot.id}`, 'PATCH', {
      expectedVersion: version,
      packingProfiles: linked.map((l) => ({
        ...l,
        isDefault: l.profileId === alternate.id,
        profileVersion: l.profileId === alternate.id ? 2 : l.profileVersion,
      })),
    });
    expect(changed.status).toBe(200);
    expect(
      (
        await send(`/lots/${lot.id}`, 'PATCH', {
          expectedVersion: version,
          packingProfiles: linked,
        })
      ).status,
    ).toBe(409);
    await client.query("select set_config('app.actor_user_id',$1,true)", [
      users[1],
    ]);
    expect(
      (
        await client.query(
          'select lines from app.consignment_packing_versions where consignment_id=$1 and version=1',
          [cargo.id],
        )
      ).rows[0].lines[0].profileId,
    ).toBe(profile.id);
    expect(
      (
        await client.query(
          'select * from app.lot_packing_profiles where lot_id=$1',
          [lot.id],
        )
      ).rowCount,
    ).toBe(0);
    const until = new Date(Date.now() + 86400000).toISOString();
    const destination = {
      city: 'Mumbai',
      address: 'Negotiated fixture gate',
      latitude: 19.07,
      longitude: 72.87,
    };
    const offerCreated = await send('/offers', 'POST', {
      lotId: lot.id,
      buyerBusinessId: biz[1],
      validUntil: until,
      items: [{ lotId: lot.id, quantity: 10, unitPriceMinor: 90 }],
    });
    const offer = (await offerCreated.json()).data;
    expect(offerCreated.status, state.lastError).toBe(201);
    expect((await send(`/offers/${offer.id}/publish`, 'POST', {})).status).toBe(
      200,
    );
    expect(
      (
        await send(
          `/offers/${offer.id}/respond`,
          'POST',
          { responseType: 'ACCEPT' },
          1,
        )
      ).status,
    ).toBe(200);
    const offerConverted = await send(
      `/offers/${offer.id}/convert-to-order`,
      'POST',
      { destination },
      1,
    );
    const offerOrder = await offerConverted.json();
    expect(
      offerConverted.status,
      JSON.stringify(offerOrder) + state.lastError,
    ).toBe(201);
    expect(offerOrder.data).toMatchObject({
      advance_schedule: 'UPFRONT_20_TOTAL',
      goods_subtotal_minor: '900',
      freight_total_minor: '15000',
      total_minor: '15900',
      advance_due_minor: '3180',
    });
    const readinessResponse = await send(
      `/orders/${offerOrder.data.id}/payment-readiness`,
      'GET',
      undefined,
      1,
    );
    const readiness = (await readinessResponse.json()).data;
    expect(readinessResponse.status, state.lastError).toBe(200);
    expect(readiness).toMatchObject({
      advanceSchedule: 'UPFRONT_20_TOTAL',
      canPayAdvance: true,
      advanceDueMinor: '3180',
      requiresCheckoutConsent: true,
      totalMinor: '15900',
    });
    const paymentInput = {
      purpose: 'ADVANCE',
      method: 'NEFT_SIMULATED',
      expectedOrderVersion: offerOrder.data.version,
      freightEstimateIds: readiness.freightByConsignment.map(
        (r: { estimateId: string }) => r.estimateId,
      ),
      expectedTotalMinor: '15900',
    };
    const paymentPath = `/orders/${offerOrder.data.id}/payments/demo`;
    const consentMissing = await send(
      paymentPath,
      'POST',
      { purpose: 'ADVANCE', method: 'NEFT_SIMULATED' },
      1,
    );
    expect(
      consentMissing.status,
      state.lastError + JSON.stringify(await consentMissing.json()),
    ).toBe(409);
    expect(
      (
        await send(
          paymentPath,
          'POST',
          {
            ...paymentInput,
            expectedOrderVersion: offerOrder.data.version + 1,
          },
          1,
        )
      ).status,
    ).toBe(409);
    expect(
      (
        await send(
          paymentPath,
          'POST',
          { ...paymentInput, expectedTotalMinor: '900' },
          1,
        )
      ).status,
    ).toBe(409);
    await client.query('savepoint expired_quote_case');
    await client.query(
      "update app.freight_estimates set expires_at=now()-interval '1 minute' where id=$1",
      [paymentInput.freightEstimateIds[0]],
    );
    const expiredPayment = await send(paymentPath, 'POST', paymentInput, 1);
    expect(expiredPayment.status, state.lastError).toBe(409);
    expect((await expiredPayment.json()).error.code).toBe(
      'CHECKOUT_FREIGHT_CHANGED',
    );
    await client.query('rollback to savepoint expired_quote_case');
    await client.query('release savepoint expired_quote_case');
    expect(
      (await send(paymentPath, 'POST', paymentInput, 2)).status,
    ).toBeGreaterThanOrEqual(400);
    const advanceResponse = await send(paymentPath, 'POST', paymentInput, 1);
    const advance = (await advanceResponse.json()).data;
    expect(advanceResponse.status, state.lastError).toBe(201);
    expect(advance).toMatchObject({
      amount_minor: '3180',
      status: 'SUCCEEDED_DEMO',
      notice: 'DEMO — NO REAL MONEY MOVED',
      dispatchStatus: 'OPEN_POOL',
    });
    expect(advance.transportRequests).toHaveLength(1);
    expect(advance.transportRequests[0]).toMatchObject({
      status: 'OPEN',
      owner_business_id: null,
    });
    expect((await send(paymentPath, 'POST', paymentInput, 1)).status).toBe(409);
    const repeatedConversion = await send(
      `/offers/${offer.id}/convert-to-order`,
      'POST',
      { destination },
      1,
    );
    expect(repeatedConversion.status, state.lastError).toBe(200);
    expect((await repeatedConversion.json()).data).toMatchObject({
      id: offerOrder.data.id,
      conversionReused: true,
    });
    const fleetResponse = await send(
      `/transport-requests?businessId=${biz[2]}`,
      'GET',
      undefined,
      3,
    );
    const fleetBody = await fleetResponse.json();
    expect(
      fleetResponse.status,
      JSON.stringify(fleetBody) + state.lastError,
    ).toBe(200);
    expect(
      fleetBody.data.some(
        (r: { id: string }) => r.id === advance.transportRequests[0].id,
      ),
    ).toBe(true);
    const projectedRequest = fleetBody.data.find(
      (r: { id: string }) => r.id === advance.transportRequests[0].id,
    );
    expect(projectedRequest).toMatchObject({
      freight_status: 'ACCEPTED',
      freight_amount_minor: '15000',
      packing_version: 1,
      is_cargo_ready: false,
      cargo_measurement_source: 'SELLER_DECLARED_PLANNING',
    });
    expect(projectedRequest.freight_estimate.amount_minor).toBe('15000');
    expect(fleetResponse.headers.get('cache-control')).toBe(
      'private, no-store',
    );
    const requestPath = `/transport-requests/${projectedRequest.id}`;
    const fleetDetail = await send(requestPath, 'GET', undefined, 3);
    expect(fleetDetail.status, await fleetDetail.clone().text()).toBe(200);
    expect((await fleetDetail.json()).data).toMatchObject({
      freight_status: 'ACCEPTED',
      freight_amount_minor: '15000',
      packing_version: 1,
      routing_revision: projectedRequest.routing_revision,
      is_cargo_ready: false,
      cargo_measurement_source: 'SELLER_DECLARED_PLANNING',
    });
    expect((await send(requestPath, 'GET', undefined, 2)).status).toBe(404);
    // Test selection and int8 JSON precision using only rollback-bound synthetic rows.
    await client.query('savepoint freight_projection_case');
    await client.query('reset role');
    const indicativeId = randomUUID();
    await client.query(
      "update app.freight_estimates set expires_at=now()-interval '1 second' where id=$1",
      [projectedRequest.freight_estimate_id],
    );
    await client.query(
      `insert into app.freight_estimates
      (id,consignment_id,distance_m,amount_minor,source,carrier_business_id,quote_terms,expires_at,created_at)
      values ($1,$2,250000,9007199254740993,'CARRIER_QUOTE',$3,'Controlled quote',now()+interval '1 hour',now()+interval '1 second'),
      ($4,$2,250000,123,'DEMO',null,'Expired controlled reference',now()-interval '1 second',now()+interval '2 seconds')`,
      [indicativeId, projectedRequest.consignment_id, biz[2], randomUUID()],
    );
    await client.query('set local role prayaan_api');
    expect(
      (await (await send(requestPath, 'GET', undefined, 3)).json()).data,
    ).toMatchObject({
      freight_status: 'ACCEPTED',
      freight_amount_minor: '15000',
    });
    await client.query('reset role');
    await client.query(
      'update app.freight_estimates set superseded_at=now() where id=$1',
      [projectedRequest.freight_estimate_id],
    );
    await client.query(
      'update app.transport_requests set owner_business_id=$2 where id=$1',
      [projectedRequest.id, biz[2]],
    );
    await client.query('set local role prayaan_api');
    const indicativeDetail = await send(requestPath, 'GET', undefined, 3);
    expect(indicativeDetail.status, await indicativeDetail.clone().text()).toBe(
      200,
    );
    expect((await indicativeDetail.json()).data).toMatchObject({
      freight_status: 'INDICATIVE',
      freight_amount_minor: '9007199254740993',
      freight_estimate_id: indicativeId,
      freight_estimate: { amount_minor: '9007199254740993' },
    });
    const indicativeList = await send(
      `/transport-requests?businessId=${biz[2]}`,
      'GET',
      undefined,
      3,
    );
    expect(
      (await indicativeList.json()).data.find(
        (r: { id: string }) => r.id === projectedRequest.id,
      ),
    ).toMatchObject({
      freight_status: 'INDICATIVE',
      freight_amount_minor: '9007199254740993',
    });
    await client.query('reset role');
    await client.query(
      "update app.freight_estimates set expires_at=now()-interval '1 second' where id=$1",
      [indicativeId],
    );
    await client.query('set local role prayaan_api');
    expect(
      (await (await send(requestPath, 'GET', undefined, 3)).json()).data,
    ).toMatchObject({
      freight_status: 'UNAVAILABLE',
      freight_estimate: null,
      freight_amount_minor: null,
    });
    await client.query('rollback to savepoint freight_projection_case');
    await client.query('release savepoint freight_projection_case');
    expect(
      (
        await send(
          `/transport-requests?businessId=${biz[2]}`,
          'GET',
          undefined,
          2,
        )
      ).status,
    ).toBe(403);
    await client.query("select set_config('app.actor_user_id',$1,true)", [
      users[1],
    ]);
    expect(
      (
        await client.query(
          'select packing_version,weight_kg,is_cargo_ready from app.consignments where order_id=$1',
          [offerOrder.data.id],
        )
      ).rows[0],
    ).toMatchObject({
      packing_version: 1,
      weight_kg: '15.000',
      is_cargo_ready: false,
    });
    // Post-advance seller declarations remain editable before Fleet acceptance.
    // Old accepted prices remain history, but cannot advertise changed cargo.
    const offerCargo = (
      await client.query('select * from app.consignments where order_id=$1', [
        offerOrder.data.id,
      ])
    ).rows[0];
    const offerItem = (
      await client.query('select id from app.order_items where order_id=$1', [
        offerOrder.data.id,
      ])
    ).rows[0];
    const postAdvancePacking = await send(
      `/consignments/${offerCargo.id}/packing-plan`,
      'PUT',
      {
        expectedConsignmentVersion: offerCargo.version,
        lines: [
          {
            orderItemId: offerItem.id,
            profileId: profile.id,
            profileVersion: 1,
            quantity: '10',
          },
        ],
      },
    );
    expect(postAdvancePacking.status, state.lastError).toBe(200);
    const hiddenFleet = await send(
      `/transport-requests?businessId=${biz[2]}`,
      'GET',
      undefined,
      3,
    );
    expect(
      (await hiddenFleet.json()).data.some(
        (r: { id: string }) => r.id === advance.transportRequests[0].id,
      ),
    ).toBe(false);
    // A Fleet must not bypass stale-packing suppression by retaining a detail URL.
    expect((await send(requestPath, 'GET', undefined, 3)).status).toBe(404);
    const staleBuyer = await send(requestPath, 'GET', undefined, 1);
    expect(staleBuyer.status).toBe(200);
    expect((await staleBuyer.json()).data).toMatchObject({
      freight_status: 'STALE',
      freight_estimate: null,
      freight_amount_minor: null,
    });
    const changedFreight = await send(
      `/orders/${offerOrder.data.id}/platform-freight`,
      'POST',
      {},
      1,
    );
    const changedFreightBody = await changedFreight.json();
    expect(
      changedFreight.status,
      JSON.stringify(changedFreightBody) + state.lastError,
    ).toBe(201);
    expect(changedFreightBody.data[0].accepted_at).toBeNull();
    const reapproved = await send(
      `/orders/${offerOrder.data.id}/accept-freight`,
      'POST',
      { estimateIds: changedFreightBody.data.map((r: { id: string }) => r.id) },
      1,
    );
    expect(reapproved.status, state.lastError).toBe(200);
    const visibleFleet = await send(
      `/transport-requests?businessId=${biz[2]}`,
      'GET',
      undefined,
      3,
    );
    expect(
      (await visibleFleet.json()).data.some(
        (r: { id: string }) => r.id === advance.transportRequests[0].id,
      ),
    ).toBe(true);
    await client.query("select set_config('app.actor_user_id',$1,true)", [
      users[1],
    ]);
    expect(
      (
        await client.query(
          'select amount_minor from app.order_payment_records where order_id=$1',
          [offerOrder.data.id],
        )
      ).rows[0].amount_minor,
    ).toBe('3180');
    const rfqCreated = await send(
      '/rfqs',
      'POST',
      {
        buyerBusinessId: biz[1],
        responseDueAt: until,
        items: [
          { title: 'Fixture lot', lotId: lot.id, quantity: 10, unitCode: 'KG' },
        ],
      },
      1,
    );
    const rfq = (await rfqCreated.json()).data;
    expect(rfqCreated.status, state.lastError).toBe(201);
    expect((await send(`/rfqs/${rfq.id}/publish`, 'POST', {}, 1)).status).toBe(
      200,
    );
    const rfqDetail = await send(`/rfqs/${rfq.id}`);
    const rfqItem = (await rfqDetail.json()).data.items[0];
    const bidCreated = await send(`/rfqs/${rfq.id}/bids`, 'POST', {
      sellerBusinessId: biz[0],
      validUntil: until,
      items: [{ rfqItemId: rfqItem.id, quantity: 10, unitPriceMinor: 85 }],
    });
    const bid = (await bidCreated.json()).data;
    expect(bidCreated.status, state.lastError).toBe(201);
    expect(
      (await send(`/rfqs/${rfq.id}/award`, 'POST', { bidId: bid.id }, 1))
        .status,
    ).toBe(200);
    const rfqConverted = await send(
      `/rfqs/${rfq.id}/convert-to-order`,
      'POST',
      { destination },
      1,
    );
    const rfqOrder = await rfqConverted.json();
    expect(
      rfqConverted.status,
      JSON.stringify(rfqOrder) + state.lastError,
    ).toBe(201);
    expect(
      (
        await client.query(
          'select packing_version,weight_kg,is_cargo_ready from app.consignments where order_id=$1',
          [rfqOrder.data.id],
        )
      ).rows[0],
    ).toMatchObject({
      packing_version: 1,
      weight_kg: '15.000',
      is_cargo_ready: false,
    });
    // A missing/archived default rolls back order creation and stock reservation.
    expect(
      (await send(`/packing/profiles/${alternate.id}`, 'DELETE')).status,
    ).toBe(204);
    await client.query("select set_config('app.actor_user_id',$1,true)", [
      users[1],
    ]);
    const before = (
      await client.query(
        'select count(*)::int as n from app.orders where buyer_business_id=$1',
        [biz[1]],
      )
    ).rows[0].n;
    const refused = await send(
      '/orders',
      'POST',
      {
        buyerBusinessId: biz[1],
        items: [{ lotId: lot.id, quantity: 10 }],
        destination,
      },
      1,
    );
    expect(refused.status, state.lastError).toBe(409);
    expect((await refused.json()).error.code).toBe('LISTING_PACKING_REQUIRED');
    const invalidOfferResponse = await send('/offers', 'POST', {
      lotId: lot.id,
      buyerBusinessId: biz[1],
      validUntil: until,
      items: [{ lotId: lot.id, quantity: 10, unitPriceMinor: 90 }],
    });
    expect(invalidOfferResponse.status, state.lastError).toBe(201);
    const invalidOffer = (await invalidOfferResponse.json()).data;
    expect(
      (await send(`/offers/${invalidOffer.id}/publish`, 'POST', {})).status,
    ).toBe(200);
    const invalidAcceptance = await send(
      `/offers/${invalidOffer.id}/respond`,
      'POST',
      { responseType: 'ACCEPT' },
      1,
    );
    expect(invalidAcceptance.status, state.lastError).toBe(409);
    expect((await invalidAcceptance.json()).error.code).toBe(
      'LISTING_PACKING_REQUIRED',
    );
    expect(
      (
        await client.query('select status from app.offers where id=$1', [
          invalidOffer.id,
        ])
      ).rows[0].status,
    ).toBe('OPEN');
    expect(
      (
        await client.query(
          'select count(*)::int as n from app.orders where buyer_business_id=$1',
          [biz[1]],
        )
      ).rows[0].n,
    ).toBe(before);
    await client.query("select set_config('app.actor_user_id',$1,true)", [
      users[2],
    ]);
    expect(
      (
        await client.query(
          'select * from app.consignment_packing_versions where consignment_id=$1',
          [cargo.id],
        )
      ).rowCount,
    ).toBe(0);
    await expect(
      client.query('select app.initialize_lot_packing($1)', [cargo.id]),
    ).rejects.toMatchObject({ code: '42501' });
  } finally {
    server?.close();
    await client.query('rollback');
    await client.end();
    state.client = null;
  }
}, 60000);
