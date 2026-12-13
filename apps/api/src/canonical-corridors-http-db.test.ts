import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import express from 'express';
import pg from 'pg';
import { expect, it, vi } from 'vitest';
import { config } from './config.js';
const state = vi.hoisted(() => ({
  client: null as pg.Client | null,
  road: vi.fn(),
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
      await state.client!.query('rollback to savepoint http_write');
      await state.client!.query('release savepoint http_write');
      throw error;
    }
  },
}));
vi.mock('./road-routing.js', async (original) => ({
  ...(await original<typeof import('./road-routing.js')>()),
  roadRoute: state.road,
}));
import routes from './routes/fleet-corridors.js';
import { errorHandler } from './http.js';
it('runs the canonical owner/member HTTP workflow against real runtime RLS without committing fixtures or deployment DDL', async () => {
  const client = new pg.Client({
    connectionString: config.DATABASE_URL,
    connectionTimeoutMillis: 10000,
    query_timeout: 15000,
  });
  state.client = client;
  await client.connect();
  const users = [randomUUID(), randomUUID()],
    businesses = [randomUUID(), randomUUID()],
    locations = [randomUUID(), randomUUID(), randomUUID()];
  let server: ReturnType<ReturnType<typeof express>['listen']> | undefined;
  try {
    await client.query('begin');
    await client.query("set local lock_timeout='5s'");
    await client.query("set local statement_timeout='15s'");
    await client.query('grant prayaan_api to current_user');
    if (
      !(
        await client.query(
          "select exists(select 1 from information_schema.columns where table_schema='app' and table_name='fleet_service_corridors' and column_name='origin_location_id') as present",
        )
      ).rows[0].present
    )
      await client.query(
        readFileSync(
          new URL(
            '../../../infra/database/migrations/20261210016700_canonical_fleet_corridors.sql',
            import.meta.url,
          ),
          'utf8',
        ),
      );
    for (const user of users)
      await client.query(
        'insert into better_auth."user"(id,name,email)values($1,$2,$3)',
        [user, 'Corridor HTTP fixture', `${user}@example.test`],
      );
    for (const id of businesses) {
      await client.query(
        "insert into app.businesses(id,public_ref,name,kind,created_by)values($1,$2,'Corridor HTTP fixture','FLEET_OWNER',$3)",
        [id, `CORHTTP-${id}`, users[0]],
      );
      await client.query(
        "insert into app.business_memberships(business_id,auth_user_id,role)values($1,$2,'OWNER')",
        [id, users[0]],
      );
      await client.query(
        "insert into app.business_capabilities(business_id,capability)values($1,'FLEET_OPERATOR')",
        [id],
      );
    }
    for (const [index, id] of locations.entries()) {
      await client.query(
        "insert into app.business_locations(id,business_id,kind,created_by)values($1,$2,'OPERATING_BASE',$3)",
        [id, businesses[0], users[0]],
      );
      await client.query(
        `insert into app.business_location_versions(location_id,version,label,city,pin_code,address_line,latitude,longitude,source,precision,confirmation_status,created_by,confirmed_by,confirmed_at)
      values($1,1,$2,'Jaipur','302001',$2,$3,$4,'MANUAL_PIN','GATE','USER_CONFIRMED',$5,$5,now())`,
        [
          id,
          `Warehouse gate ${index}`,
          26.9 + index / 100,
          75.8 + index / 100,
          users[0],
        ],
      );
    }
    await client.query('set local role prayaan_api');
    const app = express();
    app.use(express.json());
    app.use((req, _res, next) => {
      const actor = users[req.header('x-fixture-outsider') === '1' ? 1 : 0]!;
      Object.assign(req, { actor: { userId: actor, sessionId: randomUUID() } });
      void client
        .query("select set_config('app.actor_user_id',$1,true)", [actor])
        .then(() => next(), next);
    });
    app.use(routes, errorHandler);
    server = app.listen(0);
    await once(server, 'listening');
    const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    const send = (
      path: string,
      method = 'GET',
      body?: unknown,
      outsider = false,
    ) =>
      fetch(base + path, {
        method,
        headers: {
          'content-type': 'application/json',
          ...(outsider ? { 'x-fixture-outsider': '1' } : {}),
        },
        ...(body ? { body: JSON.stringify(body) } : {}),
      });
    const body = (a: number, b: number) => ({
      fleetBusinessId: businesses[0],
      origin: { locationId: locations[a], version: 1 },
      destination: { locationId: locations[b], version: 1 },
      radiusM: 1000,
    });
    const create = await send('/fleet/corridors', 'POST', body(0, 1));
    expect(create.status, await create.clone().text()).toBe(201);
    const saved = (await create.json()).data;
    expect(saved.origin_location).toMatchObject({
      sourceLocationId: locations[0],
      sourceLocationVersion: 1,
      confirmationStatus: 'USER_CONFIRMED',
      latitude: 26.9,
      longitude: 75.8,
    });
    expect((await send('/fleet/corridors', 'POST', body(0, 2))).status).toBe(
      201,
    );
    expect((await send('/fleet/corridors', 'POST', body(1, 0))).status).toBe(
      201,
    );
    expect((await send('/fleet/corridors', 'POST', body(0, 1))).status).toBe(
      409,
    );
    const list = await send(`/fleet/corridors?businessId=${businesses[0]}`);
    expect((await list.json()).data).toHaveLength(3);
    expect(
      (
        await (
          await send(`/fleet/corridors?businessId=${businesses[1]}`)
        ).json()
      ).data,
    ).toHaveLength(0);
    expect(
      (
        await send(
          `/fleet/corridors?businessId=${businesses[0]}`,
          'GET',
          undefined,
          true,
        )
      ).status,
    ).toBe(403);
    expect(
      (
        await send('/fleet/corridors', 'POST', {
          ...body(0, 1),
          fleetBusinessId: businesses[1],
        })
      ).status,
    ).toBe(404);
    const path = `/fleet/corridors/${saved.id}`;
    expect(
      (await send(path, 'PATCH', { ...body(0, 1), expectedVersion: 99 }))
        .status,
    ).toBe(409);
    const patch = await send(path, 'PATCH', {
      ...body(0, 1),
      radiusM: 2000,
      expectedVersion: 1,
    });
    expect(patch.status, await patch.clone().text()).toBe(200);
    expect((await patch.json()).data.version).toBe(2);
    state.road.mockResolvedValue({
      distanceM: 12345,
      durationSeconds: 1200,
      provider: 'GEOAPIFY',
      profile: 'drive',
      observedAt: '2026-12-10T11:00:00Z',
      truckSafe: false,
      geometry: {
        type: 'LineString',
        coordinates: [
          [75.8, 26.9],
          [75.81, 26.91],
        ],
      },
    });
    expect(
      (
        await (
          await send(`${path}/road-route?businessId=${businesses[0]}`)
        ).json()
      ).data,
    ).toMatchObject({
      status: 'AVAILABLE',
      distanceM: 12345,
      corridorVersion: 2,
    });
    state.road.mockRejectedValueOnce(new Error('controlled quota'));
    expect(
      (
        await (
          await send(`${path}/road-route?businessId=${businesses[0]}`)
        ).json()
      ).data,
    ).toMatchObject({ status: 'UNAVAILABLE', reason: 'PROVIDER_UNAVAILABLE' });
    expect(
      (
        await send(
          `${path}?businessId=${businesses[1]}&expectedVersion=2`,
          'DELETE',
        )
      ).status,
    ).toBe(409);
    expect(
      (
        await send(
          `${path}?businessId=${businesses[0]}&expectedVersion=1`,
          'DELETE',
        )
      ).status,
    ).toBe(409);
    expect(
      (
        await send(
          `${path}?businessId=${businesses[0]}&expectedVersion=2`,
          'DELETE',
        )
      ).status,
    ).toBe(204);
  } finally {
    server?.close();
    await client.query('rollback');
    await client.end();
    state.client = null;
  }
}, 60000);
