import { randomUUID } from 'node:crypto';
import express from 'express';
import { afterAll, expect, it } from 'vitest';
import { actorContext, adminPool, authPool, pool } from './db.js';
import { errorHandler, type AuthedRequest } from './http.js';
import platform from './routes/platform.js';
import {
  assertIsolatedAdminFixture,
  isolatedFixtureRoster,
} from './isolated-admin-fixture.js';

assertIsolatedAdminFixture();

const owner = randomUUID();
const operator = randomUUID();
const outsider = randomUUID();
const userIds = [owner, operator, outsider];
const businessIds = [randomUUID(), randomUUID()];
const orderIds = [randomUUID(), randomUUID()];
const driverIds = [randomUUID(), randomUUID()];
const caseIds = [randomUUID(), randomUUID()];
const app = express();
app.use(express.json());
app.use((request, _response, next) => {
  const actorId =
    { owner, operator, outsider }[
      request.header('x-test-actor') ?? 'outsider'
    ] ?? outsider;
  actorContext.run(actorId, () => {
    (request as AuthedRequest).actor = {
      userId: actorId,
      sessionId: randomUUID(),
      sessionCreatedAt: new Date(),
    };
    next();
  });
});
app.use(platform, errorHandler);
const server = app.listen(0);
const address = server.address();
if (!address || typeof address === 'string') throw new Error('No test port');
const base = `http://127.0.0.1:${address.port}/platform`;
const get = (path: string, actor: 'owner' | 'operator' | 'outsider') =>
  fetch(`${base}${path}`, { headers: { 'x-test-actor': actor } });
const post = (
  path: string,
  actor: 'owner' | 'operator' | 'outsider',
  body: object,
  key = randomUUID(),
) =>
  fetch(`${base}${path}`, {
    method: 'POST',
    headers: {
      'x-test-actor': actor,
      'content-type': 'application/json',
      'idempotency-key': key,
    },
    body: JSON.stringify(body),
  });

afterAll(async () => {
  await adminPool.query(
    'delete from app.platform_case_notes where case_id=any($1::uuid[])',
    [caseIds],
  );
  await adminPool.query(
    'delete from app.platform_case_triage where case_id=any($1::uuid[])',
    [caseIds],
  );
  await adminPool.query(
    'delete from app.platform_audit where actor_user_id=any($1::text[])',
    [userIds],
  );
  await adminPool.query(
    'delete from app.platform_staff where auth_user_id=any($1::text[])',
    [userIds],
  );
  await adminPool.query(
    'delete from app.platform_admin_roster where email=any($1::text[])',
    [[`${owner}@example.test`, `${operator}@example.test`]],
  );
  await adminPool.query(
    'delete from app.driver_support_requests where id=any($1::uuid[])',
    [caseIds],
  );
  await adminPool.query('delete from app.drivers where id=any($1::uuid[])', [
    driverIds,
  ]);
  await adminPool.query('delete from app.orders where id=any($1::uuid[])', [
    orderIds,
  ]);
  await adminPool.query(
    'delete from app.business_memberships where business_id=any($1::uuid[])',
    [businessIds],
  );
  await adminPool.query('delete from app.businesses where id=any($1::uuid[])', [
    businessIds,
  ]);
  await adminPool.query(
    'delete from better_auth."user" where id=any($1::text[])',
    [userIds],
  );
  await new Promise<void>((resolve) => server.close(() => resolve()));
  await Promise.all([pool.end(), authPool.end(), adminPool.end()]);
});

