import type { PoolClient } from 'pg';
import { ApiError } from './errors.js';
import { projectStopCargoPlan } from './stop-cargo-plan.js';
import { poolStopCompletion } from './pool-stop-execution.js';
import type { RemainingStop } from './remaining-pool-plan.js';

/** A begun stop cannot move because a dispatcher opened a new preview. */
export function currentPoolStopLocked(
  next: Pick<
    RemainingStop,
    | 'kind'
    | 'pickupConsignmentIds'
    | 'dropConsignmentIds'
    | 'partialDropConsignmentIds'
    | 'splitDropId'
  >,
  facts: { completions: any[]; events: any[]; handovers: any[] },
) {
  const ids = [
    ...next.pickupConsignmentIds,
    ...next.dropConsignmentIds,
    ...(next.partialDropConsignmentIds ?? []),
  ];
  return (
    facts.completions.some(
      (e) =>
        next.kind === 'PICKUP' &&
        e.kind === 'DRIVER_ARRIVED' &&
        ids.includes(e.details?.consignmentId),
    ) ||
    facts.events.some(
      (e) =>
        e.kind === (next.kind === 'PICKUP' ? 'LOAD' : 'UNLOAD') &&
        ids.includes(e.consignment_id) &&
        (!next.splitDropId || e.split_drop_id === next.splitDropId),
    ) ||
    (next.kind === 'PICKUP' &&
      facts.handovers.some((h) => ids.includes(h.consignment_id)))
  );
}

/** Current providers return passenger-car profiles. Never infer truck limits
 * from payload capacity or label these legs as truck-certified navigation. */
export const pooledRoutingCapabilities = {
  truckRoutingApplied: false,
  vehicleDimensionsApplied: false,
  truckSafe: false,
  operatorRoadAccessReviewRequired: true,
  restrictionCoverage: 'PASSENGER_CAR_PROFILE' as const,
  supportedProfiles: [
    { provider: 'GEOAPIFY', profile: 'drive' },
    { provider: 'OPENROUTESERVICE', profile: 'driving-car' },
  ],
};

export async function readPoolRouteEditor(
  q: Pick<PoolClient, 'query'>,
  tripId: string,
  businessId: string,
) {
  const before = (
    await q.query(
      'select version,status from app.trips where id=$1 and owner_business_id=$2',
      [tripId, businessId],
    )
  ).rows[0];
  if (!before) throw new ApiError(404, 'NOT_FOUND', 'Fleet trip not found');
  const [stops, legs, cargo, members, events, measurements, handovers] =
    await Promise.all([
      q.query(
        'select * from app.route_stops where trip_id=$1 order by sequence',
        [tripId],
      ),
      q.query(
        'select * from app.route_legs where trip_id=$1 order by sequence',
        [tripId],
      ),
      q.query(
        'select c.*,app.consignment_split_plan_view(c.id) as split_plan from app.trip_consignments tc join app.consignments c on c.id=tc.consignment_id where tc.trip_id=$1',
        [tripId],
      ),
      q.query(
        'select m.* from app.trip_leg_consignments m join app.route_legs l on l.id=m.leg_id where l.trip_id=$1',
        [tripId],
      ),
      q.query(
        "select kind,details,created_at from app.trip_events where trip_id=$1 and kind in('POOL_STOP_COMPLETED','POOL_STOP_PREPARED','DRIVER_ARRIVED')",
        [tripId],
      ),
      q.query('select * from app.load_events where trip_id=$1', [tripId]),
      q.query(
        'select consignment_id from app.pickup_handoff_codes where trip_id=$1 and consumed_at is not null',
        [tripId],
      ),
    ]);
  const projected = projectStopCargoPlan(
    stops.rows,
    legs.rows,
    cargo.rows,
    members.rows,
  );
  const physical = poolStopCompletion(
    projected.stops,
    events.rows,
    cargo.rows,
    measurements.rows,
  );
  const next = physical.find((s) => !s.completed),
    locked = next
      ? currentPoolStopLocked(next, {
          completions: events.rows,
          events: measurements.rows,
          handovers: handovers.rows,
        })
      : false;
  const after = (
    await q.query(
      'select version,status from app.trips where id=$1 and owner_business_id=$2',
      [tripId, businessId],
    )
  ).rows[0];
  if (
    !after ||
    after.version !== before.version ||
    after.status !== before.status
  )
    throw new ApiError(
      409,
      'STALE_POOL_ROUTE',
      'Route changed while reading; reload its saved order.',
    );
  return {
    tripVersion: before.version,
    tripStatus: before.status,
    completedStopCount: physical.filter((s) => s.completed).length,
    currentStopLocked: locked,
    pendingStops: physical
      .filter((s) => !s.completed)
      .map((s) => ({
        id: s.id,
        sequence: s.sequence,
        kind: s.kind,
        label: String(
          s.address.address ??
            s.address.locationName ??
            s.address.city ??
            'Booked gate',
        ),
        cargoRefs: [
          ...s.pickupConsignmentIds,
          ...s.dropConsignmentIds,
          ...(s.partialDropConsignmentIds ?? []),
        ].map((id) => cargo.rows.find((c) => c.id === id)?.public_ref ?? id),
        splitDropId: s.splitDropId ?? null,
        locked: s.id === next?.id && locked,
      })),
    routingCapabilities: pooledRoutingCapabilities,
  };
}
