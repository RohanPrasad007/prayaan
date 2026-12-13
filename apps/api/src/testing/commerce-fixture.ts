import { randomUUID } from 'node:crypto';
import type { PoolClient } from 'pg';
import { assertIsolatedAdminFixture } from '../isolated-admin-fixture.js';

/** UUID-scoped controlled records; never selects or borrows a business shipment. */
export async function createMailFixture(q: Pick<PoolClient, 'query'>) {
  assertIsolatedAdminFixture();
  const users = [randomUUID(), randomUUID()],
    businesses = [randomUUID(), randomUUID()],
    order = randomUUID(),
    consignment = randomUUID();
  for (const [index, user] of users.entries()) {
    await q.query(
      'insert into better_auth."user"(id,name,email,"emailVerified") values($1,$2,$3,true)',
      [user, 'Milestone fixture', `${user}@example.test`],
    );
    await q.query(
      "insert into app.businesses(id,public_ref,name,kind,created_by) values($1,$2,'Milestone fixture','VENDOR',$3)",
      [businesses[index], `MAIL-${businesses[index]}`, user],
    );
    await q.query(
      "insert into app.business_memberships(business_id,auth_user_id,role) values($1,$2,'OWNER')",
      [businesses[index], user],
    );
    await q.query(
      'insert into app.business_capabilities(business_id,capability) values($1,$2)',
      [businesses[index], index === 0 ? 'BUYER' : 'SELLER'],
    );
  }
  await q.query(
    "insert into app.orders(id,public_ref,buyer_business_id,goods_subtotal_minor,total_minor,advance_due_minor,status) values($1,$2,$3,100,100,20,'DELIVERED')",
    [order, `MAIL-${order}`, businesses[0]],
  );
  await q.query(
    "insert into app.consignments(id,public_ref,order_id,seller_business_id,status) values($1,$2,$3,$4,'DELIVERED')",
    [consignment, `MAIL-${consignment}`, order, businesses[1]],
  );
  return { users, businesses, order, consignment };
}
export async function cleanupMailFixture(
  q: Pick<PoolClient, 'query'>,
  fixture: Awaited<ReturnType<typeof createMailFixture>>,
) {
  await q.query('delete from app.consignments where id=$1', [
    fixture.consignment,
  ]);
  await q.query('delete from app.orders where id=$1', [fixture.order]);
  await q.query(
    'delete from app.business_capabilities where business_id=any($1::uuid[])',
    [fixture.businesses],
  );
  await q.query(
    'delete from app.business_memberships where business_id=any($1::uuid[])',
    [fixture.businesses],
  );
  await q.query('delete from app.businesses where id=any($1::uuid[])', [
    fixture.businesses,
  ]);
  await q.query('delete from better_auth."user" where id=any($1::text[])', [
    fixture.users,
  ]);
}

/** Call inside an owner fixture transaction: profile/version FKs are deferred. */
export async function createPackingFixture(
  q: Pick<PoolClient, 'query'>,
  seller: string,
  actor: string,
  unit = 'PIECE',
  lot?: string,
) {
  assertIsolatedAdminFixture();
  const id = randomUUID();
  await q.query(
    `insert into app.seller_packing_profiles(id,seller_business_id,sale_unit_code,name,created_by) values($1,$2,$3,$4,$5)`,
    [id, seller, unit, `Fixture ${id}`, actor],
  );
  await q.query(
    `insert into app.seller_packing_profile_versions(profile_id,version,package_type,units_per_pack,length_mm,width_mm,height_mm,gross_weight_grams,stackable,created_by) values($1,1,'CARTON',1,100,100,100,1000,true,$2)`,
    [id, actor],
  );
  if (lot)
    await q.query(
      `insert into app.lot_packing_profiles(lot_id,seller_business_id,sale_unit_code,profile_id,profile_version,is_default,linked_by) values($1,$2,$3,$4,1,true,$5)`,
      [lot, seller, unit, id, actor],
    );
  return id;
}
