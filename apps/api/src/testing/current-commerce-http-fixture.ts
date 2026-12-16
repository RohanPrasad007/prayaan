import { randomUUID } from 'node:crypto';
import { expect } from 'vitest';
import * as db from '../db.js';
import { assertIsolatedHttpFixture } from './isolated-http-fixture.js';
import { createPackingFixture } from './commerce-fixture.js';

type CurrentCommerceOptions = {
  base: string;
  codeForEmail: (email: string) => string | undefined;
};
const origin = 'http://localhost:43219';

async function signIn(options: CurrentCommerceOptions) {
  const { base } = options;
  const email = `order-race-${randomUUID()}@example.test`;
  const post = (path: string, body: object) =>
    fetch(`${base}/api/auth/vendor/${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: origin },
      body: JSON.stringify(body),
    });
  const sent = await post('email-otp/send-verification-otp', {
    email,
    type: 'sign-in',
  });
  expect(sent.status, await sent.clone().text()).toBe(200);
  const otp = options.codeForEmail(email);
  expect(otp).toMatch(/^\d{6}$/);
  const login = await post('sign-in/email-otp', { email, otp });
  expect(login.status, await login.clone().text()).toBe(200);
  const user = (await login.json()).user as { id: string };
  const cookie = login.headers
    .getSetCookie()
    .map((line) => line.split(';')[0])
    .join('; ');
  expect(cookie).toContain('vt-vendor.session_token=');
  return { id: user.id, cookie };
}

/** Each case owns committed rows; HTTP runs through real email sessions and restricted RLS.
 * No business transaction is shared between the overlapping requests. */
export async function withCurrentCommerceFixture(
  options: CurrentCommerceOptions,
  run: (
    fixture: Awaited<ReturnType<typeof createOrderFixture>>,
  ) => Promise<void>,
) {
  await assertIsolatedHttpFixture(options.base);
  const fixture = await createOrderFixture(options);
  let primaryError: unknown;
  try {
    await run(fixture);
  } catch (error) {
    primaryError = error;
    throw error;
  } finally {
    try {
      await db.adminTransaction(async (q) => {
        await q.query('set constraints all deferred');
        const orders = await q.query(
          'select id from app.orders where buyer_business_id=any($1::uuid[])',
          [fixture.businesses.slice(1)],
        );
        const ids = orders.rows.map((row) => row.id as string);
        const lots = (
          await q.query(
            'select id from app.product_lots where seller_business_id=any($1::uuid[])',
            [fixture.businesses],
          )
        ).rows.map((row) => row.id as string);
        const profiles = (
          await q.query(
            'select id from app.seller_packing_profiles where seller_business_id=any($1::uuid[])',
            [fixture.businesses],
          )
        ).rows.map((row) => row.id as string);
        const offers = (
          await q.query(
            'select id from app.offers where buyer_business_id=any($1::uuid[]) or seller_business_id=any($1::uuid[])',
            [fixture.businesses],
          )
        ).rows.map((row) => row.id as string);
        const rfqs = (
          await q.query(
            'select id from app.rfqs where buyer_business_id=any($1::uuid[])',
            [fixture.businesses],
          )
        ).rows.map((row) => row.id as string);
        const bids = (
          await q.query(
            'select id from app.rfq_bids where rfq_id=any($1::uuid[])',
            [rfqs],
          )
        ).rows.map((row) => row.id as string);
        const requests = (
          await q.query(
            'select id from app.transport_requests where consignment_id in(select id from app.consignments where order_id=any($1::uuid[]))',
            [ids],
          )
        ).rows.map((row) => row.id as string);
        await q.query(
          'delete from app.outbox_events where aggregate_id=any($1::uuid[])',
          [[...ids, ...lots, ...offers, ...rfqs, ...bids, ...requests]],
        );
        await q.query(
          'delete from app.transport_requests where id=any($1::uuid[])',
          [requests],
        );
        await q.query(
          'delete from app.freight_estimates where consignment_id in(select id from app.consignments where order_id=any($1::uuid[]))',
          [ids],
        );
        await q.query(
          'delete from app.consignment_packing_versions where consignment_id in(select id from app.consignments where order_id=any($1::uuid[]))',
          [ids],
        );
        await q.query(
          'delete from app.order_payment_adjustments where order_id=any($1::uuid[])',
          [ids],
        );
        await q.query(
          'delete from app.order_payment_records where order_id=any($1::uuid[])',
          [ids],
        );
        await q.query(
          'delete from app.stock_ledger where order_id=any($1::uuid[]) or lot_id=any($2::uuid[])',
          [ids, lots],
        );
        await q.query(
          'delete from app.consignment_contact_changes where consignment_id in(select id from app.consignments where order_id=any($1::uuid[]))',
          [ids],
        );
        await q.query(
          'delete from app.consignments where order_id=any($1::uuid[])',
          [ids],
        );
        await q.query(
          'delete from app.order_items where order_id=any($1::uuid[])',
          [ids],
        );
        await q.query('delete from app.orders where id=any($1::uuid[])', [ids]);
        // Break only these owned synthetic award references during fixture cleanup.
        // Runtime award/immutability policies stay enabled for every test command.
        await q.query(
          "update app.rfqs set status='CLOSED',awarded_bid_id=null where id=any($1::uuid[])",
          [rfqs],
        );
        await q.query(
          'delete from app.rfq_bid_items where rfq_id=any($1::uuid[])',
          [rfqs],
        );
        await q.query('delete from app.rfq_bids where rfq_id=any($1::uuid[])', [
          rfqs,
        ]);
        await q.query(
          'delete from app.rfq_items where rfq_id=any($1::uuid[])',
          [rfqs],
        );
        await q.query('delete from app.rfqs where id=any($1::uuid[])', [rfqs]);
        await q.query(
          'delete from app.cart_items where cart_id in(select id from app.carts where auth_user_id=any($1::text[]))',
          [fixture.users.map((u) => u.id)],
        );
        await q.query(
          'delete from app.carts where auth_user_id=any($1::text[])',
          [fixture.users.map((u) => u.id)],
        );
        await q.query(
          'delete from app.lot_packing_profiles where lot_id=any($1::uuid[])',
          [lots],
        );
        await q.query(
          'delete from app.listing_price_versions where lot_id=any($1::uuid[])',
          [lots],
        );
        await q.query(
          'delete from app.listing_supply_versions where lot_id=any($1::uuid[])',
          [lots],
        );
        await q.query('delete from app.offers where id=any($1::uuid[])', [
          offers,
        ]);
        await q.query('delete from app.product_lots where id=any($1::uuid[])', [
          lots,
        ]);
        await q.query(
          'delete from app.seller_packing_profile_versions where profile_id=any($1::uuid[])',
          [profiles],
        );
        await q.query(
          'delete from app.seller_packing_profiles where id=any($1::uuid[])',
          [profiles],
        );
        await q.query(
          'delete from app.idempotency_records where actor_user_id=any($1::text[])',
          [fixture.users.map((u) => u.id)],
        );
        await q.query(
          'delete from app.business_location_versions where location_id=any($1::uuid[])',
          [fixture.locations],
        );
        await q.query(
          'delete from app.business_locations where id=any($1::uuid[])',
          [fixture.locations],
        );
        await q.query(
          'delete from app.business_operation_contacts where business_id=any($1::uuid[])',
          [fixture.businesses],
        );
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
        await q.query(
          'delete from app.fleet_notification_inbox where notification_id in(select id from app.notifications where auth_user_id=any($1::text[]))',
          [fixture.users.map((u) => u.id)],
        );
        await q.query(
          'delete from app.outbox_events where aggregate_id in(select id from app.notifications where auth_user_id=any($1::text[]))',
          [fixture.users.map((u) => u.id)],
        );
        await q.query(
          'delete from app.notifications where auth_user_id=any($1::text[])',
          [fixture.users.map((u) => u.id)],
        );
        await q.query(
          'delete from app.profiles where auth_user_id=any($1::text[])',
          [fixture.users.map((u) => u.id)],
        );
        await q.query(
          'delete from better_auth."user" where id=any($1::text[])',
          [fixture.users.map((u) => u.id)],
        );
      });
    } catch (cleanupError) {
      if (primaryError !== undefined)
        throw new AggregateError(
          [primaryError, cleanupError],
          'Commerce case failed and its owned fixture cleanup also failed',
        );
      throw cleanupError;
    }
  }
}

async function createOrderFixture(options: CurrentCommerceOptions) {
  const { base } = options;
  const users: Awaited<ReturnType<typeof signIn>>[] = [];
  for (let index = 0; index < 3; index++) users.push(await signIn(options));
  const businesses = users.map(() => randomUUID());
  const locations = users.map(() => randomUUID());
  const lot = randomUUID();
  const profile = await db.adminTransaction(async (q) => {
    for (const [index, user] of users.entries()) {
      await q.query(
        "insert into app.businesses(id,public_ref,name,kind,created_by) values($1,$2,'Isolated order race','VENDOR',$3)",
        [businesses[index], `RACE-${businesses[index]}`, user.id],
      );
      await q.query(
        "insert into app.business_memberships(business_id,auth_user_id,role) values($1,$2,'OWNER')",
        [businesses[index], user.id],
      );
      await q.query(
        'insert into app.business_capabilities(business_id,capability) values($1,$2)',
        [businesses[index], index === 0 ? 'SELLER' : 'BUYER'],
      );
      await q.query(
        'insert into app.business_locations(id,business_id,kind,created_by) values($1,$2,$3,$4)',
        [
          locations[index],
          businesses[index],
          index === 0 ? 'PICKUP_GATE' : 'DELIVERY_GATE',
          user.id,
        ],
      );
      await q.query(
        `insert into app.business_location_versions(location_id,version,label,city,address_line,pin_code,latitude,longitude,source,precision,confirmation_status,created_by,confirmed_by,confirmed_at)
        values($1,1,'Fixture gate',$2,'Controlled warehouse gate',$3,$4,$5,'MANUAL_PIN','GATE','USER_CONFIRMED',$6,$6,now())`,
        [
          locations[index],
          index === 0 ? 'Mumbai' : 'Navi Mumbai',
          index === 0 ? '400001' : '400703',
          index === 0 ? 19.075983 : 19.033,
          index === 0 ? 72.877655 : 73.029,
          user.id,
        ],
      );
    }
    await q.query(
      `insert into app.product_lots(id,public_ref,seller_business_id,title,unit_code,asking_price_minor,available_qty,minimum_order_qty,status,origin_location)
      values($1,$2,$3,'Current fixed freight race','KG',10000,10,1,'PUBLISHED',$4)`,
      [
        lot,
        `LOT-${lot}`,
        businesses[0],
        JSON.stringify({
          city: 'Mumbai',
          address: 'Controlled warehouse gate',
          pincode: '400001',
          latitude: 19.075983,
          longitude: 72.877655,
          sourceLocationId: locations[0],
          sourceLocationVersion: 1,
        }),
      ],
    );
    return createPackingFixture(q, businesses[0]!, users[0]!.id, 'KG', lot);
  });
  const body = (buyer = 1, quantity = 2) => ({
    buyerBusinessId: businesses[buyer],
    items: [{ lotId: lot, quantity }],
    destination: { locationId: locations[buyer], version: 1 },
  });
  const api = async (
    method: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE',
    path: string,
    payload?: object,
    actor = 1,
    key: string = randomUUID(),
  ) => {
    const response = await fetch(`${base}/api/v1${path}`, {
      method,
      headers: {
        Cookie: users[actor]!.cookie,
        'X-VT-App': 'vendor',
        'Content-Type': 'application/json',
        'Idempotency-Key': key,
        Origin: origin,
      },
      body: payload === undefined ? undefined : JSON.stringify(payload),
    });
    return { status: response.status, body: await response.json() };
  };
  const request = (path: string, key: string, payload: object, buyer = 1) =>
    api('POST', path, payload, buyer, key);
  const submit = (key: string, payload = body(), buyer = 1) =>
    request('/orders', key, payload, buyer);
  return {
    users,
    businesses,
    locations,
    lot,
    profile,
    body,
    submit,
    request,
    api,
  };
}
