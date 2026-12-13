/** Disposable loopback only: actual bounded pool, actor transactions and RLS. */
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import express from 'express';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { actorContext, adminPool, authPool, pool, transaction } from './db.js';
import {
  asyncRoute,
  errorHandler,
  requireBusiness,
  type Actor,
} from './http.js';
import { assertIsolatedAdminFixture } from './isolated-admin-fixture.js';

assertIsolatedAdminFixture();
const users = Array.from({ length: 6 }, () => randomUUID());
const businesses = Array.from({ length: 4 }, () => randomUUID());
const originalMax = pool.options.max;
const originalTimeout = pool.options.connectionTimeoutMillis;
pool.options.max = 4;
pool.options.connectionTimeoutMillis = 1000;
let server: Server | undefined;
let base = '';
const actor = (index: number): Actor => ({
  userId: users[index]!,
  sessionId: randomUUID(),
  sessionCreatedAt: new Date(),
  appScope: 'vendor',
});

beforeAll(async () => {
  const runtime = await pool.query(
    'select current_user as role,rolbypassrls,rolsuper from pg_roles where rolname=current_user',
  );
  expect(runtime.rows[0]).toMatchObject({
    role: 'prayaan_api',
    rolbypassrls: false,
    rolsuper: false,
  });
  for (const id of users)
    await adminPool.query(
      'insert into better_auth."user"(id,name,email) values($1,$2,$3)',
      [id, 'Authorization fixture', `${id}@example.test`],
    );
  for (const [i, id] of businesses.entries()) {
    await adminPool.query(
      "insert into app.businesses(id,public_ref,name,kind,created_by) values($1,$2,'Authorization fixture','VENDOR',$3)",
      [id, `BIZ-${id}`, users[i]],
    );
    await adminPool.query(
      "insert into app.business_memberships(business_id,auth_user_id,role) values($1,$2,'OWNER')",
      [id, users[i]],
    );
    await adminPool.query(
      "insert into app.business_capabilities(business_id,capability) values($1,'SELLER')",
      [id],
    );
  }
  await adminPool.query(
    "insert into app.business_memberships(business_id,auth_user_id,role) values($1,$2,'MEMBER')",
    [businesses[0], users[4]],
  );
}, 30000);

afterAll(async () => {
  if (server)
    await new Promise<void>((resolve, reject) =>
      server!.close((error) => (error ? reject(error) : resolve())),
    );
  await adminPool.query(
    'delete from app.business_capabilities where business_id=any($1::uuid[])',
    [businesses],
  );
  await adminPool.query(
    'delete from app.business_memberships where business_id=any($1::uuid[])',
    [businesses],
  );
  await adminPool.query('delete from app.businesses where id=any($1::uuid[])', [
    businesses,
  ]);
  await adminPool.query(
    'delete from better_auth."user" where id=any($1::text[])',
    [users],
  );
  pool.options.max = originalMax;
  pool.options.connectionTimeoutMillis = originalTimeout;
  await Promise.all([pool.end(), adminPool.end(), authPool.end()]);
}, 30000);

it('completes four concurrent HTTP writes with every runtime connection occupied, without a nested checkout', async () => {
  let arrived = 0;
  let release!: () => void;
  const ready = new Promise<void>((resolve) => {
    release = resolve;
  });
  const pids = new Set<number>();
  const app = express();
  app.post(
    '/controlled-write/:index',
    asyncRoute(async (request, response) => {
      const index = Number(request.params.index),
        current = actor(index);
      await actorContext.run(current.userId, () =>
        transaction(async (client) => {
          pids.add(
            (await client.query('select pg_backend_pid() as pid')).rows[0].pid,
          );
          if (++arrived === 4) release();
          await ready;
          await requireBusiness(
            current,
            businesses[index]!,
            'SELLER',
            true,
            client,
          );
          const changed = await client.query(
            'update app.businesses set self_dispatch_enabled=true where id=$1 returning id',
            [businesses[index]],
          );
          expect(changed.rowCount).toBe(1);
        }),
      );
      response.json({ saved: true });
    }),
  );
  app.use(errorHandler);
  server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  const started = performance.now();
  const results = await Promise.all(
    businesses.map((_, i) =>
      fetch(`${base}/controlled-write/${i}`, {
        method: 'POST',
        signal: AbortSignal.timeout(5000),
      }),
    ),
  );
  expect(results.map((r) => r.status)).toEqual([200, 200, 200, 200]);
  expect(pids.size).toBe(4);
  expect(performance.now() - started).toBeLessThan(5000);
  expect(pool.waitingCount).toBe(0);
  const saved = await adminPool.query(
    'select self_dispatch_enabled from app.businesses where id=any($1::uuid[])',
    [businesses],
  );
  expect(saved.rows.every((r) => r.self_dispatch_enabled)).toBe(true);
}, 15000);

