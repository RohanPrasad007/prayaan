import { randomUUID } from 'node:crypto';
import { afterAll, expect, it } from 'vitest';
import { actorContext, adminPool, authPool, pool } from './db.js';

const dispatcherId = randomUUID();
const otherUserId = randomUUID();
const businessA = randomUUID();
const businessB = randomUUID();
const sharedNotice = randomUUID();
const businessBNotice = randomUUID();
const sosNotice = randomUUID();
const driverId = randomUUID();

afterAll(async () => {
  await adminPool.query(
    'delete from app.notifications where id = any($1::uuid[])',
    [[sharedNotice, businessBNotice, sosNotice]],
  );
  await adminPool.query('delete from app.drivers where id=$1', [driverId]);
  await adminPool.query(
    'delete from app.business_memberships where business_id = any($1::uuid[])',
    [[businessA, businessB]],
  );
  await adminPool.query(
    'delete from app.business_capabilities where business_id = any($1::uuid[])',
    [[businessA, businessB]],
  );
  await adminPool.query(
    'delete from app.businesses where id = any($1::uuid[])',
    [[businessA, businessB]],
  );
  await adminPool.query(
    'delete from better_auth."user" where id = any($1::text[])',
    [[dispatcherId, otherUserId]],
  );
  await Promise.all([pool.end(), authPool.end(), adminPool.end()]);
});

it('keeps Fleet read state independent for two businesses and hides it from another account', async () => {
  await adminPool.query(
    `insert into better_auth."user" (id,name,email) values
     ($1,'Fleet dispatcher',$2),($3,'Other account',$4)`,
    [
      dispatcherId,
      `${dispatcherId}@example.test`,
      otherUserId,
      `${otherUserId}@example.test`,
    ],
  );
  for (const [businessId, name] of [
    [businessA, 'Fleet A'],
    [businessB, 'Fleet B'],
  ]) {
    await adminPool.query(
      `insert into app.businesses (id,public_ref,name,kind,created_by)
       values ($1,$2,$3,'FLEET_OWNER',$4)`,
      [businessId, `BIZ-${businessId}`, name, dispatcherId],
    );
    await adminPool.query(
      `insert into app.business_capabilities (business_id,capability)
       values ($1,'FLEET_OPERATOR')`,
      [businessId],
    );
    await adminPool.query(
      `insert into app.business_memberships (business_id,auth_user_id,role)
       values ($1,$2,'OWNER')`,
      [businessId, dispatcherId],
    );
  }
  await adminPool.query(
    `insert into app.notifications (id,auth_user_id,kind,payload) values
     ($1,$3,'TEST','{}'),($2,$3,'TEST','{}')`,
    [sharedNotice, businessBNotice, dispatcherId],
  );
  await adminPool.query(
    `insert into app.fleet_notification_inbox (notification_id,fleet_business_id) values
     ($1,$3),($1,$4),($2,$4)`,
    [sharedNotice, businessBNotice, businessA, businessB],
  );

  const read = (actorId: string, businessId: string) =>
    actorContext.run(actorId, () =>
      pool.query<{ notification_id: string; read_at: string | null }>(
        `select notification_id,read_at from app.fleet_notification_inbox
       where fleet_business_id=$1 order by notification_id`,
        [businessId],
      ),
    );
  expect(
    (await read(dispatcherId, businessA)).rows.map(
      (row) => row.notification_id,
    ),
  ).toEqual([sharedNotice]);
  expect((await read(dispatcherId, businessB)).rows).toHaveLength(2);
  expect((await read(otherUserId, businessA)).rows).toEqual([]);
  expect((await read(otherUserId, businessB)).rows).toEqual([]);

  await actorContext.run(dispatcherId, () =>
    pool.query(
      `update app.fleet_notification_inbox set read_at=now()
     where notification_id=$1 and fleet_business_id=$2`,
      [sharedNotice, businessA],
    ),
  );
  expect((await read(dispatcherId, businessA)).rows[0]?.read_at).not.toBeNull();
  expect(
    (await read(dispatcherId, businessB)).rows.every(
      (row) => row.read_at === null,
    ),
  ).toBe(true);
  const accountWide = await actorContext.run(dispatcherId, () =>
    pool.query('select read_at from app.notifications where id=$1', [
      sharedNotice,
    ]),
  );
  expect(accountWide.rows[0].read_at).toBeNull();

  await adminPool.query(
    `insert into app.drivers
     (id,public_ref,owner_business_id,auth_user_id,full_name,phone_e164,status)
     values ($1,$2,$3,$4,'Test driver','+919999999991','ACTIVE')`,
    [driverId, `DRV-${driverId}`, businessA, otherUserId],
  );
  await actorContext.run(otherUserId, () =>
    pool.query(
      `insert into app.notifications (id,auth_user_id,kind,payload)
     values ($1,$2,'DRIVER_SOS',$3)`,
      [sosNotice, dispatcherId, JSON.stringify({ driverId })],
    ),
  );
  const sosTargets = await adminPool.query(
    'select fleet_business_id from app.fleet_notification_inbox where notification_id=$1',
    [sosNotice],
  );
  expect(sosTargets.rows.map((row) => row.fleet_business_id)).toEqual([
    businessA,
  ]);
});
