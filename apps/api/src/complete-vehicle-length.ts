import type { PoolClient } from 'pg';
import { ApiError } from './errors.js';
import {
  assertVehicleFitsCargo,
  EFFECTIVE_PACKAGE_LENGTH_SQL,
} from './vehicle-fit.js';

type Db = Pick<PoolClient, 'query'>;
/** Caller supplies an actor-scoped transaction and checks owner membership. */
export async function completeMissingVehicleLength(
  client: Db,
  vehicleId: string,
  businessId: string,
  actorId: string,
  input: { maxCargoLengthM: number; auditNote: string },
) {
  // Dispatch/execution lock trip before vehicle. Re-read all assignments after
  // obtaining the same locks; a newly started/replaced assignment must not slip in.
  const context = await client.query(
    `select a.id,a.trip_id from app.driver_assignments a
     where a.vehicle_id=$1 and a.status in ('PENDING_ACK','ACKNOWLEDGED')`,
    [vehicleId],
  );
  if (context.rows.length !== 1)
    throw new ApiError(
      409,
      'VEHICLE_LENGTH_COMPLETION_UNAVAILABLE',
      'This action needs one pre-departure assignment. For an idle vehicle use Save changes; multiple assignments require Fleet review.',
    );
  const target = context.rows[0];
  const trip = (
    await client.query('select * from app.trips where id=$1 for update', [
      target.trip_id,
    ])
  ).rows[0];
  if (
    !trip ||
    trip.owner_business_id !== businessId ||
    !['AWAITING_ACK', 'ACKNOWLEDGED'].includes(trip.status)
  )
    throw new ApiError(
      409,
      'TRIP_ALREADY_STARTED',
      'Complete missing details only before departure. No vehicle value was changed.',
    );
  const vehicle = (
    await client.query('select * from app.vehicles where id=$1 for update', [
      vehicleId,
    ])
  ).rows[0];
  if (
    !vehicle ||
    vehicle.owner_business_id !== businessId ||
    vehicle.archived_at
  )
    throw new ApiError(404, 'NOT_FOUND', 'Vehicle not found');
  if (vehicle.max_cargo_length_m !== null)
    throw new ApiError(
      409,
      'VEHICLE_LENGTH_ALREADY_DECLARED',
      'A length is already declared. Refresh the vehicle; this action cannot replace an existing value.',
    );
  const assignments = await client.query(
    `select id,trip_id from app.driver_assignments where vehicle_id=$1
     and status in ('PENDING_ACK','ACKNOWLEDGED') order by id for update`,
    [vehicleId],
  );
  if (
    assignments.rows.length !== 1 ||
    assignments.rows[0].id !== target.id ||
    assignments.rows[0].trip_id !== trip.id
  )
    throw new ApiError(
      409,
      'STALE_ASSIGNMENT',
      'Assignment changed. Refresh before completing missing details.',
    );
  const started = await client.query(
    'select 1 from app.load_events where trip_id=$1 limit 1',
    [trip.id],
  );
  if (started.rowCount)
    throw new ApiError(
      409,
      'LOADING_ALREADY_RECORDED',
      'Cargo observations are already recorded. Use Fleet recovery/replanning; this action cannot change vehicle details.',
    );
  const cargo = await client.query(
    `select c.*,${EFFECTIVE_PACKAGE_LENGTH_SQL} as max_package_length_m
     from app.trip_consignments tc join app.consignments c on c.id=tc.consignment_id where tc.trip_id=$1`,
    [trip.id],
  );
  if (!cargo.rows.length)
    throw new ApiError(
      409,
      'EMPTY_TRIP',
      'The current trip has no cargo to recheck.',
    );
  const completed = { ...vehicle, max_cargo_length_m: input.maxCargoLengthM };
  for (const c of cargo.rows) {
    if (
      !['ASSIGNED', 'READY', 'PENDING'].includes(c.status) ||
      !c.packing_version ||
      c.max_package_length_m == null
    )
      throw new ApiError(
        409,
        'CARGO_FIT_REVIEW_REQUIRED',
        'Current saved packing and pre-pickup cargo are required for every attached shipment.',
      );
    assertVehicleFitsCargo(completed, c);
  }
  const legs = await client.query(
    `select l.id,l.cargo_fit_reviewed_at,l.cargo_fit_reviewed_by,
       coalesce(array_agg(lc.consignment_id) filter(where lc.consignment_id is not null),'{}') as cargo_ids
     from app.route_legs l left join app.trip_leg_consignments lc on lc.leg_id=l.id
     where l.trip_id=$1 group by l.id order by l.sequence`,
    [trip.id],
  );
  const seen = new Set<string>();
  if (!legs.rows.length)
    throw new ApiError(
      409,
      'ROUTE_REQUIRED',
      'A reviewed route is required before completing assigned vehicle details.',
    );
  for (const leg of legs.rows) {
    if (
      !leg.cargo_fit_reviewed_at ||
      !leg.cargo_fit_reviewed_by ||
      !leg.cargo_ids.length
    )
      throw new ApiError(
        409,
        'CARGO_FIT_REVIEW_REQUIRED',
        'Each current route leg needs its physical cargo-fit review.',
      );
    let weight = 0,
      volume = 0,
      packages = 0;
    for (const id of leg.cargo_ids) {
      const c = cargo.rows.find((c) => c.id === id);
      if (!c)
        throw new ApiError(
          409,
          'INVALID_LEG_MEMBERSHIP',
          'Route cargo does not match the assigned shipments.',
        );
      seen.add(id);
      weight += Number(c.weight_kg);
      volume += Number(c.volume_m3);
      packages +=
        c.package_equivalent == null ? 0 : Number(c.package_equivalent);
    }
    if (
      !Number.isFinite(weight) ||
      !Number.isFinite(volume) ||
      weight <= 0 ||
      volume <= 0 ||
      weight > Number(vehicle.payload_kg) ||
      volume > Number(vehicle.volume_m3) ||
      !Number.isFinite(Number(vehicle.payload_kg)) ||
      !Number.isFinite(Number(vehicle.volume_m3)) ||
      !Number.isFinite(packages) ||
      (packages > 0 &&
        (vehicle.package_capacity == null ||
          !Number.isFinite(Number(vehicle.package_capacity)) ||
          packages > Number(vehicle.package_capacity)))
    )
      throw new ApiError(
        409,
        'VEHICLE_INCOMPATIBLE',
        'Assigned route capacity needs replanning; no vehicle details were changed.',
      );
  }
  if (seen.size !== cargo.rows.length)
    throw new ApiError(
      409,
      'INVALID_LEG_MEMBERSHIP',
      'The route does not cover every attached shipment.',
    );
  const updated = await client.query(
    'update app.vehicles set max_cargo_length_m=$2 where id=$1 and max_cargo_length_m is null returning *',
    [vehicleId, input.maxCargoLengthM],
  );
  if (!updated.rowCount)
    throw new ApiError(
      409,
      'VEHICLE_LENGTH_ALREADY_DECLARED',
      'Vehicle changed. Refresh before retrying.',
    );
  await client.query('update app.trips set version=version+1 where id=$1', [
    trip.id,
  ]);
  await client.query(
    `insert into app.trip_events(trip_id,actor_user_id,kind,details) values($1,$2,'VEHICLE_CARGO_LENGTH_COMPLETED',$3)`,
    [
      trip.id,
      actorId,
      JSON.stringify({
        vehicleId,
        assignmentId: target.id,
        previousLengthM: null,
        maxCargoLengthM: input.maxCargoLengthM,
        auditNote: input.auditNote,
        previousTripVersion: trip.version,
        cargo: cargo.rows.map((c) => ({
          id: c.id,
          version: c.version,
          packingVersion: c.packing_version,
        })),
      }),
    ],
  );
  return updated.rows[0];
}
