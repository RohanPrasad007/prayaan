import { randomUUID } from 'node:crypto';
import pg from 'pg';
import type { PoolClient } from 'pg';
import { expect, it } from 'vitest';
import { config } from './config.js';
import { bookingLocationSnapshot } from './operational-location-snapshot.js';
it('keeps RFQ gate storage and current owner-confirmed selection guarded on installed schema', async () => {
  const client = new pg.Client({ connectionString: config.DATABASE_URL });
  await client.connect();
  try {
    await client.query('begin');
    await client.query("set local statement_timeout='15s'");
    // Test-only SET ROLE membership is transactional and rolls back with every fixture.
    await client.query('grant prayaan_api to current_user');
    const member = (
      await client.query(
        "select m.business_id,m.auth_user_id from app.business_memberships m join app.businesses b on b.id=m.business_id where m.status='ACTIVE' and b.kind='VENDOR' limit 1",
      )
    ).rows[0];
    expect(member).toBeTruthy();
    const location = randomUUID(),
      rfq = randomUUID(),
      bid = randomUUID(),
      buyer = randomUUID(),
      buyerActor = randomUUID();
    await client.query(
      'insert into better_auth."user"(id,name,email) values($1,$2,$3)',
      [buyerActor, 'Controlled RFQ buyer', `${buyerActor}@example.test`],
    );
    await client.query(
      "insert into app.businesses(id,public_ref,name,kind,created_by) values($1,$2,'Controlled RFQ buyer','VENDOR',$3)",
      [buyer, `TEST-${buyer}`, buyerActor],
    );
    await client.query(
      "insert into app.business_memberships(business_id,auth_user_id,role) values($1,$2,'OWNER')",
      [buyer, buyerActor],
    );
    await client.query(
      "insert into app.business_locations(id,business_id,kind,created_by) values($1,$2,'PICKUP_GATE',$3)",
      [location, member.business_id, member.auth_user_id],
    );
    await client.query(
      "insert into app.business_location_versions(location_id,version,label,city,address_line,latitude,longitude,source,precision,confirmation_status,confirmed_by,confirmed_at,created_by) values($1,1,'Controlled RFQ gate','Pune','Loading entrance',18.52,73.85,'MANUAL_PIN','GATE','USER_CONFIRMED',$2,now(),$2)",
      [location, member.auth_user_id],
    );
    await client.query("select set_config('app.actor_user_id',$1,true)", [
      member.auth_user_id,
    ]);
    await client.query('set local role prayaan_api');
    const selected = { locationId: location, version: 1 };
    const snapshot = await bookingLocationSnapshot(
      client as unknown as PoolClient,
      member.business_id,
      'PICKUP_GATE',
      selected,
    );
    expect(snapshot).toMatchObject({
      sourceLocationId: location,
      sourceLocationVersion: 1,
      city: 'Pune',
      confirmationStatus: 'USER_CONFIRMED',
    });
    await client.query('reset role');
    await client.query(
      "insert into app.rfqs(id,public_ref,buyer_business_id,created_by_auth_user_id,response_due_at) values($1,$2,$3,$4,now()+interval '1 day')",
      [rfq, `RFQ-TEST-${rfq}`, buyer, buyerActor],
    );
    await client.query(
      "insert into app.rfq_bids(id,rfq_id,seller_business_id,submitted_by_auth_user_id,valid_until,total_minor,origin_location) values($1,$2,$3,$4,now()+interval '1 day',100,$5)",
      [
        bid,
        rfq,
        member.business_id,
        member.auth_user_id,
        JSON.stringify(snapshot),
      ],
    );
    expect(
      (
        await client.query(
          'select origin_location from app.rfq_bids where id=$1',
          [bid],
        )
      ).rows[0].origin_location,
    ).toEqual(JSON.parse(JSON.stringify(snapshot)));
    await client.query(
      "update app.rfq_bids set status='ACCEPTED' where id=$1",
      [bid],
    );
    await client.query(
      "update app.rfqs set status='AWARDED',awarded_bid_id=$2 where id=$1",
      [rfq, bid],
    );
    await client.query("select set_config('app.actor_user_id',$1,true)", [
      buyerActor,
    ]);
    await client.query('set local role prayaan_api');
    expect(
      (
        await client.query(
          'select id from app.business_locations where id=$1',
          [location],
        )
      ).rows,
    ).toHaveLength(0);
    expect(
      (
        await client.query(
          'select app.rfq_bid_pickup_is_current($1) as valid',
          [bid],
        )
      ).rows[0].valid,
    ).toBe(true);
    await client.query('reset role');
    await client.query("select set_config('app.actor_user_id',$1,true)", [
      randomUUID(),
    ]);
    await client.query('set local role prayaan_api');
    expect(
      (
        await client.query(
          'select app.rfq_bid_pickup_is_current($1) as valid',
          [bid],
        )
      ).rows[0].valid,
    ).toBe(false);
    // Errors abort the transaction; use savepoints for deliberate denial checks.
    await client.query('savepoint outsider');
    await expect(
      bookingLocationSnapshot(
        client as unknown as PoolClient,
        member.business_id,
        'PICKUP_GATE',
        selected,
      ),
    ).rejects.toThrow(/not found/);
    await client.query('rollback to outsider');
    await client.query('reset role');
    await client.query("select set_config('app.actor_user_id',$1,true)", [
      member.auth_user_id,
    ]);
    await client.query(
      'update app.business_locations set current_version=2 where id=$1',
      [location],
    );
    await client.query('set local role prayaan_api');
    await expect(
      bookingLocationSnapshot(
        client as unknown as PoolClient,
        member.business_id,
        'PICKUP_GATE',
        selected,
      ),
    ).rejects.toThrow(/Reload the saved location/);
    await client.query("select set_config('app.actor_user_id',$1,true)", [
      buyerActor,
    ]);
    expect(
      (
        await client.query(
          'select app.rfq_bid_pickup_is_current($1) as valid',
          [bid],
        )
      ).rows[0].valid,
    ).toBe(false);
  } finally {
    await client.query('rollback');
    await client.end();
  }
});
