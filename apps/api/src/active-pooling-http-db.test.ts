import { finalizeDeliveryPin } from './delivery-pin-receipt.js';
import { runReceiptReconciliation } from './delivery-pin-reconcile.js';
import { processPoolMatchOne } from './pool-match-worker.js';
/** Controlled synthetic rows only. Real PostgreSQL/RLS and HTTP handlers;
 * route provider is a deterministic fixture, not evidence of live routing or photo upload. */
import { randomUUID } from 'node:crypto';
import express from 'express';
import { afterAll, expect, it, vi } from 'vitest';
const geometryFixture = vi.hoisted(() => ({ valid: true, calls: 0 }));
vi.mock('./road-routing.js', async (original) => {
  const actual = await original<typeof import('./road-routing.js')>();
  if (process.env.VT_POOL_LIVE_ROUTES === '1') {
    const originalFetch = globalThis.fetch;
    vi.stubGlobal('fetch', async (...args: Parameters<typeof fetch>) => {
      const providerRequest = String(args[0]).includes('api.geoapify.com');
      try {
        const response = await originalFetch(...args);
        if (providerRequest)
          console.info('Live routing provider status', {
            status: response.status,
          });
        return response;
      } catch (error) {
        if (providerRequest)
          console.info('Live routing provider failure', {
            type: error instanceof Error ? error.name : 'UnknownError',
          });
        throw error;
      }
    });
    return actual;
  }
  return {
    ...actual,
    roadRoute: async (
      from: { latitude: number; longitude: number },
      to: { latitude: number; longitude: number },
    ) => {
      geometryFixture.calls++;
      return {
        distanceM: 2000,
        durationSeconds: 300,
        provider: 'GEOAPIFY',
        profile: 'drive',
        observedAt: new Date().toISOString(),
        truckSafe: false,
        geometry: geometryFixture.valid
          ? {
              type: 'LineString',
              coordinates: Array.from({ length: 4077 }, (_, index) => {
                const t = index / 4076;
                return [
                  from.longitude +
                    (to.longitude - from.longitude) * t +
                    Math.sin(t * Math.PI * 8) * 0.0001,
                  from.latitude + (to.latitude - from.latitude) * t,
                ];
              }),
            }
          : undefined,
      };
    },
  };
});
vi.mock('./realtime-broadcast.js', () => ({
  broadcastBusinessEvent: vi.fn(async () => 'SKIPPED'),
}));
vi.mock('./analytics.js', async (original) => ({
  ...(await original<typeof import('./analytics.js')>()),
  recordBusinessEvent: vi.fn(),
}));
import { actorContext, adminPool, authPool, pool, transaction } from './db.js';
import { config } from './config.js';
import { processOne } from './worker.js';
import { errorHandler, type AuthedRequest } from './http.js';
import activePooling from './routes/active-pooling.js';
import poolExecution from './routes/pool-stop-execution.js';
import execution from './routes/execution.js';
import ordersRouter from './routes/orders.js';
import freightRouter from './routes/freight.js';
import dispatchRouter from './routes/dispatch.js';
import routeRouter from './routes/pooling.js';

