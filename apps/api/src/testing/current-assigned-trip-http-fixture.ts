import { randomUUID } from 'node:crypto';
import * as db from '../db.js';
import {
  withCurrentReviewedVehicleFixture,
  type ReviewedVehicleFixture,
} from './current-reviewed-vehicle-http-fixture.js';

/** Seeded downstream trip/assignment state isolates execution guarantees.
 * Approval/upload/login are actual APIs; this does NOT test dispatch or ACK. */
export async function withCurrentAssignedTripFixture(
  options: {
    base: string;
    codeForEmail: (email: string) => string | undefined;
    tripStatus?: 'ACKNOWLEDGED' | 'IN_PROGRESS';
  },
  run: (f: ReviewedVehicleFixture & { trip: string }) => Promise<void>,
) {
  await withCurrentReviewedVehicleFixture(options, async (f) => {
    let trip: string | undefined;
    try {
      trip = (
        await db.adminPool.query(
          `insert into app.trips(public_ref,owner_business_id,planned_start_at,planned_end_at,status)
         values($1,$2,now()-interval '1 hour',now()+interval '1 hour',$3) returning id`,
          [
            `TRP-ISOLATED-${randomUUID()}`,
            f.business,
            options.tripStatus ?? 'IN_PROGRESS',
          ],
        )
      ).rows[0].id as string;
      await db.adminPool.query(
        `insert into app.driver_assignments(trip_id,driver_id,vehicle_id,status,acknowledgement_due_at,acknowledged_at,assigned_by)
         values($1,$2,$3,'ACKNOWLEDGED',now()+interval '1 hour',now()-interval '10 minutes',$4)`,
        [trip, f.driver, f.vehicle, f.fleet.id],
      );
      await run({ ...f, trip });
    } finally {
      if (trip)
        await db.adminTransaction(async (q) => {
          await q.query('delete from app.outbox_events where aggregate_id=$1', [
            trip,
          ]);
          await q.query(
            'delete from app.driver_location_pings where trip_id=$1',
            [trip],
          );
          await q.query('delete from app.trip_events where trip_id=$1', [trip]);
          await q.query('delete from app.driver_assignments where trip_id=$1', [
            trip,
          ]);
          await q.query(
            'delete from app.trips where id=$1 and owner_business_id=$2',
            [trip, f.business],
          );
        });
    }
  });
}
