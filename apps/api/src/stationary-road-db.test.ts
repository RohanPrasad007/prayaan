import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { expect, it } from 'vitest';
import { config } from './config.js';
it('persists stationary provider legs while retaining provenance and positive-distance time checks', async () => {
  const q = new pg.Client({ connectionString: config.DATABASE_URL });
  await q.connect();
  const user = randomUUID(),
    business = randomUUID(),
    trip = randomUUID(),
    from = randomUUID(),
    to = randomUUID();
  try {
    await q.query('begin');
    await q.query(
      'insert into better_auth."user"(id,name,email) values($1,\'Stationary test\',$2)',
      [user, `${user}@example.test`],
    );
    await q.query(
      "insert into app.businesses(id,public_ref,name,kind,created_by) values($1,$2,'Stationary test','FLEET_OWNER',$3)",
      [business, `TEST-${business}`, user],
    );
    await q.query(
      "insert into app.trips(id,public_ref,owner_business_id,planned_start_at,planned_end_at) values($1,$2,$3,now(),now()+interval '1 day')",
      [trip, `TEST-${trip}`, business],
    );
    for (const [id, sequence, kind] of [
      [from, 0, 'PICKUP'],
      [to, 1, 'DROP'],
    ])
      await q.query(
        'insert into app.route_stops(id,trip_id,sequence,kind,address) values($1,$2,$3,$4,$5)',
        [
          id,
          trip,
          sequence,
          kind,
          JSON.stringify({ latitude: 21.077878, longitude: 72.874464 }),
        ],
      );
    const insert = (
      sequence: number,
      distance: number,
      duration: number,
      reviewed: boolean,
    ) =>
      q.query(
        `insert into app.route_legs(trip_id,sequence,from_stop_id,to_stop_id,distance_m,source,duration_seconds,road_provider,road_profile,road_observed_at,road_geometry,route_version,road_reviewed_at,road_reviewed_by)
      values($1,$2,$3,$4,$5,'ROAD_PROVIDER',$6,'GEOAPIFY','drive',now(),$7,1,case when $8 then now() end,$9)`,
        [
          trip,
          sequence,
          from,
          to,
          distance,
          duration,
          JSON.stringify({
            type: 'LineString',
            coordinates: [
              [72.874299, 21.077835],
              [72.874299, 21.077836],
            ],
          }),
          reviewed,
          user,
        ],
      );
    await insert(0, 0, 0, true);
    await insert(1, 100, 10, true);
    for (const [distance, duration, reviewed] of [
      [100, 0, true],
      [0, -1, true],
      [0, 0, false],
    ] as const) {
      await q.query('savepoint invalid_leg');
      await expect(
        insert(2, distance, duration, reviewed),
      ).rejects.toMatchObject({ code: '23514' });
      await q.query('rollback to savepoint invalid_leg');
    }
    expect(
      (
        await q.query(
          'select count(*)::int as n from app.route_legs where trip_id=$1',
          [trip],
        )
      ).rows[0].n,
    ).toBe(2);
  } finally {
    await q.query('rollback');
    await q.end();
  }
});