afterAll(async () => {
  vi.unstubAllGlobals();
  await Promise.all([pool.end(), adminPool.end(), authPool.end()]);
});
it.each([
  [2, false, false],
  [3, false, false],
  [3, true, false],
  [2, false, true],
  [2, false, 'RECONCILE'],
  [2, false, 'HOLD'],
  [2, false, 'RELEASED'],
  [2, false, 'EXPIRED_DIRECT'],
] as const)(
  'executes %i whole consignments (release final unpicked: %s; legacy single: %s) with independent runtime-RLS handovers',
  async (count, releaseLast, legacySingle) => {
    const fixtureTarget = new URL(config.DATABASE_URL);
    if (
      !['127.0.0.1', 'localhost'].includes(fixtureTarget.hostname) ||
      !fixtureTarget.pathname.endsWith('_test')
    )
      throw Error(
        'Receipt journeys require an isolated loopback *_test database',
      );

    const users = Array.from({ length: 7 }, () => randomUUID()),
      businesses = Array.from({ length: 5 }, () => randomUUID());
    const fleet = businesses[0]!,
      sellerA = businesses[1]!,
      sellerB = businesses[2]!,
      buyerA = businesses[3]!,
      buyerB = businesses[4]!;
    const lots = Array.from({ length: count }, () => randomUUID()),
      itemIds = Array.from({ length: count }, () => randomUUID());
    const orders = Array.from({ length: count }, () => randomUUID()),
      cargo = Array.from({ length: count }, () => randomUUID()),
      requests = Array.from({ length: count }, () => randomUUID());
    let trip = randomUUID();
    const vehicle = randomUUID(),
      driver = randomUUID(),
      assignment = randomUUID(),
      session = randomUUID();
    const ids = [...orders, ...cargo, ...requests, trip, assignment];
    const originA = {
        city: 'Mumbai',
        address: 'Synthetic seller A gate',
        latitude: 19.076,
        longitude: 72.8777,
      },
      originB = {
        city: 'Mumbai',
        address: 'Synthetic seller B gate',
        latitude: 19.04,
        longitude: 72.92,
      };
    const dropA = {
        city: 'Navi Mumbai',
        address: 'Synthetic buyer A gate',
        latitude: 19.033,
        longitude: 73.0297,
      },
      dropB = {
        city: 'Navi Mumbai',
        address: 'Synthetic buyer B gate',
        latitude: 19.05,
        longitude: 73.07,
      };
    const app = express();
    app.use(express.json());
    app.use((req, _res, next) => {
      const actor = Number(req.header('x-test-actor') ?? 0);
      actorContext.run(users[actor]!, () => {
        (req as AuthedRequest).actor = {
          userId: users[actor]!,
          sessionId: actor === 5 ? session : randomUUID(),
          sessionCreatedAt: new Date(),
        };
        next();
      });
    });
    app.use(
      activePooling,
      poolExecution,
      execution,
      ordersRouter,
      freightRouter,
      dispatchRouter,
      routeRouter,
      errorHandler,
    );
    const server = app.listen(0);
    const address = server.address();
    if (!address || typeof address === 'string')
      throw new Error('No test port');
    const root = `http://127.0.0.1:${address.port}`;
    const send = async (
      path: string,
      body: object | undefined = {},
      actor = 0,
      method = 'POST',
      key = randomUUID(),
    ) => {
      const started = Date.now();
      const result = await fetch(root + path, {
        method,
        headers: {
          'content-type': 'application/json',
          'x-test-actor': String(actor),
          'Idempotency-Key': key,
        },
        ...(method === 'GET' ? {} : { body: JSON.stringify(body) }),
      });
      console.info('Pool HTTP evidence', {
        step: path.split('/').at(-1),
        method,
        status: result.status,
        durationMs: Date.now() - started,
      });
      return result;
    };
    const ok = async (response: Response, status = 201) => {
      expect(response.status, await response.clone().text()).toBe(status);
      return (await response.json()).data;
    };
    const evidenceIds: string[] = [],
      mediaIds: string[] = [];
    const photo = async (kind: string) => {
      const media = randomUUID(),
        evidence = randomUUID();
      mediaIds.push(media);
      evidenceIds.push(evidence);
      await adminPool.query(
        "insert into app.media_assets(id,trip_id,driver_id,storage_path,mime_type,max_bytes,status) values($1,$2,$3,$4,'image/png',1000,'READY')",
        [media, trip, driver, `pool-http-fixture/${media}`],
      );
      await adminPool.query(
        'insert into app.evidence_records(id,trip_id,driver_id,kind,storage_path,media_asset_id) values($1,$2,$3,$4,$5,$6)',
        [evidence, trip, driver, kind, `pool-http-fixture/${media}`, media],
      );
      return evidence;
    };
    const assertRouteNotice = async (operation: string, title: string) => {
      const event = (
        await adminPool.query(
          "select id,payload from app.outbox_events where kind='POOL_ROUTE_UPDATED' and aggregate_id=$1 and payload->>'operation'=$2 order by created_at desc,id desc limit 1",
          [trip, operation],
        )
      ).rows[0];
      expect(await processOne({ eventId: event.id })).toBe(true);
      const notifications = await adminPool.query(
        "select auth_user_id,payload from app.notifications where kind='POOL_ROUTE_UPDATED' and payload->>'aggregateId'=$1 and payload->>'routeVersion'=$2",
        [trip, String(event.payload.routeVersion)],
      );
      expect(notifications.rows).toHaveLength(1);
      expect(notifications.rows[0].auth_user_id).toBe(users[5]);
      expect(notifications.rows[0].payload.title).toBe(title);
      expect(await processOne({ eventId: event.id })).toBe(false);
    };
    const oldEway = config.EWAY_GATE_ENABLED;
    const originalNodeEnv = config.NODE_ENV;
    config.NODE_ENV = 'production';
    config.EWAY_GATE_ENABLED = 'false';
    try {
      for (const [i, u] of users.entries())
        await adminPool.query(
          'insert into better_auth."user"(id,name,email) values($1,$2,$3)',
          [u, `Pool HTTP fixture ${i}`, `${u}@example.test`],
        );
      for (const [i, b] of businesses.entries()) {
        await adminPool.query(
          'insert into app.businesses(id,public_ref,name,kind,created_by) values($1,$2,$3,$4,$5)',
          [
            b,
            `POOL-HTTP-${b}`,
            `Pool fixture ${i}`,
            i === 0 ? 'FLEET_OWNER' : 'VENDOR',
            users[i],
          ],
        );
        await adminPool.query(
          "insert into app.business_memberships(business_id,auth_user_id,role) values($1,$2,'OWNER')",
          [b, users[i]],
        );
        await adminPool.query(
          'insert into app.business_capabilities(business_id,capability) values($1,$2)',
          [b, i === 0 ? 'FLEET_OPERATOR' : i < 3 ? 'SELLER' : 'BUYER'],
        );
      }
      await adminPool.query(
        "insert into app.subscriptions(business_id,plan_id,status,starts_at,ends_at) select $1,id,'ACTIVE_DEMO',now()-interval '1 day',now()+interval '1 day' from app.subscription_plans limit 1",
        [fleet],
      );
      await adminPool.query(
        "insert into app.fleet_service_corridors(fleet_business_id,origin_city,destination_city) values($1,'mumbai','navi mumbai')",
        [fleet],
      );
      await adminPool.query(
        "insert into app.vehicles(id,public_ref,owner_business_id,registration_number,body_type,payload_kg,volume_m3,package_capacity,verification_status) values($1,$2,$3,$4,'OPEN',10000,40,1000,'VERIFIED')",
        [
          vehicle,
          `POOL-V-${vehicle}`,
          fleet,
          `QA${vehicle.replaceAll('-', '').slice(0, 10).toUpperCase()}`,
        ],
      );
      await adminPool.query(
        "insert into app.drivers(id,public_ref,owner_business_id,auth_user_id,full_name,phone_e164,status,kyc_status,duty_status) values($1,$2,$3,$4,'Pool synthetic Driver',$5,'ACTIVE','APPROVED','on_trip')",
        [
          driver,
          `POOL-D-${driver}`,
          fleet,
          users[5],
          `+919${String(Math.floor(Math.random() * 1e9)).padStart(9, '0')}`,
        ],
      );
      await adminPool.query(
        'insert into app.driver_sessions(driver_id,auth_session_id) values($1,$2)',
        [driver, session],
      );
      // Controlled prerequisite rows, not an Admin/Storage acceptance test. A
      // seventh independent person records nonofficial synthetic document review.
      for (const kind of [
        'REGISTRATION_CERTIFICATE',
        'FITNESS_CERTIFICATE',
        'INSURANCE_POLICY',
        'POLLUTION_UNDER_CONTROL',
      ]) {
        const documentId = randomUUID();
        await adminPool.query(
          "insert into app.vehicle_documents(id,vehicle_id,owner_business_id,document_type,file_name,storage_path,mime_type,file_size_bytes,status,uploaded_at,uploaded_by_auth_user_id,valid_until) values($1,$2,$3,$4,'synthetic.pdf',$5,'application/pdf',1,'PENDING_REVIEW',now(),$6,current_date+365)",
          [
            documentId,
            vehicle,
            fleet,
            kind,
            `pool-review-fixture/${documentId}`,
            users[0],
          ],
        );
        await adminPool.query(
          "insert into app.manual_document_reviews(vehicle_document_id,decision,checks_performed,reason,expires_on,reviewer_user_id) values($1,'MANUALLY_REVIEWED',array['SYNTHETIC_FIXTURE'],'Controlled pooling prerequisite; no real document verification',current_date+365,$2)",
          [documentId, users[6]],
        );
      }
      for (const kind of ['AADHAAR_FRONT', 'DRIVING_LICENSE']) {
        const assetId = randomUUID();
        await adminPool.query(
          "insert into app.driver_kyc_assets(id,driver_id,document_type,storage_path,mime_type,max_bytes,status,submitted_at) values($1,$2,$3,$4,'image/png',1000,'READY',now())",
          [assetId, driver, kind, `pool-kyc-fixture/${assetId}`],
        );
        await adminPool.query(
          "insert into app.manual_document_reviews(driver_asset_id,decision,checks_performed,reason,expires_on,reviewer_user_id) values($1,'MANUALLY_REVIEWED',array['SYNTHETIC_FIXTURE'],'Controlled pooling prerequisite; no real document verification',current_date+365,$2)",
          [assetId, users[6]],
        );
      }
      const ready = await actorContext.run(users[0]!, () =>
        pool.query(
          'select app.manual_vehicle_ready($1) as vehicle,app.manual_driver_ready($2) as driver',
          [vehicle, driver],
        ),
      );
      expect(ready.rows[0]).toEqual({ vehicle: true, driver: true });
      expect(
        (
          await actorContext.run(users[0]!, () =>
            pool.query(
              "select has_table_privilege(current_user,'app.pool_match_attempts','INSERT') as attempt_insert,has_table_privilege(current_user,'app.pool_match_invitations','DELETE') as invite_delete",
            ),
          )
        ).rows[0],
      ).toEqual({ attempt_insert: false, invite_delete: false });

      for (let i = 0; i < count; i++) {
        await adminPool.query(
          'insert into app.orders(id,public_ref,buyer_business_id,status,goods_subtotal_minor,total_minor,advance_due_minor) values($1,$2,$3,$4,10000,10000,0)',
          [
            orders[i],
            `POOL-O-${orders[i]}`,
            i === 0 ? buyerA : buyerB,
            'CONFIRMED',
          ],
        );
        await adminPool.query(
          `insert into app.product_lots(id,public_ref,seller_business_id,title,unit_code,asking_price_minor,available_qty,minimum_order_qty)
        values($1,$2,$3,'Synthetic correction Rice','KG',10,1000,1)`,
          [lots[i], `POOL-LOT-${lots[i]}`, businesses[Math.min(i, 1) + 1]],
        );
        await adminPool.query(
          `insert into app.order_items(id,order_id,seller_business_id,lot_id,title_snapshot,unit_code,quantity,unit_price_minor,line_total_minor)
        values($1,$2,$3,$4,'Synthetic correction Rice','KG',1000,10,10000)`,
          [itemIds[i], orders[i], businesses[Math.min(i, 1) + 1], lots[i]],
        );
        await adminPool.query(
          'insert into app.consignments(id,public_ref,order_id,seller_business_id,status,origin,destination,weight_kg,volume_m3,package_count,package_equivalent,is_cargo_ready) values($1,$2,$3,$4,$5,$6,$7,1000,4,10,10,true)',
          [
            cargo[i],
            `POOL-C-${cargo[i]}`,
            orders[i],
            i === 0 ? sellerA : sellerB,
            'READY',
            JSON.stringify(i === 0 ? originA : originB),
            JSON.stringify(i === 0 ? dropA : dropB),
          ],
        );
        await adminPool.query(
          "insert into app.consignment_packing_versions(consignment_id,version,lines,package_count,gross_weight_kg_upper_bound,volume_m3,non_stackable_floor_m2,has_partial_pack,declared_by) values($1,1,'[{}]',10,1000,4,0,false,$2)",
          [cargo[i], users[Math.min(i, 1) + 1]],
        );
        await adminPool.query(
          'update app.consignments set packing_version=1 where id=$1',
          [cargo[i]],
        );
        await adminPool.query(
          'insert into app.transport_requests(id,public_ref,consignment_id,owner_business_id,status) values($1,$2,$3,$4,$5)',
          [requests[i], `POOL-R-${requests[i]}`, cargo[i], null, 'OPEN'],
        );
      }
      expect(
        (
          await send(`/transport-requests/${requests[0]}/accept`, {
            fleetBusinessId: fleet,
          })
        ).status,
      ).toBe(409);
      const pricedA = await ok(
        await send(`/orders/${orders[0]}/platform-freight`, {}, 3),
        201,
      );
      const amountA = pricedA[0].amount_minor;
      await ok(
        await send(
          `/orders/${orders[0]}/accept-freight`,
          { estimateIds: [pricedA[0].id] },
          3,
        ),
        200,
      );
      if (
        !['HOLD', 'RELEASED', 'EXPIRED_DIRECT'].includes(String(legacySingle))
      )
        await ok(
          await send(`/transport-requests/${requests[0]}/accept`, {
            fleetBusinessId: fleet,
          }),
          201,
        );
      if (
        ['HOLD', 'RELEASED', 'EXPIRED_DIRECT'].includes(String(legacySingle))
      ) {
        const path = `/transport-requests/${requests[0]}/capacity-hold`;
        const current = await ok(
          await send(`${path}?businessId=${fleet}`, undefined, 0, 'GET'),
          200,
        );
        expect(current.hold).toBeNull();
        expect(
          (await send(`${path}?businessId=${fleet}`, undefined, 3, 'GET'))
            .status,
        ).toBe(403);
        const start = new Date(Date.now() + 3600000).toISOString(),
          end = new Date(Date.now() + 8 * 3600000).toISOString();
        const input = {
          businessId: fleet,
          vehicleId: vehicle,
          cargoVersion: current.cargoVersion,
          packingVersion: 1,
          plannedStartAt: start,
          plannedEndAt: end,
          operatorReviewConfirmed: true,
          stops: [
            { kind: 'PICKUP', address: originA },
            { kind: 'DROP', address: dropA },
          ],
          legs: [{ consignmentIds: [cargo[0]] }],
        };
        expect(
          (await send(path, { ...input, operatorReviewConfirmed: false }))
            .status,
        ).toBe(400);
        expect((await send(path, { ...input, cargoVersion: 999 })).status).toBe(
          409,
        );
        const key = randomUUID();
        const held = await ok(await send(path, input, 0, 'POST', key));
        expect(held.hold.state).toBe('ACTIVE');
        expect(
          (await ok(await send(path, input, 0, 'POST', key))).hold.id,
        ).toBe(held.hold.id);
        expect((await send(path, input)).status).toBe(409);
        const otherPath = `/transport-requests/${requests[1]}/capacity-hold`;
        const second = {
          ...input,
          stops: [
            { kind: 'PICKUP', address: originB },
            { kind: 'DROP', address: dropB },
          ],
          legs: [{ consignmentIds: [cargo[1]] }],
        };
        const conflict = await send(otherPath, second);
        expect(conflict.status).toBe(409);
        expect((await conflict.json()).error.code).toBe(
          'VEHICLE_WINDOW_CONFLICT',
        );
        expect(
          (
            await send('/trips', {
              requestId: requests[0],
              fleetBusinessId: fleet,
              plannedStartAt: start,
              plannedEndAt: end,
            })
          ).status,
        ).toBe(409);
        await ok(
          await send(path + '/release', {
            businessId: fleet,
            holdId: held.hold.id,
          }),
          200,
        );
        await ok(
          await send(path + '/release', {
            businessId: fleet,
            holdId: held.hold.id,
          }),
          200,
        );
        if (['RELEASED', 'EXPIRED_DIRECT'].includes(String(legacySingle))) {
          if (legacySingle === 'EXPIRED_DIRECT') {
            await adminPool.query(
              `insert into app.vehicle_capacity_holds(transport_request_id,fleet_business_id,vehicle_id,during,cargo_version,packing_version,created_at,expires_at,claimed_by_auth_user_id) values($1,$2,$3,tstzrange($4,$5,'[)'),$6,1,now()-interval '20 minutes',now()-interval '5 minutes',$7)`,
              [
                requests[0],
                fleet,
                vehicle,
                start,
                end,
                current.cargoVersion,
                users[0],
              ],
            );
          }
          const schedule = {
            requestId: requests[0],
            fleetBusinessId: fleet,
            plannedStartAt: start,
            plannedEndAt: end,
          };
          expect(
            (
              await send('/trips', {
                ...schedule,
                capacityHoldId: held.hold.id,
              })
            ).status,
          ).toBe(409);
          const unheld = await ok(await send('/trips', schedule));
          trip = unheld.id;
          ids.push(trip);
          expect(unheld.capacityHoldId).toBeNull();
          expect(unheld.planned_vehicle_id).toBeNull();
          const otherPrice = await ok(
            await send(`/orders/${orders[1]}/platform-freight`, {}, 4),
          );
          await ok(
            await send(
              `/orders/${orders[1]}/accept-freight`,
              { estimateIds: [otherPrice[0].id] },
              4,
            ),
            200,
          );
          await ok(
            await send(`/trips/${trip}/consignments`, {
              requestId: requests[1],
            }),
          );
          expect(
            (
              await adminPool.query(
                'select count(*)::int as n from app.trip_consignments where trip_id=$1',
                [trip],
              )
            ).rows[0].n,
          ).toBe(2);
          return;
        }
        const expiredId = randomUUID();
        await adminPool.query(
          `insert into app.vehicle_capacity_holds(id,transport_request_id,fleet_business_id,vehicle_id,during,cargo_version,packing_version,created_at,expires_at,claimed_by_auth_user_id)
          values($1,$2,$3,$4,tstzrange($5,$6,'[)'),$7,1,now()-interval '20 minutes',now()-interval '5 minutes',$8)`,
          [
            expiredId,
            requests[0],
            fleet,
            vehicle,
            start,
            end,
            current.cargoVersion,
            users[0],
          ],
        );
        expect(
          (
            await ok(
              await send(`${path}?businessId=${fleet}`, undefined, 0, 'GET'),
              200,
            )
          ).hold.state,
        ).toBe('EXPIRED');
        expect(
          (
            await send('/trips', {
              requestId: requests[0],
              fleetBusinessId: fleet,
              capacityHoldId: expiredId,
              plannedStartAt: start,
              plannedEndAt: end,
            })
          ).status,
        ).toBe(409);
        const races = await Promise.all([send(path, input), send(path, input)]);
        expect(races.map((r) => r.status).sort()).toEqual([201, 409]);
        let winner = await ok(races.find((r) => r.status === 201)!);
        await adminPool.query(
          'update app.consignments set version=version+1 where id=$1',
          [cargo[0]],
        );
        expect(
          (
            await ok(
              await send(`${path}?businessId=${fleet}`, undefined, 0, 'GET'),
              200,
            )
          ).hold.state,
        ).toBe('STALE');
        expect(
          (
            await send('/trips', {
              requestId: requests[0],
              fleetBusinessId: fleet,
              capacityHoldId: winner.hold.id,
              plannedStartAt: start,
              plannedEndAt: end,
            })
          ).status,
        ).toBe(409);
        await ok(
          await send(path + '/release', {
            businessId: fleet,
            holdId: winner.hold.id,
          }),
          200,
        );
        input.cargoVersion++;
        winner = await ok(await send(path, input));
        const booking = {
          requestId: requests[0],
          fleetBusinessId: fleet,
          capacityHoldId: winner.hold.id,
          plannedStartAt: start,
          plannedEndAt: end,
        };
        expect(
          (
            await send('/trips', {
              ...booking,
              plannedEndAt: new Date(Date.parse(end) + 60000).toISOString(),
            })
          ).status,
        ).toBe(409);
        await adminPool.query(
          'update app.vehicles set payload_kg=1 where id=$1',
          [vehicle],
        );
        expect((await send('/trips', booking)).status).toBe(409);
        await adminPool.query(
          'update app.vehicles set payload_kg=10000 where id=$1',
          [vehicle],
        );
        const conversions = await Promise.all([
          send('/trips', booking),
          send('/trips', booking),
        ]);
        expect(conversions.map((r) => r.status).sort()).toEqual([201, 409]);
        const booked = await ok(conversions.find((r) => r.status === 201)!);
        trip = booked.id;
        ids.push(trip);
        expect(booked).toMatchObject({
          planned_vehicle_id: vehicle,
          capacityHoldId: winner.hold.id,
        });
        const consumed = await ok(
          await send(`${path}?businessId=${fleet}`, undefined, 0, 'GET'),
          200,
        );
        expect(consumed.hold).toMatchObject({
          state: 'CONSUMED',
          tripId: trip,
        });
        expect(
          (
            await send(path + '/release', {
              businessId: fleet,
              holdId: winner.hold.id,
            })
          ).status,
        ).toBe(409);
        expect((await send(otherPath, second)).status).toBe(409);
        await ok(
          await send(`/trips/${trip}/route/road`, {
            expectedTripVersion: booked.version,
            vehicleId: vehicle,
            operatorReviewConfirmed: true,
            cargoFitReview: { confirmed: true },
            stops: input.stops,
            legs: input.legs,
          }),
          201,
        );
        await adminPool.query(
          "update app.drivers set duty_status='on_duty' where id=$1",
          [driver],
        );
        await ok(
          await send(`/trips/${trip}/assign`, {
            driverId: driver,
            vehicleId: vehicle,
          }),
          201,
        );
        expect(
          (
            await adminPool.query(
              'select count(*)::int as n from app.resource_reservations where assignment_id in(select id from app.driver_assignments where trip_id=$1) and active',
              [trip],
            )
          ).rows[0].n,
        ).toBe(2);
        expect(
          (
            await adminPool.query(
              "select count(*)::int as n from app.trip_events where trip_id=$1 and kind='CAPACITY_HOLD_CONVERTED'",
              [trip],
            )
          ).rows[0].n,
        ).toBe(1);
        return;
      }
      const planned = await ok(
        await send('/trips', {
          requestId: requests[0],
          fleetBusinessId: fleet,
          plannedStartAt: new Date(Date.now() - 3600000).toISOString(),
          plannedEndAt: new Date(Date.now() + 21600000).toISOString(),
        }),
        201,
      );
      trip = planned.id;
      ids.push(trip);
      const dispatchState = await ok(
        await send(
          `/transport-requests/${requests[0]}/dispatch-state?businessId=${fleet}`,
          undefined,
          0,
          'GET',
        ),
        200,
      );
      expect(dispatchState).toMatchObject({
        mode: 'RESUME',
        trip: { id: trip, version: planned.version, routeSaved: false },
      });
      expect(Date.parse(dispatchState.trip.plannedStartAt)).toBe(
        Date.parse(planned.planned_start_at),
      );
      expect(
        (
          await send(
            `/transport-requests/${requests[0]}/dispatch-state?businessId=${fleet}`,
            undefined,
            3,
            'GET',
          )
        ).status,
      ).toBe(403);
      const scheduleInput = {
        businessId: fleet,
        expectedTripVersion: planned.version,
        plannedStartAt: new Date(
          Date.parse(planned.planned_start_at) + 60000,
        ).toISOString(),
        plannedEndAt: new Date(planned.planned_end_at).toISOString(),
        reason: 'Synthetic business reviewed a deliberate one-minute change.',
      };
      const scheduleKey = randomUUID();
      const schedule = await ok(
        await send(
          `/trips/${trip}/unfinished-schedule`,
          scheduleInput,
          0,
          'POST',
          scheduleKey,
        ),
        200,
      );
      expect(schedule.version).toBe(planned.version + 1);
      const scheduleReplay = await ok(
        await send(
          `/trips/${trip}/unfinished-schedule`,
          scheduleInput,
          0,
          'POST',
          scheduleKey,
        ),
        200,
      );
      expect(scheduleReplay).toEqual(schedule);
      expect(
        (await send(`/trips/${trip}/unfinished-schedule`, scheduleInput))
          .status,
      ).toBe(409);
      expect(
        (
          await adminPool.query(
            "select id from app.trip_events where trip_id=$1 and kind='UNFINISHED_TRIP_SCHEDULE_UPDATED'",
            [trip],
          )
        ).rowCount,
      ).toBe(1);
      planned.version = schedule.version;

      const routeInput = {
        vehicleId: vehicle,
        expectedTripVersion: planned.version,
        stops: [
          { kind: 'PICKUP', address: originA },
          { kind: 'DROP', address: dropA },
        ],
        legs: [{ consignmentIds: [cargo[0]] }],
        operatorReviewConfirmed: true,
        cargoFitReview: { confirmed: true },
      };
      const beforeLookup = geometryFixture.calls;
      expect(
        (
          await send(`/trips/${trip}/route/road`, {
            ...routeInput,
            expectedTripVersion: planned.version + 1,
          })
        ).status,
      ).toBe(409);
      expect(geometryFixture.calls).toBe(beforeLookup);
      geometryFixture.valid = false;
      const missingShape = await send(`/trips/${trip}/route/road`, routeInput);
      expect(missingShape.status).toBe(503);
      expect((await missingShape.json()).error.code).toBe(
        'ROUTE_GEOMETRY_UNAVAILABLE',
      );
      geometryFixture.valid = true;
      expect(
        (
          await adminPool.query(
            'select id from app.route_legs where trip_id=$1',
            [trip],
          )
        ).rowCount,
      ).toBe(0);
      expect(
        (
          await adminPool.query(
            'select id from app.driver_assignments where trip_id=$1',
            [trip],
          )
        ).rowCount,
      ).toBe(0);
      const originalRoad = await ok(
        await send(`/trips/${trip}/route/road`, {
          vehicleId: vehicle,
          expectedTripVersion: planned.version,
          stops: [
            { kind: 'PICKUP', address: originA },
            { kind: 'DROP', address: dropA },
          ],
          legs: [{ consignmentIds: [cargo[0]] }],
          operatorReviewConfirmed: true,
          operatorReviewNote:
            'Synthetic operator reviewed truck access and physical cargo fit.',
          cargoFitReview: {
            confirmed: true,
            note: 'Synthetic operator reviewed truck access and physical cargo fit.',
          },
        }),
        201,
      );
      expect(originalRoad.source).toBe('ROAD_PROVIDER');
      expect(
        (
          await send(`/trips/${trip}/unfinished-schedule`, {
            ...scheduleInput,
            expectedTripVersion: originalRoad.routeVersion,
          })
        ).status,
      ).toBe(409);
      const geometryRead = await adminPool.query(
        'select road_geometry from app.route_legs where trip_id=$1 order by sequence',
        [trip],
      );
      expect(geometryRead.rows[0].road_geometry.coordinates).toHaveLength(4077);
      expect(originalRoad.routeTotalMinor).toBe(amountA);
      await adminPool.query(
        "update app.trips set status='IN_PROGRESS' where id=$1",
        [trip],
      );
      await adminPool.query(
        "update app.orders set status='IN_TRANSIT' where id=$1",
        [orders[0]],
      );
      await adminPool.query(
        "update app.consignments set status='IN_TRANSIT' where id=$1",
        [cargo[0]],
      );
      await adminPool.query(
        "insert into app.driver_assignments(id,trip_id,driver_id,vehicle_id,status,acknowledgement_due_at,assigned_by,acknowledged_at) values($1,$2,$3,$4,'ACKNOWLEDGED',now()+interval '1 day',$5,now()-interval '1 hour')",
        [assignment, trip, driver, vehicle, users[0]],
      );
      await adminPool.query(
        "insert into app.load_events(trip_id,consignment_id,driver_id,kind,planned_weight_kg,actual_weight_kg,planned_package_count,actual_package_count,status,evidence_id) values($1,$2,$3,'LOAD',1000,1000,10,10,'RECORDED',$4)",
        [trip, cargo[0], driver, await photo('LOADING')],
      );
      await adminPool.query(
        "insert into app.driver_location_pings(trip_id,driver_id,client_event_id,latitude,longitude,accuracy_m,captured_at,expires_at) values($1,$2,$3,19.06,72.9,10,now(),now()+interval '1 day')",
        [trip, driver, randomUUID()],
      );
      await adminPool.query(
        "insert into app.resource_reservations(assignment_id,resource_kind,resource_id,during) values($1,'DRIVER',$2,tstzrange(now()-interval '1 hour',now()+interval '6 hours','[)')),($1,'VEHICLE',$3,tstzrange(now()-interval '1 hour',now()+interval '6 hours','[)'))",
        [assignment, driver, vehicle],
      );
      if (legacySingle) {
        await adminPool.query(
          "insert into app.load_event_items(load_event_id,order_item_id,planned_quantity,actual_quantity) select id,$3,1000,1000 from app.load_events where trip_id=$1 and consignment_id=$2 and kind='LOAD'",
          [trip, cargo[0], itemIds[0]],
        );
        const unload = await photo('UNLOADING'),
          proof = await photo('DELIVERY');
        await ok(
          await send(
            `/driver/trips/${trip}/load-events`,
            {
              consignmentId: cargo[0],
              kind: 'UNLOAD',
              actualWeightKg: 1000,
              actualPackageCount: 10,
              evidenceId: unload,
              items: [{ orderItemId: itemIds[0], actualQuantity: 1000 }],
            },
            5,
          ),
        );
        await ok(
          await send(`/driver/trips/${trip}/deliver`, { evidenceId: proof }, 5),
          200,
        );
        const pending = (
          await adminPool.query(
            'select status from app.consignments where id=$1',
            [cargo[0]],
          )
        ).rows[0].status;
        expect(pending).toBe('DELIVERY_PENDING_CONFIRMATION');
        expect(
          (
            await adminPool.query(
              'select duty_status from app.drivers where id=$1',
              [driver],
            )
          ).rows[0].duty_status,
        ).toBe('on_trip');
        const code = await ok(
          await send(`/trips/${trip}/delivery-code`, {}, 3),
        );
        expect(
          (
            await adminPool.query(
              'select status from app.consignments where id=$1',
              [cargo[0]],
            )
          ).rows[0].status,
        ).toBe(pending);
        const invalid = code.code === '000000' ? '111111' : '000000';
        expect(
          (
            await send(
              `/driver/trips/${trip}/verify-delivery-otp`,
              { otp: invalid, evidenceId: proof },
              5,
            )
          ).status,
        ).toBe(403);
        expect(
          (
            await adminPool.query(
              'select attempts,consumed_at from app.delivery_handoff_codes where id=$1',
              [code.challengeId],
            )
          ).rows[0],
        ).toMatchObject({ attempts: 1, consumed_at: null });
        expect(
          (await send(`/trips/${trip}/confirm-delivery`, {}, 3)).status,
        ).toBe(409);
        const beforeMoney = (
          await adminPool.query(
            'select total_minor,advance_due_minor from app.orders where id=$1',
            [orders[0]],
          )
        ).rows[0];
        let receipt;
        if (legacySingle === 'RECONCILE') {
          await adminPool.query(
            "update app.delivery_handoff_codes set created_at=now()-interval '2 minutes',consumed_at=now()-interval '1 minute',expires_at=now()-interval '30 seconds',verified_by_driver_id=$2,verified_evidence_id=$3 where id=$1",
            [code.challengeId, driver, proof],
          );
          const dry = await runReceiptReconciliation([]);
          expect(
            dry.records.find((r) => r.handoff_id === code.challengeId),
          ).toMatchObject({
            automaticCompletionAllowed: false,
            exclusion: 'EXCLUDED_UNTIL_EXPLICIT_REVIEW',
          });
          expect(
            (
              await send(
                `/driver/trips/${trip}/verify-delivery-otp`,
                { otp: code.code, evidenceId: proof },
                5,
              )
            ).status,
          ).toBe(409);
          const versions = (
            await adminPool.query(
              'select t.version as tv,c.version as cv from app.trips t,app.consignments c where t.id=$1 and c.id=$2',
              [trip, cargo[0]],
            )
          ).rows[0];
          const review = {
            reviewed: true,
            disputed: false,
            expectedTripVersion: versions.tv,
            expectedCargoVersion: versions.cv,
            expectedEvidenceId: proof,
            reason:
              'Reviewed controlled historical Buyer PIN receipt and exact physical handover.',
            reviewEvidence: 'Synthetic isolated historical receipt review',
          };
          await expect(
            actorContext.run(users[5]!, () =>
              transaction((q) =>
                finalizeDeliveryPin(
                  q,
                  trip,
                  cargo[0]!,
                  code.challengeId,
                  review,
                ),
              ),
            ),
          ).rejects.toMatchObject({
            code: 'DELIVERY_RECONCILIATION_REVIEW_REQUIRED',
          });
          await adminPool.query(
            'update better_auth."user" set email=$2,"emailVerified"=true where id=$1',
            [users[6], 'lakshaygoyal5280@gmail.com'],
          );
          await expect(
            actorContext.run(users[6]!, () =>
              transaction((q) =>
                finalizeDeliveryPin(q, trip, cargo[0]!, code.challengeId, {
                  ...review,
                  disputed: true,
                }),
              ),
            ),
          ).rejects.toMatchObject({
            code: 'DELIVERY_RECONCILIATION_REVIEW_REQUIRED',
          });
          await expect(
            actorContext.run(users[6]!, () =>
              transaction((q) =>
                finalizeDeliveryPin(q, trip, cargo[0]!, code.challengeId, {
                  ...review,
                  expectedCargoVersion: 0,
                }),
              ),
            ),
          ).rejects.toMatchObject({ code: 'STALE_DELIVERY_RECONCILIATION' });
          receipt = await actorContext.run(users[6]!, () =>
            transaction((q) =>
              finalizeDeliveryPin(q, trip, cargo[0]!, code.challengeId, review),
            ),
          );
          expect(
            await actorContext.run(users[6]!, () =>
              transaction((q) =>
                finalizeDeliveryPin(
                  q,
                  trip,
                  cargo[0]!,
                  code.challengeId,
                  review,
                ),
              ),
            ),
          ).toMatchObject({ receiptId: receipt.receiptId, replayed: true });
          expect(
            (
              await adminPool.query(
                "select count(*)::int as count from app.trip_events where trip_id=$1 and kind='DELIVERY_RECEIPT_RECONCILED'",
                [trip],
              )
            ).rows[0].count,
          ).toBe(1);
        } else
          receipt = await ok(
            await send(
              `/driver/trips/${trip}/verify-delivery-otp`,
              { otp: code.code, evidenceId: proof },
              5,
            ),
            200,
          );
        expect(receipt).toMatchObject({
          consignmentId: cargo[0],
          consignmentStatus: 'DELIVERED',
          tripStatus: 'DELIVERED',
          buyerSignoffRequired: false,
        });
        expect(
          await ok(
            await send(
              `/driver/trips/${trip}/verify-delivery-otp`,
              { otp: code.code, evidenceId: proof },
              5,
            ),
            200,
          ),
        ).toMatchObject({ receiptId: receipt.receiptId, replayed: true });
        expect(
          (
            await adminPool.query(
              'select total_minor,advance_due_minor from app.orders where id=$1',
              [orders[0]],
            )
          ).rows[0],
        ).toEqual(beforeMoney);
        expect(
          (
            await adminPool.query(
              'select count(*)::int as count from app.resource_reservations where assignment_id=$1 and active',
              [assignment],
            )
          ).rows[0].count,
        ).toBe(0);
        expect(
          (
            await adminPool.query(
              'select duty_status from app.drivers where id=$1',
              [driver],
            )
          ).rows[0].duty_status,
        ).toBe('on_duty');
        expect(
          (
            await adminPool.query(
              "select count(*)::int as count from app.outbox_events where kind='E_POD_GENERATION_REQUESTED' and aggregate_id=$1",
              [cargo[0]],
            )
          ).rows[0].count,
        ).toBe(1);
        await ok(await send(`/trips/${trip}/confirm-delivery`, {}, 3), 200);
        return;
      }

      const opportunities = async () =>
        ok(
          await send(`/fleet/pooling?businessId=${fleet}`, undefined, 0, 'GET'),
          200,
        );
      const beforePrice = await opportunities();
      expect(beforePrice.trips.some((t: { id: string }) => t.id === trip)).toBe(
        true,
      );
      expect(
        beforePrice.requests.find((r: { id: string }) => r.id === requests[1])
          ?.planningEligible,
      ).toBe(false);
      // New B is priced and accepted through the real HTTP handlers before any Fleet is chosen.
      expect(
        (await send(`/orders/${orders[1]}/platform-freight`, {}, 3)).status,
      ).toBe(404);
      await adminPool.query(
        'update app.consignments set is_cargo_ready=false where id=$1',
        [cargo[1]],
      );
      expect(
        (await send(`/orders/${orders[1]}/platform-freight`, {}, 4)).status,
      ).toBe(409);
      await adminPool.query(
        'update app.consignments set is_cargo_ready=true where id=$1',
        [cargo[1]],
      );
      const calculated = await ok(
        await send(`/orders/${orders[1]}/platform-freight`, {}, 4),
        201,
      );
      expect(calculated[0].source).toBe('PLATFORM_TARIFF');
      expect(calculated[0].carrier_business_id).toBeNull();
      expect(calculated[0].pricing_snapshot.estimatedSeconds).toBeGreaterThan(
        calculated[0].route_duration_seconds,
      );
      const amountB = calculated[0].amount_minor;
      expect(
        (await opportunities()).requests.find(
          (r: { id: string }) => r.id === requests[1],
        )?.planningEligible,
      ).toBe(false);
      await adminPool.query(
        'update app.consignments set volume_m3=5 where id=$1',
        [cargo[1]],
      );
      expect(
        (
          await send(
            `/orders/${orders[1]}/accept-freight`,
            { estimateIds: [calculated[0].id] },
            4,
          )
        ).status,
      ).toBe(409);
      await adminPool.query(
        'update app.consignments set volume_m3=4 where id=$1',
        [cargo[1]],
      );
      await ok(
        await send(
          `/orders/${orders[1]}/accept-freight`,
          { estimateIds: [calculated[0].id] },
          4,
        ),
        200,
      );
      const repeatedPrice = await ok(
        await send(`/orders/${orders[1]}/platform-freight`, {}, 4),
        201,
      );
      expect(repeatedPrice[0].id).toBe(calculated[0].id);
      expect(repeatedPrice[0].amount_minor).toBe(amountB);
      expect(
        (await opportunities()).requests.some(
          (r: { id: string }) => r.id === requests[1],
        ),
      ).toBe(true);
      await adminPool.query(
        "update app.consignments set is_cargo_ready=false,status='PENDING' where id=$1",
        [cargo[1]],
      );
      const input = {
        fleetBusinessId: fleet,
        tripId: trip,
        requestId: requests[1],
      };
      // Legacy DEMO approval never bypasses current Admin entity approval, even
      // with current reviewed documents and simulated configuration.
      const verificationMode = config.VERIFICATION_MODE;
      try {
        config.VERIFICATION_MODE = 'simulated';
        await adminPool.query(
          "update app.vehicles set verification_status='DEMO' where id=$1",
          [vehicle],
        );
        const missingDocuments = await send('/fleet/pooling/preview', input);
        expect(missingDocuments.status).toBe(409);
        expect((await missingDocuments.json()).error.code).toBe(
          'VEHICLE_DOCUMENTS_REQUIRED',
        );
        config.VERIFICATION_MODE = 'strict';
        const strictDemo = await send('/fleet/pooling/preview', input);
        expect(strictDemo.status).toBe(409);
        expect((await strictDemo.json()).error.code).toBe(
          'VEHICLE_DOCUMENTS_REQUIRED',
        );
      } finally {
        config.VERIFICATION_MODE = verificationMode;
        await adminPool.query(
          "update app.vehicles set verification_status='VERIFIED' where id=$1",
          [vehicle],
        );
      }
      const found = await ok(
        await send(
          `/fleet/pooling?businessId=${fleet}&searchTripId=${trip}&requestId=${requests[1]}`,
          {},
          0,
          'GET',
        ),
        200,
      );
      expect(found.pickupSearch).toMatchObject({
        radiusM: 200000,
        gpsMaximumAccuracyM: 200,
        gpsMaximumAgeSeconds: 600,
      });
      expect(found.requests[0].pickupProximity.withinRange).toBe(true);
      // Automatic matching must not turn conditional readiness into a promise.
      await processPoolMatchOne({ requestId: requests[1] });
      expect(
        (
          await adminPool.query(
            'select outcome from app.pool_match_attempts where transport_request_id=$1 and trip_id=$2',
            [requests[1], trip],
          )
        ).rows[0]?.outcome,
      ).toBe('CARGO_NOT_READY');
      await adminPool.query(
        "update app.consignments set is_cargo_ready=true,status='READY' where id=$1",
        [cargo[1]],
      );
      await adminPool.query(
        'update app.pool_match_attempts set next_attempt_at=now() where transport_request_id=$1',
        [requests[1]],
      );
      await Promise.all([
        processPoolMatchOne({ requestId: requests[1] }),
        processPoolMatchOne({ requestId: requests[1] }),
      ]);
      const matchState = (
        await adminPool.query(
          'select outcome from app.pool_match_attempts where transport_request_id=$1 and trip_id=$2',
          [requests[1], trip],
        )
      ).rows[0];
      expect(matchState?.outcome).toBe('QUALIFIED');
      const invite = (
        await adminPool.query(
          'select * from app.pool_match_invitations where transport_request_id=$1 and trip_id=$2',
          [requests[1], trip],
        )
      ).rows;
      expect(invite).toHaveLength(1);
      ids.push(invite[0].id);
      const inbox = await ok(
        await send(
          `/fleet/pooling/invitations?businessId=${fleet}`,
          undefined,
          0,
          'GET',
        ),
        200,
      );
      expect(inbox.invitations.map((i: any) => i.id)).toContain(invite[0].id);
      expect(
        (
          await send(
            `/fleet/pooling/invitations?businessId=${fleet}`,
            undefined,
            3,
            'GET',
          )
        ).status,
      ).toBe(403);
      expect(
        await actorContext.run(users[3]!, () =>
          pool.query('select id from app.pool_match_invitations where id=$1', [
            invite[0].id,
          ]),
        ),
      ).toMatchObject({ rowCount: 0 });
      const notificationEvents = await adminPool.query(
        "select * from app.outbox_events where kind='POOL_MATCH_INVITED' and aggregate_id=$1",
        [invite[0].id],
      );
      expect(notificationEvents.rows).toHaveLength(1);
      await processOne({ eventId: notificationEvents.rows[0].id });
      expect(
        (
          await adminPool.query(
            "select i.fleet_business_id from app.fleet_notification_inbox i join app.notifications n on n.id=i.notification_id where n.kind='POOL_MATCH_INVITED' and n.payload->>'aggregateId'=$1",
            [invite[0].id],
          )
        ).rows,
      ).toEqual([{ fleet_business_id: fleet }]);
      await adminPool.query(
        'update app.pool_match_attempts set next_attempt_at=now() where transport_request_id=$1',
        [requests[1]],
      );
      await processPoolMatchOne({ requestId: requests[1] });
      expect(
        (
          await adminPool.query(
            "select count(*)::int as count from app.outbox_events where kind='POOL_MATCH_INVITED' and aggregate_id=$1",
            [invite[0].id],
          )
        ).rows[0].count,
      ).toBe(1);
      await adminPool.query(
        "update app.pool_match_invitations set expires_at=qualified_at+interval '1 millisecond' where id=$1",
        [invite[0].id],
      );
      expect(
        (
          await ok(
            await send(
              `/fleet/pooling/invitations?businessId=${fleet}`,
              undefined,
              0,
              'GET',
            ),
            200,
          )
        ).invitations,
      ).toHaveLength(0);
      await adminPool.query(
        'update app.pool_match_invitations set expires_at=$2 where id=$1',
        [invite[0].id, invite[0].expires_at],
      );
      const newerPing = (
        await adminPool.query(
          "insert into app.driver_location_pings(trip_id,driver_id,client_event_id,latitude,longitude,accuracy_m,captured_at,expires_at) values($1,$2,$3,19.06,72.9,10,now()+interval '1 second',now()+interval '1 day') returning id",
          [trip, driver, randomUUID()],
        )
      ).rows[0].id;
      expect(
        (
          await ok(
            await send(
              `/fleet/pooling/invitations?businessId=${fleet}`,
              undefined,
              0,
              'GET',
            ),
            200,
          )
        ).invitations,
      ).toHaveLength(0);
      await adminPool.query(
        'delete from app.driver_location_pings where id=$1',
        [newerPing],
      );
      await adminPool.query(
        'update app.vehicles set accepting_pool_loads=false where id=$1',
        [vehicle],
      );
      await adminPool.query(
        'update app.pool_match_attempts set next_attempt_at=now() where transport_request_id=$1',
        [requests[1]],
      );
      expect(await processPoolMatchOne({ requestId: requests[1] })).toBe(false);
      expect(
        (
          await ok(
            await send(
              `/fleet/pooling/invitations?businessId=${fleet}`,
              undefined,
              0,
              'GET',
            ),
            200,
          )
        ).invitations,
      ).toHaveLength(0);
      await adminPool.query(
        'update app.vehicles set accepting_pool_loads=true where id=$1',
        [vehicle],
      );
      // Reuse the existing manual-planning fixture's conditional-cargo behavior.
      await adminPool.query(
        "update app.consignments set is_cargo_ready=false,status='PENDING' where id=$1",
        [cargo[1]],
      );
      await ok(await send('/fleet/pooling/preview', input), 200);
      expect((await send('/fleet/pooling/preview', input, 3)).status).toBe(403);
      await ok(
        await send(
          `/fleet/pooling/${requests[1]}/visibility`,
          { fleetBusinessId: fleet, hidden: true },
          0,
          'PUT',
        ),
        200,
      );
      expect((await send('/fleet/pooling/preview', input)).status).toBe(409);
      await ok(
        await send(
          `/fleet/pooling/${requests[1]}/visibility`,
          { fleetBusinessId: fleet, hidden: false },
          0,
          'PUT',
        ),
        200,
      );
      await ok(
        await send(
          `/fleet/vehicles/${vehicle}/pooling`,
          { fleetBusinessId: fleet, acceptingMoreLoads: false },
          0,
          'PUT',
        ),
        200,
      );
      expect((await send('/fleet/pooling/preview', input)).status).toBe(409);
      await ok(
        await send(
          `/fleet/vehicles/${vehicle}/pooling`,
          { fleetBusinessId: fleet, acceptingMoreLoads: true },
          0,
          'PUT',
        ),
        200,
      );
      const buyerOrder = await ok(
        await send(`/orders/${orders[0]}`, undefined, 3, 'GET'),
        200,
      );
      expect(buyerOrder.buyer_business_name).toBe('Pool fixture 3');
      expect(buyerOrder.consignments[0].seller_business_name).toBe(
        'Pool fixture 1',
      );
      expect(
        (await send(`/orders/${orders[0]}`, undefined, 4, 'GET')).status,
      ).toBe(404);
      // VT must reject an impossible booked window without asking the owner for limits.
      const originalWindow = (
        await adminPool.query(
          'select planned_end_at from app.trips where id=$1',
          [trip],
        )
      ).rows[0].planned_end_at;
      await adminPool.query(
        "update app.trips set planned_end_at=now()+interval '1 minute' where id=$1",
        [trip],
      );
      try {
        const rejected = await send('/fleet/pooling/preview', input);
        expect(rejected.status).toBe(409);
        expect((await rejected.json()).error.code).toBe(
          'DELIVERY_WINDOW_CONFLICT',
        );
      } finally {
        await adminPool.query(
          'update app.trips set planned_end_at=$2 where id=$1',
          [trip, originalWindow],
        );
      }
      const preview = await ok(
        await send('/fleet/pooling/preview', input),
        200,
      );
      expect(preview.calculationPolicy.version).toBe('REMAINING_ROUTE_V2');
      const claim = {
        ...input,
        previewId: preview.previewId,
        expectedTripVersion: preview.tripVersion,
        expectedCargoVersion: preview.cargoVersion,
        expectedFreightEstimateId: preview.freightEstimateId,
        physicalFitConfirmed: true,
      };
      const priorSubscription = await adminPool.query(
        'select id,ends_at from app.subscriptions where business_id=$1',
        [fleet],
      );
      await adminPool.query(
        "update app.subscriptions set ends_at=now()-interval '1 second' where business_id=$1",
        [fleet],
      );
      const searchRadius = config.VT_POOL_PICKUP_SEARCH_RADIUS_KM;
      try {
        config.VT_POOL_PICKUP_SEARCH_RADIUS_KM = searchRadius + 1;
        const changedPolicy = await send('/fleet/pooling/claim', claim);
        expect(changedPolicy.status).toBe(409);
        expect((await changedPolicy.json()).error.code).toBe(
          'STALE_POOL_PREVIEW',
        );
      } finally {
        config.VT_POOL_PICKUP_SEARCH_RADIUS_KM = searchRadius;
      }
      const expired = await send('/fleet/pooling/claim', claim);
      expect(expired.status).toBe(409);
      expect((await expired.json()).error.code).toBe('SUBSCRIPTION_REQUIRED');
      await adminPool.query(
        'update app.subscriptions set ends_at=$2 where id=$1',
        [priorSubscription.rows[0].id, priorSubscription.rows[0].ends_at],
      );
      expect(
        (
          await send('/fleet/pooling/claim', {
            ...claim,
            expectedFreightEstimateId: randomUUID(),
          })
        ).status,
      ).toBe(409);
      expect(
        (
          await send('/fleet/pooling/claim', {
            ...claim,
            maxExtraDistanceM: 1,
          })
        ).status,
      ).toBe(400);
      expect(
        (
          await adminPool.query(
            'select status from app.transport_requests where id=$1',
            [requests[1]],
          )
        ).rows[0].status,
      ).toBe('OPEN');
      const claimKeys = [randomUUID(), randomUUID()];
      const race = await Promise.all([
        send('/fleet/pooling/claim', claim, 0, 'POST', claimKeys[0]),
        send('/fleet/pooling/claim', claim, 0, 'POST', claimKeys[1]),
      ]);
      expect(
        race.map((r) => r.status).sort(),
        JSON.stringify(await Promise.all(race.map((r) => r.clone().text()))),
      ).toEqual([201, 409]);
      const winner = race.findIndex((r) => r.status === 201);
      const assignedResult = (await race[winner]!.clone().json()).data;
      expect(assignedResult.assignmentId).toBe(assignment);
      expect(assignedResult.notificationStatus).toBe('QUEUED');
      await assertRouteNotice('ADD', 'New pickup added to your route');
      const audit = await adminPool.query(
        'select operator_note from app.pool_route_revisions where trip_id=$1',
        [trip],
      );
      expect(JSON.parse(audit.rows[0].operator_note)).toMatchObject({
        kind: 'POOL_ROUTE_CONFIRMATION',
        confirmedBy: users[0],
        physicalFitConfirmed: true,
        roadAccessConfirmed: true,
        policyVersion: 'REMAINING_ROUTE_V6_STOP_ORDER',
        note: null,
      });

      await ok(
        await send('/fleet/pooling/claim', claim, 0, 'POST', claimKeys[winner]),
        201,
      );
      const afterClaim = await opportunities();
      expect(
        afterClaim.requests.some((r: { id: string }) => r.id === requests[1]),
      ).toBe(false);
      expect(afterClaim.trips.some((t: { id: string }) => t.id === trip)).toBe(
        true,
      );
      expect(
        (
          await adminPool.query(
            'select 1 from app.trip_consignments where trip_id=$1',
            [trip],
          )
        ).rowCount,
      ).toBe(2);
      expect(
        (
          await adminPool.query(
            "select 1 from app.driver_assignments where trip_id=$1 and status='ACKNOWLEDGED'",
            [trip],
          )
        ).rowCount,
      ).toBe(1);
      const costs = await adminPool.query(
        'select sum(cost_minor)::text as total from app.route_legs where trip_id=$1',
        [trip],
      );
      expect(costs.rows[0].total).toBe(
        (BigInt(amountA) + BigInt(amountB)).toString(),
      );
      const shares = await adminPool.query(
        'select x.consignment_id,sum(x.allocated_minor)::text as total from app.trip_leg_consignments x join app.route_legs l on l.id=x.leg_id where l.trip_id=$1 group by x.consignment_id',
        [trip],
      );
      expect(shares.rows).toHaveLength(2);
      expect(shares.rows.map((row) => row.total).sort()).toEqual(
        [String(amountA), String(amountB)].sort(),
      );
      const bound = await adminPool.query(
        'select carrier_business_id,amount_minor from app.freight_estimates where id=$1',
        [calculated[0].id],
      );
      expect(bound.rows[0].carrier_business_id).toBe(fleet);
      expect(bound.rows[0].amount_minor).toBe(amountB);
      const etas = await adminPool.query(
        'select estimated_delivery_at from app.consignments where id=any($1::uuid[])',
        [cargo.slice(0, 2)],
      );
      expect(
        etas.rows.every(
          (c) => new Date(c.estimated_delivery_at).getTime() > Date.now(),
        ),
      ).toBe(true);
      if (count === 3) {
        const revise = async (
          operation: 'ADD' | 'REMOVE' | 'REPLAN',
          requestId: string,
          note?: string,
        ) => {
          const selection = { ...input, requestId, operation };
          const p = await ok(
            await send('/fleet/pooling/preview', selection),
            200,
          );
          const body = {
            ...selection,
            previewId: p.previewId,
            expectedTripVersion: p.tripVersion,
            expectedCargoVersion: p.cargoVersion,
            expectedFreightEstimateId: p.freightEstimateId,
            physicalFitConfirmed: true,
            ...(note ? { operatorReviewNote: note } : {}),
          };
          return {
            p,
            body,
            response: await send('/fleet/pooling/claim', body),
          };
        };
        const editor = await ok(
          await send(
            `/fleet/pooling/trips/${trip}?businessId=${fleet}`,
            undefined,
            0,
            'GET',
          ),
          200,
        );
        expect(editor.route.completedStopCount).toBe(1);
        expect(editor.route.routingCapabilities).toMatchObject({
          truckSafe: false,
          vehicleDimensionsApplied: false,
        });
        const pending = (
          await adminPool.query(
            'select id,kind from app.route_stops where trip_id=$1 order by sequence',
            [trip],
          )
        ).rows.slice(1);
        const pickup = pending.find((s) => s.kind === 'PICKUP')!;
        const ids = [
          pickup.id,
          ...pending.filter((s) => s.kind === 'DROP').map((s) => s.id),
        ];
        const orderSelection = {
          ...input,
          operation: 'REPLAN',
          requestId: requests[0]!,
          pendingStopIds: ids,
        };
        const orderedPreview = await ok(
          await send('/fleet/pooling/preview', orderSelection),
          200,
        );
        expect(orderedPreview.pendingStopIds).toEqual(ids);
        expect(orderedPreview.stops.slice(1).map((s: any) => s.id)).toEqual(
          ids,
        );
        const orderClaim = {
          ...orderSelection,
          previewId: orderedPreview.previewId,
          expectedTripVersion: orderedPreview.tripVersion,
          expectedCargoVersion: orderedPreview.cargoVersion,
          expectedFreightEstimateId: orderedPreview.freightEstimateId,
          physicalFitConfirmed: true,
        };
        expect(
          (
            await send('/fleet/pooling/claim', {
              ...orderClaim,
              pendingStopIds: [...ids].reverse(),
            })
          ).status,
        ).toBe(409);
        await ok(await send('/fleet/pooling/claim', orderClaim), 201);
        const orderedSaved = (
          await adminPool.query(
            'select id from app.route_stops where trip_id=$1 order by sequence',
            [trip],
          )
        ).rows;
        expect(orderedSaved.slice(1).map((s) => s.id)).toEqual(ids);
        expect(orderedSaved[0]!.id).toBe(preview.stops[0].id);
        await assertRouteNotice('REPLAN', 'Remaining route updated');
        const released = await revise(
          'REMOVE',
          requests[1]!,
          'Seller readiness delayed; retain our accepted commitment and reschedule.',
        );
        const releaseResult = await ok(released.response, 201);
        await assertRouteNotice('REMOVE', 'Pickup released from your route');
        const oldStop = preview.stops.find((s: any) =>
          s.pickupConsignmentIds.includes(cargo[1]),
        );
        const staleStop = await send(
          `/driver/trips/${trip}/pool-stops/${oldStop.id}/complete`,
          { expectedTripVersion: releaseResult.tripVersion },
          5,
        );
        expect(staleStop.status).toBe(409);
        expect((await staleStop.json()).error.code).toBe(
          'STOP_SEQUENCE_REQUIRED',
        );
        expect(
          (
            await adminPool.query(
              'select status,owner_business_id from app.transport_requests where id=$1',
              [requests[1]],
            )
          ).rows[0],
        ).toEqual({ status: 'ACCEPTED', owner_business_id: fleet });
        expect(
          (
            await adminPool.query(
              'select 1 from app.trip_consignments where trip_id=$1 and consignment_id=$2',
              [trip, cargo[1]],
            )
          ).rowCount,
        ).toBe(0);
        const replan = await revise('REPLAN', requests[0]!);
        await ok(replan.response, 201);
        await assertRouteNotice('REPLAN', 'Remaining route updated');
        const reassigned = await revise('ADD', requests[1]!);
        await ok(reassigned.response, 201);
        expect(
          (
            await adminPool.query(
              'select count(*)::int as n from app.pool_route_revisions where trip_id=$1',
              [trip],
            )
          ).rows[0].n,
        ).toBe(5);
        expect(
          (
            await send(
              `/fleet/pooling/trips/${trip}?businessId=${fleet}`,
              undefined,
              3,
              'GET',
            )
          ).status,
        ).toBe(403);
      }
      const fleetProgress = await ok(
        await send(
          `/fleet/pooling/trips/${trip}/progress?businessId=${fleet}`,
          undefined,
          0,
          'GET',
        ),
        200,
      );
      expect(fleetProgress.consignments.length).toBeGreaterThan(0);
      expect(
        new Set(fleetProgress.consignments.map((c: any) => c.id)).size,
      ).toBe(fleetProgress.consignments.length);
      expect(
        fleetProgress.stops.filter((s: any) => s.completed).length,
      ).toBeGreaterThan(0);
      expect(
        (
          await send(
            `/fleet/pooling/trips/${trip}/progress?businessId=${fleet}`,
            undefined,
            3,
            'GET',
          )
        ).status,
      ).toBe(403);
      const current = await ok(
        await send(`/driver/trips/${trip}/pool-execution`, undefined, 5, 'GET'),
        200,
      );
      expect(current.nextStop.pickupConsignmentIds).toEqual([cargo[1]]);
      expect(current.waiting).toBe(true);
      const premature = await send(
        `/driver/trips/${trip}/pool-stops/${current.nextStop.id}/complete`,
        { expectedTripVersion: current.tripVersion },
        5,
      );
      expect(premature.status).toBe(409);
      await adminPool.query(
        'update app.consignments set is_cargo_ready=true where id=$1',
        [cargo[1]],
      );
      expect(
        (
          await ok(
            await send(
              `/driver/trips/${trip}/pool-execution`,
              undefined,
              5,
              'GET',
            ),
            200,
          )
        ).waiting,
      ).toBe(false);
      expect(
        (
          await send(
            `/driver/trips/${trip}/deliver`,
            { evidenceId: evidenceIds[0] },
            5,
          )
        ).status,
      ).toBe(409);
      const code = await ok(
        await send(`/consignments/${cargo[1]}/pickup-code`, {}, 2),
      );
      await ok(
        await send(
          `/driver/trips/${trip}/consignments/${cargo[1]}/verify-pickup-otp`,
          { otp: code.code },
          5,
        ),
        200,
      );
      await adminPool.query(
        "insert into app.load_events(trip_id,consignment_id,driver_id,kind,planned_weight_kg,actual_weight_kg,planned_package_count,actual_package_count,status,evidence_id) values($1,$2,$3,'LOAD',1000,1000,10,10,'RECORDED',$4)",
        [trip, cargo[1], driver, await photo('LOADING')],
      );
      expect(
        (
          await send(
            `/driver/trips/${trip}/pool-stops/${current.nextStop.id}/complete`,
            { expectedTripVersion: current.tripVersion - 1 },
            5,
          )
        ).status,
      ).toBe(409);
      await ok(
        await send(
          `/driver/trips/${trip}/pool-stops/${current.nextStop.id}/complete`,
          { expectedTripVersion: current.tripVersion },
          5,
        ),
      );
      const loadedRemoval = await send('/fleet/pooling/preview', {
        ...input,
        operation: 'REMOVE',
      });
      expect(loadedRemoval.status).toBe(409);
      expect((await loadedRemoval.json()).error.code).toBe(
        'PICKUP_ALREADY_STARTED',
      );
      for (let j = 0; j < 2; j++)
        await adminPool.query(
          `insert into app.load_event_items(load_event_id,order_item_id,planned_quantity,actual_quantity)
      select id,$3,1000,1000 from app.load_events where trip_id=$1 and consignment_id=$2 and kind='LOAD'`,
          [trip, cargo[j], itemIds[j]],
        );
      for (let n = 0; n < (releaseLast ? 2 : count); n++) {
        if (n === 1 && count === 3) {
          // Reuse capacity only after an independently verified and signed-off drop.
          const history = await adminPool.query(
            "select s.* from app.route_stops s where s.trip_id=$1 and exists(select 1 from app.trip_events e where e.trip_id=s.trip_id and e.kind='POOL_STOP_COMPLETED' and e.details->>'stopId'=s.id::text) order by s.sequence",
            [trip],
          );
          const allocations = await adminPool.query(
            "select m.* from app.trip_leg_consignments m join app.route_legs l on l.id=m.leg_id where l.trip_id=$1 and exists(select 1 from app.trip_events e where e.trip_id=l.trip_id and e.kind='POOL_STOP_COMPLETED' and e.details->>'stopId'=l.to_stop_id::text) order by m.leg_id,m.consignment_id",
            [trip],
          );
          const priceC = await ok(
            await send(`/orders/${orders[2]}/platform-freight`, {}, 4),
            201,
          );
          await ok(
            await send(
              `/orders/${orders[2]}/accept-freight`,
              { estimateIds: [priceC[0].id] },
              4,
            ),
            200,
          );
          await adminPool.query(
            "update app.consignments set is_cargo_ready=false,status='PENDING' where id=$1",
            [cargo[2]],
          );
          if (releaseLast) {
            await adminPool.query(
              "update app.consignments set scheduled_delivery_at=now()+interval '1 hour' where id=$1",
              [cargo[0]],
            );
            await adminPool.query(
              "update app.consignments set target_pickup_at=now()+interval '2 hours' where id=$1",
              [cargo[2]],
            );
          }
          const nextInput = { ...input, requestId: requests[2] };
          const nextPreview = await ok(
            await send('/fleet/pooling/preview', nextInput),
            200,
          );
          expect(nextPreview.readinessUncertain).toBe(true);
          const nextClaim = {
            ...nextInput,
            previewId: nextPreview.previewId,
            expectedTripVersion: nextPreview.tripVersion,
            expectedCargoVersion: nextPreview.cargoVersion,
            expectedFreightEstimateId: nextPreview.freightEstimateId,
            physicalFitConfirmed: true,
          };
          await ok(await send('/fleet/pooling/claim', nextClaim), 201);
          expect(
            (
              await adminPool.query(
                'select * from app.route_stops where id=any($1::uuid[]) order by sequence',
                [history.rows.map((s) => s.id)],
              )
            ).rows,
          ).toEqual(history.rows);
          expect(
            (
              await adminPool.query(
                'select * from app.trip_leg_consignments where leg_id=any($1::uuid[]) order by leg_id,consignment_id',
                [allocations.rows.map((a) => a.leg_id)],
              )
            ).rows,
          ).toEqual(allocations.rows);
          await expect(
            actorContext.run(users[0]!, () =>
              pool.query('update app.route_stops set address=$2 where id=$1', [
                history.rows[0].id,
                JSON.stringify({
                  ...originB,
                  address: 'Tampered completed gate',
                }),
              ]),
            ),
          ).rejects.toMatchObject({ code: '23514' });
          const third = await ok(
            await send(
              `/driver/trips/${trip}/pool-execution`,
              undefined,
              5,
              'GET',
            ),
            200,
          );
          if (allocations.rows.length)
            await expect(
              actorContext.run(users[0]!, () =>
                pool.query(
                  'insert into app.trip_leg_consignments(leg_id,consignment_id,allocated_minor) values($1,$2,0)',
                  [allocations.rows[0].leg_id, cargo[2]],
                ),
              ),
            ).rejects.toMatchObject({ code: '23514' });
          if (releaseLast) {
            expect(third.nextStop.dropConsignmentIds).toEqual([cargo[0]]);
          } else {
            expect(third.nextStop.pickupConsignmentIds).toEqual([cargo[2]]);
            expect(third.waiting).toBe(true);
            await adminPool.query(
              'update app.consignments set is_cargo_ready=true where id=$1',
              [cargo[2]],
            );
            const pin = await ok(
              await send(`/consignments/${cargo[2]}/pickup-code`, {}, 2),
            );
            await ok(
              await send(
                `/driver/trips/${trip}/consignments/${cargo[2]}/verify-pickup-otp`,
                { otp: pin.code },
                5,
              ),
              200,
            );
            await adminPool.query(
              "insert into app.load_events(trip_id,consignment_id,driver_id,kind,planned_weight_kg,actual_weight_kg,planned_package_count,actual_package_count,status,evidence_id) values($1,$2,$3,'LOAD',1000,1000,10,10,'RECORDED',$4)",
              [trip, cargo[2], driver, await photo('LOADING')],
            );
            await adminPool.query(
              "insert into app.load_event_items(load_event_id,order_item_id,planned_quantity,actual_quantity) select id,$3,1000,1000 from app.load_events where trip_id=$1 and consignment_id=$2 and kind='LOAD'",
              [trip, cargo[2], itemIds[2]],
            );
            await ok(
              await send(
                `/driver/trips/${trip}/pool-stops/${third.nextStop.id}/complete`,
                { expectedTripVersion: third.tripVersion },
                5,
              ),
            );
            const totals = await adminPool.query(
              'select consignment_id,sum(allocated_minor)::text as total from app.trip_leg_consignments m join app.route_legs l on l.id=m.leg_id where l.trip_id=$1 group by consignment_id',
              [trip],
            );
            expect(
              totals.rows.find((x) => x.consignment_id === cargo[0]).total,
            ).toBe(amountA);
            expect(
              totals.rows.find((x) => x.consignment_id === cargo[1]).total,
            ).toBe(amountB);
            expect(
              totals.rows.find((x) => x.consignment_id === cargo[2]).total,
            ).toBe(priceC[0].amount_minor);
          }
        }
        const step = await ok(
            await send(
              `/driver/trips/${trip}/pool-execution`,
              undefined,
              5,
              'GET',
            ),
            200,
          ),
          stop = step.nextStop,
          c = stop.dropConsignmentIds[0],
          i = cargo.indexOf(c),
          buyerActor = i === 0 ? 3 : 4;
        // A receipt code cannot be issued or accepted before this order's unload/proof.
        expect(
          (
            await send(
              `/trips/${trip}/consignments/${c}/delivery-code`,
              {},
              buyerActor,
            )
          ).status,
        ).toBe(409);
        expect(
          (
            await send(
              `/driver/trips/${trip}/consignments/${c}/verify-delivery-otp`,
              { otp: '123456', evidenceId: evidenceIds[0] },
              5,
            )
          ).status,
        ).toBe(409);
        const unloadingEvidence = await photo('UNLOADING');
        const initial = await ok(
          await send(
            `/driver/trips/${trip}/load-events`,
            {
              consignmentId: c,
              kind: 'UNLOAD',
              actualWeightKg: 1000,
              actualPackageCount: 10,
              evidenceId: unloadingEvidence,
              items: [{ orderItemId: itemIds[i], actualQuantity: 100 }],
            },
            5,
          ),
        );
        expect(initial.status).toBe('REVIEW_REQUIRED');
        const correction = {
          consignmentId: c,
          kind: 'UNLOAD',
          actualWeightKg: 1000,
          actualPackageCount: 10,
          evidenceId: unloadingEvidence,
          items: [{ orderItemId: itemIds[i], actualQuantity: 1000 }],
          correction: {
            eventId: initial.id,
            expectedRevision: 0,
            reason: 'Correct typo: delivered 1000 KG, not 100 KG',
          },
        };
        expect(
          (
            await send(
              `/driver/trips/${trip}/load-events`,
              correction,
              buyerActor,
            )
          ).status,
        ).toBeGreaterThanOrEqual(400);
        expect(
          (
            await send(
              `/driver/trips/${trip}/load-events`,
              {
                ...correction,
                items: [{ orderItemId: itemIds[1 - i], actualQuantity: 1000 }],
              },
              5,
            )
          ).status,
        ).toBe(400);
        expect(
          (
            await send(
              `/driver/trips/${trip}/load-events`,
              {
                ...correction,
                correction: { ...correction.correction, reason: 'x' },
              },
              5,
            )
          ).status,
        ).toBe(400);
        await expect(
          actorContext.run(users[5]!, () =>
            pool.query(
              `update app.load_events set status='RESOLVED',resolution_note='Driver must not self-resolve',resolved_by=$2,resolved_at=now() where id=$1`,
              [initial.id, users[5]],
            ),
          ),
        ).rejects.toThrow('Invalid load event resolution');
        const partial = await ok(
          await send(
            `/driver/trips/${trip}/load-events`,
            {
              ...correction,
              items: [{ orderItemId: itemIds[i], actualQuantity: 900 }],
            },
            5,
          ),
        );
        expect(partial.status).toBe('REVIEW_REQUIRED');
        expect(partial.correction_revision).toBe(1);
        correction.correction.expectedRevision = 1;
        const correctionKey = randomUUID();
        const corrected = await ok(
          await send(
            `/driver/trips/${trip}/load-events`,
            correction,
            5,
            'POST',
            correctionKey,
          ),
        );
        expect(corrected.status).toBe('RECORDED');
        expect(corrected.correction_revision).toBe(2);
        expect(
          (
            await ok(
              await send(
                `/driver/trips/${trip}/load-events`,
                correction,
                5,
                'POST',
                correctionKey,
              ),
            )
          ).id,
        ).toBe(initial.id);
        expect(
          (await send(`/driver/trips/${trip}/load-events`, correction, 5))
            .status,
        ).toBe(409);
        const history = await adminPool.query(
          'select previous_snapshot,reason from app.load_event_corrections where load_event_id=$1 order by revision',
          [initial.id],
        );
        expect(history.rows).toHaveLength(2);
        expect(
          Number(history.rows[0].previous_snapshot.items[0].actual_quantity),
        ).toBe(100);
        expect(history.rows[0].reason).toBe(correction.correction.reason);
        expect(
          Number(history.rows[1].previous_snapshot.items[0].actual_quantity),
        ).toBe(900);
        const unaudited = await actorContext.run(users[5]!, () =>
          pool.query(
            'update app.load_event_items set actual_quantity=999 where load_event_id=$1',
            [initial.id],
          ),
        );
        expect(unaudited.rowCount).toBe(0);
        const unassessed = await actorContext.run(users[5]!, () =>
          pool.query(
            "update app.load_weight_assessments set classification='ABOVE' where load_event_id=$1",
            [initial.id],
          ),
        );
        expect(unassessed.rowCount).toBe(0);
        const readback = await ok(
          await send(`/consignments/${c}/load-events`, undefined, 5, 'GET'),
          200,
        );
        expect(
          Number(
            readback.find((e: any) => e.id === initial.id).items[0]
              .actual_quantity,
          ),
        ).toBe(1000);
        const proof = await photo('DELIVERY');
        await ok(
          await send(
            `/driver/trips/${trip}/pool-stops/${stop.id}/complete`,
            { expectedTripVersion: step.tripVersion, evidenceId: proof },
            5,
          ),
        );
        expect(
          (
            await adminPool.query(
              'select duty_status from app.drivers where id=$1',
              [driver],
            )
          ).rows[0].duty_status,
        ).toBe('on_trip');
        if (n === 0) {
          const statuses = await adminPool.query(
            'select id,status from app.consignments where id=any($1::uuid[])',
            [cargo],
          );
          expect(
            statuses.rows.find(
              (x) => x.id !== c && cargo.slice(0, 2).includes(x.id),
            ).status,
          ).toBe('IN_TRANSIT');
          expect(
            (
              await adminPool.query(
                'select status from app.trips where id=$1',
                [trip],
              )
            ).rows[0].status,
          ).toBe('IN_PROGRESS');
        }
        expect(
          (
            await send(
              `/trips/${trip}/consignments/${c}/confirm-delivery`,
              {},
              buyerActor,
            )
          ).status,
        ).toBe(409);
        const readiness = async () =>
          (
            await ok(
              await send(
                `/driver/trips/${trip}/pool-execution`,
                undefined,
                5,
                'GET',
              ),
              200,
            )
          ).consignments.find((row: any) => row.id === c);
        const issue = () =>
          send(
            `/trips/${trip}/consignments/${c}/delivery-code`,
            {},
            buyerActor,
          );
        const expectBlocked = async () => {
          const response = await issue();
          expect(response.status).toBe(409);
          expect((await response.json()).error.code).toBe(
            'DELIVERY_EVIDENCE_NOT_READY',
          );
          expect((await readiness()).receiptReady).toBe(false);
        };
        await adminPool.query(
          "update app.load_events set status='REVIEW_REQUIRED' where id=$1",
          [initial.id],
        );
        await expectBlocked();
        await adminPool.query(
          "update app.load_events set status='RECORDED' where id=$1",
          [initial.id],
        );
        await adminPool.query(
          'delete from app.load_event_items where load_event_id=$1',
          [initial.id],
        );
        await expectBlocked();
        await adminPool.query(
          'insert into app.load_event_items(load_event_id,order_item_id,planned_quantity,actual_quantity) values($1,$2,1000,1000)',
          [initial.id, itemIds[i]],
        );
        for (const photoId of [unloadingEvidence, proof]) {
          await adminPool.query(
            "update app.media_assets set status='PENDING' where id=(select media_asset_id from app.evidence_records where id=$1)",
            [photoId],
          );
          await expectBlocked();
          await adminPool.query(
            "update app.media_assets set status='READY' where id=(select media_asset_id from app.evidence_records where id=$1)",
            [photoId],
          );
        }
        expect((await readiness()).receiptReady).toBe(true);
        const orderReceipt = async () =>
          (
            await ok(
              await send(`/orders/${orders[i]}`, undefined, buyerActor, 'GET'),
              200,
            )
          ).consignments.find((row: any) => row.id === c);
        expect((await orderReceipt()).delivery_receipt_ready).toBe(true);
        expect((await orderReceipt()).delivery_receipt_verified_at).toBeNull();
        const unrelated = await actorContext.run(users[i === 0 ? 4 : 3]!, () =>
          pool.query(
            'select app.consignment_delivery_receipt_ready($1,$2) as ready',
            [trip, c],
          ),
        );
        expect(unrelated.rows[0].ready).toBe(false);
        expect((await readiness()).receiptVerifiedAt).toBeNull();
        const receiver = await ok(
          await send(
            `/trips/${trip}/consignments/${c}/delivery-code`,
            {},
            buyerActor,
          ),
        );
        const timing = (await orderReceipt()).delivery_code_state;
        expect(timing).toMatchObject({
          consignmentId: c,
          tripId: trip,
          challengeId: receiver.challengeId,
          codeState: 'ACTIVE',
        });
        expect(Date.parse(timing.reissueAt) - Date.parse(timing.issuedAt)).toBe(
          60000,
        );
        expect(Date.parse(timing.expiresAt) - Date.parse(timing.issuedAt)).toBe(
          300000,
        );
        expect(timing).not.toHaveProperty('code');
        expect(timing).not.toHaveProperty('code_hash');
        await adminPool.query(
          "update app.media_assets set status='PENDING' where id=(select media_asset_id from app.evidence_records where id=$1)",
          [proof],
        );
        const blockedVerify = await send(
          `/driver/trips/${trip}/consignments/${c}/verify-delivery-otp`,
          { otp: receiver.code, evidenceId: proof },
          5,
        );
        expect(blockedVerify.status).toBe(409);
        expect((await blockedVerify.json()).error.code).toBe(
          'DELIVERY_EVIDENCE_NOT_READY',
        );
        expect((await readiness()).receiptVerifiedAt).toBeNull();
        await adminPool.query(
          "update app.media_assets set status='READY' where id=(select media_asset_id from app.evidence_records where id=$1)",
          [proof],
        );
        // Expiry, revocation and exhausted attempts never consume a receipt.
        for (const patch of [
          "expires_at=now()-interval '1 second'",
          'revoked_at=now()',
          'attempts=5',
        ]) {
          await adminPool.query(
            `update app.delivery_handoff_codes set ${patch} where trip_id=$1 and consignment_id=$2 and consumed_at is null`,
            [trip, c],
          );
          expect((await orderReceipt()).delivery_code_state.codeState).toBe(
            patch.startsWith('expires_at')
              ? 'EXPIRED'
              : patch.startsWith('revoked_at')
                ? 'REVOKED'
                : 'EXHAUSTED',
          );
          const denied = await send(
            `/driver/trips/${trip}/consignments/${c}/verify-delivery-otp`,
            { otp: receiver.code, evidenceId: proof },
            5,
          );
          expect(denied.status).toBe(403);
          expect(
            (
              await adminPool.query(
                'select status from app.consignments where id=$1',
                [c],
              )
            ).rows[0].status,
          ).toBe('DELIVERY_PENDING_CONFIRMATION');
          expect(
            (
              await adminPool.query(
                'select count(*)::int as n from app.delivery_pin_receipts where consignment_id=$1',
                [c],
              )
            ).rows[0].n,
          ).toBe(0);
          await adminPool.query(
            "update app.delivery_handoff_codes set expires_at=now()+interval '5 minutes',revoked_at=null,attempts=0 where trip_id=$1 and consignment_id=$2 and consumed_at is null",
            [trip, c],
          );
        }
        await ok(
          await send(
            `/driver/trips/${trip}/consignments/${c}/verify-delivery-otp`,
            { otp: receiver.code, evidenceId: proof },
            5,
          ),
          200,
        );
        expect((await readiness()).receiptVerifiedAt).toBeTruthy();
        expect((await orderReceipt()).delivery_code_state.codeState).toBe(
          'VERIFIED',
        );
        expect(
          (await orderReceipt()).delivery_receipt_verified_at,
        ).toBeTruthy();
        const repeated = await issue();
        expect(repeated.status).toBe(409);
        expect((await repeated.json()).error.code).toBe(
          'INVALID_DELIVERY_STATE',
        );

        expect(
          (
            await send(
              `/driver/trips/${trip}/load-events`,
              {
                ...correction,
                correction: { ...correction.correction, expectedRevision: 2 },
              },
              5,
            )
          ).status,
        ).toBeGreaterThanOrEqual(400);
        expect(
          (
            await send(
              `/trips/${trip}/consignments/${c}/confirm-delivery`,
              {},
              buyerActor === 3 ? 4 : 3,
            )
          ).status,
        ).toBe(404);
        const persistedReceipt = (
          await adminPool.query(
            'select status from app.consignments where id=$1',
            [c],
          )
        ).rows[0];
        expect(persistedReceipt.status).toBe('DELIVERED');
        const replayed = await Promise.all(
          [0, 1].map(() =>
            send(
              `/driver/trips/${trip}/consignments/${c}/verify-delivery-otp`,
              { otp: receiver.code, evidenceId: proof },
              5,
            ),
          ),
        );
        for (const replay of replayed)
          expect(await ok(replay, 200)).toMatchObject({
            consignmentId: c,
            consignmentStatus: 'DELIVERED',
            buyerSignoffRequired: false,
            replayed: true,
          });
        await ok(
          await send(
            `/trips/${trip}/consignments/${c}/confirm-delivery`,
            {},
            buyerActor,
          ),
          200,
        );
        const proofRequest = await adminPool.query<{ count: number }>(
          `select count(*)::int as count from app.outbox_events
         where kind='E_POD_GENERATION_REQUESTED' and aggregate_id=$1
           and payload->>'tripId'=$2`,
          [c, trip],
        );
        expect(proofRequest.rows[0]!.count).toBe(1);
      }
      if (releaseLast) {
        const before = await ok(
          await send(
            `/driver/trips/${trip}/pool-execution`,
            undefined,
            5,
            'GET',
          ),
          200,
        );
        expect(before.nextStop.pickupConsignmentIds).toEqual([cargo[2]]);
        expect(
          (
            await adminPool.query(
              'select duty_status from app.drivers where id=$1',
              [driver],
            )
          ).rows[0].duty_status,
        ).toBe('on_trip');
        const selection = {
          ...input,
          requestId: requests[2],
          operation: 'REMOVE',
        };
        const p = await ok(
          await send('/fleet/pooling/preview', selection),
          200,
        );
        await ok(
          await send('/fleet/pooling/claim', {
            ...selection,
            previewId: p.previewId,
            expectedTripVersion: p.tripVersion,
            expectedCargoVersion: p.cargoVersion,
            expectedFreightEstimateId: p.freightEstimateId,
            physicalFitConfirmed: true,
            operatorReviewNote:
              'Release delayed unpicked cargo after all carried loads completed.',
          }),
          201,
        );
        await assertRouteNotice('REMOVE', 'Pickup released from your route');
        expect(
          (
            await adminPool.query(
              'select duty_status from app.drivers where id=$1',
              [driver],
            )
          ).rows[0].duty_status,
        ).toBe('on_duty');
        expect(
          (
            await adminPool.query(
              'select status from app.driver_assignments where id=$1',
              [assignment],
            )
          ).rows[0].status,
        ).toBe('COMPLETED');
      }
      expect(
        (
          await adminPool.query('select status from app.trips where id=$1', [
            trip,
          ])
        ).rows[0].status,
      ).toBe('DELIVERED');
      expect(
        (
          await adminPool.query(
            'select id,status from app.consignments where id=any($1::uuid[])',
            [cargo],
          )
        ).rows
          .filter((x) => !releaseLast || x.id !== cargo[2])
          .every((x) => x.status === 'DELIVERED'),
      ).toBe(true);
      expect(
        (
          await actorContext.run(users[3]!, () =>
            pool.query(
              'select * from app.pool_route_revisions where trip_id=$1',
              [trip],
            ),
          )
        ).rowCount,
      ).toBe(count === 3 ? (releaseLast ? 7 : 6) : 1);
    } catch (error) {
      console.error(
        'Pool acceptance failed before cleanup',
        error instanceof Error ? error.message : 'Unknown error',
      );
      throw error;
    } finally {
      config.EWAY_GATE_ENABLED = oldEway;
      config.NODE_ENV = originalNodeEnv;
      await new Promise<void>((resolve) => server.close(() => resolve()));
      const cleanup = await adminPool.connect();
      try {
        await cleanup.query('begin');
        await cleanup.query(
          'delete from app.delivery_pin_receipts where trip_id=$1',
          [trip],
        );
        await cleanup.query(
          'delete from app.notifications where auth_user_id=any($1::text[])',
          [users],
        );
        await cleanup.query(
          'delete from app.delivery_proof_documents where trip_id=$1',
          [trip],
        );
        await cleanup.query(
          'delete from app.manual_document_reviews where reviewer_user_id=$1',
          [users[6]],
        );
        await cleanup.query(
          'delete from app.vehicle_documents where vehicle_id=$1',
          [vehicle],
        );
        await cleanup.query(
          'delete from app.driver_kyc_assets where driver_id=$1',
          [driver],
        );
        await cleanup.query(
          'delete from app.outbox_events where aggregate_id=any($1::uuid[])',
          [ids],
        );
        await cleanup.query(
          'delete from app.action_confirmations where actor_user_id=any($1::text[])',
          [users],
        );
        await cleanup.query(
          'delete from app.idempotency_records where actor_user_id=any($1::text[])',
          [users],
        );
        await cleanup.query(
          'delete from app.pool_opportunity_dismissals where fleet_business_id=$1',
          [fleet],
        );
        await cleanup.query(
          'delete from app.pool_route_previews where trip_id=$1',
          [trip],
        );
        await cleanup.query(
          'delete from app.pool_route_revisions where trip_id=$1',
          [trip],
        );
        await cleanup.query(
          'delete from app.delivery_handoff_codes where trip_id=$1',
          [trip],
        );
        await cleanup.query(
          'delete from app.pickup_handoff_codes where trip_id=$1',
          [trip],
        );
        await cleanup.query('delete from app.trip_events where trip_id=$1', [
          trip,
        ]);
        await cleanup.query(
          'delete from app.load_weight_assessments where load_event_id in(select id from app.load_events where trip_id=$1)',
          [trip],
        );
        await cleanup.query(
          'delete from app.load_event_corrections where load_event_id in(select id from app.load_events where trip_id=$1)',
          [trip],
        );
        await cleanup.query(
          'delete from app.load_event_items where load_event_id in(select id from app.load_events where trip_id=$1)',
          [trip],
        );
        await cleanup.query('delete from app.load_events where trip_id=$1', [
          trip,
        ]);
        await cleanup.query(
          'delete from app.evidence_records where trip_id=$1',
          [trip],
        );
        await cleanup.query('delete from app.media_assets where trip_id=$1', [
          trip,
        ]);
        await cleanup.query(
          'delete from app.driver_location_pings where trip_id=$1',
          [trip],
        );
        await cleanup.query(
          'delete from app.resource_reservations where assignment_id=$1 or assignment_id in(select id from app.driver_assignments where trip_id=$2)',
          [assignment, trip],
        );
        await cleanup.query(
          'delete from app.driver_assignments where trip_id=$1',
          [trip],
        );
        await cleanup.query(
          'delete from app.trip_leg_consignments where leg_id in(select id from app.route_legs where trip_id=$1)',
          [trip],
        );
        await cleanup.query('delete from app.route_legs where trip_id=$1', [
          trip,
        ]);
        await cleanup.query('delete from app.route_stops where trip_id=$1', [
          trip,
        ]);
        await cleanup.query(
          'delete from app.trip_consignments where trip_id=$1',
          [trip],
        );
        await cleanup.query(
          'delete from app.vehicle_capacity_holds where transport_request_id=any($1::uuid[])',
          [requests],
        );
        await cleanup.query('delete from app.trips where id=$1', [trip]);
        await cleanup.query(
          'delete from app.driver_sessions where driver_id=$1',
          [driver],
        );
        await cleanup.query('delete from app.drivers where id=$1', [driver]);
        await cleanup.query(
          'delete from app.transport_requests where id=any($1::uuid[])',
          [requests],
        );
        await cleanup.query(
          'delete from app.freight_estimates where consignment_id=any($1::uuid[])',
          [cargo],
        );
        await cleanup.query(
          'update app.consignments set packing_version=null where id=any($1::uuid[])',
          [cargo],
        );
        await cleanup.query(
          'delete from app.consignment_packing_versions where consignment_id=any($1::uuid[])',
          [cargo],
        );
        await cleanup.query(
          'delete from app.consignments where id=any($1::uuid[])',
          [cargo],
        );
        await cleanup.query(
          'delete from app.order_items where id=any($1::uuid[])',
          [itemIds],
        );
        await cleanup.query(
          'delete from app.product_lots where id=any($1::uuid[])',
          [lots],
        );
        await cleanup.query('delete from app.orders where id=any($1::uuid[])', [
          orders,
        ]);
        await cleanup.query('delete from app.vehicles where id=$1', [vehicle]);
        await cleanup.query(
          'delete from app.fleet_service_corridors where fleet_business_id=$1',
          [fleet],
        );
        await cleanup.query(
          'delete from app.subscriptions where business_id=$1',
          [fleet],
        );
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
          'delete from app.notifications where auth_user_id=any($1::text[])',
          [users],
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
    }
  },
  300000,
);
