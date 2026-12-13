import { assertIsolatedAdminFixture } from './isolated-admin-fixture.js';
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
    await state.client!.query('savepoint unload_http');
    try {
      const result = await run(state.client!);
      await state.client!.query('release savepoint unload_http');
      return result;
    } catch (e) {
      state.lastError = e instanceof Error ? e.message : String(e);
      await state.client!.query('rollback to savepoint unload_http');
      await state.client!.query('release savepoint unload_http');
      throw e;
    }
  },
}));
import execution from './routes/execution.js';
import { errorHandler } from './http.js';
it('receives the actual short-loaded cargo without resolving pickup variance, while transit loss still blocks receiver OTP under RLS', async () => {
  assertIsolatedAdminFixture();
  const client = new pg.Client({
    connectionString: config.DATABASE_URL,
    connectionTimeoutMillis: 10000,
    query_timeout: 15000,
  });
  state.client = client;
  await client.connect();
  const users = Array.from({ length: 6 }, () => randomUUID()),
    businesses = Array.from({ length: 3 }, () => randomUUID()),
    sessions = [randomUUID(), randomUUID()];
  const cases: Array<{
    trip: string;
    cargo: string;
    item: string;
    load: string;
    unloading: string;
    proof: string;
  }> = [];
  let server: ReturnType<ReturnType<typeof express>['listen']> | undefined;
  try {
    await client.query('begin');
    await client.query("set local lock_timeout='5s'");
    await client.query("set local statement_timeout='15s'");
    if (process.env.VT_TEST_INSTALLED_MIGRATIONS === '1') {
      const installed = await client.query(
        "select 1 from prayaan_meta.schema_migrations where version='20261211017000' and source='APPLIED'",
      );
      expect(
        installed.rowCount,
        'Run the reviewed shared migration rollout before installed-schema acceptance',
      ).toBe(1);
    } else
      await client.query(
        readFileSync(
          new URL(
            '../../../infra/database/migrations/20261211017000_delivery_receipt_actual_loaded_baseline.sql',
            import.meta.url,
          ),
          'utf8',
        ),
      );
    await client.query('grant prayaan_api to current_user');
    for (const user of users)
      await client.query(
        `insert into better_auth."user"(id,name,email)values($1,'Controlled unload fixture',$2)`,
        [user, `${user}@example.test`],
      );
    for (let i = 0; i < 3; i++) {
      await client.query(
        "insert into app.businesses(id,public_ref,name,kind,created_by)values($1,$2,'Controlled unload fixture',$3,$4)",
        [
          businesses[i],
          `UNLOAD-${businesses[i]}`,
          i === 0 ? 'FLEET_OWNER' : 'VENDOR',
          users[i],
        ],
      );
      await client.query(
        "insert into app.business_memberships(business_id,auth_user_id,role)values($1,$2,'OWNER')",
        [businesses[i], users[i]],
      );
      await client.query(
        'insert into app.business_capabilities(business_id,capability)values($1,$2)',
        [businesses[i], ['FLEET_OPERATOR', 'SELLER', 'BUYER'][i]],
      );
    }
    for (let i = 0; i < 2; i++) {
      const trip = randomUUID(),
        cargo = randomUUID(),
        order = randomUUID(),
        lot = randomUUID(),
        item = randomUUID(),
        driver = randomUUID(),
        vehicle = randomUUID(),
        load = randomUUID();
      await client.query(
        "insert into app.vehicles(id,public_ref,owner_business_id,registration_number,body_type,payload_kg,volume_m3,package_capacity,verification_status)values($1,$2,$3,$4,'OPEN',1000,6,100,'VERIFIED')",
        [
          vehicle,
          `UNLOAD-V-${vehicle}`,
          businesses[0],
          `QA${vehicle.replaceAll('-', '').slice(0, 10).toUpperCase()}`,
        ],
      );
      await client.query(
        "insert into app.drivers(id,public_ref,owner_business_id,auth_user_id,full_name,phone_e164,status,kyc_status,duty_status)values($1,$2,$3,$4,'Controlled unload driver',$5,'ACTIVE','APPROVED','on_trip')",
        [
          driver,
          `UNLOAD-D-${driver}`,
          businesses[0],
          users[i + 3],
          `+919${String(Math.floor(Math.random() * 1e9)).padStart(9, '0')}`,
        ],
      );
      await client.query(
        'insert into app.driver_sessions(driver_id,auth_session_id)values($1,$2)',
        [driver, sessions[i]],
      );
      await client.query(
        "insert into app.orders(id,public_ref,buyer_business_id,status,goods_subtotal_minor,total_minor,advance_due_minor)values($1,$2,$3,'IN_TRANSIT',20000,20000,4000)",
        [order, `UNLOAD-O-${order}`, businesses[2]],
      );
      await client.query(
        "insert into app.product_lots(id,public_ref,seller_business_id,title,unit_code,asking_price_minor,available_qty,minimum_order_qty)values($1,$2,$3,'Controlled unload cargo','KG',1000,20,1)",
        [lot, `UNLOAD-L-${lot}`, businesses[1]],
      );
      await client.query(
        "insert into app.order_items(id,order_id,seller_business_id,lot_id,title_snapshot,unit_code,quantity,unit_price_minor,line_total_minor)values($1,$2,$3,$4,'Controlled unload cargo','KG',20,1000,20000)",
        [item, order, businesses[1], lot],
      );
      await client.query(
        'insert into app.consignments(id,public_ref,order_id,seller_business_id,status,is_cargo_ready,weight_kg,volume_m3,package_count,origin,destination)values($1,$2,$3,$4,\'IN_TRANSIT\',true,20,1,4,\'{"city":"Fixture origin"}\',\'{"city":"Fixture receiver"}\')',
        [cargo, `UNLOAD-C-${cargo}`, order, businesses[1]],
      );
      await client.query(
        "insert into app.trips(id,public_ref,owner_business_id,planned_vehicle_id,status,planned_start_at,planned_end_at)values($1,$2,$3,$4,'IN_PROGRESS',now()-interval '1 hour',now()+interval '1 hour')",
        [trip, `UNLOAD-T-${trip}`, businesses[0], vehicle],
      );
      await client.query(
        'insert into app.trip_consignments(trip_id,consignment_id)values($1,$2)',
        [trip, cargo],
      );
      await client.query(
        "insert into app.driver_assignments(trip_id,driver_id,vehicle_id,status,acknowledgement_due_at,assigned_by)values($1,$2,$3,'ACKNOWLEDGED',now()+interval '1 hour',$4)",
        [trip, driver, vehicle, users[0]],
      );
      const photo = async (kind: string) => {
        const media = randomUUID(),
          evidence = randomUUID(),
          path = `test/rollback-unload-${evidence}.jpg`;
        await client.query(
          "insert into app.media_assets(id,trip_id,driver_id,storage_path,mime_type,max_bytes,status,verified_at)values($1,$2,$3,$4,'image/jpeg',1024,'READY',now())",
          [media, trip, driver, path],
        );
        await client.query(
          'insert into app.evidence_records(id,trip_id,driver_id,kind,storage_path,media_asset_id)values($1,$2,$3,$4,$5,$6)',
          [evidence, trip, driver, kind, path, media],
        );
        return evidence;
      };
      const loading = await photo('LOADING'),
        unloading = await photo('UNLOADING'),
        proof = await photo('DELIVERY');
      await client.query(
        "insert into app.load_events(id,trip_id,consignment_id,driver_id,kind,planned_weight_kg,actual_weight_kg,planned_package_count,actual_package_count,status,evidence_id,variance_note)values($1,$2,$3,$4,'LOAD',20,10,4,2,'REVIEW_REQUIRED',$5,'Controlled pickup shortage: twenty ordered, ten loaded')",
        [load, trip, cargo, driver, loading],
      );
      await client.query(
        'insert into app.load_event_items(load_event_id,order_item_id,planned_quantity,actual_quantity)values($1,$2,20,10)',
        [load, item],
      );
      await client.query(
        "insert into app.load_weight_assessments(load_event_id,baseline_kind,baseline_weight_kg,measured_weight_kg,delta_weight_kg,delta_percent,classification,measurement_source)values($1,'ORDERED',20,10,-10,'-50','UNCONFIGURED','DRIVER_REPORTED')",
        [load],
      );
      cases.push({ trip, cargo, item, load, unloading, proof });
    }
    await client.query('set local role prayaan_api');
    const app = express();
    app.use(express.json());
    app.use((req, _res, next) => {
      const actor = Number(req.header('x-fixture-actor') ?? 3);
      Object.assign(req, {
        actor: {
          userId: users[actor],
          sessionId: sessions[actor - 3] ?? randomUUID(),
          sessionCreatedAt: new Date(),
        },
      });
      void client
        .query("select set_config('app.actor_user_id',$1,true)", [users[actor]])
        .then(() => next(), next);
    });
    app.use(execution, errorHandler);
    server = app.listen(0);
    await once(server, 'listening');
    const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    const send = (
      path: string,
      body: unknown,
      actor: number,
      method = 'POST',
    ) =>
      fetch(base + path, {
        method,
        headers: {
          'content-type': 'application/json',
          'x-fixture-actor': String(actor),
          'idempotency-key': randomUUID(),
        },
        ...(method === 'GET' ? {} : { body: JSON.stringify(body) }),
        signal: AbortSignal.timeout(20000),
      });
    for (let i = 0; i < 2; i++) {
      const c = cases[i]!,
        actor = i + 3;
      const missing = await send(
        `/driver/trips/${c.trip}/deliver`,
        { evidenceId: c.proof },
        actor,
      );
      expect(missing.status, state.lastError).toBe(409);
      expect((await missing.json()).error.code).toBe(
        'UNLOADING_REVIEW_REQUIRED',
      );
      expect(
        (
          await send(
            `/driver/trips/${c.trip}/load-events`,
            {
              consignmentId: c.cargo,
              kind: 'UNLOAD',
              actualWeightKg: 10,
              actualPackageCount: 2,
              evidenceId: c.unloading,
              items: [{ orderItemId: c.item, actualQuantity: 10 }],
            },
            i === 0 ? 4 : 3,
          )
        ).status,
      ).toBe(403);
      const actual = i === 0 ? 10 : 8;
      const unloaded = await send(
        `/driver/trips/${c.trip}/load-events`,
        {
          consignmentId: c.cargo,
          kind: 'UNLOAD',
          actualWeightKg: actual,
          actualPackageCount: 2,
          evidenceId: c.unloading,
          items: [{ orderItemId: c.item, actualQuantity: actual }],
          varianceNote:
            i === 0
              ? undefined
              : 'Controlled transit shortage: ten loaded, eight unloaded',
        },
        actor,
      );
      const body = await unloaded.json();
      expect(unloaded.status, JSON.stringify(body) + state.lastError).toBe(201);
      expect(body.data.status).toBe(i === 0 ? 'RECORDED' : 'REVIEW_REQUIRED');
      expect(body.data).toMatchObject({
        planned_weight_kg: '10.000',
        planned_package_count: 2,
      });
      for (const party of [0, 1, 2]) {
        const path =
          party === 0
            ? `/trips/${c.trip}/load-events`
            : `/consignments/${c.cargo}/load-events`;
        const viewed = await send(path, {}, party, 'GET');
        const data = await viewed.json();
        expect(viewed.status, JSON.stringify(data) + state.lastError).toBe(200);
        expect(
          data.data.find((e: { id: string }) => e.id === c.load),
        ).toMatchObject({
          status: 'REVIEW_REQUIRED',
          variance_note:
            'Controlled pickup shortage: twenty ordered, ten loaded',
          weight_assessment: { classification: 'UNCONFIGURED' },
        });
      }
      const prepared = await send(
        `/driver/trips/${c.trip}/deliver`,
        { evidenceId: c.proof },
        actor,
      );
      expect(prepared.status, state.lastError).toBe(i === 0 ? 200 : 409);
      if (i === 1) {
        expect((await prepared.json()).error.code).toBe(
          'UNLOADING_REVIEW_REQUIRED',
        );
        continue;
      }
      // With valid prepared proof present, an unresolved UNLOAD still prevents
      // receipt independently of the retained pickup review.
      await client.query('savepoint unload_review_gate');
      await client.query('reset role');
      await client.query(
        "update app.load_events set status='REVIEW_REQUIRED' where id=$1",
        [body.data.id],
      );
      await client.query('set local role prayaan_api');
      const blockedReceipt = await send(
        `/trips/${c.trip}/delivery-code`,
        {},
        2,
      );
      expect(blockedReceipt.status, state.lastError).toBe(409);
      expect((await blockedReceipt.json()).error.code).toBe(
        'DELIVERY_EVIDENCE_NOT_READY',
      );
      await client.query('rollback to savepoint unload_review_gate');
      await client.query('release savepoint unload_review_gate');
      const outsider = await send(`/trips/${c.trip}/delivery-code`, {}, 5);
      expect([403, 404, 409]).toContain(outsider.status);
      const issued = await send(`/trips/${c.trip}/delivery-code`, {}, 2);
      const code = await issued.json();
      expect(issued.status, state.lastError).toBe(201);
      expect(code.data.code).toMatch(/^\d{6}$/);
      const verified = await send(
        `/driver/trips/${c.trip}/verify-delivery-otp`,
        { otp: code.data.code, evidenceId: c.proof },
        actor,
      );
      const result = await verified.json();
      expect(verified.status, JSON.stringify(result) + state.lastError).toBe(
        200,
      );
      expect(result.data).toMatchObject({
        codeVerified: true,
        buyerSignoffRequired: false,
        status: 'DELIVERED',
      });
      expect(
        (
          await client.query(
            'select status,variance_note from app.load_events where id=$1',
            [c.load],
          )
        ).rows[0],
      ).toMatchObject({
        status: 'REVIEW_REQUIRED',
        variance_note: 'Controlled pickup shortage: twenty ordered, ten loaded',
      });
    }
  } finally {
    server?.close();
    await client.query('rollback');
    await client.end();
    state.client = null;
  }
}, 60000);
