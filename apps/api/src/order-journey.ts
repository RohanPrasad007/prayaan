import type { Pool } from 'pg';
import {
  resolveConsignmentTrip,
  resolveTripAssignment,
} from '@vt/api-contract/consignment-trip';

export async function readOrderJourney(
  db: Pick<Pool, 'query'>,
  consignmentIds: string[],
  includeEvidence = true,
) {
  if (!consignmentIds.length) return [];
  const links = await db.query(
    `select c.id as consignment_id,c.order_id,c.status as consignment_status,r.id as request_id,r.public_ref as request_ref,
         r.status as request_status,r.owner_business_id as fleet_business_id,
         t.id as trip_id,t.public_ref as trip_ref,t.status as trip_status,
         t.planned_start_at,t.planned_end_at,t.created_at as trip_created_at,t.owner_business_id as trip_fleet_id,
         sd.id as seller_dispatch_id,sd.status as seller_dispatch_status,
         sd.vehicle_registration,sd.driver_name,sd.driver_phone_e164,
         sd.proof_reference,sd.receiver_name,sd.dispatched_at,sd.submitted_at,sd.confirmed_at
       from app.consignments c
       left join app.transport_requests r on r.consignment_id=c.id
       left join app.trip_consignments tc on tc.consignment_id=c.id
       left join app.trips t on t.id=tc.trip_id
       left join app.seller_dispatches sd on sd.consignment_id=c.id
       where c.id=any($1::uuid[]) order by c.id,t.created_at,t.id,r.id`,
    [consignmentIds],
  );
  const tripIds = [
    ...new Set(
      links.rows.flatMap((row) => (row.trip_id ? [row.trip_id as string] : [])),
    ),
  ];
  const [events, loads, assignments] = await Promise.all([
    tripIds.length && includeEvidence
      ? db.query(
          `select trip_id,kind,details,created_at from app.trip_events
         where trip_id=any($1::uuid[]) order by created_at,id`,
          [tripIds],
        )
      : { rows: [] },
    includeEvidence
      ? db.query(
          `select trip_id,consignment_id,kind,status,evidence_id,created_at
         from app.load_events where consignment_id=any($1::uuid[]) order by created_at,id`,
          [consignmentIds],
        )
      : { rows: [] },
    tripIds.length && includeEvidence
      ? db.query(
          `select * from app.order_assignment_display($1::uuid[]) order by created_at desc,id desc`,
          [consignmentIds],
        )
      : { rows: [] },
  ]);
  const history = links.rows.map((row) => ({
    orderId: row.order_id,
    consignmentStatus: row.consignment_status,
    tripFleetId: row.trip_fleet_id,
    consignmentId: row.consignment_id,
    transportRequest: row.request_id
      ? {
          id: row.request_id,
          publicRef: row.request_ref,
          status: row.request_status,
          fleetBusinessId: row.fleet_business_id,
        }
      : null,
    sellerDispatch: row.seller_dispatch_id
      ? {
          id: row.seller_dispatch_id,
          status: row.seller_dispatch_status,
          vehicleRegistration: row.vehicle_registration,
          driverName: row.driver_name,
          driverPhoneE164: row.driver_phone_e164,
          proofReference: row.proof_reference,
          receiverName: row.receiver_name,
          dispatchedAt: row.dispatched_at,
          submittedAt: row.submitted_at,
          confirmedAt: row.confirmed_at,
        }
      : null,
    trip: row.trip_id
      ? {
          id: row.trip_id,
          publicRef: row.trip_ref,
          status: row.trip_status,
          plannedStartAt: row.planned_start_at,
          plannedEndAt: row.planned_end_at,
          assignment: resolveTripAssignment(
            row.trip_id,
            row.trip_status,
            assignments.rows.filter(
              (a) =>
                a.trip_id === row.trip_id &&
                a.consignment_id === row.consignment_id,
            ),
          ).assignment,
          assignmentResolution: includeEvidence
            ? resolveTripAssignment(
                row.trip_id,
                row.trip_status,
                assignments.rows.filter(
                  (a) =>
                    a.trip_id === row.trip_id &&
                    a.consignment_id === row.consignment_id,
                ),
              ).state
            : 'UNAVAILABLE',
          assignmentHistory: assignments.rows.filter(
            (a) =>
              a.trip_id === row.trip_id &&
              a.consignment_id === row.consignment_id,
          ),
          milestones: events.rows.filter(
            (event) =>
              event.trip_id === row.trip_id &&
              (!event.details?.consignmentId ||
                event.details.consignmentId === row.consignment_id),
          ),
          loadEvents: loads.rows.filter(
            (load) =>
              load.consignment_id === row.consignment_id &&
              load.trip_id === row.trip_id,
          ),
        }
      : null,
  }));

  return consignmentIds.map((consignmentId) => {
    const rows = history.filter((row) => row.consignmentId === consignmentId);
    const first = rows[0];
    const trips = [
      ...new Map(
        rows.filter((row) => row.trip).map((row) => [row.trip!.id, row.trip!]),
      ).values(),
    ];
    const sellerDispatch =
      rows.find((row) => row.sellerDispatch)?.sellerDispatch ?? null;
    const tripResolution = resolveConsignmentTrip({
      orderId: first?.orderId ?? '',
      consignmentId,
      consignmentStatus: first?.consignmentStatus,
      candidates: trips.map((trip) => ({
        id: trip.id,
        status: trip.status,
        orderId: first?.orderId,
        consignmentId,
      })),
      sellerManaged: Boolean(sellerDispatch),
    });
    const trip =
      tripResolution.state === 'RESOLVED'
        ? (trips.find((t) => t.id === tripResolution.tripId) ?? null)
        : null;
    const requests = [
      ...new Map(
        rows
          .filter((row) => row.transportRequest)
          .map((row) => [row.transportRequest!.id, row.transportRequest!]),
      ).values(),
    ];
    const fleetId = trip
      ? rows.find((row) => row.trip?.id === trip.id)?.tripFleetId
      : null;
    const currentRequests = requests.filter(
      (r) =>
        r.status !== 'CANCELLED' && (!fleetId || r.fleetBusinessId === fleetId),
    );
    return {
      orderId: first?.orderId,
      consignmentId,
      tripResolution,
      trip,
      tripHistory: trips,
      transportRequest:
        currentRequests.length === 1 ? currentRequests[0] : null,
      transportRequestHistory: requests,
      sellerDispatch,
    };
  });
}