it('rolls back an earlier permitted write when cross-business authorization is denied', async () => {
  await adminPool.query(
    'update app.businesses set self_dispatch_enabled=false where id=$1',
    [businesses[0]],
  );
  const current = actor(0);
  await expect(
    actorContext.run(current.userId, () =>
      transaction(async (client) => {
        await client.query(
          'update app.businesses set self_dispatch_enabled=true where id=$1',
          [businesses[0]],
        );
        await requireBusiness(current, businesses[1]!, 'SELLER', true, client);
      }),
    ),
  ).rejects.toMatchObject({ status: 403, code: 'FORBIDDEN' });
  expect(
    (
      await adminPool.query(
        'select self_dispatch_enabled from app.businesses where id=$1',
        [businesses[0]],
      )
    ).rows[0].self_dispatch_enabled,
  ).toBe(false);
  expect(
    (
      await pool.query(
        "select current_setting('app.actor_user_id',true) as actor",
      )
    ).rows[0].actor || '',
  ).toBe('');
});

it('preserves nontransaction allow/deny behavior and member versus owner checks', async () => {
  const current = actor(0);
  await expect(
    actorContext.run(current.userId, () =>
      requireBusiness(current, businesses[0]!, 'SELLER', true),
    ),
  ).resolves.toBeUndefined();
  await expect(
    actorContext.run(current.userId, () =>
      requireBusiness(current, businesses[1]!, 'SELLER'),
    ),
  ).rejects.toMatchObject({ status: 403 });
  const member = actor(4);
  await actorContext.run(member.userId, () =>
    transaction(async (client) => {
      await expect(
        requireBusiness(member, businesses[0]!, 'SELLER', false, client),
      ).resolves.toBeUndefined();
      await expect(
        requireBusiness(member, businesses[0]!, 'SELLER', true, client),
      ).rejects.toMatchObject({ status: 403 });
    }),
  );
});

it.each([
  'capability',
  'membership',
  'business',
  'portal',
  'outsider',
] as const)(
  'denies %s changes with the same transaction context',
  async (boundary) => {
    if (boundary === 'capability')
      await adminPool.query(
        "update app.business_capabilities set status='SUSPENDED' where business_id=$1",
        [businesses[0]],
      );
    if (boundary === 'membership')
      await adminPool.query(
        "update app.business_memberships set status='REVOKED' where business_id=$1 and auth_user_id=$2",
        [businesses[0], users[0]],
      );
    if (boundary === 'business')
      await adminPool.query(
        "update app.businesses set status='SUSPENDED' where id=$1",
        [businesses[0]],
      );
    const current = actor(boundary === 'outsider' ? 5 : 0);
    if (boundary === 'portal') current.appScope = 'fleet';
    try {
      await expect(
        actorContext.run(current.userId, () =>
          transaction((client) =>
            requireBusiness(current, businesses[0]!, 'SELLER', true, client),
          ),
        ),
      ).rejects.toMatchObject({ status: 403, code: 'FORBIDDEN' });
    } finally {
      await adminPool.query(
        "update app.business_capabilities set status='ACTIVE' where business_id=$1",
        [businesses[0]],
      );
      await adminPool.query(
        "update app.business_memberships set status='ACTIVE' where business_id=$1 and auth_user_id=$2",
        [businesses[0], users[0]],
      );
      await adminPool.query(
        "update app.businesses set status='ACTIVE' where id=$1",
        [businesses[0]],
      );
    }
  },
);
