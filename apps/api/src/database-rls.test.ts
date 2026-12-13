import { randomUUID } from 'node:crypto';
import { afterAll, expect, it } from 'vitest';
import { actorContext, adminPool, authPool, pool } from './db.js';

const firstUserId = randomUUID();
const secondUserId = randomUUID();
const firstNotificationId = randomUUID();
const secondNotificationId = randomUUID();

afterAll(async () => {
  await adminPool.query(
    'delete from app.notifications where id = any($1::uuid[])',
    [[firstNotificationId, secondNotificationId]],
  );
  await adminPool.query(
    'delete from better_auth."user" where id = any($1::text[])',
    [[firstUserId, secondUserId]],
  );
  await Promise.all([pool.end(), authPool.end(), adminPool.end()]);
});

it('isolates actor-owned rows through the restricted runtime role', async () => {
  await adminPool.query(
    `insert into better_auth."user" (id,name,email) values
       ($1,'First RLS actor',$2),($3,'Second RLS actor',$4)`,
    [
      firstUserId,
      `${firstUserId}@example.test`,
      secondUserId,
      `${secondUserId}@example.test`,
    ],
  );
  await adminPool.query(
    `insert into app.notifications (id,auth_user_id,kind,payload) values
       ($1,$2,'RLS_TEST','{}'),($3,$4,'RLS_TEST','{}')`,
    [firstNotificationId, firstUserId, secondNotificationId, secondUserId],
  );

  const unscoped = await pool.query<{ id: string }>(
    'select id from app.notifications where id = any($1::uuid[])',
    [[firstNotificationId, secondNotificationId]],
  );
  expect(unscoped.rows).toEqual([]);

  const firstActor = await actorContext.run(firstUserId, () =>
    pool.query<{ id: string }>(
      'select id from app.notifications where id = any($1::uuid[]) order by id',
      [[firstNotificationId, secondNotificationId]],
    ),
  );
  expect(firstActor.rows.map((row) => row.id)).toEqual([firstNotificationId]);

  const secondActor = await actorContext.run(secondUserId, () =>
    pool.query<{ id: string }>(
      'select id from app.notifications where id = any($1::uuid[]) order by id',
      [[firstNotificationId, secondNotificationId]],
    ),
  );
  expect(secondActor.rows.map((row) => row.id)).toEqual([secondNotificationId]);
});

