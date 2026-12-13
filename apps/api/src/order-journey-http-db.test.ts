/** Disposable UUID-scoped identities, real runtime SQL/RLS and GET handlers; explicit cleanup. */
import { randomUUID } from 'node:crypto';
import express from 'express';
import { afterAll, expect, it, vi } from 'vitest';
import type { PoolClient } from 'pg';
const fixture = vi.hoisted(() => ({ client: null as PoolClient | null }));
vi.mock('./db.js', async (original) => {
  const actual = await original<typeof import('./db.js')>();
  return {
    ...actual,
    pool: {
      end: () => actual.pool.end(),
      query: async (...args: unknown[]) => {
        const q = fixture.client!;
        await q.query('savepoint journey_runtime');
        try {
          await q.query('set local role prayaan_api');
          await q.query("select set_config('app.actor_user_id',$1,true)", [
            actual.actorContext.getStore() ?? '',
          ]);
          return await Reflect.apply(q.query, q, args);
        } finally {
          await q.query('rollback to savepoint journey_runtime');
          await q.query('release savepoint journey_runtime');
        }
      },
    },
  };
});
import { actorContext, adminPool, authPool, pool } from './db.js';
import { assertIsolatedAdminFixture } from './isolated-admin-fixture.js';
import { errorHandler, type AuthedRequest } from './http.js';
import orders from './routes/orders.js';
afterAll(async () => {
  await Promise.all([pool.end(), adminPool.end(), authPool.end()]);
});
it('projects two exact current trips with cancelled history and blocks ambiguous/foreign readback under runtime RLS', async () => {
  assertIsolatedAdminFixture();
  const client = await adminPool.connect();
  fixture.client = client;
  const users = [randomUUID(), randomUUID(), randomUUID()],
    biz = [randomUUID(), randomUUID(), randomUUID(), randomUUID()],
    order = randomUUID(),
    cargo = [randomUUID(), randomUUID()],
    trips = [randomUUID(), randomUUID(), randomUUID(), randomUUID()],
    drivers = [randomUUID(), randomUUID()],
    vehicles = [randomUUID(), randomUUID()],
    assignments = [randomUUID(), randomUUID(), randomUUID()],
    lots = [randomUUID(), randomUUID()];
  const app = express();
  app.use(express.json());
  app.use((req, _res, next) => {
    const user = users[Number(req.header('x-test-actor') ?? 0)]!;
    actorContext.run(user, () => {
      (req as AuthedRequest).actor = {
        userId: user,
        sessionId: randomUUID(),
        sessionCreatedAt: new Date(),
      };
      next();
    });
  });
  app.use(orders, errorHandler);
  const server = app.listen(0);
  try {
    await client.query('begin');
    // Defensive readback of impossible/legacy corruption. The real uniqueness
    // guard is checked first and removed ONLY in this rollback-only fixture.
    expect(
      (
        await client.query(
          "select to_regclass('app.one_trip_per_consignment') is not null as present",
        )
      ).rows[0].present,
    ).toBe(true);
    await client.query('drop index app.one_trip_per_consignment');
    for (const user of users)
      await client.query(
        'insert into better_auth."user"(id,name,email) values($1,$2,$3)',
        [user, 'Exact trip synthetic fixture', `${user}@example.test`],
      );
    for (const [i, b] of biz.entries()) {
      await client.query(
        'insert into app.businesses(id,public_ref,name,kind,created_by) values($1,$2,$3,$4,$5)',
        [
          b,
          `BIZ-${b}`,
          'Exact trip fixture',
          i === 3 ? 'FLEET_OWNER' : 'VENDOR',
          users[i === 0 ? 0 : 1],
        ],
      );
      await client.query(
        "insert into app.business_memberships(business_id,auth_user_id,role) values($1,$2,'OWNER')",
        [b, users[i === 0 ? 0 : 1]],
      );
      await client.query(
        'insert into app.business_capabilities(business_id,capability) values($1,$2)',
        [b, i === 0 ? 'BUYER' : i === 3 ? 'FLEET_OPERATOR' : 'SELLER'],
      );
    }
    await client.query(
      "insert into app.orders(id,public_ref,buyer_business_id,goods_subtotal_minor,total_minor,advance_due_minor,status) values($1,$2,$3,0,0,0,'DELIVERY_PENDING_CONFIRMATION')",
      [order, `ORD-${order}`, biz[0]],
    );
    for (const [i, c] of cargo.entries())
      await client.query(
        "insert into app.consignments(id,public_ref,order_id,seller_business_id,status) values($1,$2,$3,$4,'DELIVERY_PENDING_CONFIRMATION')",
        [c, `CON-${c}`, order, biz[i + 1]],
      );
    for (let i = 0; i < 2; i++) {
      await client.query(
        "insert into app.product_lots(id,public_ref,seller_business_id,title,unit_code,asking_price_minor,available_qty,minimum_order_qty,status,origin_location) values($1,$2,$3,'Assignment fixture','KG',0,1,1,'PUBLISHED','{}')",
        [lots[i], `LOT-${lots[i]}`, biz[i + 1]],
      );
      await client.query(
        "insert into app.order_items(order_id,seller_business_id,lot_id,title_snapshot,unit_code,quantity,unit_price_minor,line_total_minor) values($1,$2,$3,'Assignment fixture','KG',1,0,0)",
        [order, biz[i + 1], lots[i]],
      );
    }
    for (const [i, t] of trips.entries())
      await client.query(
        "insert into app.trips(id,public_ref,owner_business_id,status,planned_start_at,planned_end_at) values($1,$2,$3,$4,now(),now()+interval '2 hours')",
        [t, `TRIP-${t}`, biz[3], i === 0 ? 'CANCELLED' : 'IN_PROGRESS'],
      );
    await client.query(
      'insert into app.trip_consignments(trip_id,consignment_id) values($1,$2),($3,$2),($4,$5)',
      [trips[0], cargo[0], trips[1], trips[2], cargo[1]],
    );
    for (let i = 0; i < 2; i++) {
      await client.query(
        'insert into app.drivers(id,public_ref,owner_business_id,full_name,phone_e164) values($1,$2,$3,$4,$5)',
        [
          drivers[i],
          `DRV-${drivers[i]}`,
          biz[3],
          `Assignment fixture Driver ${i}`,
          `+919${String(parseInt(drivers[i]!.slice(0, 8), 16)).padStart(10, '0')}`,
        ],
      );
      await client.query(
        "insert into app.vehicles(id,public_ref,owner_business_id,registration_number,body_type,payload_kg,volume_m3,package_capacity) values($1,$2,$3,$4,'CLOSED',1000,10,10)",
        [
          vehicles[i],
          `VEH-${vehicles[i]}`,
          biz[3],
          `RJ14ZZ${String(parseInt(vehicles[i]!.slice(0, 8), 16)).slice(-4)}`,
        ],
      );
      await client.query(
        "insert into app.driver_assignments(id,trip_id,driver_id,vehicle_id,status,acknowledgement_due_at,assigned_by) values($1,$2,$3,$4,'ACKNOWLEDGED',now()+interval '1 hour',$5)",
        [assignments[i], trips[i + 1], drivers[i], vehicles[i], users[1]],
      );
    }
    await client.query(
      "insert into app.driver_assignments(id,trip_id,driver_id,vehicle_id,status,acknowledgement_due_at,assigned_by) values($1,$2,$3,$4,'REPLACED',now(),$5)",
      [assignments[2], trips[1], drivers[1], vehicles[1], users[1]],
    );

    const role = (
      await pool.query(
        "select r.rolbypassrls,pg_get_userbyid(c.relowner)=current_user as owns_table from pg_roles r cross join pg_class c join pg_namespace n on n.oid=c.relnamespace where r.rolname=current_user and n.nspname='app' and c.relname='consignments'",
      )
    ).rows[0];
    expect(role).toEqual({ rolbypassrls: false, owns_table: false });
    const acl = (
      await client.query(
        "select has_function_privilege('prayaan_api','app.order_assignment_display(uuid[])','EXECUTE') as runtime, has_function_privilege('anon','app.order_assignment_display(uuid[])','EXECUTE') as anon, has_function_privilege('authenticated','app.order_assignment_display(uuid[])','EXECUTE') as authenticated, has_function_privilege('service_role','app.order_assignment_display(uuid[])','EXECUTE') as service_role",
      )
    ).rows[0];
    expect(acl).toEqual({
      runtime: true,
      anon: false,
      authenticated: false,
      service_role: false,
    });
    const address = server.address();
    if (!address || typeof address === 'string')
      throw new Error('No fixture HTTP port');
    const get = async (path: string, actor = 0) => {
      const r = await fetch(`http://127.0.0.1:${address.port}${path}`, {
        headers: { 'x-test-actor': String(actor) },
      });
      return { status: r.status, body: await r.json() };
    };
    let response = await get(`/orders/${order}`);
    expect(response.status).toBe(200);
    expect(response.body.data.journey).toHaveLength(2);
    const a = response.body.data.journey.find(
        (j: any) => j.consignmentId === cargo[0],
      ),
      b = response.body.data.journey.find(
        (j: any) => j.consignmentId === cargo[1],
      );
    expect(a.trip.id).toBe(trips[1]);
    expect(a.tripHistory.map((t: any) => t.id)).toContain(trips[0]);
    expect(b.trip.id).toBe(trips[2]);
    expect(a.trip.assignment.id).toBe(assignments[0]);
    expect(a.trip.assignment.driver_name).toBe('Assignment fixture Driver 0');
    expect(a.trip.assignmentResolution).toBe('ACKNOWLEDGED');
    expect(a.trip.assignmentHistory).toHaveLength(2);
    expect(b.trip.assignment.id).toBe(assignments[1]);
    expect(b.trip.assignment.driver_name).toBe('Assignment fixture Driver 1');
    expect(a.trip.assignment).not.toHaveProperty('phone_e164');
    const sellerView = await get(`/orders/${order}?businessId=${biz[1]}`, 1);
    expect(sellerView.status).toBe(200);
    expect(sellerView.body.data.journey).toHaveLength(1);
    expect(sellerView.body.data.journey[0].trip.assignment.id).toBe(
      assignments[0],
    );
    const outsider = await actorContext.run(users[2]!, () =>
      pool.query('select * from app.order_assignment_display($1::uuid[])', [
        cargo,
      ]),
    );
    expect(outsider.rows).toHaveLength(0);
    const noActor = await pool.query(
      'select * from app.order_assignment_display($1::uuid[])',
      [cargo],
    );
    expect(noActor.rows).toHaveLength(0);
    const privateRoster = await actorContext.run(users[0]!, () =>
      pool.query('select id from app.drivers where id=any($1::uuid[])', [
        drivers,
      ]),
    );
    expect(privateRoster.rows).toHaveLength(0);
    expect(a.orderId).toBe(order);
    expect(a.tripResolution).toEqual({ state: 'RESOLVED', tripId: trips[1] });
    expect((await get(`/orders/${order}`, 2)).status).toBe(404);
    await client.query(
      'insert into app.trip_consignments(trip_id,consignment_id) values($1,$2)',
      [trips[3], cargo[1]],
    );
    response = await get(`/orders/${order}`);
    const ambiguous = response.body.data.journey.find(
      (j: any) => j.consignmentId === cargo[1],
    );
    expect(ambiguous.trip).toBeNull();
    expect(ambiguous.tripResolution.state).toBe('AMBIGUOUS');
    expect(ambiguous.tripHistory).toHaveLength(2);
    response = await get(`/orders/${order}/tracking`);
    expect(response.status).toBe(200);
    const tracking = response.body.data.consignments.find(
      (c: any) => c.consignmentId === cargo[1],
    );
    expect(tracking.tripId).toBeNull();
    expect(tracking.location).toBeNull();
    expect(tracking.tripResolution.state).toBe('AMBIGUOUS');
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await client.query('rollback');
    fixture.client = null;
    client.release();
  }
}, 60000);
