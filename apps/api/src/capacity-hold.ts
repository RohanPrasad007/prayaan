import type { PoolClient } from 'pg';
import {
  assertVehicleFitsCargo,
  EFFECTIVE_PACKAGE_LENGTH_SQL,
} from './vehicle-fit.js';
import { ApiError } from './errors.js';
import {
  assertVehicleWindowFree,
  lockVehicleSchedules,
} from './vehicle-schedule.js';

export async function readCapacityHold(
  q: Pick<PoolClient, 'query'>,
  requestId: string,
  businessId: string,
) {
  const c = (
    await q.query(
      `select c.version,c.packing_version from app.transport_requests r join app.consignments c on c.id=r.consignment_id
 where r.id=$1 and (r.owner_business_id is null or r.owner_business_id=$2)`,
      [requestId, businessId],
    )
  ).rows[0];
  if (!c)
    throw new ApiError(
      404,
      'NOT_FOUND',
      'Request not found in this Fleet business',
    );
  const h = (
    await q.query(
      `select *,lower(during) as start_at,upper(during) as end_at,clock_timestamp() as checked_at
 from app.vehicle_capacity_holds where transport_request_id=$1 and fleet_business_id=$2 order by (status='ACTIVE') desc,created_at desc,id desc limit 1`,
      [requestId, businessId],
    )
  ).rows[0];
  return {
    requestId,
    businessId,
    cargoVersion: c.version,
    packingVersion: c.packing_version,
    hold: h
      ? {
          id: h.id,
          vehicleId: h.vehicle_id,
          plannedStartAt: new Date(h.start_at).toISOString(),
          plannedEndAt: new Date(h.end_at).toISOString(),
          expiresAt: new Date(h.expires_at).toISOString(),
          checkedAt: new Date(h.checked_at).toISOString(),
          tripId: h.trip_id,
          cargoVersion: h.cargo_version,
          packingVersion: h.packing_version,
          state:
            h.status === 'ACTIVE'
              ? new Date(h.expires_at) <= new Date(h.checked_at)
                ? 'EXPIRED'
                : h.cargo_version !== c.version ||
                    h.packing_version !== c.packing_version
                  ? 'STALE'
                  : 'ACTIVE'
              : h.status,
        }
      : null,
  };
}

/** Request/cargo locks precede the shared vehicle schedule lock. Never skip a
 * live hold by using the legacy trip or attach entry point. Explicitly
 * released/expired requests can use unheld dispatch with its own locked checks. */
export async function prepareHoldConversion(
  q: PoolClient,
  r: { id: string; consignment_id: string },
  c: { version: number; packing_version: number | null },
  input: {
    capacityHoldId?: string;
    plannedStartAt?: string;
    plannedEndAt?: string;
  },
) {
  const rows = (
    await q.query(
      `select *,lower(during) as start_at,upper(during) as end_at from app.vehicle_capacity_holds where transport_request_id=$1 order by (status='ACTIVE') desc,created_at desc,id desc limit 1`,
      [r.id],
    )
  ).rows;
  const h = rows[0];
  if (!h && !input.capacityHoldId) return null;
  if (h && !input.capacityHoldId) {
    await lockVehicleSchedules(q, [h.vehicle_id]);
    const latest = (
      await q.query(
        'select status,expires_at from app.vehicle_capacity_holds where id=$1 for update',
        [h.id],
      )
    ).rows[0];
    if (['RELEASED', 'EXPIRED'].includes(latest.status)) return null;
    if (
      latest.status === 'ACTIVE' &&
      new Date(latest.expires_at) <= new Date()
    ) {
      await q.query(
        "update app.vehicle_capacity_holds set status='EXPIRED' where id=$1",
        [h.id],
      );
      return null;
    }
  }
  if (!h || h.id !== input.capacityHoldId)
    throw new ApiError(
      409,
      'CAPACITY_HOLD_REQUIRED',
      'Refresh this request and explicitly reserve its current vehicle and window before booking.',
    );
  await lockVehicleSchedules(q, [h.vehicle_id]);
  const current = (
    await q.query(
      'select status,expires_at from app.vehicle_capacity_holds where id=$1 for update',
      [h.id],
    )
  ).rows[0];
  if (current.status !== 'ACTIVE' || new Date(current.expires_at) <= new Date())
    throw new ApiError(
      409,
      'CAPACITY_HOLD_EXPIRED',
      'This hold is no longer live. The accepted request remains visible; reserve again or release it.',
    );
  if (h.cargo_version !== c.version || h.packing_version !== c.packing_version)
    throw new ApiError(
      409,
      'CAPACITY_HOLD_STALE',
      'Cargo changed. Release this hold and reserve against the current packing.',
    );
  if (
    !input.plannedStartAt ||
    !input.plannedEndAt ||
    new Date(h.start_at).getTime() !== Date.parse(input.plannedStartAt) ||
    new Date(h.end_at).getTime() !== Date.parse(input.plannedEndAt)
  )
    throw new ApiError(
      409,
      'CAPACITY_HOLD_WINDOW_CHANGED',
      'Use this hold’s exact saved window or release it before changing the schedule.',
    );
  if (h.qualification?.operatorReviewConfirmed !== true)
    throw new ApiError(
      409,
      'CAPACITY_HOLD_REVIEW_REQUIRED',
      'This legacy hold has no recorded road/physical-fit review. Release and requalify it.',
    );
  // Recheck current compliance and static capacity at conversion as well.
  const v = (
    await q.query(
      `select v.*,app.manual_vehicle_ready(v.id) as manual_review_ready from app.vehicles v where v.id=$1 and v.archived_at is null for update`,
      [h.vehicle_id],
    )
  ).rows[0];
  if (
    !v ||
    v.owner_business_id !== h.fleet_business_id ||
    v.status !== 'AVAILABLE' ||
    v.verification_status !== 'VERIFIED' ||
    !v.manual_review_ready
  )
    throw new ApiError(
      409,
      'CAPACITY_HOLD_VEHICLE_CHANGED',
      'Vehicle availability or document review changed. Release and requalify.',
    );
  const cargo = (
    await q.query(
      `select c.*,${EFFECTIVE_PACKAGE_LENGTH_SQL} as max_package_length_m from app.consignments c where c.id=$1`,
      [r.consignment_id],
    )
  ).rows[0];
  assertVehicleFitsCargo(v, cargo);
  if (
    !(Number(cargo.weight_kg) > 0) ||
    !(Number(cargo.volume_m3) > 0) ||
    Number(cargo.weight_kg) > Number(v.payload_kg) ||
    Number(cargo.volume_m3) > Number(v.volume_m3)
  )
    throw new ApiError(
      409,
      'CAPACITY_HOLD_VEHICLE_CHANGED',
      'Vehicle capacity changed. Release and requalify.',
    );
  await assertVehicleWindowFree(q, {
    vehicleId: h.vehicle_id,
    startAt: h.start_at,
    endAt: h.end_at,
    excludeHoldId: h.id,
  });
  return h;
}