it('keeps order dispute intake and messages inside the linked buyer and seller', async () => {
  const buyerId = randomUUID();
  const sellerId = randomUUID();
  const outsiderId = randomUUID();
  const buyerBusinessId = randomUUID();
  const sellerBusinessId = randomUUID();
  const orderId = randomUUID();
  const consignmentId = randomUUID();
  const disputeId = randomUUID();
  try {
    for (const [userId, name] of [
      [buyerId, 'Buyer'],
      [sellerId, 'Seller'],
      [outsiderId, 'Outsider'],
    ]) {
      await adminPool.query(
        'insert into better_auth."user" (id,name,email) values ($1,$2,$3)',
        [userId, name, `${userId}@example.test`],
      );
    }
    for (const [businessId, userId, label] of [
      [buyerBusinessId, buyerId, 'Buyer'],
      [sellerBusinessId, sellerId, 'Seller'],
    ]) {
      await adminPool.query(
        `insert into app.businesses (id,public_ref,name,kind,created_by)
         values ($1,$2,$3,'VENDOR',$4)`,
        [businessId, `BIZ-${businessId}`, label, userId],
      );
      await adminPool.query(
        `insert into app.business_memberships (business_id,auth_user_id,role)
         values ($1,$2,'OWNER')`,
        [businessId, userId],
      );
    }
    await adminPool.query(
      `insert into app.orders (id,public_ref,buyer_business_id,goods_subtotal_minor,total_minor,advance_due_minor)
       values ($1,$2,$3,0,0,0)`,
      [orderId, `ORD-${orderId}`, buyerBusinessId],
    );
    await adminPool.query(
      `insert into app.consignments (id,public_ref,order_id,seller_business_id)
       values ($1,$2,$3,$4)`,
      [consignmentId, `CON-${consignmentId}`, orderId, sellerBusinessId],
    );
    const mismatchedSeller = actorContext.run(buyerId, () =>
      pool.query(
        `insert into app.order_disputes (order_id,consignment_id,buyer_business_id,seller_business_id,
       reported_by_business_id,reported_by_auth_user_id,category,title,description,desired_outcome)
       values ($1,$2,$3,$4,$5,$6,'OTHER','Invalid party','A mismatched seller must be rejected.','INVESTIGATION')`,
        [
          orderId,
          consignmentId,
          buyerBusinessId,
          buyerBusinessId,
          buyerBusinessId,
          buyerId,
        ],
      ),
    );
    await expect(mismatchedSeller).rejects.toThrow();
    const inserted = await actorContext.run(buyerId, () =>
      pool.query(
        `insert into app.order_disputes (id,order_id,consignment_id,buyer_business_id,seller_business_id,
       reported_by_business_id,reported_by_auth_user_id,category,title,description,desired_outcome)
       values ($1,$2,$3,$4,$5,$6,$7,'OTHER','Damaged goods','The goods arrived damaged at delivery.','INVESTIGATION') returning id`,
        [
          disputeId,
          orderId,
          consignmentId,
          buyerBusinessId,
          sellerBusinessId,
          buyerBusinessId,
          buyerId,
        ],
      ),
    );
    expect(inserted.rowCount).toBe(1);
    const read = (actorId: string) =>
      actorContext.run(actorId, () =>
        pool.query('select id from app.order_disputes where id=$1', [
          disputeId,
        ]),
      );
    expect((await read(buyerId)).rowCount).toBe(1);
    expect((await read(sellerId)).rowCount).toBe(1);
    expect((await read(outsiderId)).rowCount).toBe(0);
    const forged = actorContext.run(outsiderId, () =>
      pool.query(
        `insert into app.order_dispute_updates
       (dispute_id,author_business_id,author_auth_user_id,message)
       values ($1,$2,$3,'Forged response')`,
        [disputeId, sellerBusinessId, outsiderId],
      ),
    );
    await expect(forged).rejects.toThrow();
    const message = await actorContext.run(sellerId, () =>
      pool.query(
        `insert into app.order_dispute_updates
       (dispute_id,author_business_id,author_auth_user_id,message)
       values ($1,$2,$3,'Please share the damaged package details.') returning id`,
        [disputeId, sellerBusinessId, sellerId],
      ),
    );
    expect(message.rowCount).toBe(1);
  } finally {
    await adminPool.query(
      'delete from app.order_dispute_updates where dispute_id=$1',
      [disputeId],
    );
    await adminPool.query('delete from app.order_disputes where id=$1', [
      disputeId,
    ]);
    await adminPool.query('delete from app.consignments where id=$1', [
      consignmentId,
    ]);
    await adminPool.query('delete from app.orders where id=$1', [orderId]);
    await adminPool.query(
      'delete from app.business_memberships where business_id=any($1::uuid[])',
      [[buyerBusinessId, sellerBusinessId]],
    );
    await adminPool.query(
      'delete from app.businesses where id=any($1::uuid[])',
      [[buyerBusinessId, sellerBusinessId]],
    );
    await adminPool.query(
      'delete from better_auth."user" where id=any($1::text[])',
      [[buyerId, sellerId, outsiderId]],
    );
  }
});

it('restricts the Realtime bridge and pins security-sensitive function paths', async () => {
  const grants = await adminPool.query<{
    anon_exec: boolean;
    auth_exec: boolean;
    service_exec: boolean;
  }>(`select
    has_function_privilege('anon', 'public.prayaan_realtime_can_read(text)', 'EXECUTE') as anon_exec,
    has_function_privilege('authenticated', 'public.prayaan_realtime_can_read(text)', 'EXECUTE') as auth_exec,
    has_function_privilege('service_role', 'public.prayaan_realtime_can_read(text)', 'EXECUTE') as service_exec`);
  expect(grants.rows[0]).toEqual({
    anon_exec: false,
    auth_exec: true,
    service_exec: false,
  });

  const paths = await adminPool.query<{ signature: string; config: string[] }>(`
    select p.oid::regprocedure::text as signature, p.proconfig as config
    from pg_proc p
    where p.oid in (
      'app.actor_id()'::regprocedure,
      'app.guard_load_event_resolution()'::regprocedure,
      'app.guard_driver_operational_update()'::regprocedure,
      'app.actor_can_correct_unload(uuid,uuid,uuid)'::regprocedure,
      'app.guard_load_variance_note()'::regprocedure
    )`);
  expect(paths.rows).toHaveLength(5);
  for (const row of paths.rows) {
    expect(row.config).toContain('search_path=pg_catalog, pg_temp');
  }
});
