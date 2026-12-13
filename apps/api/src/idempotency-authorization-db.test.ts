import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import express from 'express';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { actorContext, adminPool, authPool, pool } from './db.js';
import {
  asyncRoute,
  errorHandler,
  requireBusiness,
  type AuthedRequest,
} from './http.js';
import { idempotent } from './idempotency.js';
import {
  assertIsolatedAdminFixture,
  isolatedFixtureRoster,
} from './isolated-admin-fixture.js';

assertIsolatedAdminFixture();
const user = randomUUID(),
  outsider = randomUUID(),
  business = randomUUID();
const key = randomUUID();
let effects = 0,
  base = '';
let server: ReturnType<ReturnType<typeof express>['listen']>;
const body = { businessId: business };
const call = (selectedKey = key, suffix = '', scope = 'vendor', actor = user) =>
  fetch(`${base}/write${suffix}`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'idempotency-key': selectedKey,
      'x-test-scope': scope,
      'x-test-actor': actor,
    },
    body: JSON.stringify(body),
  });
beforeAll(async () => {
  for (const id of [user, outsider])
    await adminPool.query(
      'insert into better_auth."user"(id,name,email) values($1,$2,$3)',
      [id, 'Replay fixture', `${id}@example.test`],
    );
  await adminPool.query(
    "insert into app.businesses(id,public_ref,name,kind,created_by) values($1,$2,'Replay fixture','VENDOR',$3)",
    [business, `REPLAY-${business}`, user],
  );
  await adminPool.query(
    "insert into app.business_memberships(business_id,auth_user_id,role) values($1,$2,'OWNER')",
    [business, user],
  );
  await adminPool.query(
    "insert into app.business_capabilities(business_id,capability) values($1,'SELLER')",
    [business],
  );
  const app = express();
  app.use(express.json());
  app.use((r, _s, n) => {
    const current = r.header('x-test-actor')!;
    actorContext.run(current, () => {
      (r as AuthedRequest).actor = {
        userId: current,
        sessionId: 'replay-fixture',
        sessionCreatedAt: new Date(),
        appScope: r.header('x-test-scope') as 'vendor',
      };
      n();
    });
  });
  app.post(
    '/write',
    idempotent('REPLAY_FIXTURE'),
    asyncRoute(async (r, s) => {
      await requireBusiness(
        (r as AuthedRequest).actor,
        business,
        'SELLER',
        true,
      );
      await pool.query(
        'update app.businesses set self_dispatch_enabled=true where id=$1',
        [business],
      );
      effects++;
      s.status(201).json({
        data: { id: business, privateValue: 'controlled-private-response' },
      });
    }),
  );
  app.use(errorHandler);
  server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  if (!address || typeof address === 'string') throw Error('Test port missing');
  base = `http://127.0.0.1:${address.port}`;
});
afterAll(async () => {
  if (server) await new Promise<void>((r) => server.close(() => r()));
  await adminPool.query(
    'delete from app.idempotency_records where actor_user_id=any($1::text[])',
    [[user, outsider]],
  );
  await adminPool.query(
    'delete from app.business_capabilities where business_id=$1',
    [business],
  );
  await adminPool.query(
    'delete from app.business_memberships where business_id=$1',
    [business],
  );
  await adminPool.query('delete from app.businesses where id=$1', [business]);
  await adminPool.query(
    'delete from better_auth."user" where id=any($1::text[])',
    [[user, outsider]],
  );
  await Promise.all([adminPool.end(), authPool.end(), pool.end()]);
});
it('replays the exact successful response without executing a second write', async () => {
  const first = await call();
  expect(first.status).toBe(201);
  const saved = await first.json();
  const retry = await call();
  expect(retry.status).toBe(201);
  expect(await retry.json()).toEqual(saved);
  expect(effects).toBe(1);
});
it.each([
  [
    "update app.business_memberships set status='REVOKED' where business_id=$1",
    "update app.business_memberships set status='ACTIVE' where business_id=$1",
  ],
  [
    "update app.business_memberships set role='MEMBER' where business_id=$1",
    "update app.business_memberships set role='OWNER' where business_id=$1",
  ],
  [
    "update app.business_capabilities set status='SUSPENDED' where business_id=$1",
    "update app.business_capabilities set status='ACTIVE' where business_id=$1",
  ],
  [
    "update app.businesses set status='SUSPENDED' where id=$1",
    "update app.businesses set status='ACTIVE' where id=$1",
  ],
])(
  'hides cached private data after authorization changes (%s)',
  async (change, restore) => {
    try {
      await adminPool.query(change, [business]);
      const replay = await call();
      expect(replay.status).toBe(409);
      expect(await replay.json()).toMatchObject({
        error: { code: 'IDEMPOTENCY_ACCESS_CHANGED' },
      });
      expect(effects).toBe(1);
    } finally {
      await adminPool.query(restore, [business]);
    }
  },
);
it('does not cross app scopes or query contexts, and denies another account', async () => {
  for (const [suffix, scope] of [
    ['?businessId=another', 'vendor'],
    ['', 'fleet'],
  ]) {
    const replay = await call(key, suffix, scope);
    expect(replay.status).toBe(409);
    expect(await replay.json()).toMatchObject({
      error: { code: 'IDEMPOTENCY_ACCESS_CHANGED' },
    });
  }
  expect((await call(key, '', 'vendor', outsider)).status).toBe(403);
  expect(effects).toBe(1);
});
it('fails closed on historical snapshots and preserves unknown-outcome claims', async () => {
  const saved = (
    await adminPool.query(
      'select response_body,request_hash from app.idempotency_records where actor_user_id=$1 and key=$2',
      [user, key],
    )
  ).rows[0];
  try {
    await adminPool.query(
      'update app.idempotency_records set response_body=$3 where actor_user_id=$1 and key=$2',
      [user, key, JSON.stringify(saved.response_body.body)],
    );
    expect((await call()).status).toBe(409);
  } finally {
    await adminPool.query(
      'update app.idempotency_records set response_body=$3 where actor_user_id=$1 and key=$2',
      [user, key, JSON.stringify(saved.response_body)],
    );
  }
  const pending = randomUUID();
  await adminPool.query(
    "insert into app.idempotency_records(actor_user_id,operation,key,request_hash,created_at) values($1,'REPLAY_FIXTURE',$2,$3,now()-interval '2 minutes')",
    [user, pending, saved.request_hash],
  );
  const retry = await call(pending);
  expect(retry.status).toBe(409);
  expect(await retry.json()).toMatchObject({
    error: { code: 'REQUEST_RECONCILIATION_REQUIRED' },
  });
  expect(effects).toBe(1);
});

