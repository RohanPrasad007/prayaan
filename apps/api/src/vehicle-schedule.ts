import type { PoolClient } from 'pg';
import { ApiError } from './errors.js';

/** All vehicle scheduling writers acquire these transaction locks before reading availability. */
export async function lockVehicleSchedules(client: PoolClient, vehicleIds: string[]): Promise<void> {
  for (const id of [...new Set(vehicleIds)].sort()) {
    await client.query(
      'select pg_advisory_xact_lock(hashtextextended($1,0))',
      [`vt:vehicle-schedule:${id}`],
    );
  }
}

/** Called while the transport request row is locked, before a rejected claim commits. */
export async function releaseVehicleHoldForRequest(
  client: PoolClient,
  requestId: string,
): Promise<void> {
  const active = await client.query(
    `select vehicle_id from app.vehicle_capacity_holds
     where transport_request_id=$1 and status='ACTIVE'`,
    [requestId],
  );
  if (!active.rows[0]) return;
  await lockVehicleSchedules(client, [active.rows[0].vehicle_id]);
  await client.query(
    `update app.vehicle_capacity_holds set status='RELEASED'
     where transport_request_id=$1 and status='ACTIVE'`,
    [requestId],
  );
}

export async function assertVehicleWindowFree(
  client: PoolClient,
  input: {
    vehicleId: string;
    startAt: Date | string;
    endAt: Date | string;
    excludeTripId?: string;
    excludeAssignmentId?: string;
    excludeHoldId?: string;
  },
): Promise<void> {
  await lockVehicleSchedules(client, [input.vehicleId]);
  await client.query(
    `update app.vehicle_capacity_holds set status='EXPIRED',updated_at=now()
     where vehicle_id=$1 and status='ACTIVE' and expires_at<=now()`,
    [input.vehicleId],
  );
  const result = await client.query(
    `select exists (
       select 1 from app.resource_reservations rr
       where rr.resource_kind='VEHICLE' and rr.resource_id=$1 and rr.active
         and ($4::uuid is null or rr.assignment_id<>$4)
         and rr.during && tstzrange($2::timestamptz,$3::timestamptz,'[)')
     ) as reserved,
     exists (
       select 1 from app.trips t
       where t.planned_vehicle_id=$1 and t.status='PLANNED'
         and ($5::uuid is null or t.id<>$5)
         and tstzrange(t.planned_start_at,t.planned_end_at,'[)') &&
           tstzrange($2::timestamptz,$3::timestamptz,'[)')
     ) as planned,
     exists (
       select 1 from app.vehicle_capacity_holds h
       where h.vehicle_id=$1 and h.status='ACTIVE' and h.expires_at>now()
         and ($6::uuid is null or h.id<>$6)
         and h.during && tstzrange($2::timestamptz,$3::timestamptz,'[)')
     ) as held`,
    [input.vehicleId, input.startAt, input.endAt,
      input.excludeAssignmentId ?? null, input.excludeTripId ?? null,
      input.excludeHoldId ?? null],
  );
  const row = result.rows[0];
  if (row?.reserved || row?.planned || row?.held)
    throw new ApiError(409, 'VEHICLE_WINDOW_CONFLICT',
      'Vehicle has a reservation, planned trip or capacity hold in this window');
}
