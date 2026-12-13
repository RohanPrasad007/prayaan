import { Router } from 'express';
import { z } from 'zod';
import { pool, transaction } from '../db.js';
import {
  ApiError,
  asyncRoute,
  parse,
  requireBusiness,
  type AuthedRequest,
} from '../http.js';
import { projectStopCargoPlan } from '../stop-cargo-plan.js';
import {
  decideDestinationChangeSchema,
  proposeDestinationChangeSchema,
  proposeOriginChangeSchema,
  remediateRouteSchema,
  correctedTripWindowSchema,
} from './destination-change-schema.js';

const router = Router();
const uuid = z.uuid();
async function requireSelectedTrip(
  request: AuthedRequest,
  tripId: string,
  businessId: string,
) {
  await requireBusiness(request.actor, businessId, 'FLEET_OPERATOR', true);
  const trip = await pool.query(
    'select id from app.trips where id=$1 and owner_business_id=$2',
    [tripId, businessId],
  );
  if (!trip.rows[0])
    throw new ApiError(
      404,
      'NOT_FOUND',
      'Trip not found in the selected business',
    );
}
const conflicts: Record<string, string> = {
  ADDRESS_STALE:
    'The booking, trip or approval version changed. Refresh and propose again.',
  ADDRESS_HANDOVER_BLOCKED:
    'Destination and route corrections are blocked after handover or loading.',
  ADDRESS_CANCEL_ASSIGNMENT_FIRST:
    'The Fleet must cancel the predeparture assignment before proposing a correction.',
  ADDRESS_MULTIPLE_TRIPS:
    'Resolve conflicting trip memberships before correcting this booking.',
  ADDRESS_LOCATION_STALE:
    'The saved gate changed. Select its current confirmed version.',
  ADDRESS_LOCATION_UNCONFIRMED:
    'Confirm the exact delivery gate before proposing it.',
  ADDRESS_PENDING: 'Resolve the pending proposal before creating another.',
  ADDRESS_ALREADY_DECIDED:
    'This business already approved. The buyer can cancel the proposal.',
  ADDRESS_NO_CARGO: 'There is no booked cargo to remediate.',
  ADDRESS_NO_ROUTE: 'There is no saved route to reset.',
  ADDRESS_PARTICIPANT_UNAVAILABLE:
    'An affected business is inactive. Resolve its status before changing this booking.',
  ADDRESS_INVALID_WINDOW:
    'Choose a future start and a later end within 90 days, and explain the correction.',
  ADDRESS_RESET_REQUIRED:
    'Reset the predeparture route before changing its planning window.',
};

router.get(
  '/consignments/:consignmentId/address-context',
  asyncRoute(async (request, response) => {
    const id = parse(uuid, request.params.consignmentId);
    const businessId = parse(uuid, request.query.businessId);
    await requireBusiness((request as AuthedRequest).actor, businessId);
    const found = await pool.query(
      `select c.id,c.version,c.status,c.origin,c.destination,c.seller_business_id,o.buyer_business_id
    from app.consignments c join app.orders o on o.id=c.order_id where c.id=$1
    and ($2 in(c.seller_business_id,o.buyer_business_id) or exists(select 1 from app.trip_consignments tc
      join app.trips t on t.id=tc.trip_id where tc.consignment_id=c.id and t.owner_business_id=$2 and t.status<>'CANCELLED'))`,
      [id, businessId],
    );
    if (!found.rows[0])
      throw new ApiError(404, 'NOT_FOUND', 'Booking not found');
    response.setHeader('Cache-Control', 'private, no-store');
    response.json({ data: found.rows[0] });
  }),
);

async function addressOperation(run: () => Promise<unknown>) {
  try {
    return await run();
  } catch (error) {
    const message = error instanceof Error ? error.message : '';
    if (
      message === 'ADDRESS_NOT_FOUND' ||
      message === 'ADDRESS_LOCATION_NOT_FOUND'
    )
      throw new ApiError(
        404,
        'NOT_FOUND',
        'Booking, business or saved gate not found',
      );
    if (conflicts[message])
      throw new ApiError(409, message, conflicts[message]!);
    throw error;
  }
}

router.get(
  '/businesses/:businessId/destination-changes',
  asyncRoute(async (request, response) => {
    const businessId = parse(uuid, request.params.businessId);
    await requireBusiness((request as AuthedRequest).actor, businessId);
    const input = parse(
      z.object({
        consignmentId: uuid.optional(),
        status: z
          .enum(['PENDING', 'APPLIED', 'REJECTED', 'CANCELLED'])
          .optional(),
      }),
      request.query,
    );
    const found = await pool.query(
      `select r.*,coalesce((select jsonb_agg(jsonb_build_object('id',b.id,'name',b.name) order by b.id)
      from app.businesses b where b.id=any(r.participant_business_ids)),'[]'::jsonb) as participants,
      coalesce((select jsonb_agg(to_jsonb(d) order by d.created_at,d.business_id)
      from app.destination_change_decisions d where d.request_id=r.id),'[]'::jsonb) as decisions
     from app.destination_change_requests r where $1=any(r.participant_business_ids)
     and ($2::uuid is null or r.consignment_id=$2) and ($3::text is null or r.status=$3)
     order by r.created_at desc,r.id desc limit 100`,
      [businessId, input.consignmentId ?? null, input.status ?? null],
    );
    response.setHeader('Cache-Control', 'private, no-store');
    response.json({ data: found.rows });
  }),
);

