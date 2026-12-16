import activePooling from './routes/active-pooling.js';
import { fleetTripProgressReadSchema } from './fleet-trip-progress.js';
/** Synthetic rollback-only journey; never connects to a hosted database. */
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import express from 'express';
import pg from 'pg';
import { expect, it, vi } from 'vitest';
import { config } from './config.js';
import { assertIsolatedAdminFixture } from './isolated-admin-fixture.js';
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
  transaction: async (run: (c: pg.Client) => Promise<unknown>) => {
    const c = state.client!;
    await c.query('savepoint split_http');
    await c.query('set constraints all deferred');
    try {
      const r = await run(c);
      await c.query('set constraints all immediate');
      await c.query('set constraints all deferred');
      await c.query('release savepoint split_http');
      return r;
    } catch (e) {
      state.lastError = String(e);
      await c.query('rollback to savepoint split_http');
      await c.query('release savepoint split_http');
      throw e;
    }
  },
}));
vi.mock('./auth.js', () => ({ authForApp: vi.fn() }));
const roads = vi.hoisted(() => ({
  calls: [] as {
    from: { latitude: number; longitude: number };
    to: { latitude: number; longitude: number };
  }[],
  failAt: 0,
}));
vi.mock('./road-routing.js', async (original) => ({
  ...(await original<typeof import('./road-routing.js')>()),
  roadRoute: async (
    from: { latitude: number; longitude: number },
    to: { latitude: number; longitude: number },
  ) => {
    roads.calls.push({ from, to });
    if (roads.failAt === roads.calls.length) return null;
    return {
      distanceM: 2000,
      durationSeconds: 300,
      provider: 'GEOAPIFY',
      profile: 'drive',
      observedAt: new Date().toISOString(),
      truckSafe: false,
      geometry: {
        type: 'LineString',
        coordinates: [
          [from.longitude, from.latitude],
          [to.longitude, to.latitude],
        ],
      },
    };
  },
}));
import freight from './routes/freight.js';
import { estimatedDurationSeconds } from './platform-tariff.js';
import split from './routes/split-delivery.js';
import stops from './routes/pool-stop-execution.js';
import execution from './routes/execution.js';
import { errorHandler } from './http.js';
import { createDeliveryProofDocument } from './delivery-proof-document.js';
import { renderDeliveryProofPdf } from './delivery-proof-pdf.js';
import type { PoolClient } from 'pg';
import {
  splitExecutionReadSchema,
  splitPlanReadSchema,
} from './routes/split-delivery-schema.js';
it.each([
  [100, 60, 10, 2],
  [90, 50, 9, 2],
  [100, 50, 9, 2],
  [100, 25, 10, 4],
])(
  'keeps split receipts independent (loaded %i, final %i, delivered packages %i)',
  async (loadedWeight, finalWeight, deliveredPackages, dropCount) => {
    const plannedWeights = dropCount === 4 ? [25, 25, 25, 25] : [40, 60],
      plannedPackages = dropCount === 4 ? [2, 3, 2, 3] : [4, 6];
    const actualWeights = dropCount === 4 ? plannedWeights : [40, finalWeight],
      actualPackages =
        dropCount === 4 ? plannedPackages : [4, deliveredPackages - 4];
    const unloadedTotal = actualWeights.reduce((n, v) => n + v, 0);
    // Use the same owner + runtime loopback/test-name boundary as the named
    // integration project, rather than an operator-specific database prefix.
    assertIsolatedAdminFixture();
    const c = new pg.Client({ connectionString: config.DATABASE_URL });
    state.client = c;
    await c.connect();
    const q = (sql: string, args?: unknown[]) => c.query(sql, args),
      ids = Array.from({ length: 17 }, () => randomUUID());
    const [
      uFleet,
      uSeller,
      uBuyer,
      uDriver,
      uOther,
      fleet,
      seller,
      buyer,
      order,
      lot,
      item,
      cargo,
      trip,
      vehicle,
      driver,
      session,
      plan,
    ] = ids as string[];
    const users = [uFleet!, uSeller!, uBuyer!, uDriver!, uOther!],
      gates = Array.from({ length: dropCount }, () => randomUUID()),
      dropIds = Array.from({ length: dropCount }, () => String(randomUUID())),
      stopIds = Array.from({ length: dropCount + 1 }, () => randomUUID());
    const origin = {
      city: 'Mumbai',
      address: 'Controlled pickup',
      latitude: 19.076,
      longitude: 72.8777,
    };
    const drops = gates.map((id, i) => ({
      ...origin,
      address: `Controlled drop ${i + 1}`,
      latitude: 19.04 + i * 0.01,
      longitude: 73.01,
      sourceLocationId: id,
      sourceLocationVersion: 1,
      confirmationStatus: 'USER_CONFIRMED',
    }));
    let server: ReturnType<ReturnType<typeof express>['listen']> | undefined;
    const previousNodeEnv = config.NODE_ENV;
    config.NODE_ENV = 'production';
    try {
      await q('begin');
      await q('grant prayaan_api to current_user');
      for (const u of users)
        await q(
          `insert into better_auth."user"(id,name,email)values($1,'Controlled split fixture',$2)`,
          [u, `${u}@example.test`],
        );
      for (const [i, b] of [fleet, seller, buyer].entries()) {
        await q(
          `insert into app.businesses(id,public_ref,name,kind,created_by)values($1,$2,'Controlled split fixture',$3,$4)`,
          [b, `SPLIT-${b}`, i ? 'VENDOR' : 'FLEET_OWNER', users[i]],
        );
        await q(
          "insert into app.business_memberships(business_id,auth_user_id,role)values($1,$2,'OWNER')",
          [b, users[i]],
        );
        await q(
          'insert into app.business_capabilities(business_id,capability)values($1,$2)',
          [b, ['FLEET_OPERATOR', 'SELLER', 'BUYER'][i]],
        );
      }
      for (const [i, id] of gates.entries()) {
        await q(
          "insert into app.business_locations(id,business_id,kind,created_by)values($1,$2,'DELIVERY_GATE',$3)",
          [id, buyer, uBuyer],
        );
        await q(
          `insert into app.business_location_versions(location_id,version,label,city,address_line,latitude,longitude,source,precision,confirmation_status,created_by,confirmed_by,confirmed_at)
 values($1,1,$2,'Mumbai',$2,$3,73.01,'MANUAL_PIN','GATE','USER_CONFIRMED',$4,$4,now())`,
          [id, `Controlled drop ${i + 1}`, 19.04 + i * 0.01, uBuyer],
        );
      }
      await q(
        "insert into app.orders(id,public_ref,buyer_business_id,status,goods_subtotal_minor,total_minor,advance_due_minor)values($1,$2,$3,'PLACED',10000,10000,2000)",
        [order, `SPLIT-${order}`, buyer],
      );
      await q(
        "insert into app.product_lots(id,public_ref,seller_business_id,title,unit_code,asking_price_minor,available_qty,minimum_order_qty)values($1,$2,$3,'Controlled split rice','KG',100,100,1)",
        [lot, `SPLIT-${lot}`, seller],
      );
      await q(
        "insert into app.order_items(id,order_id,seller_business_id,lot_id,title_snapshot,unit_code,quantity,unit_price_minor,line_total_minor)values($1,$2,$3,$4,'Controlled split rice','KG',100,100,10000)",
        [item, order, seller, lot],
      );
      await q(
        "insert into app.consignments(id,public_ref,order_id,seller_business_id,status,origin,destination,weight_kg,volume_m3,package_count,package_equivalent,is_cargo_ready)values($1,$2,$3,$4,'READY',$5,$6,100,1,10,10,true)",
        [
          cargo,
          `SPLIT-${cargo}`,
          order,
          seller,
          JSON.stringify(origin),
          JSON.stringify(drops[1]),
        ],
      );
      await q(
        "insert into app.consignment_packing_versions(consignment_id,version,lines,package_count,gross_weight_kg_upper_bound,volume_m3,non_stackable_floor_m2,has_partial_pack,declared_by)values($1,1,'[{}]',10,100,1,0,false,$2)",
        [cargo, uSeller],
      );
      await q('update app.consignments set packing_version=1 where id=$1', [
        cargo,
      ]);
      const app = express();
      app.use(express.json());
      app.use((req, _res, next) => {
        const i = Number(req.header('x-test-actor') ?? 3);
        Object.assign(req, {
          actor: {
            userId: users[i],
            sessionId: i === 3 ? session : randomUUID(),
            sessionCreatedAt: new Date(),
          },
        });
        void q("select set_config('app.actor_user_id',$1,true)", [
          users[i],
        ]).then(() => next(), next);
      });
      app.use(activePooling, split, stops, execution, freight, errorHandler);
      server = app.listen(0);
      await once(server, 'listening');
      const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
      const send = async (
        path: string,
        body: unknown = {},
        actor = 3,
        method = 'POST',
        key = randomUUID(),
      ) => {
        const r = await fetch(base + path, {
          method,
          headers: {
            'content-type': 'application/json',
            'x-test-actor': String(actor),
            'Idempotency-Key': key,
          },
          ...(method === 'GET' ? {} : { body: JSON.stringify(body) }),
        });
        return { status: r.status, ...(await r.json()) };
      };
      const ok = (r: { status: number; data?: any }, status = 201) => {
        expect(r, state.lastError).toMatchObject({ status });
        return r.data;
      };
      await q('set local role prayaan_api');
      const before = ok(
        await send(`/consignments/${cargo}/split-plan`, {}, 2, 'GET'),
        200,
      );
      const input = {
        expectedOrderVersion: before.orderVersion,
        expectedConsignmentVersion: before.consignmentVersion,
        expectedPlanVersion: 0,
        approved: true,
        drops: gates.map((id, i) => ({
          location: { locationId: id, version: 1 },
          plannedWeightKg: String(plannedWeights[i]),
          plannedVolumeM3: String(plannedWeights[i]! / 100),
          plannedPackageCount: plannedPackages[i],
          items: [{ orderItemId: item, quantity: String(plannedWeights[i]) }],
        })),
      };
      expect(
        (await send(`/consignments/${cargo}/split-plan`, input, 4, 'PUT'))
          .status,
      ).toBeGreaterThanOrEqual(400);
      const approveKey = randomUUID(),
        approved = ok(
          await send(
            `/consignments/${cargo}/split-plan`,
            input,
            2,
            'PUT',
            approveKey,
          ),
        );
      expect(
        ok(
          await send(
            `/consignments/${cargo}/split-plan`,
            input,
            2,
            'PUT',
            approveKey,
          ),
        ),
      ).toEqual(approved);
      expect(
        (await send(`/consignments/${cargo}/split-plan`, input, 2, 'PUT'))
          .status,
      ).toBe(409);
      roads.calls = [];
      roads.failAt = dropCount;
      expect(
        (await send(`/orders/${order}/platform-freight`, {}, 2)).status,
      ).toBe(503);
      expect(
        (
          await q(
            'select count(*)::int as n from app.freight_estimates where consignment_id=$1',
            [cargo],
          )
        ).rows[0].n,
      ).toBe(0);
      roads.calls = [];
      roads.failAt = 0;
      const price = ok(
        await send(`/orders/${order}/platform-freight`, {}, 2),
      )[0];
      expect(price.distance_m).toBe(2000 * dropCount);
      expect(price.route_duration_seconds).toBe(300 * dropCount);
      expect(price.pricing_snapshot.estimatedSeconds).toBe(
        estimatedDurationSeconds(300 * dropCount, dropCount + 1),
      );
      expect(price.pricing_snapshot.routeSegments).toHaveLength(dropCount);
      expect(roads.calls.map((r) => r.to.latitude)).toEqual(
        approved.plan.drops.map((d: any) => d.address.latitude),
      );
      expect(
        roads.calls
          .slice(1)
          .every((r, i) => r.from.latitude === roads.calls[i]!.to.latitude),
      ).toBe(true);
      splitPlanReadSchema.parse({
        data: ok(
          await send(`/consignments/${cargo}/split-plan`, {}, 2, 'GET'),
          200,
        ),
      });
      if (loadedWeight === 100 && finalWeight === 60) {
        const current = ok(
          await send(`/consignments/${cargo}/split-plan`, {}, 2, 'GET'),
          200,
        );
        ok(
          await send(
            `/consignments/${cargo}/split-plan`,
            {
              expectedOrderVersion: current.orderVersion,
              expectedConsignmentVersion: current.consignmentVersion,
              expectedPlanVersion: current.latestPlanVersion,
              approved: true,
            },
            2,
            'DELETE',
          ),
          200,
        );
        const retired = ok(
          await send(`/consignments/${cargo}/split-plan`, {}, 2, 'GET'),
          200,
        );
        expect(retired.plan).toBeNull();
        expect(retired.latestPlanVersion).toBe(1);
        const restored = ok(
          await send(
            `/consignments/${cargo}/split-plan`,
            {
              ...input,
              expectedOrderVersion: retired.orderVersion,
              expectedConsignmentVersion: retired.consignmentVersion,
              expectedPlanVersion: retired.latestPlanVersion,
            },
            2,
            'PUT',
          ),
        );
        approved.plan = restored.plan;
        expect(approved.plan.version).toBe(2);
      }
      await q('reset role');
      await q('savepoint paid_plan_guard');
      await q("update app.orders set status='CONFIRMED' where id=$1", [order]);
      await q('set local role prayaan_api');
      const paid = ok(
        await send(`/consignments/${cargo}/split-plan`, {}, 2, 'GET'),
        200,
      );
      expect(paid.editable).toBe(false);
      expect(
        (
          await send(
            `/consignments/${cargo}/split-plan`,
            {
              ...input,
              expectedOrderVersion: paid.orderVersion,
              expectedConsignmentVersion: paid.consignmentVersion,
              expectedPlanVersion: paid.latestPlanVersion,
            },
            2,
            'PUT',
          )
        ).status,
      ).toBe(409);
      await q('rollback to savepoint paid_plan_guard');
      await q('release savepoint paid_plan_guard');
      approved.plan.drops.forEach((d: { id: string }, i: number) => {
        dropIds[i] = d.id;
      });
      await q('reset role');
      await q(
        "insert into app.vehicles(id,public_ref,owner_business_id,registration_number,body_type,payload_kg,volume_m3,package_capacity,verification_status)values($1,$2,$3,$4,'OPEN',1000,6,100,'VERIFIED')",
        [
          vehicle,
          `SPLIT-${vehicle}`,
          fleet,
          `QA${vehicle!.replaceAll('-', '').slice(0, 10).toUpperCase()}`,
        ],
      );
      await q(
        "insert into app.drivers(id,public_ref,owner_business_id,auth_user_id,full_name,phone_e164,status,kyc_status,duty_status)values($1,$2,$3,$4,'Controlled split Driver',$5,'ACTIVE','APPROVED','on_trip')",
        [
          driver,
          `SPLIT-${driver}`,
          fleet,
          uDriver,
          `+919${String(Math.floor(Math.random() * 1e9)).padStart(9, '0')}`,
        ],
      );
      await q(
        'insert into app.driver_sessions(driver_id,auth_session_id)values($1,$2)',
        [driver, session],
      );
      await q(
        "insert into app.trips(id,public_ref,owner_business_id,planned_vehicle_id,status,planned_start_at,planned_end_at)values($1,$2,$3,$4,'IN_PROGRESS',now()-interval '1 hour',now()+interval '1 hour')",
        [trip, `SPLIT-${trip}`, fleet, vehicle],
      );
      await q(
        'insert into app.trip_consignments(trip_id,consignment_id)values($1,$2)',
        [trip, cargo],
      );
      await q(
        "insert into app.driver_assignments(trip_id,driver_id,vehicle_id,status,acknowledgement_due_at,assigned_by)values($1,$2,$3,'ACKNOWLEDGED',now()+interval '1 hour',$4)",
        [trip, driver, vehicle, uFleet],
      );
      await q("update app.orders set status='IN_TRANSIT' where id=$1", [order]);
      await q("update app.consignments set status='IN_TRANSIT' where id=$1", [
        cargo,
      ]);
      for (let i = 0; i < dropCount + 1; i++)
        await q(
          'insert into app.route_stops(id,trip_id,sequence,kind,address,split_drop_id)values($1,$2,$3,$4,$5,$6)',
          [
            stopIds[i],
            trip,
            i,
            i ? 'DROP' : 'PICKUP',
            JSON.stringify(i ? drops[i - 1] : origin),
            i ? dropIds[i - 1] : null,
          ],
        );
      for (let i = 0; i < dropCount; i++) {
        const leg = randomUUID();
        await q(
          "insert into app.route_legs(id,trip_id,sequence,from_stop_id,to_stop_id,distance_m,source)values($1,$2,$3,$4,$5,2000,'ORS')",
          [leg, trip, i, stopIds[i], stopIds[i + 1]],
        );
        await q(
          'insert into app.trip_leg_consignments(leg_id,consignment_id,allocated_minor)values($1,$2,0)',
          [leg, cargo],
        );
      }
      await q(
        "insert into app.trip_events(trip_id,actor_user_id,kind,details)values($1,$2,'POOL_STOP_COMPLETED',$3)",
        [
          trip,
          uDriver,
          JSON.stringify({
            stopId: stopIds[0],
            consignmentId: cargo,
            kind: 'PICKUP',
          }),
        ],
      );
      const photo = async (kind: string) => {
        await q('reset role');
        const media = randomUUID(),
          id = randomUUID(),
          path = `split-fixture/${media}`;
        await q(
          "insert into app.media_assets(id,trip_id,driver_id,storage_path,mime_type,max_bytes,status)values($1,$2,$3,$4,'image/png',1000,'READY')",
          [media, trip, driver, path],
        );
        await q(
          'insert into app.evidence_records(id,trip_id,driver_id,kind,storage_path,media_asset_id)values($1,$2,$3,$4,$5,$6)',
          [id, trip, driver, kind, path, media],
        );
        await q('set local role prayaan_api');
        return id;
      };
      const loading = await photo('LOADING');
      await q('reset role');
      const loaded = (
        await q(
          "insert into app.load_events(trip_id,consignment_id,driver_id,kind,planned_weight_kg,actual_weight_kg,planned_package_count,actual_package_count,status,evidence_id)values($1,$2,$3,'LOAD',100,$5,10,$6,$7,$4)returning id",
          [
            trip,
            cargo,
            driver,
            loading,
            loadedWeight,
            loadedWeight === 100 ? 10 : 9,
            loadedWeight === 100 ? 'RECORDED' : 'REVIEW_REQUIRED',
          ],
        )
      ).rows[0].id;
      await q(
        'insert into app.load_event_items(load_event_id,order_item_id,planned_quantity,actual_quantity)values($1,$2,100,$3)',
        [loaded, item, loadedWeight],
      );
      await q('set constraints all immediate');
      await q('set constraints all deferred');
      await q('set local role prayaan_api');
      expect(
        (
          await send(
            `/trips/${trip}/consignments/${cargo}/split-execution`,
            {},
            4,
            'GET',
          )
        ).status,
      ).toBe(404);
      let version = 1;
      for (let i = 0; i < dropCount; i++) {
        const unloading = await photo('UNLOADING'),
          proof = await photo('DELIVERY');
        const input = {
          expectedTripVersion: version,
          weightKg: String(actualWeights[i]),
          packageCount: actualPackages[i],
          items: [{ orderItemId: item, quantity: String(actualWeights[i]) }],
          evidenceId: unloading,
        };
        if (!i) {
          expect(
            (
              await send(
                `/driver/trips/${trip}/split-drops/${dropIds[1]}/measurement`,
                input,
              )
            ).status,
          ).toBe(409);
          expect(
            (
              await send(
                `/driver/trips/${trip}/split-drops/${dropIds[i]}/measurement`,
                { ...input, weightKg: '100.001' },
              )
            ).status,
          ).toBe(409);
        }
        const mk = randomUUID(),
          measured = ok(
            await send(
              `/driver/trips/${trip}/split-drops/${dropIds[i]}/measurement`,
              input,
              3,
              'POST',
              mk,
            ),
          );
        expect(measured.status).toBe(
          actualWeights[i] !== plannedWeights[i] ||
            actualPackages[i] !== plannedPackages[i]
            ? 'REVIEW_REQUIRED'
            : 'RECORDED',
        );
        if (measured.status === 'REVIEW_REQUIRED')
          ok(
            await send(
              `/trips/${trip}/load-events/${measured.id}/resolve`,
              { note: 'Controlled explicit review of this drop shortage' },
              0,
            ),
            200,
          );
        if (i === dropCount - 1 && loadedWeight > unloadedTotal) {
          const accounting = ok(
            await send(
              `/trips/${trip}/consignments/${cargo}/split-execution`,
              {},
              0,
              'GET',
            ),
            200,
          );
          expect(accounting.remaining.weightKg).toBe('10.000');
          expect(
            (
              await send(
                `/trips/${trip}/consignments/${cargo}/split-reconciliation`,
                {
                  expectedFingerprint: '0'.repeat(32),
                  reason: 'Controlled shortage accounting',
                  accountForShortage: true,
                },
                0,
              )
            ).status,
          ).toBe(409);
          ok(
            await send(
              `/trips/${trip}/consignments/${cargo}/split-reconciliation`,
              {
                expectedFingerprint: accounting.fingerprint,
                reason:
                  'Controlled shortage accounting, not physically delivered',
                accountForShortage: true,
              },
              0,
            ),
          );
        }

        const measuredProgress = ok(
          await send(
            `/fleet/pooling/trips/${trip}/progress?businessId=${fleet}`,
            {},
            0,
            'GET',
          ),
          200,
        );
        const currentDrop = measuredProgress.stops.find(
          (s: any) => s.splitDropId === dropIds[i],
        );
        expect(currentDrop.measurement.evidenceId).toBe(unloading);
        expect(currentDrop.evidenceId).toBeNull();
        expect(currentDrop.receiptVerifiedAt).toBeNull();
        expect(
          ok(
            await send(
              `/driver/trips/${trip}/split-drops/${dropIds[i]}/measurement`,
              input,
              3,
              'POST',
              mk,
            ),
          ),
        ).toEqual(measured);
        if (!i) {
          const correction = {
            ...input,
            correction: {
              expectedRevision: 0,
              reason: 'Controlled pre-handover correction of this gate',
            },
          };
          const corrected = ok(
            await send(
              `/driver/trips/${trip}/split-drops/${dropIds[i]}/measurement`,
              correction,
            ),
          );
          expect(corrected.correction_revision).toBe(1);
          expect(corrected.evidence_id).toBe(unloading);
          expect(
            (
              await send(
                `/driver/trips/${trip}/split-drops/${dropIds[i]}/measurement`,
                correction,
              )
            ).status,
          ).toBe(409);
          expect(
            (
              await q(
                'select count(*)::int as n from app.load_event_corrections where load_event_id=$1',
                [measured.id],
              )
            ).rows[0].n,
          ).toBe(1);
        }
        ok(
          await send(
            `/driver/trips/${trip}/pool-stops/${stopIds[i + 1]}/complete`,
            { expectedTripVersion: version, evidenceId: proof },
          ),
        );
        version++;
        const challenge = ok(
          await send(
            `/trips/${trip}/split-drops/${dropIds[i]}/receipt-code`,
            {},
            2,
          ),
        );
        expect(
          (
            await send(
              `/driver/trips/${trip}/split-drops/${dropIds[i]}/verify-receipt`,
              {
                expectedTripVersion: version,
                otp: challenge.code === '000000' ? '111111' : '000000',
                evidenceId: proof,
              },
            )
          ).status,
        ).toBe(403);
        const receipt = ok(
          await send(
            `/driver/trips/${trip}/split-drops/${dropIds[i]}/verify-receipt`,
            {
              expectedTripVersion: version,
              otp: challenge.code,
              evidenceId: proof,
            },
          ),
        );
        version++;
        expect(receipt.final).toBe(i === dropCount - 1);
        if (!i) {
          await q('savepoint immutable_receipt');
          await expect(
            q(
              "update app.load_events set actual_weight_kg=39,correction_revision=correction_revision+1,correction_reason='Attempt to rewrite a signed gate measurement' where id=$1",
              [measured.id],
            ),
          ).rejects.toMatchObject({ code: '23514' });
          await q('rollback to savepoint immutable_receipt');
          await q('release savepoint immutable_receipt');
        }

        expect(
          (await q('select status from app.consignments where id=$1', [cargo]))
            .rows[0].status,
        ).toBe(i === dropCount - 1 ? 'DELIVERED' : 'IN_TRANSIT');
        const progress = ok(
          await send(
            `/fleet/pooling/trips/${trip}/progress?businessId=${fleet}`,
            {},
            0,
            'GET',
          ),
          200,
        );
        fleetTripProgressReadSchema.parse({ data: progress });
        expect(progress.tripVersion).toBe(version);
        expect(
          progress.stops.find((s: any) => s.splitDropId === dropIds[i])
            .proofMediaAssetId,
        ).toBeTruthy();
        expect(progress.consignments[0].remaining.weightKg).toBe(
          (
            loadedWeight -
            actualWeights.slice(0, i + 1).reduce((n, v) => n + v, 0)
          ).toFixed(3),
        );
        expect(
          progress.consignments[0].splitState.drops.filter(
            (d: any) => d.receipt,
          ),
        ).toHaveLength(i + 1);
        expect(
          progress.stops.filter((s: any) => s.splitDropId && s.completed),
        ).toHaveLength(i + 1);
        expect(progress.legs[0].plannedWeightKg).toBe(100);
        await q("select set_config('app.actor_user_id',$1,true)", [uSeller]);
        expect(
          (await q('select * from app.fleet_stop_proof_media($1)', [trip]))
            .rowCount,
        ).toBe(0);
        await q("select set_config('app.actor_user_id',$1,true)", [uFleet]);
        if (i === 0) {
          expect(
            (
              await send(
                `/fleet/pooling/trips/${trip}/progress?businessId=${fleet}`,
                {},
                4,
                'GET',
              )
            ).status,
          ).toBe(403);
          expect(
            (
              await send(
                `/fleet/pooling/trips/${trip}/progress?businessId=${buyer}`,
                {},
                0,
                'GET',
              )
            ).status,
          ).toBe(403);
        }
        const fleetRead = ok(
          await send(
            `/trips/${trip}/consignments/${cargo}/split-execution`,
            {},
            0,
            'GET',
          ),
          200,
        );
        expect(
          fleetRead.drops.filter((d: any) => d.receipt?.verifiedAt),
        ).toHaveLength(i + 1);
        expect(
          (await q('select count(*)::int as n from app.split_drop_handoffs'))
            .rows[0].n,
        ).toBe(0);
      }
      const final = ok(
        await send(
          `/trips/${trip}/consignments/${cargo}/split-execution`,
          {},
          2,
          'GET',
        ),
        200,
      );
      splitExecutionReadSchema.parse({ data: final });
      expect(final.remaining.empty).toBe(loadedWeight === unloadedTotal);
      expect(final.balanced).toBe(true);
      expect(final.drops.every((d: any) => d.receipt?.verifiedAt)).toBe(true);
      expect(
        (
          await q(
            'select count(*)::int as n from app.delivery_handoff_codes where trip_id=$1 and consignment_id=$2 and consumed_at is not null',
            [trip, cargo],
          )
        ).rows[0].n,
      ).toBe(1);
      const beforeCompat = (
        await q(
          "select count(*)::int as count from app.trip_events where trip_id=$1 and kind='CONSIGNMENT_DELIVERY_CONFIRMED'",
          [trip],
        )
      ).rows[0].count;
      ok(
        await send(
          `/trips/${trip}/consignments/${cargo}/confirm-delivery`,
          {},
          2,
        ),
        200,
      );
      expect(
        (
          await q(
            "select count(*)::int as count from app.trip_events where trip_id=$1 and kind='CONSIGNMENT_DELIVERY_CONFIRMED'",
            [trip],
          )
        ).rows[0].count,
      ).toBe(beforeCompat);
      expect(
        (await q('select status from app.consignments where id=$1', [cargo]))
          .rows[0].status,
      ).toBe('DELIVERED');
      expect(
        (await q('select status from app.trips where id=$1', [trip])).rows[0]
          .status,
      ).toBe('DELIVERED');
      await q('reset role');
      const document = await createDeliveryProofDocument(
        c as unknown as PoolClient,
        trip!,
        cargo!,
        uBuyer!,
      );
      expect(document.row.snapshot.unloadedWeightKg).toBe(
        `${unloadedTotal}.000`,
      );
      expect(document.row.snapshot.lines[0].quantity).toBe(
        `${unloadedTotal}.0000`,
      );
      expect(document.row.snapshot.drops).toHaveLength(dropCount);
      expect(document.row.snapshot.accountedShortage?.weightKg ?? null).toBe(
        loadedWeight > unloadedTotal ? '10.000' : null,
      );
      expect(
        (
          await renderDeliveryProofPdf(
            document.row.snapshot,
            document.row.version,
          )
        ).length,
      ).toBeGreaterThan(1000);
      expect(
        (
          await createDeliveryProofDocument(
            c as unknown as PoolClient,
            trip!,
            cargo!,
            uBuyer!,
          )
        ).created,
      ).toBe(false);
    } finally {
      if (server)
        await new Promise<void>((resolve) => server!.close(() => resolve()));
      await q('rollback');
      await c.end();
      config.NODE_ENV = previousNodeEnv;
    }
  },
  60000,
);
