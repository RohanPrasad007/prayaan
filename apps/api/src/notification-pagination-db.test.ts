import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import express from 'express';
import { expect, it, afterAll } from 'vitest';
import { actorContext, adminPool, authPool, pool } from './db.js';
import { errorHandler, type AuthedRequest } from './http.js';
import commercial from './routes/commercial.js';
import { assertIsolatedAdminFixture } from './isolated-admin-fixture.js';
assertIsolatedAdminFixture();
afterAll(async () => {
  await Promise.all([adminPool.end(), authPool.end(), pool.end()]);
});

it('counts the complete inbox, pages tied timestamps, isolates A/B and keeps account read state independent', async () => {
  const user = randomUUID(),
    outsider = randomUUID(),
    businesses = [randomUUID(), randomUUID()];
  const app = express();
  app.use(express.json());
  app.use((r, _s, n) => {
    const current = r.header('x-test-outsider') ? outsider : user;
    actorContext.run(current, () => {
      (r as AuthedRequest).actor = {
        userId: current,
        sessionId: 'notification-page-fixture',
        sessionCreatedAt: new Date(),
        appScope: 'fleet',
      };
      n();
    });
  });
  app.use(commercial, errorHandler);
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  if (!address || typeof address === 'string') throw Error('No port');
  const base = `http://127.0.0.1:${address.port}`;
  const read = (path: string, foreign = false) =>
    fetch(base + path, {
      headers: foreign ? { 'x-test-outsider': 'yes' } : {},
    });
  const feed = (id: string) => `/fleet-businesses/${id}/notifications`;
  try {
    for (const id of [user, outsider])
      await adminPool.query(
        'insert into better_auth."user"(id,name,email) values($1,$2,$3)',
        [id, 'Notification fixture', `${id}@example.test`],
      );
    for (const id of businesses) {
      await adminPool.query(
        "insert into app.businesses(id,public_ref,name,kind,created_by) values($1,$2,'Notification fixture','FLEET_OWNER',$3)",
        [id, `NOTICE-${id}`, user],
      );
      await adminPool.query(
        "insert into app.business_memberships(business_id,auth_user_id,role) values($1,$2,'OWNER')",
        [id, user],
      );
      await adminPool.query(
        "insert into app.business_capabilities(business_id,capability) values($1,'FLEET_OPERATOR')",
        [id],
      );
    }
    await adminPool.query(
      `with created as(insert into app.notifications(auth_user_id,kind,created_at) select $1,'CONTROLLED_NOTICE',now() from generate_series(1,100) returning id) insert into app.fleet_notification_inbox(notification_id,fleet_business_id,read_at) select id,$2,now() from created`,
      [user, businesses[0]],
    );
    for (const id of businesses)
      await adminPool.query(
        `with created as(insert into app.notifications(auth_user_id,kind,created_at) values($1,'DRIVER_SOS',now()-interval '1 day') returning id) insert into app.fleet_notification_inbox(notification_id,fleet_business_id) select id,$2 from created`,
        [user, id],
      );
    const first = await read(feed(businesses[0]!));
    expect(first.status).toBe(200);
    const page = await first.json();
    expect(page.unreadCount).toBe(1);
    expect(page.data).toHaveLength(100);
    expect(
      page.data.every((n: { read_at: string | null }) => n.read_at !== null),
    ).toBe(true);
    expect(page.pageInfo.nextCursor).toEqual(expect.any(String));
    const older = await (
      await read(feed(businesses[0]!) + `?cursor=${page.pageInfo.nextCursor}`)
    ).json();
    expect(older.data).toHaveLength(1);
    expect(older.data[0].kind).toBe('DRIVER_SOS');
    expect(older.unreadCount).toBe(1);
    expect(older.pageInfo.nextCursor).toBeNull();
    expect(new Set([...page.data, ...older.data].map((n) => n.id)).size).toBe(
      101,
    );
    expect((await read(feed(businesses[0]!), true)).status).toBe(403);
    expect((await read(feed(businesses[0]!) + '?cursor=bad')).status).toBe(400);
    expect((await read(feed(businesses[0]!) + '?limit=101')).status).toBe(400);
    await fetch(base + feed(businesses[0]!) + '/read-all', { method: 'POST' });
    expect((await (await read(feed(businesses[0]!))).json()).unreadCount).toBe(
      0,
    );
    expect((await (await read(feed(businesses[1]!))).json()).unreadCount).toBe(
      1,
    );
    const account = await (await read('/notifications')).json();
    expect(account.unreadCount).toBe(102);
    expect(account.data).toHaveLength(100);
    await fetch(base + '/notifications/read-all', { method: 'POST' });
    expect((await (await read('/notifications')).json()).unreadCount).toBe(0);
    expect((await (await read(feed(businesses[1]!))).json()).unreadCount).toBe(
      1,
    );
    expect((await (await read('/notifications', true)).json()).data).toEqual(
      [],
    );
  } finally {
    await new Promise<void>((r) => server.close(() => r()));
    await adminPool.query(
      'delete from app.notifications where auth_user_id=any($1::text[])',
      [[user, outsider]],
    );
    await adminPool.query(
      'delete from app.business_capabilities where business_id=any($1::uuid[])',
      [businesses],
    );
    await adminPool.query(
      'delete from app.business_memberships where business_id=any($1::uuid[])',
      [businesses],
    );
    await adminPool.query(
      'delete from app.businesses where id=any($1::uuid[])',
      [businesses],
    );
    await adminPool.query(
      'delete from better_auth."user" where id=any($1::text[])',
      [[user, outsider]],
    );
  }
}, 30000);
