import { randomUUID } from 'node:crypto';
import express from 'express';
import { afterAll, expect, it } from 'vitest';
import { actorContext, adminPool, authPool, pool } from './db.js';
import { errorHandler, type AuthedRequest } from './http.js';
import appContext, { selectBusinessContext } from './routes/app-context.js';

afterAll(async () => {
  await Promise.all([pool.end(), authPool.end(), adminPool.end()]);
});

it('selects only the eligible app business, never the first unrelated membership', () => {
  const vendor = {
    id: randomUUID(),
    name: 'Vendor A',
    kind: 'VENDOR',
    business_status: 'ACTIVE',
    membership_status: 'ACTIVE',
    capabilities: ['BUYER'],
  };
  const fleet = {
    ...vendor,
    id: randomUUID(),
    name: 'Fleet B',
    kind: 'FLEET_OWNER',
    capabilities: ['FLEET_OPERATOR'],
  };
  expect(
    selectBusinessContext([fleet, vendor], 'vendor').context?.businessId,
  ).toBe(vendor.id);
  expect(
    selectBusinessContext([vendor, fleet], 'fleet').context?.businessId,
  ).toBe(fleet.id);
  expect(
    selectBusinessContext([vendor, { ...vendor, id: randomUUID() }], 'vendor')
      .state,
  ).toBe('AMBIGUOUS');
  expect(
    selectBusinessContext(
      [vendor, { ...vendor, id: randomUUID() }],
      'vendor',
      vendor.id,
    ).context?.businessId,
  ).toBe(vendor.id);
  expect(
    selectBusinessContext(
      [{ ...vendor, membership_status: 'SUSPENDED' }],
      'vendor',
    ).state,
  ).toBe('ACCESS_DENIED');
});

it('returns only actor-owned app context and preserves suspended state', async () => {
  const users = [randomUUID(), randomUUID()];
  const businesses = [randomUUID(), randomUUID(), randomUUID()];
  const driverId = randomUUID();
  const app = express();
  app.use((request, _response, next) => {
    const actor = Number(request.header('x-test-actor') ?? 0);
    actorContext.run(users[actor]!, () => {
      (request as AuthedRequest).actor = {
        userId: users[actor]!,
        sessionId: randomUUID(),
        sessionCreatedAt: new Date(),
      };
      next();
    });
  });
  app.use(appContext, errorHandler);
  const server = app.listen(0);
  try {
    for (const user of users)
      await adminPool.query(
        'insert into better_auth."user" (id,name,email) values ($1,$2,$3)',
        [user, 'Context test', `${user}@example.test`],
      );
    for (const [index, business] of businesses.entries()) {
      const owner = index === 2 ? users[1] : users[0];
      await adminPool.query(
        `insert into app.businesses (id,public_ref,name,kind,created_by,status)
         values ($1,$2,$3,$4,$5,$6)`,
        [
          business,
          `CTX-${business}`,
          `Context ${index}`,
          index === 0 ? 'VENDOR' : 'FLEET_OWNER',
          owner,
          index === 1 ? 'SUSPENDED' : 'ACTIVE',
        ],
      );
      await adminPool.query(
        `insert into app.business_memberships
         (business_id,auth_user_id,role) values ($1,$2,'OWNER')`,
        [business, owner],
      );
      await adminPool.query(
        'insert into app.business_capabilities (business_id,capability) values ($1,$2)',
        [business, index === 0 ? 'BUYER' : 'FLEET_OPERATOR'],
      );
    }
    await adminPool.query(
      `insert into app.drivers
       (id,public_ref,owner_business_id,auth_user_id,full_name,phone_e164,status)
       values ($1,$2,$3,$4,'Context driver',$5,'ACTIVE')`,
      [
        driverId,
        `CTX-DRV-${driverId}`,
        businesses[1],
        users[0],
        `+91${String(Date.now()).slice(-10)}`,
      ],
    );
    const address = server.address();
    if (!address || typeof address === 'string')
      throw new Error('No test port');
    const root = `http://127.0.0.1:${address.port}`;
    const get = (scope: string, actor: number, preferredBusinessId?: string) =>
      fetch(
        `${root}/app-context/${scope}${preferredBusinessId ? `?preferredBusinessId=${preferredBusinessId}` : ''}`,
        { headers: { 'x-test-actor': String(actor) } },
      );
    const vendor = await get('vendor', 0);
    expect(vendor.status).toBe(200);
    expect((await vendor.json()).data).toMatchObject({
      app: 'vendor',
      state: 'READY',
      context: { businessId: businesses[0], capabilities: ['BUYER'] },
    });
    const fleet = await get('fleet', 0);
    expect((await fleet.json()).data).toMatchObject({
      state: 'ACCESS_DENIED',
      context: null,
    });
    const forged = await get('vendor', 1, businesses[0]);
    expect((await forged.json()).data).toMatchObject({
      state: 'ONBOARDING_REQUIRED',
      context: null,
    });
    const driver = await get('driver', 0);
    expect((await driver.json()).data).toMatchObject({
      state: 'SUSPENDED',
      context: null,
    });
    const outsiderDriver = await get('driver', 1);
    expect((await outsiderDriver.json()).data.state).toBe(
      'INVITATION_REQUIRED',
    );
  } finally {
    const cleanup = await adminPool.connect();
    try {
      await cleanup.query('begin');
      await cleanup.query('delete from app.drivers where id=$1', [driverId]);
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
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