it('rejects cached output after Driver session revocation or independent KYC withdrawal', async () => {
  const fleet = randomUUID(),
    driver = randomUUID(),
    driverKey = randomUUID();
  try {
    await adminPool.query(
      "insert into app.businesses(id,public_ref,name,kind,created_by) values($1,$2,'Replay Fleet fixture','FLEET_OWNER',$3)",
      [fleet, `REPLAY-${fleet}`, user],
    );
    await adminPool.query(
      "insert into app.business_memberships(business_id,auth_user_id,role) values($1,$2,'OWNER')",
      [fleet, user],
    );
    await adminPool.query(
      "insert into app.drivers(id,public_ref,owner_business_id,auth_user_id,full_name,phone_e164,status,kyc_status) values($1,$2,$3,$4,'Replay Driver fixture',$5,'ACTIVE','APPROVED')",
      [
        driver,
        `REPLAY-${driver}`,
        fleet,
        user,
        `+91${String(BigInt('0x' + driver.replaceAll('-', '').slice(0, 12)) % 10000000000n).padStart(10, '0')}`,
      ],
    );
    await adminPool.query(
      "insert into app.driver_sessions(driver_id,auth_session_id) values($1,'replay-fixture')",
      [driver],
    );
    expect((await call(driverKey)).status).toBe(201);
    expect((await call(driverKey)).status).toBe(201);
    const before = effects;
    await adminPool.query(
      'update app.driver_sessions set active=false,revoked_at=now() where driver_id=$1',
      [driver],
    );
    expect((await call(driverKey)).status).toBe(409);
    await adminPool.query(
      'update app.driver_sessions set active=true,revoked_at=null where driver_id=$1',
      [driver],
    );
    await adminPool.query(
      "update app.drivers set kyc_status='PENDING' where id=$1",
      [driver],
    );
    expect((await call(driverKey)).status).toBe(409);
    expect(effects).toBe(before);
  } finally {
    await adminPool.query(
      'delete from app.driver_sessions where driver_id=$1',
      [driver],
    );
    await adminPool.query('delete from app.drivers where id=$1', [driver]);
    await adminPool.query(
      'delete from app.business_memberships where business_id=$1',
      [fleet],
    );
    await adminPool.query('delete from app.businesses where id=$1', [fleet]);
  }
});

it('preserves repeated query value order while normalizing distinct key order', async () => {
  const orderedKey = randomUUID();
  expect((await call(orderedKey, '?z=1&selection=a&selection=b')).status).toBe(
    201,
  );
  const before = effects;
  expect((await call(orderedKey, '?selection=a&selection=b&z=1')).status).toBe(
    201,
  );
  const changed = await call(orderedKey, '?selection=b&selection=a&z=1');
  expect(changed.status).toBe(409);
  expect(await changed.json()).toMatchObject({
    error: { code: 'IDEMPOTENCY_ACCESS_CHANGED' },
  });
  expect(effects).toBe(before);
});

it('invalidates saved output when an approved Admin identity loses its verified role', async () => {
  const email = '007rohanprasad@gmail.com';
  const previous = (
    await adminPool.query(
      'select active from app.platform_admin_roster where email=$1',
      [email],
    )
  ).rows[0];
  try {
    await isolatedFixtureRoster(adminPool, [`${user}@example.test`], ['ADMIN']);
    await adminPool.query(
      'update better_auth."user" set "emailVerified"=true where id=$1',
      [user],
    );
    const adminKey = randomUUID();
    expect((await call(adminKey)).status).toBe(201);
    const before = effects;
    await adminPool.query(
      'update better_auth."user" set "emailVerified"=false where id=$1',
      [user],
    );
    const retry = await call(adminKey);
    expect(retry.status).toBe(409);
    expect(await retry.json()).toMatchObject({
      error: { code: 'IDEMPOTENCY_ACCESS_CHANGED' },
    });
    expect(effects).toBe(before);
  } finally {
    await adminPool.query(
      'update better_auth."user" set email=$2,"emailVerified"=false where id=$1',
      [user, `${user}@example.test`],
    );
    if (previous)
      await adminPool.query(
        'update app.platform_admin_roster set active=$2 where email=$1',
        [email, previous.active],
      );
  }
});
