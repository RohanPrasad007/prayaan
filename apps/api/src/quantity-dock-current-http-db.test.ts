import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import * as db from './db.js';
import { createApp } from './server.js';
import { assertIsolatedAdminFixture } from './isolated-admin-fixture.js';
import { withCurrentReviewedVehicleFixture } from './testing/current-reviewed-vehicle-http-fixture.js';
import { withCurrentCommerceFixture } from './testing/current-commerce-http-fixture.js';
const codes = vi.hoisted(() => new Map<string, string>());
vi.mock('./email-otp-delivery.js', () => ({
  sendEmailOtp: vi.fn(async (email: string, code: string) => {
    codes.set(email, code);
  }),
}));
let server: Server, base: string;
beforeAll(async () => {
  assertIsolatedAdminFixture();
  server = createApp().listen(0, '127.0.0.1');
  await once(server, 'listening');
  base = 'http://127.0.0.1:' + (server.address() as AddressInfo).port;
});
afterAll(async () => {
  if (server)
    await new Promise<void>((resolve) => server.close(() => resolve()));
  await Promise.all([db.pool.end(), db.authPool.end(), db.adminPool.end()]);
});
const pg = db.adminPool;
const runId = randomUUID();
type Api = (
  method: 'GET' | 'POST',
  path: string,
  options: { cookie: string; body?: object; key?: string },
) => Promise<{ status: number; body: any; raw: string }>;
function dataOf(r: { status: number; body: any; raw: string }, label: string) {
  expect(r.status, label + ': ' + r.raw).toBeGreaterThanOrEqual(200);
  expect(r.status, label + ': ' + r.raw).toBeLessThan(300);
  return r.body.data;
}
function errorOf(r: { body: any }) {
  return r.body.error?.code;
}
async function fixture(
  run: (
    state: {
      vendorBusinessId: string;
      buyerBusinessId: string;
      fleetBusinessId: string;
      driverId: string;
      vehicleId: string;
      lotId: string;
      vendorCookie: string;
      buyerCookie: string;
      fleetCookie: string;
      driverCookie: string;
    },
    api: Api,
  ) => Promise<void>,
) {
  const options = { base, codeForEmail: (email: string) => codes.get(email) };
  await withCurrentReviewedVehicleFixture(options, async (f) => {
    await withCurrentCommerceFixture(options, async (c) => {
      const state = {
        vendorBusinessId: c.businesses[0]!,
        buyerBusinessId: c.businesses[1]!,
        fleetBusinessId: f.business,
        driverId: f.driver,
        vehicleId: f.vehicle,
        lotId: c.lot,
        vendorCookie: c.users[0]!.cookie,
        buyerCookie: c.users[1]!.cookie,
        fleetCookie: f.fleet.cookie,
        driverCookie: f.identity.cookie,
      };
      const api: Api = async (method, path, opts) => {
        const actor = c.users.findIndex((u) => u.cookie === opts.cookie);
        const r =
          actor >= 0
            ? await c.api(
                method,
                path.slice('/api/v1'.length),
                opts.body,
                actor,
                opts.key,
              )
            : await f.request(
                path,
                opts.body,
                opts.cookie === f.fleet.cookie ? f.fleet : f.identity,
                method,
                opts.key,
              );
        return { ...r, raw: JSON.stringify(r.body) };
      };
      // Saved downstream measured cargo and READY assets isolate custody/quantity.
      // Current identities/manual approval are HTTP; dispatch/camera/upload are not.
      try {
        await run(state, api);
      } finally {
        await db.adminTransaction(async (q) => {
          const trips = (
            await q.query(
              'select id from app.trips where owner_business_id=$1',
              [f.business],
            )
          ).rows.map((r) => r.id);
          const loads = (
            await q.query(
              'select id from app.load_events where trip_id=any($1::uuid[])',
              [trips],
            )
          ).rows.map((r) => r.id);
          await q.query(
            'delete from app.outbox_events where aggregate_id=any($1::uuid[])',
            [[...trips, ...loads]],
          );
          await q.query(
            'delete from app.load_weight_assessments where load_event_id=any($1::uuid[])',
            [loads],
          );
          await q.query(
            'delete from app.load_event_items where load_event_id=any($1::uuid[])',
            [loads],
          );
          await q.query(
            'delete from app.load_events where trip_id=any($1::uuid[])',
            [trips],
          );
          await q.query(
            'delete from app.pickup_handoff_codes where trip_id=any($1::uuid[])',
            [trips],
          );
          await q.query(
            'delete from app.evidence_records where trip_id=any($1::uuid[])',
            [trips],
          );
          await q.query(
            'delete from app.media_assets where trip_id=any($1::uuid[])',
            [trips],
          );
          await q.query(
            'delete from app.driver_assignments where trip_id=any($1::uuid[])',
            [trips],
          );
          await q.query(
            'delete from app.trip_events where trip_id=any($1::uuid[])',
            [trips],
          );
          await q.query(
            'delete from app.trip_consignments where trip_id=any($1::uuid[])',
            [trips],
          );
          await q.query('delete from app.trips where id=any($1::uuid[])', [
            trips,
          ]);
        });
      }
    });
  });
}
it('item-level loading variance is recorded and visible to the fleet and order party', async () => {
  await fixture(async (state, api) => {
    const lot = await pg.query(
      `insert into app.product_lots (public_ref,seller_business_id,title,unit_code,asking_price_minor,available_qty,minimum_order_qty,status,origin_location)
     values ($1,$3,'Item variance A','KG',10000,100,1,'PUBLISHED','{"city":"jaipur"}'),
            ($2,$3,'Item variance B','KG',10000,100,1,'PUBLISHED','{"city":"jaipur"}') returning id`,
      [`LOT-ITEM-A-${runId}`, `LOT-ITEM-B-${runId}`, state.vendorBusinessId],
    );
    const order = await pg.query(
      `insert into app.orders (public_ref,buyer_business_id,goods_subtotal_minor,total_minor,advance_due_minor,status)
     values ($1,$2,60000,60000,12000,'CONFIRMED') returning id`,
      [`ORD-ITEM-${runId}`, state.buyerBusinessId],
    );
    const lines = await pg.query(
      `insert into app.order_items
       (order_id,seller_business_id,lot_id,title_snapshot,unit_code,quantity,unit_price_minor,line_total_minor)
     values ($1,$2,$3,'Item variance A','KG',2,10000,20000),
            ($1,$2,$4,'Item variance B','KG',4,10000,40000) returning id,quantity`,
      [
        order.rows[0].id,
        state.vendorBusinessId,
        lot.rows[0].id,
        lot.rows[1].id,
      ],
    );
    const consignment = await pg.query(
      `insert into app.consignments
       (public_ref,order_id,seller_business_id,status,is_cargo_ready,weight_kg,volume_m3,package_equivalent,package_count)
     values ($1,$2,$3,'ASSIGNED',true,1000,5,5,6) returning id`,
      [`CON-ITEM-${runId}`, order.rows[0].id, state.vendorBusinessId],
    );
    const trip = await pg.query(
      `insert into app.trips (public_ref,owner_business_id,planned_start_at,planned_end_at,status)
     values ($1,$2,now()-interval '1 hour',now()+interval '1 hour','ACKNOWLEDGED') returning id`,
      [`TRP-ITEM-${runId}`, state.fleetBusinessId],
    );
    const tripId = trip.rows[0].id as string;
    await pg.query(
      'insert into app.trip_consignments (trip_id,consignment_id) values ($1,$2)',
      [tripId, consignment.rows[0].id],
    );
    const fleetUser = await pg.query(
      "select auth_user_id from app.business_memberships where business_id=$1 and role='OWNER' limit 1",
      [state.fleetBusinessId],
    );
    await pg.query(
      `insert into app.driver_assignments
       (trip_id,driver_id,vehicle_id,status,acknowledgement_due_at,acknowledged_at,assigned_by)
     values ($1,$2,$3,'ACKNOWLEDGED',now()+interval '1 hour',now()-interval '10 minutes',$4)`,
      [tripId, state.driverId, state.vehicleId, fleetUser.rows[0].auth_user_id],
    );
    await pg.query(
      `insert into app.freight_estimates
       (consignment_id,amount_minor,source,carrier_business_id,quote_terms,expires_at,accepted_at)
     values ($1,50000,'CARRIER_QUOTE',$2,'Test item quote',now()+interval '1 day',now())`,
      [consignment.rows[0].id, state.fleetBusinessId],
    );
    const pickup = dataOf(
      await api(
        'POST',
        `/api/v1/consignments/${consignment.rows[0].id}/pickup-code`,
        {
          cookie: state.vendorCookie,
        },
      ),
      'item pickup code',
    );
    dataOf(
      await api(
        'POST',
        `/api/v1/driver/trips/${tripId}/consignments/${consignment.rows[0].id}/verify-pickup-otp`,
        {
          cookie: state.driverCookie,
          body: { otp: pickup.code },
        },
      ),
      'item pickup verification',
    );
    await pg.query("update app.trips set status='IN_PROGRESS' where id=$1", [
      tripId,
    ]);
    await pg.query(
      "update app.consignments set status='IN_TRANSIT' where id=$1",
      [consignment.rows[0].id],
    );
    await pg.query("update app.orders set status='IN_TRANSIT' where id=$1", [
      order.rows[0].id,
    ]);
    const asset = await pg.query(
      `insert into app.media_assets (trip_id,driver_id,storage_path,mime_type,max_bytes,status,verified_at)
     values ($1,$2,$3,'image/jpeg',1024,'READY',now()) returning id`,
      [tripId, state.driverId, `test/item-variance-${runId}.jpg`],
    );
    const evidence = await pg.query(
      `insert into app.evidence_records (trip_id,driver_id,kind,storage_path,media_asset_id)
     values ($1,$2,'LOADING',$3,$4) returning id`,
      [
        tripId,
        state.driverId,
        `test/item-variance-${runId}.jpg`,
        asset.rows[0].id,
      ],
    );
    const recorded = dataOf(
      await api('POST', `/api/v1/driver/trips/${tripId}/load-events`, {
        cookie: state.driverCookie,
        key: `item-load-${runId}`,
        body: {
          consignmentId: consignment.rows[0].id,
          kind: 'LOAD',
          actualWeightKg: 1000,
          actualPackageCount: 6,
          evidenceId: evidence.rows[0].id,
          items: lines.rows.map((line, index) => ({
            orderItemId: line.id,
            actualQuantity: index === 0 ? Number(line.quantity) : 0,
          })),
        },
      }),
      'item-level loading',
    );
    expect(recorded.status).toBe('REVIEW_REQUIRED');
    const fleet = dataOf(
      await api('GET', `/api/v1/trips/${tripId}/load-events`, {
        cookie: state.fleetCookie,
      }),
      'fleet load events',
    ) as unknown as Record<string, unknown>[];
    expect((fleet[0]?.items as unknown[]).length).toBe(2);
    const party = dataOf(
      await api(
        'GET',
        `/api/v1/consignments/${consignment.rows[0].id}/load-events`,
        {
          cookie: state.vendorCookie,
        },
      ),
      'order party load events',
    ) as unknown as Record<string, unknown>[];
    expect((party[0]?.items as unknown[]).length).toBe(2);
    const buyerView = dataOf(
      await api(
        'GET',
        `/api/v1/consignments/${consignment.rows[0].id}/load-events`,
        { cookie: state.buyerCookie },
      ),
      'independent Buyer load events',
    ) as Record<string, unknown>[];
    expect(buyerView[0]?.id).toBe(recorded.id);
    expect(buyerView[0]?.items).toEqual(party[0]?.items);
    const savedItems = await pg.query(
      'select order_item_id,planned_quantity,actual_quantity from app.load_event_items where load_event_id=$1',
      [recorded.id],
    );
    expect(savedItems.rows).toHaveLength(2);
    for (const [index, line] of lines.rows.entries()) {
      const item = savedItems.rows.find((row) => row.order_item_id === line.id);
      expect(Number(item?.planned_quantity)).toBe(Number(line.quantity));
      expect(Number(item?.actual_quantity)).toBe(
        index === 0 ? Number(line.quantity) : 0,
      );
    }
    const unloadAsset = await pg.query(
      `insert into app.media_assets (trip_id,driver_id,storage_path,mime_type,max_bytes,status,verified_at)
     values ($1,$2,$3,'image/jpeg',1024,'READY',now()) returning id`,
      [tripId, state.driverId, `test/item-unload-${runId}.jpg`],
    );
    const unloadEvidence = await pg.query(
      `insert into app.evidence_records (trip_id,driver_id,kind,storage_path,media_asset_id)
     values ($1,$2,'UNLOADING',$3,$4) returning id`,
      [
        tripId,
        state.driverId,
        `test/item-unload-${runId}.jpg`,
        unloadAsset.rows[0].id,
      ],
    );
    const unloadBody = {
      consignmentId: consignment.rows[0].id,
      kind: 'UNLOAD',
      actualWeightKg: 1000,
      actualPackageCount: 6,
      evidenceId: unloadEvidence.rows[0].id,
      items: lines.rows.map((line, index) => ({
        orderItemId: line.id,
        actualQuantity: index === 0 ? Number(line.quantity) : 0,
      })),
    };
    const unloaded = dataOf(
      await api('POST', `/api/v1/driver/trips/${tripId}/load-events`, {
        cookie: state.driverCookie,
        body: unloadBody,
      }),
      'unload actual loaded quantities without resolving the pickup report',
    );
    expect(unloaded.status).toBe('RECORDED');
    expect(
      (
        await pg.query('select status from app.load_events where id=$1', [
          recorded.id,
        ])
      ).rows[0].status,
    ).toBe('REVIEW_REQUIRED');
    const unloadLines = await pg.query(
      'select planned_quantity,actual_quantity from app.load_event_items where load_event_id=$1 order by order_item_id',
      [unloaded.id],
    );
    expect(
      unloadLines.rows.every(
        (line) =>
          Number(line.planned_quantity) === Number(line.actual_quantity),
      ),
    ).toBe(true);
  });
}, 120_000);
it('driver records dock loading before departure but cannot unload until the trip starts', async () => {
  await fixture(async (state, api) => {
    const order = await pg.query(
      `insert into app.orders (public_ref,buyer_business_id,goods_subtotal_minor,total_minor,advance_due_minor,status)
     values ($1,$2,10000,10000,2000,'CONFIRMED') returning id`,
      [`ORD-DOCK-${runId}`, state.buyerBusinessId],
    );
    await pg.query(
      `insert into app.order_items
       (order_id,seller_business_id,lot_id,title_snapshot,unit_code,quantity,unit_price_minor,line_total_minor)
     values ($1,$2,$3,'Dock loading lot','KG',1,10000,10000)`,
      [order.rows[0].id, state.vendorBusinessId, state.lotId],
    );
    const consignment = await pg.query(
      `insert into app.consignments
       (public_ref,order_id,seller_business_id,status,is_cargo_ready,weight_kg,volume_m3,package_equivalent,package_count)
     values ($1,$2,$3,'ASSIGNED',true,1000,5,5,1) returning id`,
      [`CON-DOCK-${runId}`, order.rows[0].id, state.vendorBusinessId],
    );
    const trip = await pg.query(
      `insert into app.trips (public_ref,owner_business_id,planned_start_at,planned_end_at,status)
     values ($1,$2,now(),now()+interval '1 day','ACKNOWLEDGED') returning id`,
      [`TRP-DOCK-${runId}`, state.fleetBusinessId],
    );
    const tripId = trip.rows[0].id as string;
    await pg.query(
      'insert into app.trip_consignments (trip_id,consignment_id) values ($1,$2)',
      [tripId, consignment.rows[0].id],
    );
    const fleetUser = await pg.query(
      "select auth_user_id from app.business_memberships where business_id=$1 and role='OWNER' limit 1",
      [state.fleetBusinessId],
    );
    await pg.query(
      `insert into app.driver_assignments
       (trip_id,driver_id,vehicle_id,status,acknowledgement_due_at,acknowledged_at,assigned_by)
     values ($1,$2,$3,'ACKNOWLEDGED',now()+interval '1 hour',now(),$4)`,
      [tripId, state.driverId, state.vehicleId, fleetUser.rows[0].auth_user_id],
    );
    await pg.query(
      `insert into app.freight_estimates
       (consignment_id,amount_minor,source,carrier_business_id,quote_terms,expires_at,accepted_at)
     values ($1,50000,'CARRIER_QUOTE',$2,'Test dock quote',now()+interval '1 day',now())`,
      [consignment.rows[0].id, state.fleetBusinessId],
    );
    const pickup = dataOf(
      await api(
        'POST',
        `/api/v1/consignments/${consignment.rows[0].id}/pickup-code`,
        {
          cookie: state.vendorCookie,
        },
      ),
      'dock pickup code',
    );
    dataOf(
      await api(
        'POST',
        `/api/v1/driver/trips/${tripId}/consignments/${consignment.rows[0].id}/verify-pickup-otp`,
        {
          cookie: state.driverCookie,
          body: { otp: pickup.code },
        },
      ),
      'dock pickup verification',
    );
    const intent = await api(
      'POST',
      `/api/v1/driver/trips/${tripId}/media-upload-intents`,
      {
        cookie: state.driverCookie,
        body: { mimeType: 'image/jpeg', sizeBytes: 1024 },
      },
    );
    expect(intent.status, intent.raw).toBe(201);
    const asset = await pg.query(
      `insert into app.media_assets (trip_id,driver_id,storage_path,mime_type,max_bytes,status,verified_at)
     values ($1,$2,$3,'image/jpeg',1024,'READY',now()) returning id`,
      [tripId, state.driverId, `test/dock-loading-${runId}.jpg`],
    );
    const loading = dataOf(
      await api('POST', `/api/v1/driver/trips/${tripId}/evidence`, {
        cookie: state.driverCookie,
        body: { kind: 'LOADING', mediaAssetId: asset.rows[0].id },
      }),
      'predeparture loading evidence',
    );
    expect(
      errorOf(
        await api('POST', `/api/v1/driver/trips/${tripId}/evidence`, {
          cookie: state.driverCookie,
          body: { kind: 'UNLOADING', mediaAssetId: asset.rows[0].id },
        }),
      ),
    ).toBe('TRIP_ACCESS_DENIED');
    const loadBody = {
      consignmentId: consignment.rows[0].id,
      kind: 'LOAD',
      actualWeightKg: 1000,
      actualPackageCount: 1,
      evidenceId: loading.id,
    };
    const loaded = dataOf(
      await api('POST', `/api/v1/driver/trips/${tripId}/load-events`, {
        cookie: state.driverCookie,
        body: loadBody,
      }),
      'predeparture load event',
    );
    expect(loaded.status).toBe('RECORDED');
    expect(
      (await pg.query('select status from app.trips where id=$1', [tripId]))
        .rows[0].status,
    ).toBe('ACKNOWLEDGED');
    expect(
      errorOf(
        await api('POST', `/api/v1/driver/trips/${tripId}/load-events`, {
          cookie: state.driverCookie,
          body: { ...loadBody, kind: 'UNLOAD' },
        }),
      ),
    ).toBe('TRIP_ACCESS_DENIED');
    expect(
      (
        await pg.query('select kind from app.load_events where trip_id=$1', [
          tripId,
        ])
      ).rows.map((row) => row.kind),
    ).toEqual(['LOAD']);
    await pg.query("update app.trips set status='IN_PROGRESS' where id=$1", [
      tripId,
    ]);
    await pg.query(
      "update app.consignments set status='IN_TRANSIT' where id=$1",
      [consignment.rows[0].id],
    );
    const unloadAsset = await pg.query(
      `insert into app.media_assets (trip_id,driver_id,storage_path,mime_type,max_bytes,status,verified_at)
     values ($1,$2,$3,'image/jpeg',1024,'READY',now()) returning id`,
      [tripId, state.driverId, `test/dock-unloading-${runId}.jpg`],
    );
    const unloading = dataOf(
      await api('POST', `/api/v1/driver/trips/${tripId}/evidence`, {
        cookie: state.driverCookie,
        body: { kind: 'UNLOADING', mediaAssetId: unloadAsset.rows[0].id },
      }),
      'in-progress unloading evidence',
    );
    const unloaded = dataOf(
      await api('POST', `/api/v1/driver/trips/${tripId}/load-events`, {
        cookie: state.driverCookie,
        body: { ...loadBody, kind: 'UNLOAD', evidenceId: unloading.id },
      }),
      'in-progress unload event',
    );
    expect(unloaded.status).toBe('RECORDED');
  });
}, 120_000);
