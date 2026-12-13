import type { PoolClient } from 'pg';
import { validateLegMembership } from './domain.js';
import { ApiError } from './errors.js';
import { validateRouteStopLinkage } from './route-stop-linkage.js';

/** Reject a persisted legacy route that disagrees with booked cargo before departure. */
export async function assertStoredTripRouteMatchesBookings(
  client: PoolClient,
  tripId: string,
): Promise<void> {
  const stops = await client.query<{
    id: string;
    sequence: number;
    kind: 'PICKUP' | 'DROP' | 'WAYPOINT';
    address: Record<string, unknown>;
  }>(
    'select id,sequence,kind,address from app.route_stops where trip_id=$1 order by sequence',
    [tripId],
  );
  // Old test and manually provisioned trips can have no route rows. Requiring a
  // route for all departures is a separate rollout with client fixture updates.
  if (!stops.rows.length) return;
  if (stops.rows.some((stop, index) => stop.sequence !== index)) {
    throw new ApiError(
      409,
      'ROUTE_INCOMPLETE',
      'Stored route stop order is incomplete',
    );
  }
  const legs = await client.query<{
    id: string;
    sequence: number;
    from_stop_id: string;
    to_stop_id: string;
  }>(
    'select id,sequence,from_stop_id,to_stop_id from app.route_legs where trip_id=$1 order by sequence',
    [tripId],
  );
  if (
    legs.rows.length !== stops.rows.length - 1 ||
    legs.rows.some(
      (leg, index) =>
        leg.sequence !== index ||
        leg.from_stop_id !== stops.rows[index]?.id ||
        leg.to_stop_id !== stops.rows[index + 1]?.id,
    )
  ) {
    throw new ApiError(
      409,
      'ROUTE_INCOMPLETE',
      'Stored route legs are incomplete',
    );
  }
  const cargo = await client.query<{
    id: string;
    origin: unknown;
    destination: unknown;
  }>(
    `select c.id,c.origin,c.destination from app.trip_consignments tc
     join app.consignments c on c.id=tc.consignment_id where tc.trip_id=$1 order by c.id`,
    [tripId],
  );
  if (!cargo.rows.length)
    throw new ApiError(409, 'EMPTY_TRIP', 'Trip has no booked cargo');
  const members = await client.query<{
    leg_id: string;
    consignment_id: string;
  }>(
    `select tlc.leg_id,tlc.consignment_id from app.trip_leg_consignments tlc
     join app.route_legs leg on leg.id=tlc.leg_id where leg.trip_id=$1`,
    [tripId],
  );
  const legCargo = legs.rows.map((leg) =>
    members.rows
      .filter((member) => member.leg_id === leg.id)
      .map((member) => member.consignment_id),
  );
  validateLegMembership(
    cargo.rows.map((item) => item.id),
    legCargo,
  );
  validateRouteStopLinkage(
    cargo.rows,
    stops.rows,
    legCargo.map((consignmentIds) => ({ consignmentIds })),
  );
}
