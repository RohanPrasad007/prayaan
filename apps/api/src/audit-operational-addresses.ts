import { adminPool, adminTransaction, authPool, pool } from './db.js';
import { ApiError } from './errors.js';
import { projectStopCargoPlan } from './stop-cargo-plan.js';

// Trusted operator inventory, never an HTTP route. Read-only, aggregate output:
// do not publish business identities, contact details, addresses or coordinates.
try {
  const report = await adminTransaction(async (client) => {
    await client.query('set transaction read only');
    const cargo = await client.query(
      'select id,status,origin,destination from app.consignments',
    );
    const trips = await client.query(
      'select id,status from app.trips order by id',
    );
    const stops = await client.query(
      'select * from app.route_stops order by trip_id,sequence',
    );
    const legs = await client.query(
      'select * from app.route_legs order by trip_id,sequence',
    );
    const members = await client.query(
      'select * from app.trip_leg_consignments',
    );
    const attached = await client.query(
      'select tc.trip_id,c.* from app.trip_consignments tc join app.consignments c on c.id=tc.consignment_id',
    );
    const reasons: Record<string, number> = {};
    let contradictoryTrips = 0;
    for (const trip of trips.rows) {
      const tripLegs = legs.rows.filter((l) => l.trip_id === trip.id);
      const legIds = new Set(tripLegs.map((l) => l.id));
      try {
        projectStopCargoPlan(
          stops.rows.filter((s) => s.trip_id === trip.id),
          tripLegs,
          attached.rows.filter((c) => c.trip_id === trip.id),
          members.rows.filter((m) => legIds.has(m.leg_id)),
        );
      } catch (error) {
        if (!(error instanceof ApiError)) throw error;
        contradictoryTrips++;
        reasons[`${trip.status}:${error.code}`] =
          (reasons[`${trip.status}:${error.code}`] ?? 0) + 1;
      }
    }
    const hasPin = (v: Record<string, unknown>) =>
      typeof v.latitude === 'number' &&
      typeof v.longitude === 'number' &&
      Number.isFinite(v.latitude) &&
      Number.isFinite(v.longitude) &&
      v.latitude >= 5 &&
      v.latitude <= 39 &&
      v.longitude >= 67 &&
      v.longitude <= 99;
    return {
      readOnly: true,
      consignments: cargo.rowCount,
      trips: trips.rowCount,
      missingOrInvalidGatePins: cargo.rows.filter(
        (c) => !hasPin(c.origin) || !hasPin(c.destination),
      ).length,
      unconfirmedBookedGates: cargo.rows.filter(
        (c) =>
          c.origin.confirmationStatus !== 'USER_CONFIRMED' ||
          c.destination.confirmationStatus !== 'USER_CONFIRMED',
      ).length,
      legacyDemoLegs: legs.rows.filter((l) => l.source === 'DEMO').length,
      tripsRequiringReview: contradictoryTrips,
      reasons,
      notice:
        'Inventory only. No address, quote, route, measurement or historical record was changed.',
    };
  });
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
} catch (error) {
  process.stderr.write(
    `Address inventory failed (${error instanceof Error ? error.name : 'unknown error'}). No repair was attempted.\n`,
  );
  process.exitCode = 1;
} finally {
  await Promise.all([adminPool.end(), authPool.end(), pool.end()]);
}
