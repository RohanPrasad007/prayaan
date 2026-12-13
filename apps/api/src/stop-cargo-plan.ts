import type { Pool } from 'pg';
import type { SplitPlan } from './split-delivery-store.js';
import { validateSplitRouteBindings } from './split-route.js';
import { validateLegMembership } from './domain.js';
import { ApiError } from './errors.js';
import { validateRouteStopLinkage } from './route-stop-linkage.js';

type Stop = {
  id: string;
  sequence: number;
  kind: 'PICKUP' | 'DROP' | 'WAYPOINT';
  address: Record<string, unknown>;
  splitDropId?: string | null;
  split_drop_id?: string | null;
};
type Leg = {
  id: string;
  sequence: number;
  from_stop_id: string;
  to_stop_id: string;
  distance_m: number | null;
  source: string;
  route_version: number | null;
};
type Cargo = {
  id: string;
  origin: unknown;
  destination: unknown;
  weight_kg: string | number | null;
  volume_m3: string | number | null;
  package_equivalent: string | number | null;
  package_count?: number | null;
  packing_version?: number | null;
  split_plan?: SplitPlan | null;
};
type Member = { leg_id: string; consignment_id: string };

/** Planned onboard cargo by stop. It does not assert physical pickup or delivery. */
export function projectStopCargoPlan(
  stops: readonly Stop[],
  legs: readonly Leg[],
  cargo: readonly Cargo[],
  members: readonly Member[],
) {
  if (
    stops.length < 2 ||
    legs.length !== stops.length - 1 ||
    stops.some((stop, i) => stop.sequence !== i) ||
    legs.some(
      (leg, i) =>
        leg.sequence !== i ||
        leg.from_stop_id !== stops[i]?.id ||
        leg.to_stop_id !== stops[i + 1]?.id,
    )
  ) {
    throw new ApiError(
      409,
      'ROUTE_INCOMPLETE',
      'Stored stop and leg sequence is incomplete',
    );
  }
  if (!cargo.length)
    throw new ApiError(409, 'EMPTY_TRIP', 'Trip has no booked cargo');
  const byId = new Map(cargo.map((item) => [item.id, item]));
  const legCargo = legs.map((leg) =>
    members
      .filter((member) => member.leg_id === leg.id)
      .map((member) => member.consignment_id)
      .sort(),
  );
  validateLegMembership([...byId.keys()], legCargo);
  validateRouteStopLinkage(
    cargo,
    stops,
    legCargo.map((consignmentIds) => ({ consignmentIds })),
  );

  const splitPlans = cargo.flatMap((c) => (c.split_plan ? [c.split_plan] : []));
  validateSplitRouteBindings(
    splitPlans,
    stops,
    legCargo.map((consignmentIds) => ({ consignmentIds })),
  );
  const plannedLegs = legs.map((leg, i) => {
    const items = legCargo[i]!.map((id) => byId.get(id)!);
    if (
      items.some(
        (item) =>
          item.weight_kg === null ||
          item.volume_m3 === null ||
          (item.package_equivalent === null &&
            (!item.packing_version || !item.package_count)),
      )
    ) {
      throw new ApiError(
        409,
        'CAPACITY_INCOMPLETE',
        'Planned cargo measurements are required',
      );
    }
    return {
      id: leg.id,
      sequence: leg.sequence,
      fromStopId: leg.from_stop_id,
      toStopId: leg.to_stop_id,
      distanceM: leg.distance_m,
      source: leg.source,
      routeVersion: leg.route_version,
      consignmentIds: legCargo[i]!,
      plannedWeightKg: items.reduce(
        (sum, item) => sum + Number(item.weight_kg),
        0,
      ),
      plannedVolumeM3: items.reduce(
        (sum, item) => sum + Number(item.volume_m3),
        0,
      ),
      plannedPackageEquivalent: items.some(
        (item) => item.package_equivalent === null,
      )
        ? null
        : items.reduce((sum, item) => sum + Number(item.package_equivalent), 0),
      plannedPackageCount: items.every((item) => item.package_count != null)
        ? items.reduce((sum, item) => sum + Number(item.package_count), 0)
        : null,
    };
  });
  const plannedStops = stops.map((stop, i) => {
    const before = legCargo[i - 1] ?? [];
    const after = legCargo[i] ?? [];
    return {
      id: stop.id,
      sequence: stop.sequence,
      kind: stop.kind,
      address: stop.address,
      pickupConsignmentIds: after.filter((id) => !before.includes(id)),
      dropConsignmentIds: before.filter((id) => !after.includes(id)),
      ...((stop.splitDropId ?? stop.split_drop_id)
        ? {
            splitDropId: stop.splitDropId ?? stop.split_drop_id!,
            splitDrop: splitPlans
              .flatMap((p) =>
                p.drops.map((d) => ({ ...d, consignmentId: p.consignmentId })),
              )
              .find((d) => d.id === (stop.splitDropId ?? stop.split_drop_id))!,
            partialDropConsignmentIds: splitPlans
              .filter((p) =>
                p.drops
                  .slice(0, -1)
                  .some(
                    (d) => d.id === (stop.splitDropId ?? stop.split_drop_id),
                  ),
              )
              .map((p) => p.consignmentId),
          }
        : {}),
      onboardBeforeConsignmentIds: before,
      onboardAfterConsignmentIds: after,
    };
  });
  return {
    stops: plannedStops,
    legs: plannedLegs,
    executionState: 'PLANNED_ONLY' as const,
  };
}

/** The legacy start transition moves every consignment at once. */
export function assertWholeTripStartCompatible(
  plan: ReturnType<typeof projectStopCargoPlan>,
): void {
  const last = plan.stops.length - 1;
  if (
    plan.stops.some(
      (stop, index) =>
        (index > 0 && stop.pickupConsignmentIds.length > 0) ||
        (index < last &&
          (stop.dropConsignmentIds.length > 0 ||
            (stop.partialDropConsignmentIds?.length ?? 0) > 0)),
    )
  ) {
    throw new ApiError(
      409,
      'STOP_EXECUTION_REQUIRED',
      'This route needs stop-level pickup and delivery; whole-trip start is unavailable',
    );
  }
}

export async function readStopCargoPlan(
  queryable: Pick<Pool, 'query'>,
  tripId: string,
) {
  const [stops, legs, cargo, members] = await Promise.all([
    queryable.query<Stop>(
      'select id,sequence,kind,address,split_drop_id from app.route_stops where trip_id=$1 order by sequence',
      [tripId],
    ),
    queryable.query<Leg>(
      'select id,sequence,from_stop_id,to_stop_id,distance_m,source,route_version from app.route_legs where trip_id=$1 order by sequence',
      [tripId],
    ),
    queryable.query<Cargo>(
      `select c.id,c.origin,c.destination,c.weight_kg,c.volume_m3,c.package_equivalent,c.package_count,c.packing_version,app.consignment_split_plan_view(c.id) as split_plan
       from app.trip_consignments tc join app.consignments c on c.id=tc.consignment_id
       where tc.trip_id=$1 order by c.id`,
      [tripId],
    ),
    queryable.query<Member>(
      `select x.leg_id,x.consignment_id from app.trip_leg_consignments x
       join app.route_legs l on l.id=x.leg_id where l.trip_id=$1`,
      [tripId],
    ),
  ]);
  return projectStopCargoPlan(stops.rows, legs.rows, cargo.rows, members.rows);
}
