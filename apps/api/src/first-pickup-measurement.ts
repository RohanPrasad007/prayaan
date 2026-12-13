import type { PoolClient } from 'pg';
import { ApiError } from './errors.js';

/** A capacity allowance is not a measured baseline or a percentage tolerance. */
export function isFirstPickupCandidate(input: {
  profileBaseline: boolean;
  actualWeightKg: number;
  allowanceKg: number;
  itemVariance: boolean;
  actualPackages: number;
  plannedPackages: number;
}) {
  return (
    input.profileBaseline &&
    !input.itemVariance &&
    Number.isFinite(input.actualWeightKg) &&
    input.actualWeightKg > 0 &&
    Number.isFinite(input.allowanceKg) &&
    input.allowanceKg > 0 &&
    input.actualWeightKg <= input.allowanceKg &&
    input.actualPackages > 0 &&
    input.actualPackages === input.plannedPackages
  );
}

/** Caller holds the trip lock. Keep every reviewed leg within its assigned vehicle. */
export async function requireFirstPickupCapacity(
  client: Pick<PoolClient, 'query'>,
  tripId: string,
  consignmentId: string,
  actualKg: number,
) {
  const vehicles = await client.query(
    'select * from app.lock_driver_pickup_vehicle($1,$2)',
    [tripId, consignmentId],
  );
  if (vehicles.rows.length !== 1)
    throw new ApiError(
      409,
      'ASSIGNMENT_REQUIRED',
      'One current acknowledged vehicle assignment is required before recording the first pickup measurement.',
    );
  const vehicle = vehicles.rows[0];
  const legs = await client.query(
    `select l.id,l.cargo_fit_reviewed_at,l.cargo_fit_reviewed_by,
       bool_or(c.id=$2) as contains_cargo,
       bool_and(coalesce(c.weight_kg>0 and c.volume_m3>0,false)) as complete,
       sum(case when c.id=$2 then $3::numeric else greatest(c.weight_kg,coalesce(e.actual_weight_kg,c.weight_kg)) end) as weight,
       sum(c.volume_m3) as volume,sum(coalesce(c.package_equivalent,0)) as packages
     from app.route_legs l join app.trip_leg_consignments lc on lc.leg_id=l.id
     join app.consignments c on c.id=lc.consignment_id
     left join app.load_events e on e.trip_id=l.trip_id and e.consignment_id=c.id and e.kind='LOAD'
     where l.trip_id=$1 group by l.id order by l.sequence`,
    [tripId, consignmentId, actualKg],
  );
  if (!legs.rows.length || !legs.rows.some((l) => l.contains_cargo === true))
    throw new ApiError(
      409,
      'ROUTE_REQUIRED',
      'The selected cargo needs a current reviewed route before its first pickup measurement can be accepted.',
    );
  for (const leg of legs.rows) {
    const weight = Number(leg.weight),
      volume = Number(leg.volume),
      packages = Number(leg.packages);
    if (
      !leg.cargo_fit_reviewed_at ||
      !leg.cargo_fit_reviewed_by ||
      leg.complete !== true
    )
      throw new ApiError(
        409,
        'CARGO_FIT_REVIEW_REQUIRED',
        'Current route cargo declarations and physical-fit review are required. Refresh and ask Fleet to review the route.',
      );
    if (
      ![
        weight,
        volume,
        packages,
        Number(vehicle.payload_kg),
        Number(vehicle.volume_m3),
      ].every(Number.isFinite) ||
      weight <= 0 ||
      volume <= 0 ||
      packages < 0 ||
      weight > Number(vehicle.payload_kg) ||
      volume > Number(vehicle.volume_m3) ||
      (packages > 0 &&
        (vehicle.package_capacity == null ||
          !Number.isFinite(Number(vehicle.package_capacity)) ||
          packages > Number(vehicle.package_capacity)))
    )
      throw new ApiError(
        409,
        'CAPACITY_EXCEEDED',
        'Measured cargo or other assigned loads exceed the vehicle capacity on a route leg. Ask Fleet to review/replan; no measurement was saved.',
      );
  }
}