router.post(
  '/consignments/:consignmentId/destination-changes',
  asyncRoute(async (request, response) => {
    const id = parse(uuid, request.params.consignmentId);
    const input = parse(proposeDestinationChangeSchema, request.body);
    const result = await addressOperation(() =>
      transaction(async (client) => {
        const saved = await client.query(
          'select * from app.propose_destination_change($1,$2,$3,$4,$5)',
          [
            id,
            input.expectedConsignmentVersion,
            input.destination.locationId,
            input.destination.version,
            input.reason,
          ],
        );
        return saved.rows[0];
      }),
    );
    response.setHeader('Cache-Control', 'private, no-store');
    response.status(201).json({ data: result });
  }),
);

router.post(
  '/consignments/:consignmentId/origin-changes',
  asyncRoute(async (request, response) => {
    const id = parse(uuid, request.params.consignmentId);
    const input = parse(proposeOriginChangeSchema, request.body);
    const result = await addressOperation(() =>
      transaction(async (client) => {
        const saved = await client.query(
          "select * from app.propose_destination_change($1,$2,$3,$4,$5,'ORIGIN')",
          [
            id,
            input.expectedConsignmentVersion,
            input.origin.locationId,
            input.origin.version,
            input.reason,
          ],
        );
        return saved.rows[0];
      }),
    );
    response.setHeader('Cache-Control', 'private, no-store');
    response.status(201).json({ data: result });
  }),
);

router.post(
  '/destination-changes/:changeId/decisions',
  asyncRoute(async (request, response) => {
    const id = parse(uuid, request.params.changeId);
    const input = parse(decideDestinationChangeSchema, request.body);
    const result = await addressOperation(() =>
      transaction(async (client) => {
        const saved = await client.query(
          'select * from app.decide_destination_change($1,$2,$3,$4,$5)',
          [
            id,
            input.businessId,
            input.expectedVersion,
            input.decision,
            input.note,
          ],
        );
        return saved.rows[0];
      }),
    );
    response.setHeader('Cache-Control', 'private, no-store');
    response.json({ data: result });
  }),
);

router.get(
  '/trips/:tripId/route/address-audit',
  asyncRoute(async (request, response) => {
    const id = parse(uuid, request.params.tripId);
    const businessId = parse(uuid, request.query.businessId);
    await requireSelectedTrip(request as AuthedRequest, id, businessId);
    const data = await transaction(async (client) => {
      const current = await client.query(
        'select id,version,status,planned_start_at,planned_end_at,planned_vehicle_id from app.trips where id=$1 for share',
        [id],
      );
      const stops = await client.query(
        'select * from app.route_stops where trip_id=$1 order by sequence',
        [id],
      );
      const legs = await client.query(
        'select * from app.route_legs where trip_id=$1 order by sequence',
        [id],
      );
      const members = await client.query(
        'select m.* from app.trip_leg_consignments m join app.route_legs l on l.id=m.leg_id where l.trip_id=$1',
        [id],
      );
      const cargo = await client.query(
        `select c.*,app.consignment_split_plan_view(c.id) as split_plan from app.consignments c join app.trip_consignments tc on tc.consignment_id=c.id where tc.trip_id=$1 order by c.id`,
        [id],
      );
      const revisions = await client.query(
        'select * from app.predeparture_route_revisions where trip_id=$1 order by previous_trip_version desc limit 100',
        [id],
      );
      let linkage: { status: string; code?: string } = {
        status: 'MATCHES_BOOKING',
      };
      try {
        projectStopCargoPlan(stops.rows, legs.rows, cargo.rows, members.rows);
      } catch (error) {
        if (!(error instanceof ApiError)) throw error;
        linkage = { status: 'REQUIRES_REVIEW', code: error.code };
      }
      return {
        trip: current.rows[0],
        linkage,
        stops: stops.rows,
        legs: legs.rows,
        memberships: members.rows,
        cargo: cargo.rows.map((c) => ({
          id: c.id,
          version: c.version,
          origin: c.origin,
          destination: c.destination,
          coordinatesUnverified:
            c.origin?.confirmationStatus !== 'USER_CONFIRMED' ||
            c.destination?.confirmationStatus !== 'USER_CONFIRMED',
        })),
        revisions: revisions.rows,
        notice:
          'Audit only. No inferred geocoding, route rewrite or historical correction.',
      };
    });
    response.setHeader('Cache-Control', 'private, no-store');
    response.json({ data });
  }),
);

router.post(
  '/trips/:tripId/route/remediate',
  asyncRoute(async (request, response) => {
    const id = parse(uuid, request.params.tripId);
    const input = parse(remediateRouteSchema, request.body);
    await requireSelectedTrip(request as AuthedRequest, id, input.businessId);
    const result = await addressOperation(() =>
      transaction(async (client) => {
        const saved = await client.query(
          'select app.remediate_predeparture_route($1,$2,$3) as data',
          [id, input.expectedTripVersion, input.reason],
        );
        return saved.rows[0].data;
      }),
    );
    response.setHeader('Cache-Control', 'private, no-store');
    response.json({ data: result });
  }),
);

router.post(
  '/trips/:tripId/route/correction-window',
  asyncRoute(async (request, response) => {
    const id = parse(uuid, request.params.tripId);
    const input = parse(correctedTripWindowSchema, request.body);
    await requireSelectedTrip(request as AuthedRequest, id, input.businessId);
    const result = await addressOperation(() =>
      transaction(async (client) => {
        const saved = await client.query(
          'select app.set_corrected_trip_window($1,$2,$3,$4,$5) as data',
          [
            id,
            input.expectedTripVersion,
            input.plannedStartAt,
            input.plannedEndAt,
            input.reason,
          ],
        );
        return saved.rows[0].data;
      }),
    );
    response.setHeader('Cache-Control', 'private, no-store');
    response.json({ data: result });
  }),
);

export default router;
