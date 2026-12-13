import { randomUUID } from 'node:crypto';
import express from 'express';
import { afterAll, expect, it } from 'vitest';
import { actorContext, adminPool, authPool, pool } from './db.js';
import { errorHandler, type AuthedRequest } from './http.js';
import driverSupport from './routes/driver-support.js';

afterAll(async () => {
  await Promise.all([pool.end(), authPool.end(), adminPool.end()]);
});

it("stores one request per retry key and isolates another driver's history", async () => {
  const nonce = randomUUID();
  const users = [randomUUID(), randomUUID()];
  const drivers = [randomUUID(), randomUUID()];
  const sessions = [randomUUID(), randomUUID()];
  const business = randomUUID();
  const clientRequestId = randomUUID();
  const phoneBase = String(
    BigInt(`0x${nonce.replaceAll('-', '').slice(0, 12)}`) % 10_000_000_000n,
  ).padStart(10, '0');
  const app = express();
  app.use(express.json());
  app.use((request, _response, next) => {
    const index = request.header('x-test-account') === 'second' ? 1 : 0;
    actorContext.run(users[index]!, () => {
      (request as AuthedRequest).actor = {
        userId: users[index]!,
        sessionId: sessions[index]!,
        sessionCreatedAt: new Date(),
      };
      next();
    });
  });
  app.use(driverSupport, errorHandler);
  const server = app.listen(0);
  try {
    for (const [index, user] of users.entries()) {
      await adminPool.query(
        'insert into better_auth."user" (id,name,email) values ($1,$2,$3)',
        [user, `Support test ${index}`, `${nonce}-${index}@example.test`],
      );
    }
    await adminPool.query(
      "insert into app.businesses (id,public_ref,name,kind,created_by) values ($1,$2,'Support test fleet','FLEET_OWNER',$3)",
      [business, `SUPPORT-${nonce}`, users[0]],
    );
    for (const [index, driver] of drivers.entries()) {
      await adminPool.query(
        `insert into app.drivers (id,public_ref,owner_business_id,auth_user_id,full_name,phone_e164,status)
         values ($1,$2,$3,$4,$5,$6,'ACTIVE')`,
        [
          driver,
          `SUPPORT-DRIVER-${nonce}-${index}`,
          business,
          users[index],
          `Test driver ${index}`,
          `+91${phoneBase.slice(0, 9)}${index}`,
        ],
      );
      await adminPool.query(
        'insert into app.driver_sessions (driver_id,auth_session_id) values ($1,$2)',
        [driver, sessions[index]],
      );
    }
    const address = server.address();
    if (!address || typeof address === 'string')
      throw new Error('No test port');
    const base = `http://127.0.0.1:${address.port}/driver/support-requests`;
    const body = {
      clientRequestId,
      category: 'general',
      subject: 'Route help',
      description: 'Need help with my route assignment',
    };
    const post = (payload: object) =>
      fetch(base, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(payload),
      });
    const created = await post(body);
    expect(created.status).toBe(200);
    const first = await created.json();
    expect(first.replayed).toBe(false);
    expect(first.data.driver_id).toBe(drivers[0]);
    expect(first.data.status).toBe('OPEN');
    const repeated = await post(body);
    expect(repeated.status).toBe(200);
    expect(await repeated.json()).toMatchObject({
      replayed: true,
      data: { id: first.data.id },
    });
    expect((await post({ ...body, subject: 'Different issue' })).status).toBe(
      409,
    );
    expect(
      (
        await post({
          ...body,
          clientRequestId: randomUUID(),
          tripId: randomUUID(),
        })
      ).status,
    ).toBe(404);
    const ownDetail = await fetch(`${base}/${first.data.id}`);
    expect((await ownDetail.json()).data.id).toBe(first.data.id);
    const outsiderList = await fetch(base, {
      headers: { 'x-test-account': 'second' },
    });
    expect((await outsiderList.json()).data).toEqual([]);
    const outsiderDetail = await fetch(`${base}/${first.data.id}`, {
      headers: { 'x-test-account': 'second' },
    });
    expect(outsiderDetail.status).toBe(404);
    const second = await fetch(base, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        'x-test-account': 'second',
      },
      body: JSON.stringify(body),
    });
    expect(second.status).toBe(200);
    expect((await second.json()).data.driver_id).toBe(drivers[1]);
    const ownerList = await fetch(base);
    expect(
      (await ownerList.json()).data.map((row: { id: string }) => row.id),
    ).toEqual([first.data.id]);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await adminPool.query(
      'delete from app.driver_support_requests where auth_user_id=any($1::text[])',
      [users],
    );
    await adminPool.query(
      'delete from app.driver_sessions where driver_id=any($1::uuid[])',
      [drivers],
    );
    await adminPool.query('delete from app.drivers where id=any($1::uuid[])', [
      drivers,
    ]);
    await adminPool.query('delete from app.businesses where id=$1', [business]);
    await adminPool.query(
      'delete from better_auth."user" where id=any($1::text[])',
      [users],
    );
  }
});
