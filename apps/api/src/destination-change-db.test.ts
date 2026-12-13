import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import pg from 'pg';
import { expect, it } from 'vitest';
import { config } from './config.js';

// Every fixture AND any uninstalled migration are rolled back on one connection.
// No shared business rows are altered; no worker can see our uncommitted outbox.
it('reapproves exact booked gates, preserves evidence, isolates businesses and blocks post-handover corrections', async () => {
  const db = new pg.Client({ connectionString: config.DATABASE_URL });
  const users = Array.from({ length: 4 }, () => randomUUID());
  const businesses = Array.from({ length: 4 }, () => randomUUID());
  const order = randomUUID(),
    cargo = randomUUID(),
    trip = randomUUID(),
    location = randomUUID();
  const quote = randomUUID();
  const as = async (index: number) => {
    await db.query('reset role');
    await db.query("select set_config('app.actor_user_id',$1,true)", [
      users[index],
    ]);
    await db.query('set local role prayaan_api');
  };
  const rejects = async (sql: string, params: unknown[], message: string) => {
    await db.query('savepoint expected_error');
    try {
      await expect(db.query(sql, params)).rejects.toThrow(message);
    } finally {
      await db.query('rollback to savepoint expected_error');
    }
  };
  const propose = () =>
    db.query('select * from app.propose_destination_change($1,1,$2,1,$3)', [
      cargo,
      location,
      'Use the newly confirmed warehouse delivery gate.',
    ]);
  const decide = (
    id: string,
    business: number,
    version: number,
    decision = 'APPROVE',
  ) =>
    db.query('select * from app.decide_destination_change($1,$2,$3,$4,$5)', [
      id,
      businesses[business],
      version,
      decision,
      'I reviewed the gate and acknowledge route, price and evidence invalidation.',
    ]);
  await db.connect();
  try {
    await db.query('begin');
    await db.query('grant prayaan_api to current_user');
    await db.query("set local lock_timeout='5s'");
    if (
      !(
        await db.query(
          "select to_regclass('app.destination_change_requests') as installed",
        )
      ).rows[0].installed
    ) {
      await db.query(
        readFileSync(
          new URL(
            '../../../infra/database/migrations/20261210016500_destination_reapproval.sql',
            import.meta.url,
          ),
          'utf8',
        ),
      );
    }
    if (
      !(
        await db.query(
          "select to_regprocedure('app.set_corrected_trip_window(uuid,integer,timestamp with time zone,timestamp with time zone,text)') as installed",
        )
      ).rows[0].installed
    ) {
      await db.query(
        readFileSync(
          new URL(
            '../../../infra/database/migrations/20261210016600_corrected_trip_window.sql',
            import.meta.url,
          ),
          'utf8',
        ),
      );
    }
    for (let i = 0; i < 4; i++) {
      await db.query(
        'insert into better_auth."user" (id,name,email) values ($1,$2,$3)',
        [users[i], `Address test ${i}`, `${users[i]}@example.test`],
      );
      await db.query(
        "insert into app.businesses(id,public_ref,name,kind,created_by) values($1,$2,$3,'VENDOR',$4)",
        [
          businesses[i],
          `ADDR-${businesses[i]}`,
          `Address business ${i}`,
          users[i],
        ],
      );
      await db.query(
        "insert into app.business_memberships(business_id,auth_user_id,role) values($1,$2,'OWNER')",
        [businesses[i], users[i]],
      );
      if (i < 3)
        await db.query(
          'insert into app.business_capabilities(business_id,capability) values($1,$2)',
          [businesses[i], ['BUYER', 'SELLER', 'FLEET_OPERATOR'][i]],
        );
    }
    await db.query(
      "insert into app.business_locations(id,business_id,kind,created_by) values($1,$2,'DELIVERY_GATE',$3)",
      [location, businesses[0], users[0]],
    );
    await db.query(
      `insert into app.business_location_versions(location_id,version,label,city,address_line,latitude,longitude,source,precision,confirmation_status,created_by,confirmed_by,confirmed_at)
      values($1,1,'Revised gate','Pune','Warehouse gate three',18.52,73.85,'MANUAL_PIN','GATE','USER_CONFIRMED',$2,$2,now())`,
      [location, users[0]],
    );
    await db.query(
      `insert into app.orders(id,public_ref,buyer_business_id,status,goods_subtotal_minor,total_minor,advance_due_minor)
      values($1,$2,$3,'CONFIRMED',100,100,0)`,
      [order, `ADDR-${order}`, businesses[0]],
    );
    await db.query(
      `insert into app.consignments(id,public_ref,order_id,seller_business_id,status,origin,destination)
      values($1,$2,$3,$4,'ASSIGNED','{"city":"Mumbai","contactName":"Fixture dispatcher"}','{"city":"Navi Mumbai","contactName":"Fixture receiver","contactPhone":null}')`,
      [cargo, `ADDR-${cargo}`, order, businesses[1]],
    );
    await db.query(
      `insert into app.trips(id,public_ref,owner_business_id,planned_start_at,planned_end_at)
      values($1,$2,$3,now()+interval '1 day',now()+interval '2 days')`,
      [trip, `ADDR-${trip}`, businesses[2]],
    );
    await db.query(
      'insert into app.trip_consignments(trip_id,consignment_id) values($1,$2)',
      [trip, cargo],
    );
    const stops = await db.query(
      `insert into app.route_stops(trip_id,sequence,kind,address) values
      ($1,0,'PICKUP','{"city":"Delhi"}'),($1,1,'DROP','{"city":"Jaipur"}') returning id`,
      [trip],
    );
    const leg = (
      await db.query(
        `insert into app.route_legs(trip_id,sequence,from_stop_id,to_stop_id,distance_m,cost_minor)
      values($1,0,$2,$3,280000,42000) returning id`,
        [trip, stops.rows[0].id, stops.rows[1].id],
      )
    ).rows[0].id;
    await db.query(
      'insert into app.trip_leg_consignments(leg_id,consignment_id,allocated_minor) values($1,$2,42000)',
      [leg, cargo],
    );
    await db.query(
      `insert into app.freight_estimates(id,consignment_id,distance_m,amount_minor,source,accepted_at,pricing_snapshot,route_duration_seconds,quote_terms,expires_at,route_provider,route_profile,route_observed_at)
      values($1,$2,100000,12345,'PLATFORM_TARIFF',now(),'{}',1000,'Fixture only',now()+interval '1 day','GEOAPIFY','drive',now())`,
      [quote, cargo],
    );
    await db.query(
      `insert into app.eway_decisions(consignment_id,applicability,reason,decided_by) values($1,'NOT_REQUIRED','Controlled fixture applicability',$2)`,
      [cargo, users[1]],
    );
    await db.query("select set_config('app.actor_user_id',$1,true)", [
      users[1],
    ]);
    await db.query(
      `insert into app.pickup_handoff_codes(trip_id,consignment_id,issued_by_auth_user_id,code_hash,expires_at)
      values($1,$2,$3,'fixture-unconsumed',now()+interval '1 hour')`,
      [trip, cargo, users[1]],
    );
    await db.query('savepoint baseline');
    // The same person may own separate businesses, but must explicitly approve
    // for each business. Repeated actor identity must not collapse consent.
    await db.query(
      "insert into app.business_memberships(business_id,auth_user_id,role) values($1,$3,'OWNER'),($2,$3,'OWNER')",
      [businesses[1], businesses[2], users[0]],
    );
    await as(0);
    const shared = (await propose()).rows[0];
    expect((await decide(shared.id, 1, 1)).rows[0].status).toBe('PENDING');
    expect((await decide(shared.id, 2, 2)).rows[0].status).toBe('APPLIED');
    await db.query('rollback to savepoint baseline');
    await db.query('reset role');
    // A seller can remediate a legacy booked pickup only with a confirmed gate
    // belonging to that seller and explicit consent from the other parties.
    const pickupGate = randomUUID();
    await db.query(
      "insert into app.business_locations(id,business_id,kind,created_by) values($1,$2,'PICKUP_GATE',$3)",
      [pickupGate, businesses[1], users[1]],
    );
    await db.query(
      `insert into app.business_location_versions(location_id,version,label,city,latitude,longitude,source,precision,confirmation_status,created_by,confirmed_by,confirmed_at)
      values($1,1,'Real seller gate','Mumbai',19.076,72.8777,'MANUAL_PIN','GATE','USER_CONFIRMED',$2,$2,now())`,
      [pickupGate, users[1]],
    );
    await as(1);
    const pickup = (
      await db.query(
        "select * from app.propose_destination_change($1,1,$2,1,$3,'ORIGIN')",
        [
          cargo,
          pickupGate,
          'Replace the legacy pickup text with the actual confirmed gate.',
        ],
      )
    ).rows[0];
    expect(pickup.location_side).toBe('ORIGIN');
    await as(0);
    await decide(pickup.id, 0, 1);
    await as(2);
    const futureStart = new Date(Date.now() + 86400000).toISOString(),
      futureEnd = new Date(Date.now() + 3 * 86400000).toISOString();
    await rejects(
      'select app.set_corrected_trip_window($1,1,$2,$3,$4)',
      [
        trip,
        futureStart,
        futureEnd,
        'A current route must be reset before changing its window.',
      ],
      'ADDRESS_RESET_REQUIRED',
    );
    expect((await decide(pickup.id, 2, 2)).rows[0].status).toBe('APPLIED');
    await db.query('reset role');
    const pickupCorrected = (
      await db.query(
        'select origin,destination from app.consignments where id=$1',
        [cargo],
      )
    ).rows[0];
    expect(pickupCorrected.origin.sourceLocationId).toBe(pickupGate);
    expect(pickupCorrected.origin.contactName).toBe('Fixture dispatcher');
    expect(pickupCorrected.destination.city).toBe('Navi Mumbai');
    await db.query('rollback to savepoint baseline');
    await as(0);
    const rejected = (await propose()).rows[0];
    await as(1);
    expect((await decide(rejected.id, 1, 1, 'REJECT')).rows[0].status).toBe(
      'REJECTED',
    );
    await db.query('reset role');
    expect(
      (
        await db.query('select destination from app.consignments where id=$1', [
          cargo,
        ])
      ).rows[0].destination.city,
    ).toBe('Navi Mumbai');
    expect(
      (
        await db.query(
          'select superseded_at from app.freight_estimates where id=$1',
          [quote],
        )
      ).rows[0].superseded_at,
    ).toBeNull();
    await db.query('rollback to savepoint baseline');
    await as(0);
    const stale = (await propose()).rows[0];
    await db.query('reset role');
    await db.query('update app.trips set version=version+1 where id=$1', [
      trip,
    ]);
    await as(1);
    await rejects(
      'select * from app.decide_destination_change($1,$2,1,$3,$4)',
      [
        stale.id,
        businesses[1],
        'APPROVE',
        'Reviewing an outdated trip must be rejected.',
      ],
      'ADDRESS_STALE',
    );
    await as(0);
    expect((await decide(stale.id, 0, 1, 'CANCEL')).rows[0].status).toBe(
      'CANCELLED',
    );
    await db.query('rollback to savepoint baseline');
    await as(2);
    await rejects(
      'select app.remediate_predeparture_route($1,99,$2)',
      [trip, 'Stale route reset must have no side effects.'],
      'ADDRESS_STALE',
    );
    expect(
      (
        await db.query(
          'select app.remediate_predeparture_route($1,1,$2) as result',
          [trip, 'Persisted demo stops contradict the exact booked gates.'],
        )
      ).rows[0].result,
    ).toMatchObject({ version: 2, requiresRoadReplan: true });
    const start = new Date(Date.now() + 86400000).toISOString(),
      end = new Date(Date.now() + 3 * 86400000).toISOString();
    expect(
      (
        await db.query(
          'select app.set_corrected_trip_window($1,2,$2,$3,$4) as result',
          [
            trip,
            start,
            end,
            'Allow enough travel time for the approved corrected gate.',
          ],
        )
      ).rows[0].result.version,
    ).toBe(3);
    await db.query('reset role');
    const resetCargo = (
      await db.query(
        'select origin,destination from app.consignments where id=$1',
        [cargo],
      )
    ).rows[0];
    expect(resetCargo).toMatchObject({
      origin: { city: 'Mumbai' },
      destination: { city: 'Navi Mumbai' },
    });
    await db.query('rollback to savepoint baseline');
    await as(0);
    await rejects(
      'select * from app.propose_destination_change($1,null,$2,1,$3)',
      [cargo, location, 'A missing expected version must be rejected.'],
      'ADDRESS_STALE',
    );
    await rejects(
      'select * from app.propose_destination_change($1,1,$2,99,$3)',
      [cargo, location, 'An outdated saved gate must be rejected.'],
      'ADDRESS_LOCATION_STALE',
    );
    await db.query('reset role');
    await db.query(
      "update app.business_memberships set role='MEMBER' where business_id=$1 and auth_user_id=$2",
      [businesses[0], users[0]],
    );
    await as(0);
    await rejects(
      'select * from app.propose_destination_change($1,1,$2,1,$3)',
      [cargo, location, 'Members cannot move an operational booked gate.'],
      'ADDRESS_NOT_FOUND',
    );
    await db.query('rollback to savepoint baseline');
    await as(3);
    await rejects(
      'select * from app.propose_destination_change($1,1,$2,1,$3)',
      [cargo, location, 'Unauthorized address correction request.'],
      'ADDRESS_NOT_FOUND',
    );
    expect(
      (await db.query('select * from app.destination_change_requests'))
        .rowCount,
    ).toBe(0);
    await as(0);
    await rejects(
      'select app.predeparture_address_context($1)',
      [cargo],
      'permission denied',
    );
    await rejects(
      "update app.destination_change_requests set status='APPLIED'",
      [],
      'permission denied',
    );
    const proposed = (await propose()).rows[0];
    expect(proposed.status).toBe('PENDING');
    expect(proposed.proposed_location).toMatchObject({
      city: 'pune',
      sourceLocationId: location,
      sourceLocationVersion: 1,
    });
    await rejects(
      'select * from app.propose_destination_change($1,1,$2,1,$3)',
      [cargo, location, 'Duplicate address correction request.'],
      'ADDRESS_PENDING',
    );
    await as(3);
    expect(
      (await db.query('select * from app.destination_change_requests'))
        .rowCount,
    ).toBe(0);
    expect(
      (await db.query('select * from app.destination_change_decisions'))
        .rowCount,
    ).toBe(0);
    await rejects(
      'select * from app.decide_destination_change($1,$2,1,$3,$4)',
      [
        proposed.id,
        businesses[1],
        'APPROVE',
        'Attempt to approve as someone else.',
      ],
      'ADDRESS_NOT_FOUND',
    );
    await as(1);
    expect((await decide(proposed.id, 1, 1)).rows[0].status).toBe('PENDING');
    await as(2);
    await rejects(
      'select * from app.decide_destination_change($1,$2,1,$3,$4)',
      [
        proposed.id,
        businesses[2],
        'APPROVE',
        'A stale approval must never succeed.',
      ],
      'ADDRESS_STALE',
    );
    const applied = (await decide(proposed.id, 2, 2)).rows[0];
    expect(applied.status).toBe('APPLIED');
    await db.query('reset role');
    const revised = (
      await db.query('select * from app.consignments where id=$1', [cargo])
    ).rows[0];
    expect(revised.destination.city).toBe('pune');
    expect(revised.destination.contactName).toBe('Fixture receiver');
    expect(revised.destination.contactPhone).toBeNull();
    expect(revised.origin.city).toBe('Mumbai');
    expect(revised.routing_revision).toBe(1);
    expect(
      (
        await db.query('select app.freight_pickup_started($1) as started', [
          order,
        ])
      ).rows[0].started,
    ).toBe(false);
    expect(
      (
        await db.query(
          'select revoked_at from app.pickup_handoff_codes where consignment_id=$1',
          [cargo],
        )
      ).rows[0].revoked_at,
    ).not.toBeNull();
    expect(
      (
        await db.query('select * from app.freight_estimates where id=$1', [
          quote,
        ])
      ).rows[0].superseded_at,
    ).not.toBeNull();
    expect(
      (
        await db.query(
          'select * from app.eway_decisions where consignment_id=$1',
          [cargo],
        )
      ).rows[0],
    ).toMatchObject({ applicability: 'UNDECIDED', version: 2 });
    expect(
      (await db.query('select * from app.route_stops where trip_id=$1', [trip]))
        .rowCount,
    ).toBe(0);
    const archive = (
      await db.query(
        'select * from app.predeparture_route_revisions where trip_id=$1',
        [trip],
      )
    ).rows[0];
    expect(archive.previous_route.stops[0].address.city).toBe('Delhi');
    expect(archive.previous_route.legs[0].distance_m).toBe(280000);
    expect(archive.previous_route.memberships[0].consignment_id).toBe(cargo);
    await db.query("update app.trips set status='IN_PROGRESS' where id=$1", [
      trip,
    ]);
    await as(0);
    await rejects(
      'select * from app.propose_destination_change($1,2,$2,1,$3)',
      [cargo, location, 'This change must be blocked on an active trip.'],
      'ADDRESS_CANCEL_ASSIGNMENT_FIRST',
    );
    await db.query('reset role');
    await db.query("update app.trips set status='PLANNED' where id=$1", [trip]);
    await db.query(
      'update app.freight_estimates set superseded_at=null where id=$1',
      [quote],
    );
    await db.query("select set_config('app.actor_user_id',$1,true)", [
      users[1],
    ]);
    await db.query(
      `insert into app.pickup_handoff_codes(trip_id,consignment_id,issued_by_auth_user_id,code_hash,expires_at,consumed_at)
      values($1,$2,$3,'fixture-only',now()+interval '1 hour',now())`,
      [trip, cargo, users[1]],
    );
    await as(0);
    await rejects(
      'select * from app.propose_destination_change($1,2,$2,1,$3)',
      [cargo, location, 'This change must be blocked after handover.'],
      'ADDRESS_HANDOVER_BLOCKED',
    );
    await as(2);
    await rejects(
      'select app.remediate_predeparture_route($1,2,$2)',
      [trip, 'Never replace loaded or completed trip evidence.'],
      'ADDRESS_HANDOVER_BLOCKED',
    );
  } finally {
    await db.query('rollback');
    await db.end();
  }
}, 60_000);
