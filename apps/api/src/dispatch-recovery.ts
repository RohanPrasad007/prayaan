import type { Pool } from 'pg';
import { ApiError } from './errors.js';

/** Bounded, selected-Fleet lookup; no trip-list pagination or per-trip HTTP scan. */
export async function readDispatchRecovery(
  db: Pick<Pool, 'query'>,
  requestId: string,
  businessId: string,
) {
  const request = (
    await db.query(
      'select id,status,owner_business_id,consignment_id from app.transport_requests where id=$1',
      [requestId],
    )
  ).rows[0];
  if (
    !request ||
    (request.owner_business_id && request.owner_business_id !== businessId)
  )
    throw new ApiError(
      404,
      'NOT_FOUND',
      'Transport request not found in this Fleet workspace',
    );
  const trips = (
    await db.query(
      `select t.id,t.public_ref,t.version,t.status,t.planned_start_at,t.planned_end_at,t.planned_vehicle_id,
      exists(select 1 from app.route_legs l where l.trip_id=t.id) as route_saved,
      (select a.id from app.driver_assignments a where a.trip_id=t.id and a.status in ('PENDING_ACK','ACKNOWLEDGED','COMPLETED') order by a.created_at desc limit 1) as assignment_id,
      coalesce((select jsonb_agg(distinct r.id) from app.trip_consignments x join app.transport_requests r on r.consignment_id=x.consignment_id where x.trip_id=t.id and r.owner_business_id=$2),'[]'::jsonb) as request_ids
    from app.trips t join app.trip_consignments tc on tc.trip_id=t.id
    where tc.consignment_id=$1 and t.owner_business_id=$2
    order by (t.status not in ('CANCELLED','DELIVERED','COMPLETED')) desc,t.created_at desc,t.id limit 2`,
      [request.consignment_id, businessId],
    )
  ).rows;
  const active = trips.filter(
    (t) => !['CANCELLED', 'DELIVERED', 'COMPLETED'].includes(t.status),
  );
  if (active.length > 1)
    throw new ApiError(
      409,
      'DISPATCH_AMBIGUOUS',
      'Multiple active trips match this request. Review the trip records before dispatch.',
    );
  const trip = active[0] ?? trips[0];
  const base = {
    requestId,
    businessId,
    assignmentId: trip?.assignment_id ?? null,
  };
  if (!trip)
    return {
      ...base,
      trip: null,
      mode: ['OPEN', 'ACCEPTED'].includes(request.status)
        ? ('NEW' as const)
        : ('BLOCKED' as const),
      reason: ['OPEN', 'ACCEPTED'].includes(request.status)
        ? null
        : 'This request is claimed or closed without a visible matching trip. Refresh or ask support to review it.',
    };
  const summary = {
    id: trip.id,
    publicRef: trip.public_ref ?? null,
    version: trip.version,
    status: trip.status,
    plannedStartAt: new Date(trip.planned_start_at).toISOString(),
    plannedEndAt: new Date(trip.planned_end_at).toISOString(),
    plannedVehicleId: trip.planned_vehicle_id ?? null,
    routeSaved: trip.route_saved,
    requestIds: trip.request_ids,
  };
  if (!['OPEN', 'ACCEPTED', 'ASSIGNED'].includes(request.status))
    return {
      ...base,
      trip: summary,
      mode: 'BLOCKED' as const,
      reason: 'This request is closed or rejected. Dispatch cannot restart.',
    };
  if (trip.status === 'PLANNED' && !trip.assignment_id)
    return { ...base, trip: summary, mode: 'RESUME' as const, reason: null };
  return {
    ...base,
    trip: summary,
    mode: active.length ? ('ASSIGNED' as const) : ('CLOSED' as const),
    reason: active.length
      ? 'Dispatch has already advanced. Open the recorded assignment; do not restart dispatch.'
      : 'This trip is closed. It cannot resume dispatch.',
  };
}