it('denies business owners and outsiders, isolates staff roles, audits access and preserves replay semantics', async () => {
  for (const [index, id] of userIds.entries())
    await adminPool.query(
      'insert into better_auth."user"(id,name,email,"emailVerified") values($1,$2,$3,true)',
      [id, `Platform fixture ${index}`, `${id}@example.test`],
    );
  await isolatedFixtureRoster(
    adminPool,
    [`${owner}@example.test`, `${operator}@example.test`],
    ['SUPER_ADMIN', 'ADMIN'],
  );
  for (const [index, id] of businessIds.entries()) {
    await adminPool.query(
      "insert into app.businesses(id,public_ref,name,kind,created_by) values($1,$2,$3,'VENDOR',$4)",
      [id, `ADM-BIZ-${id}`, `Business ${index}`, outsider],
    );
    await adminPool.query(
      "insert into app.business_memberships(business_id,auth_user_id,role) values($1,$2,'OWNER')",
      [id, outsider],
    );
    await adminPool.query(
      'insert into app.orders(id,public_ref,buyer_business_id,goods_subtotal_minor,total_minor,advance_due_minor) values($1,$2,$3,0,0,0)',
      [orderIds[index], `ADM-ORD-${orderIds[index]}`, id],
    );
    await adminPool.query(
      "insert into app.drivers(id,public_ref,owner_business_id,full_name,phone_e164,status) values($1,$2,$3,'Platform test driver',$4,'ACTIVE')",
      [
        driverIds[index],
        `ADM-DRIVER-${driverIds[index]}`,
        id,
        `+91${driverIds[index]!.replaceAll('-', '').slice(0, 10).replace(/[a-f]/g, '1')}`,
      ],
    );
    await adminPool.query(
      "insert into app.driver_support_requests(id,client_request_id,auth_user_id,driver_id,category,subject,description) values($1,$2,$3,$4,'general','Platform test support','Need help with a test journey')",
      [caseIds[index], randomUUID(), outsider, driverIds[index]],
    );
  }
  await adminPool.query(
    "insert into app.platform_staff(auth_user_id,role) values($1,'PLATFORM_OWNER')",
    [outsider],
  );
  expect((await get('/me', 'outsider')).status).toBe(403);
  expect((await get('/me', 'operator')).status).toBe(200);
  const assignees = await get('/assignees', 'operator');
  expect(assignees.status).toBe(200);
  expect(
    (await assignees.json()).data.some(
      (row: { user_id: string }) => row.user_id === owner,
    ),
  ).toBe(true);
  expect((await get('/audit', 'operator')).status).toBe(403);
  for (const id of orderIds) {
    const lookup = await get(`/lookup?type=order&ref=${id}`, 'operator');
    expect(lookup.status).toBe(200);
    expect((await lookup.json()).data.record.id).toBe(id);
  }
  const overview = await get('/overview', 'operator');
  expect(overview.status).toBe(200);
  const cases = await get('/cases?kind=SUPPORT', 'operator');
  expect(cases.status).toBe(200);
  const visible = (await cases.json()).data as { id: string }[];
  expect(caseIds.every((id) => visible.some((row) => row.id === id))).toBe(
    true,
  );
  const assignKey = randomUUID();
  const assign = {
    action: 'ASSIGN',
    assignedTo: operator,
    reason: 'Assign test support request',
  };
  const replay = await post(
    `/cases/SUPPORT/${caseIds[0]}/triage`,
    'operator',
    assign,
    assignKey,
  );
  expect(replay.status).toBe(200);
  expect(
    (
      await post(
        `/cases/SUPPORT/${caseIds[0]}/triage`,
        'operator',
        assign,
        assignKey,
      )
    ).status,
  ).toBe(200);
  expect(
    (
      await post(
        `/cases/SUPPORT/${caseIds[0]}/triage`,
        'operator',
        { ...assign, assignedTo: owner },
        assignKey,
      )
    ).status,
  ).toBe(409);
  const concurrentKey = randomUUID();
  const simultaneous = await Promise.all([
    post(
      `/cases/SUPPORT/${caseIds[1]}/triage`,
      'operator',
      assign,
      concurrentKey,
    ),
    post(
      `/cases/SUPPORT/${caseIds[1]}/triage`,
      'operator',
      assign,
      concurrentKey,
    ),
  ]);
  expect(simultaneous.map((response) => response.status)).toEqual([200, 200]);
  expect(
    (await Promise.all(simultaneous.map((response) => response.json())))
      .map((body) => body.data.replayed)
      .sort(),
  ).toEqual([false, true]);
  expect(
    (
      await post(`/cases/SUPPORT/${caseIds[0]}/triage`, 'operator', {
        action: 'NOTE',
        body: 'Contact driver after next check-in',
        reason: 'Record follow-up action',
      })
    ).status,
  ).toBe(200);
  const detail = await get(`/cases/SUPPORT/${caseIds[0]}`, 'operator');
  expect(detail.status).toBe(200);
  expect((await detail.json()).data).toMatchObject({
    assignedTo: operator,
    notes: [{ body: 'Contact driver after next check-in' }],
  });
  expect((await get(`/cases/SUPPORT/${caseIds[0]}`, 'outsider')).status).toBe(
    403,
  );
  const audit = await get('/audit', 'owner');
  expect(audit.status).toBe(200);
  expect(
    (await audit.json()).data.some(
      (row: { action: string }) => row.action === 'LOOKUP',
    ),
  ).toBe(true);
  const account = await get(
    `/staff?email=${encodeURIComponent('007rohanprasad@gmail.com')}`,
    'owner',
  );
  expect(account.status).toBe(200);
  expect((await account.json()).data.user_id).toBe(operator);
  expect(
    (
      await get(
        `/staff?email=${encodeURIComponent(`${outsider}@example.test`)}`,
        'owner',
      )
    ).status,
  ).toBe(200);
  const grant = {
    userId: operator,
    role: 'ADMIN',
    active: false,
    reason: 'Pause approved admin access',
  };
  expect((await post('/staff', 'operator', grant)).status).toBe(403);
  expect(
    (await post('/staff', 'owner', { ...grant, userId: outsider })).status,
  ).toBe(403);
  const key = randomUUID();
  expect((await post('/staff', 'owner', grant, key)).status).toBe(200);
  expect((await post('/staff', 'owner', grant, key)).status).toBe(200);
  expect(
    (await post('/staff', 'owner', { ...grant, active: true }, key)).status,
  ).toBe(409);
  expect((await get('/me', 'operator')).status).toBe(403);
  expect(
    (
      await post('/staff', 'owner', {
        ...grant,
        active: true,
        reason: 'Restore approved admin access',
      })
    ).status,
  ).toBe(200);
  expect((await get('/me', 'operator')).status).toBe(200);
  expect((await get('/me', 'outsider')).status).toBe(403);
  expect(
    (
      await post('/staff', 'owner', {
        userId: owner,
        role: 'ADMIN',
        active: true,
        reason: 'Attempt to promote another super admin',
      })
    ).status,
  ).toBe(403);
  expect(
    (
      await post('/staff', 'owner', {
        ...grant,
        userId: owner,
        role: 'SUPER_ADMIN',
        active: false,
      })
    ).status,
  ).toBe(409);
  expect((await get('/me', 'owner')).status).toBe(200);
}, 30_000);
