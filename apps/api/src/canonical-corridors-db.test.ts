import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import pg from 'pg';
import { expect, it } from 'vitest';
import { config } from './config.js';
it('preserves gate/direction identity and spatial coverage without city-wide fallback or cross-business references', async () => {
  const db = new pg.Client({
    connectionString: config.DATABASE_URL,
    connectionTimeoutMillis: 10_000,
    query_timeout: 15_000,
  });
  await db.connect();
  const users = [randomUUID(), randomUUID()],
    biz = [randomUUID(), randomUUID()],
    gates = [randomUUID(), randomUUID(), randomUUID()];
  const order = randomUUID(),
    cargo = randomUUID();
  try {
    await db.query('begin');
    await db.query("set local lock_timeout='5s'");
    await db.query('grant prayaan_api to current_user');
    if (
      !(
        await db.query(
          "select exists(select 1 from information_schema.columns where table_schema='app' and table_name='fleet_service_corridors' and column_name='origin_location_id') as present",
        )
      ).rows[0].present
    )
      await db.query(
        readFileSync(
          new URL(
            '../../../infra/database/migrations/20261210016700_canonical_fleet_corridors.sql',
            import.meta.url,
          ),
          'utf8',
        ),
      );
    for (let i = 0; i < 2; i++) {
      await db.query(
        'insert into better_auth."user"(id,name,email) values($1,$2,$3)',
        [users[i], 'Corridor fixture', `${users[i]}@example.test`],
      );
      await db.query(
        "insert into app.businesses(id,public_ref,name,kind,created_by) values($1,$2,'Corridor fixture','FLEET_OWNER',$3)",
        [biz[i], `COR-${biz[i]}`, users[i]],
      );
      await db.query(
        "insert into app.business_memberships(business_id,auth_user_id,role) values($1,$2,'OWNER')",
        [biz[i], users[i]],
      );
      await db.query(
        "insert into app.business_capabilities(business_id,capability) values($1,'FLEET_OPERATOR')",
        [biz[i]],
      );
    }
    for (let i = 0; i < 3; i++) {
      await db.query(
        "insert into app.business_locations(id,business_id,kind,created_by) values($1,$2,'OPERATING_BASE',$3)",
        [gates[i], biz[0], users[0]],
      );
      await db.query(
        `insert into app.business_location_versions(location_id,version,label,city,pin_code,latitude,longitude,source,precision,confirmation_status,created_by,confirmed_by,confirmed_at)
        values($1,1,$2,'Mumbai','400001',$3,$4,'MANUAL_PIN','GATE','USER_CONFIRMED',$5,$5,now())`,
        [gates[i], `Gate ${i}`, 19.07 + i * 0.02, 72.87 + i * 0.02, users[0]],
      );
    }
    const snapshot = (i: number) => ({
      city: 'Mumbai',
      sourceLocationId: gates[i],
      sourceLocationVersion: 1,
      confirmationStatus: 'USER_CONFIRMED',
      latitude: 19.07 + i * 0.02,
      longitude: 72.87 + i * 0.02,
    });
    const insert = (a: number, b: number, owner = 0) =>
      db.query(
        `insert into app.fleet_service_corridors(fleet_business_id,origin_city,destination_city,origin_location_id,origin_location_version,destination_location_id,destination_location_version,origin_location,destination_location,origin_geog,destination_geog,radius_m)
      values($1,'mumbai','mumbai',$2,1,$3,1,$4,$5,app.address_geog($4::jsonb),app.address_geog($5::jsonb),1000) returning id`,
        [
          biz[owner],
          gates[a],
          gates[b],
          JSON.stringify(snapshot(a)),
          JSON.stringify(snapshot(b)),
        ],
      );
    await db.query("select set_config('app.actor_user_id',$1,true)", [
      users[0],
    ]);
    await db.query('set local role prayaan_api');
    await insert(0, 1);
    await insert(0, 2);
    await insert(1, 0);
    expect(
      (
        await db.query(
          'select id from app.fleet_service_corridors where fleet_business_id=$1',
          [biz[0]],
        )
      ).rowCount,
    ).toBe(3);
    await db.query('savepoint duplicate');
    await expect(insert(0, 1)).rejects.toMatchObject({ code: '23505' });
    await db.query('rollback to savepoint duplicate');
    await db.query('reset role');
    await db.query("select set_config('app.actor_user_id',$1,true)", [
      users[1],
    ]);
    await db.query('set local role prayaan_api');
    expect(
      (await db.query('select id from app.fleet_service_corridors')).rowCount,
    ).toBe(0);
    await db.query('savepoint foreign_gate');
    await expect(insert(0, 1, 1)).rejects.toMatchObject({ code: '23503' });
    await db.query('rollback to savepoint foreign_gate');
    await db.query('reset role');
    await db.query(
      `insert into app.orders(id,public_ref,buyer_business_id,status,goods_subtotal_minor,total_minor,advance_due_minor) values($1,$2,$3,'CONFIRMED',100,100,0)`,
      [order, `COR-${order}`, biz[1]],
    );
    await db.query(
      `insert into app.consignments(id,public_ref,order_id,seller_business_id,status,origin,destination) values($1,$2,$3,$4,'READY',$5,$6)`,
      [
        cargo,
        `COR-${cargo}`,
        order,
        biz[1],
        JSON.stringify({ ...snapshot(0), latitude: 19.9, longitude: 72.9 }),
        JSON.stringify(snapshot(1)),
      ],
    );
    await db.query("select set_config('app.actor_user_id',$1,true)", [
      users[0],
    ]);
    await db.query('set local role prayaan_api');
    expect(
      (
        await db.query('select app.fleet_corridor_match($1,$2) as matched', [
          biz[0],
          cargo,
        ])
      ).rows[0].matched,
    ).toBe(false);
    await db.query('reset role');
    await db.query('update app.consignments set origin=$2 where id=$1', [
      cargo,
      JSON.stringify(snapshot(0)),
    ]);
    await db.query('set local role prayaan_api');
    expect(
      (
        await db.query('select app.fleet_corridor_match($1,$2) as matched', [
          biz[0],
          cargo,
        ])
      ).rows[0].matched,
    ).toBe(true);
  } finally {
    await db.query('rollback');
    await db.end();
  }
}, 60000);
