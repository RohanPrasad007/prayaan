import capacityHoldsRouter from './capacity-holds.js';
import { prepareHoldConversion } from '../capacity-hold.js';
import { readDispatchRecovery } from '../dispatch-recovery.js';
import {
  dispatchRecoverySchema,
  unfinishedScheduleSchema,
} from './dispatch-recovery-schema.js';
import { Router } from 'express';
import { consignmentWithContactView } from '../shipment-contacts.js';
import { projectStopContacts } from '../trip-stop-contacts.js';
import { z } from 'zod';
import { pool, transaction } from '../db.js';
import {
  ApiError,
  type AuthedRequest,
  asyncRoute,
  parse,
  queryBusinessId,
  requireBusiness,
} from '../http.js';
import { idempotent, optionallyIdempotent } from '../idempotency.js';
import {
  assertVehicleFitsCargo,
  EFFECTIVE_PACKAGE_LENGTH_SQL,
} from '../vehicle-fit.js';
import { requireDriver } from './fleet.js';
import { requireActiveSubscription } from '../subscription-entitlement.js';
import {
  projectTransportFreight,
  transportFreightSql,
} from '../transport-freight-projection.js';
import {
  assertRequestClaimable,
  assignTransportRequest,
  bindAcceptedRequestFreight,
  createTransportRequest,
} from '../transport-request.js';
import {
  createTransportRequestSchema,
  acceptTransportRequestSchema,
  rejectTransportRequestSchema,
  transportFitWindowQuerySchema,
} from './transport-request-schema.js';

import {
  createTripSchema,
  attachTripConsignmentSchema,
  assignTripSchema,
  reassignTripSchema,
} from './trip-scheduling-schema.js';
import { readStopCargoPlan } from '../stop-cargo-plan.js';
import {
  previewTransportVehicleFit,
  VEHICLE_FIT_PREVIEW_SQL,
} from '../transport-static-fit.js';
import {
  assertVehicleWindowFree,
  releaseVehicleHoldForRequest,
} from '../vehicle-schedule.js';

const router = Router();
router.use(capacityHoldsRouter);
const uuid = z.uuid();
const assignmentDetailsSql = `select a.*,t.public_ref as trip_ref,t.status as trip_status,
    (select s.address->>'city' from app.route_stops s where s.trip_id=t.id order by s.sequence asc limit 1) as route_origin_city,
    (select s.address->>'city' from app.route_stops s where s.trip_id=t.id order by s.sequence desc limit 1) as route_destination_city,
    d.full_name as driver_name,v.registration_number as vehicle_registration,
    tr.id as transport_request_id,tr.public_ref as transport_request_ref
  from app.driver_assignments a
  join app.trips t on t.id=a.trip_id
  join app.drivers d on d.id=a.driver_id
  left join app.vehicles v on v.id=a.vehicle_id
  left join lateral (
    select r.id,r.public_ref from app.trip_consignments tc
    join app.transport_requests r on r.consignment_id=tc.consignment_id
    where tc.trip_id=a.trip_id order by r.created_at,r.id limit 1
  ) tr on true`;

router.post(
  '/transport-requests',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const input = parse(createTransportRequestSchema, request.body);
    const consignment = await pool.query(
      'select c.*,o.buyer_business_id,o.status as order_status from app.consignments c join app.orders o on o.id=c.order_id where c.id=$1',
      [input.consignmentId],
    );
    if (!consignment.rows[0])
      throw new ApiError(404, 'NOT_FOUND', 'Consignment not found');
    await requireBusiness(
      actor,
      consignment.rows[0].buyer_business_id,
      'BUYER',
    );
    if (
      consignment.rows[0].order_status !== 'CONFIRMED' ||
      !['PENDING', 'READY'].includes(consignment.rows[0].status)
    ) {
      throw new ApiError(
        409,
        'ORDER_NOT_BOOKABLE',
        'Confirmed order and available consignment required',
      );
    }
    const result = await transaction((client) =>
      createTransportRequest(
        client,
        input.consignmentId,
        input.fleetBusinessId,
        consignment.rows[0].order_id,
      ),
    );
    response.status(result.created ? 201 : 200).json({ data: result.request });
  }),
);

router.get(
  '/transport-requests',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const businessId = queryBusinessId(request);
    await requireBusiness(actor, businessId, 'FLEET_OPERATOR');
    const result = await pool.query(
      `select r.*,c.order_id,c.public_ref as consignment_ref,c.status as consignment_status,
       c.origin,c.destination,c.weight_kg,c.volume_m3,c.package_count,c.package_equivalent,c.estimated_delivery_at,app.consignment_split_plan_view(c.id) as split_plan,
       c.packing_version,c.routing_revision,c.is_cargo_ready,c.cargo_measurement_source,
       ${transportFreightSql} as freight_estimate
     from app.transport_requests r join app.consignments c on c.id=r.consignment_id
     where r.owner_business_id=$1 or (r.owner_business_id is null and r.status='OPEN' and exists (select 1 from app.freight_estimates f where f.consignment_id=c.id and f.accepted_at is not null and f.superseded_at is null and f.source in ('PLATFORM_TARIFF','CARRIER_QUOTE') and (f.carrier_business_id is null or f.carrier_business_id=$1)))
     order by r.created_at desc limit 100`,
      [businessId],
    );
    response.setHeader('Cache-Control', 'private, no-store');
    response.json({
      data: result.rows
        .map(projectTransportFreight)
        .filter(
          (row) =>
            row.owner_business_id !== null || row.freight_status === 'ACCEPTED',
        ),
    });
  }),
);

router.get(
  '/transport-requests/:requestId',
  asyncRoute(async (request, response) => {
    const id = parse(uuid, request.params.requestId);
    const result = await pool.query(
      `select r.*,c.order_id,c.public_ref as consignment_ref,c.status as consignment_status,c.origin,c.destination,
       c.weight_kg,c.volume_m3,c.package_count,c.package_equivalent,c.estimated_delivery_at,app.consignment_split_plan_view(c.id) as split_plan,
       c.packing_version,c.routing_revision,c.is_cargo_ready,c.cargo_measurement_source,
       ${transportFreightSql} as freight_estimate,
       coalesce(o.public_ref,s.info->>'orderRef') as order_ref,
       coalesce(o.buyer_business_id,(s.info->>'buyerBusinessId')::uuid) as buyer_business_id
     from app.transport_requests r
     join app.consignments c on c.id=r.consignment_id
     left join app.orders o on o.id=c.order_id
     cross join lateral (select app.transport_request_order_summary(r.id) as info) s
     where r.id=$1`,
      [id],
    );
    const row = result.rows[0];
    if (!row)
      throw new ApiError(404, 'NOT_FOUND', 'Transport request not found');
    const participant = await pool.query(
      `select app.actor_consignment_buyer($1) as buyer,app.actor_member($2::uuid) as owner,
       app.actor_pool_request_eligible($1) as pooled`,
      [row.consignment_id, row.owner_business_id],
    );
    if (
      !participant.rows[0]?.buyer &&
      !participant.rows[0]?.owner &&
      !(
        row.owner_business_id === null &&
        row.status === 'OPEN' &&
        participant.rows[0]?.pooled
      )
    ) {
      throw new ApiError(404, 'NOT_FOUND', 'Transport request not found');
    }
    const projected = projectTransportFreight(row);
    if (
      !participant.rows[0]?.buyer &&
      !participant.rows[0]?.owner &&
      projected.freight_status !== 'ACCEPTED'
    )
      throw new ApiError(404, 'NOT_FOUND', 'Transport request not found');
    response.setHeader('Cache-Control', 'private, no-store');
    response.json({ data: projected });
  }),
);

router.get(
  '/transport-requests/:requestId/dispatch-state',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const requestId = parse(uuid, request.params.requestId);
    const businessId = queryBusinessId(request);
    await requireBusiness(actor, businessId, 'FLEET_OPERATOR', true);
    const data = await readDispatchRecovery(pool, requestId, businessId);
    response.setHeader('Cache-Control', 'private, no-store');
    response.json(dispatchRecoverySchema.parse({ data }));
  }),
);

router.post(
  '/trips/:tripId/unfinished-schedule',
  idempotent('UNFINISHED_TRIP_SCHEDULE'),
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const tripId = parse(uuid, request.params.tripId);
    const input = parse(unfinishedScheduleSchema, request.body);
    await requireBusiness(actor, input.businessId, 'FLEET_OPERATOR', true);
    const result = await transaction(async (client) => {
      const trip = (
        await client.query(
          'select * from app.trips where id=$1 and owner_business_id=$2 for update',
          [tripId, input.businessId],
        )
      ).rows[0];
      if (!trip) throw new ApiError(404, 'NOT_FOUND', 'Trip not found');
      if (trip.version !== input.expectedTripVersion)
        throw new ApiError(
          409,
          'STALE_TRIP',
          'Trip changed. Refresh before saving a schedule change.',
        );
      const dependent = await client.query(
        `select 1 where exists(select 1 from app.route_stops where trip_id=$1)
      or exists(select 1 from app.route_legs where trip_id=$1)
      or exists(select 1 from app.driver_assignments where trip_id=$1 and status<>'CANCELLED')`,
        [tripId],
      );
      if (
        trip.status !== 'PLANNED' ||
        trip.planned_vehicle_id ||
        dependent.rowCount
      )
        throw new ApiError(
          409,
          'SCHEDULE_REPLAN_REQUIRED',
          'Only an unassigned planned trip without a saved route can change schedule here. Use the reviewed trip replanning workflow.',
        );
      await requireActiveSubscription(client, input.businessId);
      const saved = (
        await client.query(
          'update app.trips set planned_start_at=$2,planned_end_at=$3,version=version+1 where id=$1 returning id,version,planned_start_at,planned_end_at',
          [tripId, input.plannedStartAt, input.plannedEndAt],
        )
      ).rows[0];
      await client.query(
        "insert into app.trip_events(trip_id,actor_user_id,kind,details) values($1,$2,'UNFINISHED_TRIP_SCHEDULE_UPDATED',$3)",
        [
          tripId,
          actor.userId,
          JSON.stringify({
            reason: input.reason,
            previousStart: trip.planned_start_at,
            previousEnd: trip.planned_end_at,
            previousVersion: trip.version,
            plannedStartAt: input.plannedStartAt,
            plannedEndAt: input.plannedEndAt,
            version: saved.version,
          }),
        ],
      );
      return saved;
    });
    response.setHeader('Cache-Control', 'private, no-store');
    response.json({ data: result });
  }),
);

router.get(
  '/transport-requests/:requestId/vehicle-fit-preview',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const businessId = queryBusinessId(request);
    const requestId = parse(uuid, request.params.requestId);
    const window = parse(transportFitWindowQuerySchema, request.query);
    await requireBusiness(actor, businessId, 'FLEET_OPERATOR');
    const requestRow = await pool.query(
      `select r.id,r.status,r.owner_business_id,c.id as consignment_id,c.version,c.packing_version,
       c.weight_kg,c.volume_m3,c.required_body_type,c.requires_refrigeration,c.is_hazmat,${EFFECTIVE_PACKAGE_LENGTH_SQL} as max_package_length_m
     from app.transport_requests r join app.consignments c on c.id=r.consignment_id where r.id=$1`,
      [requestId],
    );
    const cargo = requestRow.rows[0];
    if (
      !cargo ||
      (cargo.owner_business_id && cargo.owner_business_id !== businessId)
    )
      throw new ApiError(404, 'NOT_FOUND', 'Transport request not found');
    const vehicles = await pool.query(VEHICLE_FIT_PREVIEW_SQL, [
      businessId,
      window.plannedStartAt ?? null,
      window.plannedEndAt ?? null,
    ]);
    const current = await pool.query(
      `select r.status,r.owner_business_id,c.version,c.packing_version
     from app.transport_requests r join app.consignments c on c.id=r.consignment_id where r.id=$1`,
      [requestId],
    );
    const latest = current.rows[0];
    if (
      !latest ||
      latest.status !== cargo.status ||
      latest.owner_business_id !== cargo.owner_business_id ||
      latest.version !== cargo.version ||
      latest.packing_version !== cargo.packing_version
    )
      throw new ApiError(
        409,
        'STALE_REQUEST',
        'Request or cargo changed while checking vehicle fit; refresh and retry',
      );
    response.setHeader('Cache-Control', 'private, no-store');
    response.json({
      data: {
        requestId,
        requestStatus: cargo.status,
        consignmentId: cargo.consignment_id,
        cargoVersion: cargo.version,
        packingVersion: cargo.packing_version,
        window: window.plannedStartAt
          ? {
              plannedStartAt: window.plannedStartAt,
              plannedEndAt: window.plannedEndAt,
            }
          : null,
        assessedAt: new Date().toISOString(),
        binding: false,
        candidates: vehicles.rows.map((vehicle) =>
          previewTransportVehicleFit(cargo, vehicle),
        ),
      },
    });
  }),
);

router.post(
  '/transport-requests/:requestId/accept',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const id = parse(uuid, request.params.requestId);
    const input = parse(acceptTransportRequestSchema, request.body ?? {});
    const found = await pool.query(
      'select * from app.transport_requests where id=$1',
      [id],
    );
    const requestRow = found.rows[0];
    if (!requestRow)
      throw new ApiError(404, 'NOT_FOUND', 'Transport request not found');
    let selectedFleetBusinessId: string | undefined =
      input.fleetBusinessId ?? requestRow.owner_business_id ?? undefined;
    if (!selectedFleetBusinessId) {
      const eligible = await pool.query(
        `select m.business_id from app.business_memberships m
       join app.business_capabilities c on c.business_id=m.business_id
         and c.capability='FLEET_OPERATOR' and c.status='ACTIVE'
       where m.auth_user_id=$1 and m.status='ACTIVE'
         and exists (select 1 from app.businesses b where b.id=m.business_id and b.status='ACTIVE')`,
        [actor.userId],
      );
      if (eligible.rows.length !== 1)
        throw new ApiError(
          400,
          'FLEET_BUSINESS_REQUIRED',
          'Select one eligible fleet business to accept this pool request',
        );
      selectedFleetBusinessId = eligible.rows[0].business_id;
    }
    const fleetBusinessId = selectedFleetBusinessId;
    if (!fleetBusinessId)
      throw new ApiError(
        400,
        'FLEET_BUSINESS_REQUIRED',
        'Select a fleet business',
      );
    await requireBusiness(actor, fleetBusinessId, 'FLEET_OPERATOR', true);
    const accepted = await transaction(async (client) => {
      const locked = await client.query(
        'select * from app.transport_requests where id=$1 for update',
        [id],
      );
      const row = locked.rows[0];
      if (!row)
        throw new ApiError(404, 'NOT_FOUND', 'Transport request not found');
      if (
        row.status === 'ACCEPTED' &&
        row.owner_business_id === fleetBusinessId
      ) {
        const consignment = await client.query(
          'select status from app.consignments where id=$1',
          [row.consignment_id],
        );
        return {
          request: row,
          consignmentStatus: consignment.rows[0]?.status,
          repeated: true,
        };
      }
      assertRequestClaimable(row, fleetBusinessId);
      const consignment = await client.query(
        'select status from app.consignments where id=$1',
        [row.consignment_id],
      );
      if (!['PENDING', 'READY'].includes(consignment.rows[0]?.status)) {
        throw new ApiError(
          409,
          'CONSIGNMENT_UNAVAILABLE',
          'Consignment is no longer available for fleet acceptance',
        );
      }
      await requireActiveSubscription(client, fleetBusinessId);
      const updated = await client.query(
        `update app.transport_requests set owner_business_id=$2,status='ACCEPTED',
         accepted_at=now(),accepted_by_auth_user_id=$3
       where id=$1 and status='OPEN' and (owner_business_id is null or owner_business_id=$2)
       returning *`,
        [id, fleetBusinessId, actor.userId],
      );
      if (!updated.rows[0])
        throw new ApiError(
          409,
          'REQUEST_CLAIMED',
          'Another fleet accepted the request',
        );
      await bindAcceptedRequestFreight(
        client,
        updated.rows[0],
        fleetBusinessId,
      );
      await client.query(
        "insert into app.outbox_events (kind,aggregate_id,payload) values ('TRANSPORT_REQUEST_ACCEPTED',$1,$2)",
        [
          id,
          JSON.stringify({
            fleetBusinessId,
            consignmentId: row.consignment_id,
          }),
        ],
      );
      return {
        request: updated.rows[0],
        consignmentStatus: consignment.rows[0].status,
        repeated: false,
      };
    });
    response.status(accepted.repeated ? 200 : 201).json({
      data: {
        ...accepted.request,
        consignmentStatus: accepted.consignmentStatus,
        planningState: 'READY_TO_PLAN',
        cargoReady: accepted.consignmentStatus === 'READY',
      },
    });
  }),
);

router.post(
  '/transport-requests/:requestId/reject',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const id = parse(uuid, request.params.requestId);
    const input = parse(rejectTransportRequestSchema, request.body);
    const found = await pool.query(
      'select owner_business_id from app.transport_requests where id=$1',
      [id],
    );
    if (!found.rows[0])
      throw new ApiError(404, 'NOT_FOUND', 'Transport request not found');
    if (!found.rows[0].owner_business_id)
      throw new ApiError(
        409,
        'REQUEST_UNCLAIMED',
        'Open pool requests cannot be rejected before a fleet claims them',
      );
    await requireBusiness(
      actor,
      found.rows[0].owner_business_id,
      'FLEET_OPERATOR',
    );
    const rejected = await transaction(async (client) => {
      const locked = await client.query(
        'select * from app.transport_requests where id=$1 for update',
        [id],
      );
      const row = locked.rows[0];
      if (!row || !['OPEN', 'ACCEPTED'].includes(row.status))
        throw new ApiError(
          409,
          'REQUEST_CLOSED',
          'Only unplanned transport requests can be rejected',
        );
      // The consignment stays READY: rejecting frees it for re-targeting.
      const updated = await client.query(
        `update app.transport_requests set status='REJECTED',rejected_at=now(),rejection_reason=$2,rejected_by_auth_user_id=$3
       where id=$1 returning *`,
        [id, input.reason, actor.userId],
      );
      await releaseVehicleHoldForRequest(client, id);
      return updated.rows[0];
    });
    response.json({ data: rejected });
  }),
);

router.get(
  '/assignments',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const businessId = queryBusinessId(request);
    await requireBusiness(actor, businessId, 'FLEET_OPERATOR');
    const result = await pool.query(
      `${assignmentDetailsSql} where t.owner_business_id=$1
     order by a.created_at desc limit 100`,
      [businessId],
    );
    response.json({ data: result.rows });
  }),
);

router.get(
  '/assignments/:assignmentId',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const businessId = queryBusinessId(request);
    const assignmentId = parse(uuid, request.params.assignmentId);
    await requireBusiness(actor, businessId, 'FLEET_OPERATOR');
    const result = await pool.query(
      `${assignmentDetailsSql} where a.id=$1 and t.owner_business_id=$2`,
      [assignmentId, businessId],
    );
    if (!result.rows[0])
      throw new ApiError(404, 'NOT_FOUND', 'Assignment not found');
    response.json({ data: result.rows[0] });
  }),
);

router.get(
  '/trips',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const businessId = queryBusinessId(request);
    await requireBusiness(actor, businessId, 'FLEET_OPERATOR');
    const result = await pool.query(
      'select * from app.trips where owner_business_id=$1 order by created_at desc limit 100',
      [businessId],
    );
    response.json({ data: result.rows });
  }),
);

router.get(
  '/driver/trips',
  asyncRoute(async (request, response) => {
    const driver = await requireDriver((request as AuthedRequest).actor, false);
    const result = await pool.query(
      `select t.* from app.trips t join app.driver_assignments a on a.trip_id=t.id
     where a.driver_id=$1 and a.status in ('PENDING_ACK','ACKNOWLEDGED','COMPLETED')
     order by t.created_at desc limit 100`,
      [driver.id],
    );
    response.json({ data: result.rows });
  }),
);

router.get(
  '/trips/:tripId',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const tripId = parse(uuid, request.params.tripId);
    const trip = await pool.query('select * from app.trips where id=$1', [
      tripId,
    ]);
    if (!trip.rows[0]) throw new ApiError(404, 'NOT_FOUND', 'Trip not found');
    const owner = await pool.query(
      "select 1 from app.business_memberships where business_id=$1 and auth_user_id=$2 and status='ACTIVE'",
      [trip.rows[0].owner_business_id, actor.userId],
    );
    const driver = await pool.query(
      `select 1 from app.driver_assignments a join app.drivers d on d.id=a.driver_id
     join app.driver_sessions s on s.driver_id=d.id and s.auth_session_id=$3 and s.active
     where a.trip_id=$1 and d.auth_user_id=$2
       and a.status in ('PENDING_ACK','ACKNOWLEDGED','COMPLETED')`,
      [tripId, actor.userId, actor.sessionId],
    );
    if (owner.rowCount || driver.rowCount) {
      const [consignments, stops, legs, assignments, events] =
        await Promise.all([
          pool.query(
            `select c.*,app.consignment_split_plan_view(c.id) as split_plan,${EFFECTIVE_PACKAGE_LENGTH_SQL} as max_package_length_m,
             (select max(h.consumed_at) from app.delivery_handoff_codes h where h.trip_id=tc.trip_id and h.revoked_at is null
               and (h.consignment_id=c.id or (h.consignment_id is null and (select count(*) from app.trip_consignments scope where scope.trip_id=tc.trip_id)=1))) as delivery_receipt_verified_at
             from app.trip_consignments tc join app.consignments c on c.id=tc.consignment_id where tc.trip_id=$1`,
            [tripId],
          ),
          pool.query(
            'select * from app.route_stops where trip_id=$1 order by sequence',
            [tripId],
          ),
          pool.query(
            `select l.*,
           coalesce((select jsonb_agg(jsonb_build_object('consignmentId',x.consignment_id,
             'allocatedMinor',x.allocated_minor::text))
             from app.trip_leg_consignments x where x.leg_id=l.id), '[]'::jsonb) as allocations
         from app.route_legs l where l.trip_id=$1 order by l.sequence`,
            [tripId],
          ),
          pool.query(
            'select * from app.driver_assignments where trip_id=$1 order by created_at desc',
            [tripId],
          ),
          pool.query(
            'select * from app.trip_events where trip_id=$1 order by created_at',
            [tripId],
          ),
        ]);
      const current = await pool.query(
        'select version from app.trips where id=$1',
        [tripId],
      );
      if (current.rows[0]?.version !== trip.rows[0].version)
        throw new ApiError(
          409,
          'STALE_TRIP',
          'Trip changed while loading its booked stops and road route. Refresh before continuing.',
        );
      response.setHeader('Cache-Control', 'no-store');
      response.json({
        data: {
          ...trip.rows[0],
          consignments: consignments.rows.map(consignmentWithContactView),
          stops: projectStopContacts(stops.rows, legs.rows, consignments.rows),
          legs: legs.rows,
          assignments: assignments.rows,
          events: events.rows,
        },
      });
      return;
    }
    const participants = await pool.query(
      `select c.id,c.public_ref,c.status,c.order_id from app.trip_consignments tc join app.consignments c on c.id=tc.consignment_id
     join app.orders o on o.id=c.order_id join app.business_memberships m on m.auth_user_id=$2 and m.status='ACTIVE'
       and m.business_id in (o.buyer_business_id,c.seller_business_id) where tc.trip_id=$1`,
      [tripId, actor.userId],
    );
    if (!participants.rowCount)
      throw new ApiError(404, 'NOT_FOUND', 'Trip not found');
    response.json({
      data: {
        id: trip.rows[0].id,
        publicRef: trip.rows[0].public_ref,
        status: trip.rows[0].status,
        plannedStartAt: trip.rows[0].planned_start_at,
        plannedEndAt: trip.rows[0].planned_end_at,
        consignments: participants.rows,
      },
    });
  }),
);

router.get(
  '/trips/:tripId/stop-plan',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const tripId = parse(uuid, request.params.tripId);
    const trip = await pool.query(
      'select owner_business_id,version from app.trips where id=$1',
      [tripId],
    );
    if (!trip.rows[0]) throw new ApiError(404, 'NOT_FOUND', 'Trip not found');
    await requireBusiness(
      actor,
      trip.rows[0].owner_business_id,
      'FLEET_OPERATOR',
    );
    const plan = await readStopCargoPlan(pool, tripId);
    const current = await pool.query(
      'select version from app.trips where id=$1',
      [tripId],
    );
    if (current.rows[0]?.version !== trip.rows[0].version)
      throw new ApiError(
        409,
        'STALE_TRIP',
        'Trip changed while reading the stop plan',
      );
    response.setHeader('Cache-Control', 'private, no-store');
    response.json({
      data: { tripId, tripVersion: trip.rows[0].version, ...plan },
    });
  }),
);

router.get(
  '/driver/trips/:tripId/stop-plan',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const driver = await requireDriver(actor);
    const tripId = parse(uuid, request.params.tripId);
    const trip = await pool.query('select version from app.trips where id=$1', [
      tripId,
    ]);
    if (!trip.rows[0]) throw new ApiError(404, 'NOT_FOUND', 'Trip not found');
    const assigned = await pool.query(
      `select 1 from app.driver_assignments where trip_id=$1 and driver_id=$2
     and status='ACKNOWLEDGED'`,
      [tripId, driver.id],
    );
    if (!assigned.rowCount)
      throw new ApiError(
        403,
        'TRIP_ACCESS_DENIED',
        'Acknowledged assignment required',
      );
    const plan = await readStopCargoPlan(pool, tripId);
    const current = await pool.query(
      'select version from app.trips where id=$1',
      [tripId],
    );
    if (current.rows[0]?.version !== trip.rows[0].version)
      throw new ApiError(
        409,
        'STALE_TRIP',
        'Trip changed while reading the stop plan',
      );
    response.setHeader('Cache-Control', 'private, no-store');
    response.json({
      data: { tripId, tripVersion: trip.rows[0].version, ...plan },
    });
  }),
);

router.post(
  '/trips',
  idempotent('CREATE_TRIP'),
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const input = parse(createTripSchema, request.body);
    if (new Date(input.plannedEndAt) <= new Date(input.plannedStartAt))
      throw new ApiError(400, 'INVALID_WINDOW', 'End must follow start');
    const transport = await pool.query(
      'select * from app.transport_requests where id=$1',
      [input.requestId],
    );
    if (!transport.rows[0])
      throw new ApiError(404, 'NOT_FOUND', 'Transport request not found');
    const fleetBusinessId =
      input.fleetBusinessId ?? transport.rows[0].owner_business_id;
    if (!fleetBusinessId)
      throw new ApiError(
        400,
        'FLEET_BUSINESS_REQUIRED',
        'Select the claiming fleet business',
      );
    await requireBusiness(actor, fleetBusinessId, 'FLEET_OPERATOR', true);
    const trip = await transaction(async (client) => {
      const locked = await client.query(
        'select * from app.transport_requests where id=$1 for update',
        [input.requestId],
      );
      if (!locked.rows[0])
        throw new ApiError(
          409,
          'REQUEST_UNAVAILABLE',
          'Transport request is unavailable',
        );
      assertRequestClaimable(locked.rows[0], fleetBusinessId);
      const consignment = await client.query(
        'select * from app.consignments where id=$1 for update',
        [locked.rows[0].consignment_id],
      );
      if (!['PENDING', 'READY'].includes(consignment.rows[0]?.status))
        throw new ApiError(
          409,
          'CONSIGNMENT_UNAVAILABLE',
          'Consignment is not available for trip scheduling',
        );
      const hold = await prepareHoldConversion(
        client,
        locked.rows[0],
        consignment.rows[0],
        input,
      );
      await requireActiveSubscription(client, fleetBusinessId);
      const created = await client.query(
        'insert into app.trips (public_ref,owner_business_id,planned_start_at,planned_end_at) values ($1,$2,$3,$4) returning *',
        [
          `TRP-${crypto.randomUUID().slice(0, 12).toUpperCase()}`,
          fleetBusinessId,
          input.plannedStartAt,
          input.plannedEndAt,
        ],
      );
      await client.query(
        'insert into app.trip_consignments (trip_id,consignment_id) values ($1,$2)',
        [created.rows[0].id, locked.rows[0].consignment_id],
      );
      await assignTransportRequest(client, locked.rows[0], fleetBusinessId);
      await client.query(
        "update app.consignments set status='ASSIGNED',version=version+1 where id=$1",
        [locked.rows[0].consignment_id],
      );
      if (hold) {
        await client.query(
          "update app.vehicle_capacity_holds set status='CONSUMED',trip_id=$2 where id=$1",
          [hold.id, created.rows[0].id],
        );
        await client.query(
          'update app.trips set planned_vehicle_id=$2 where id=$1',
          [created.rows[0].id, hold.vehicle_id],
        );
        await client.query(
          "insert into app.trip_events(trip_id,actor_user_id,kind,details) values($1,$2,'CAPACITY_HOLD_CONVERTED',$3)",
          [
            created.rows[0].id,
            actor.userId,
            JSON.stringify({
              holdId: hold.id,
              vehicleId: hold.vehicle_id,
              requestId: input.requestId,
            }),
          ],
        );
      }
      return {
        ...created.rows[0],
        planned_vehicle_id: hold?.vehicle_id ?? null,
        capacityHoldId: hold?.id ?? null,
      };
    });
    response.status(201).json({ data: trip });
  }),
);

router.post(
  '/trips/:tripId/consignments',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const tripId = parse(uuid, request.params.tripId);
    const input = parse(attachTripConsignmentSchema, request.body);
    const trip = await pool.query(
      'select owner_business_id from app.trips where id=$1',
      [tripId],
    );
    if (!trip.rows[0]) throw new ApiError(404, 'NOT_FOUND', 'Trip not found');
    await requireBusiness(
      actor,
      trip.rows[0].owner_business_id,
      'FLEET_OPERATOR',
      true,
    );
    const attached = await transaction(async (client) => {
      const locked = await client.query(
        'select * from app.trips where id=$1 for update',
        [tripId],
      );
      if (locked.rows[0].status !== 'PLANNED')
        throw new ApiError(
          409,
          'TRIP_LOCKED',
          'Trip cannot accept more consignments',
        );
      await requireActiveSubscription(client, locked.rows[0].owner_business_id);
      const route = await client.query(
        'select 1 from app.route_stops where trip_id=$1',
        [tripId],
      );
      if (route.rowCount)
        throw new ApiError(
          409,
          'ROUTE_EXISTS',
          'Attach consignments before planning the route',
        );
      const transport = await client.query(
        'select * from app.transport_requests where id=$1 for update',
        [input.requestId],
      );
      const row = transport.rows[0];
      if (!row) {
        throw new ApiError(
          409,
          'REQUEST_UNAVAILABLE',
          'Transport request is unavailable',
        );
      }
      assertRequestClaimable(row, locked.rows[0].owner_business_id);
      const consignment = await client.query(
        'select * from app.consignments where id=$1 for update',
        [row.consignment_id],
      );
      if (!['PENDING', 'READY'].includes(consignment.rows[0]?.status))
        throw new ApiError(
          409,
          'CONSIGNMENT_UNAVAILABLE',
          'Consignment is not available for trip scheduling',
        );
      await prepareHoldConversion(client, row, consignment.rows[0], {});
      await client.query(
        'insert into app.trip_consignments (trip_id,consignment_id) values ($1,$2)',
        [tripId, row.consignment_id],
      );
      await assignTransportRequest(
        client,
        row,
        locked.rows[0].owner_business_id,
      );
      await client.query(
        "update app.consignments set status='ASSIGNED',version=version+1 where id=$1",
        [row.consignment_id],
      );
      return row.consignment_id as string;
    });
    response.status(201).json({ data: { tripId, consignmentId: attached } });
  }),
);

router.post(
  '/trips/:tripId/assign',
  idempotent('ASSIGN_TRIP'),
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const tripId = parse(uuid, request.params.tripId);
    const input = parse(assignTripSchema, request.body);
    const trip = await pool.query(
      'select owner_business_id from app.trips where id=$1',
      [tripId],
    );
    if (!trip.rows[0]) throw new ApiError(404, 'NOT_FOUND', 'Trip not found');
    await requireBusiness(
      actor,
      trip.rows[0].owner_business_id,
      'FLEET_OPERATOR',
      true,
    );
    const assignment = await transaction(async (client) => {
      const locked = await client.query(
        'select * from app.trips where id=$1 for update',
        [tripId],
      );
      const tripRow = locked.rows[0];
      if (tripRow.status !== 'PLANNED')
        throw new ApiError(
          409,
          'INVALID_TRIP_STATE',
          'Trip cannot be assigned',
        );
      await requireActiveSubscription(client, tripRow.owner_business_id);
      if (
        !tripRow.planned_vehicle_id ||
        tripRow.planned_vehicle_id !== input.vehicleId
      )
        throw new ApiError(
          409,
          'ROUTE_REQUIRED',
          'Plan a route for the assigned vehicle first',
        );
      await assertVehicleWindowFree(client, {
        vehicleId: input.vehicleId,
        startAt: tripRow.planned_start_at,
        endAt: tripRow.planned_end_at,
        excludeTripId: tripId,
      });
      const driver = await client.query(
        'select * from app.drivers where id=$1 for update',
        [input.driverId],
      );
      const vehicle = await client.query(
        'select * from app.vehicles where id=$1 for update',
        [input.vehicleId],
      );
      const manualDriver =
        driver.rows[0]?.owner_business_id === tripRow.owner_business_id &&
        driver.rows[0].kyc_status === 'APPROVED' &&
        (
          await client.query('select app.manual_driver_ready($1) as ready', [
            input.driverId,
          ])
        ).rows[0]?.ready === true;
      const manualVehicle =
        vehicle.rows[0]?.owner_business_id === tripRow.owner_business_id &&
        (
          await client.query('select app.manual_vehicle_ready($1) as ready', [
            input.vehicleId,
          ])
        ).rows[0]?.ready === true;
      if (
        !driver.rows[0] ||
        driver.rows[0].owner_business_id !== tripRow.owner_business_id ||
        driver.rows[0].status !== 'ACTIVE' ||
        driver.rows[0].duty_status !== 'on_duty' ||
        !manualDriver
      ) {
        throw new ApiError(409, 'DRIVER_INELIGIBLE', 'Driver is not eligible');
      }
      if (
        !vehicle.rows[0] ||
        vehicle.rows[0].owner_business_id !== tripRow.owner_business_id ||
        vehicle.rows[0].status !== 'AVAILABLE' ||
        !manualVehicle
      ) {
        throw new ApiError(
          409,
          'VEHICLE_INELIGIBLE',
          'Vehicle is not eligible',
        );
      }
      const cargo = await client.query(
        `select c.*,app.consignment_split_plan_view(c.id) as split_plan,${EFFECTIVE_PACKAGE_LENGTH_SQL} as max_package_length_m from app.trip_consignments tc join app.consignments c on c.id=tc.consignment_id
       where tc.trip_id=$1`,
        [tripId],
      );
      for (const row of cargo.rows)
        assertVehicleFitsCargo(vehicle.rows[0], row);
      const route = await client.query(
        'select 1 from app.route_legs where trip_id=$1',
        [tripId],
      );
      if (!route.rowCount)
        throw new ApiError(
          409,
          'ROUTE_REQUIRED',
          'Plan route legs before assignment',
        );
      const created = await client.query(
        `insert into app.driver_assignments (trip_id,driver_id,vehicle_id,acknowledgement_due_at,assigned_by)
       values ($1,$2,$3,now()+interval '30 minutes',$4) returning *`,
        [tripId, input.driverId, input.vehicleId, actor.userId],
      );
      for (const [kind, id] of [
        ['DRIVER', input.driverId],
        ['VEHICLE', input.vehicleId],
      ]) {
        await client.query(
          "insert into app.resource_reservations (assignment_id,resource_kind,resource_id,during) values ($1,$2,$3,tstzrange($4,$5,'[)'))",
          [
            created.rows[0].id,
            kind,
            id,
            tripRow.planned_start_at,
            tripRow.planned_end_at,
          ],
        );
      }
      await client.query(
        "update app.trips set status='AWAITING_ACK',version=version+1 where id=$1",
        [tripId],
      );
      await client.query(
        "insert into app.outbox_events (kind,aggregate_id,payload) values ('ASSIGNMENT_CREATED',$1,$2)",
        [created.rows[0].id, JSON.stringify({ driverId: input.driverId })],
      );
      const detail = await client.query(
        `${assignmentDetailsSql} where a.id=$1`,
        [created.rows[0].id],
      );
      return detail.rows[0];
    });
    response.status(201).json({ data: assignment });
  }),
);

// Master plan §7.6 — owner-controlled reassignment: validates the replacement
// driver/vehicle (eligibility, capacity/cargo fit), preserves the replaced
// assignment as history, swaps resource reservations and requires the
// replacement driver to acknowledge.
router.post(
  '/trips/:tripId/reassign',
  idempotent('REASSIGN_TRIP'),
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const tripId = parse(uuid, request.params.tripId);
    const input = parse(reassignTripSchema, request.body);
    const tripLookup = await pool.query(
      'select owner_business_id from app.trips where id=$1',
      [tripId],
    );
    if (!tripLookup.rows[0])
      throw new ApiError(404, 'NOT_FOUND', 'Trip not found');
    await requireBusiness(
      actor,
      tripLookup.rows[0].owner_business_id,
      'FLEET_OPERATOR',
      true,
    );
    const reason = input.reason ?? 'Owner-initiated reassignment';
    const result = await transaction(async (client) => {
      const locked = await client.query(
        'select * from app.trips where id=$1 for update',
        [tripId],
      );
      const trip = locked.rows[0];
      if (
        !trip ||
        !['AWAITING_ACK', 'ACKNOWLEDGED', 'IN_PROGRESS'].includes(trip.status)
      ) {
        throw new ApiError(
          409,
          'INVALID_TRIP_STATE',
          'Trip cannot be reassigned',
        );
      }
      const current = await client.query(
        'select * from app.driver_assignments where id=$1 for update',
        [input.currentAssignmentId],
      );
      const prior = current.rows[0];
      if (
        !prior ||
        prior.trip_id !== tripId ||
        !['PENDING_ACK', 'ACKNOWLEDGED'].includes(prior.status)
      ) {
        throw new ApiError(
          409,
          'INVALID_ASSIGNMENT_STATE',
          'Current assignment is not active',
        );
      }
      if (
        prior.driver_id === input.driverId &&
        prior.vehicle_id === input.vehicleId
      ) {
        throw new ApiError(
          400,
          'NO_CHANGE',
          'Replacement must differ from the current driver or vehicle',
        );
      }
      await assertVehicleWindowFree(client, {
        vehicleId: input.vehicleId,
        startAt: trip.planned_start_at,
        endAt: trip.planned_end_at,
        excludeTripId: tripId,
        excludeAssignmentId: prior.id,
      });
      const driver = await client.query(
        'select * from app.drivers where id=$1 for update',
        [input.driverId],
      );
      const driverRow = driver.rows[0];
      const manualDriver =
        driverRow?.owner_business_id === trip.owner_business_id &&
        driverRow.kyc_status === 'APPROVED' &&
        (
          await client.query('select app.manual_driver_ready($1) as ready', [
            input.driverId,
          ])
        ).rows[0]?.ready === true;
      if (
        !driverRow ||
        driverRow.owner_business_id !== trip.owner_business_id ||
        driverRow.status !== 'ACTIVE' ||
        (driverRow.duty_status !== 'on_duty' &&
          !(
            prior.driver_id === input.driverId &&
            trip.status === 'IN_PROGRESS' &&
            driverRow.duty_status === 'on_trip'
          )) ||
        !manualDriver
      ) {
        throw new ApiError(
          409,
          'DRIVER_INELIGIBLE',
          'Replacement driver is not eligible',
        );
      }
      const vehicle = await client.query(
        'select * from app.vehicles where id=$1 for update',
        [input.vehicleId],
      );
      const vehicleRow = vehicle.rows[0];
      const manualVehicle =
        vehicleRow?.owner_business_id === trip.owner_business_id &&
        (
          await client.query('select app.manual_vehicle_ready($1) as ready', [
            input.vehicleId,
          ])
        ).rows[0]?.ready === true;
      if (
        !vehicleRow ||
        vehicleRow.owner_business_id !== trip.owner_business_id ||
        vehicleRow.status !== 'AVAILABLE' ||
        !manualVehicle
      ) {
        throw new ApiError(
          409,
          'VEHICLE_INELIGIBLE',
          'Replacement vehicle is not eligible',
        );
      }
      const cargo = await client.query(
        `select c.*,app.consignment_split_plan_view(c.id) as split_plan,${EFFECTIVE_PACKAGE_LENGTH_SQL} as max_package_length_m from app.trip_consignments tc join app.consignments c on c.id=tc.consignment_id
       where tc.trip_id=$1`,
        [tripId],
      );
      for (const row of cargo.rows) assertVehicleFitsCargo(vehicleRow, row);
      // §7.6 — validate capacity/cargo fit for every planned leg of the trip
      const legs = await client.query(
        'select id from app.route_legs where trip_id=$1',
        [tripId],
      );
      for (const leg of legs.rows) {
        const load = await client.query(
          `select coalesce(sum(c.weight_kg),0) as weight, coalesce(sum(c.volume_m3),0) as volume,
                coalesce(sum(c.package_equivalent),0) as packages,
                count(*) filter (where c.package_equivalent is null)::int as physical_review_required
         from app.trip_leg_consignments tlc join app.consignments c on c.id=tlc.consignment_id where tlc.leg_id=$1`,
          [leg.id],
        );
        const sums = load.rows[0];
        if (Number(sums.physical_review_required) > 0)
          throw new ApiError(
            409,
            'CARGO_FIT_REVIEW_REQUIRED',
            'A replacement vehicle needs a new physical packing review and route replan',
          );
        if (
          Number(sums.weight) > Number(vehicleRow.payload_kg) ||
          Number(sums.volume) > Number(vehicleRow.volume_m3) ||
          Number(sums.packages) > Number(vehicleRow.package_capacity)
        ) {
          throw new ApiError(
            409,
            'CAPACITY_EXCEEDED',
            'Replacement vehicle cannot carry the planned load',
          );
        }
      }
      // Preserve history: replaced version stays as its own row
      await client.query(
        "update app.driver_assignments set status='REPLACED' where id=$1",
        [prior.id],
      );
      if (trip.status === 'IN_PROGRESS' && prior.driver_id !== input.driverId) {
        await client.query(
          "update app.drivers set duty_status='on_duty' where id=$1",
          [prior.driver_id],
        );
      }
      await client.query(
        'update app.resource_reservations set active=false where assignment_id=$1',
        [prior.id],
      );
      const created = await client.query(
        `insert into app.driver_assignments (trip_id,driver_id,vehicle_id,acknowledgement_due_at,assigned_by)
       values ($1,$2,$3,now()+interval '30 minutes',$4) returning *`,
        [tripId, input.driverId, input.vehicleId, actor.userId],
      );
      for (const [kind, id] of [
        ['DRIVER', input.driverId],
        ['VEHICLE', input.vehicleId],
      ]) {
        await client.query(
          "insert into app.resource_reservations (assignment_id,resource_kind,resource_id,during) values ($1,$2,$3,tstzrange($4,$5,'[)'))",
          [
            created.rows[0].id,
            kind,
            id,
            trip.planned_start_at,
            trip.planned_end_at,
          ],
        );
      }
      // Keep the trip's vehicle reference aligned with the active assignment.
      // Waiting trips re-enter acknowledgement; a mid-trip handover stays IN_PROGRESS.
      await client.query(
        `update app.trips set planned_vehicle_id=$2,
       status=case when status in ('AWAITING_ACK','ACKNOWLEDGED') then 'AWAITING_ACK' else status end,
       version=version+1 where id=$1`,
        [tripId, input.vehicleId],
      );
      await client.query(
        "insert into app.trip_events (trip_id,actor_user_id,kind,details) values ($1,$2,'ASSIGNMENT_REPLACED',$3)",
        [
          tripId,
          actor.userId,
          JSON.stringify({
            previousAssignmentId: prior.id,
            newAssignmentId: created.rows[0].id,
            driverId: input.driverId,
            vehicleId: input.vehicleId,
            reason,
          }),
        ],
      );
      await client.query(
        "insert into app.outbox_events (kind,aggregate_id,payload) values ('ASSIGNMENT_CREATED',$1,$2)",
        [
          created.rows[0].id,
          JSON.stringify({
            driverId: input.driverId,
            reassignment: true,
            reason,
          }),
        ],
      );
      if (trip.status === 'IN_PROGRESS') {
        await client.query(
          `update app.trip_change_approvals set status='SUPERSEDED'
         where trip_id=$1 and status='PENDING'`,
          [tripId],
        );
        const approvals = await client.query(
          `insert into app.trip_change_approvals (trip_id,assignment_id,business_id,reason)
         select $1,$2,parties.business_id,$3 from app.trip_approval_parties($1) parties
         returning id`,
          [tripId, created.rows[0].id, reason],
        );
        if (approvals.rowCount)
          await client.query(
            "insert into app.outbox_events (kind,aggregate_id,payload) values ('TRIP_CHANGE_REAPPROVAL_REQUIRED',$1,$2)",
            [
              tripId,
              JSON.stringify({
                assignmentId: created.rows[0].id,
                approvalCount: approvals.rowCount,
              }),
            ],
          );
      }
      const refreshed = await client.query(
        'select * from app.trips where id=$1',
        [tripId],
      );
      return {
        assignment: created.rows[0],
        replacedAssignmentId: prior.id,
        trip: refreshed.rows[0],
      };
    });
    response.status(201).json({ data: result });
  }),
);

router.get(
  '/driver/assignments',
  asyncRoute(async (request, response) => {
    const driver = await requireDriver((request as AuthedRequest).actor, false);
    const result = await pool.query(
      'select a.*,t.public_ref as trip_ref,t.status as trip_status,t.planned_start_at,t.planned_end_at from app.driver_assignments a join app.trips t on t.id=a.trip_id where a.driver_id=$1 order by a.created_at desc limit 100',
      [driver.id],
    );
    response.json({ data: result.rows });
  }),
);

router.post(
  '/driver/assignments/:assignmentId/acknowledge',
  optionallyIdempotent('DRIVER_ACK_ASSIGNMENT'),
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const driver = await requireDriver(actor);
    const id = parse(uuid, request.params.assignmentId);
    const assignment = await transaction(async (client) => {
      const tripLock = await client.query(
        'select t.status from app.trips t join app.driver_assignments a on a.trip_id=t.id where a.id=$1 for update of t',
        [id],
      );
      const result = await client.query(
        'select * from app.driver_assignments where id=$1 and driver_id=$2 for update',
        [id, driver.id],
      );
      const row = result.rows[0];
      if (!row) throw new ApiError(404, 'NOT_FOUND', 'Assignment not found');
      if (
        row.status !== 'PENDING_ACK' ||
        new Date(row.acknowledgement_due_at) <= new Date()
      )
        throw new ApiError(409, 'ACK_EXPIRED', 'Acknowledgement unavailable');
      const availability = await client.query(
        'select duty_status from app.drivers where id=$1 for update',
        [driver.id],
      );
      if (
        availability.rows[0]?.duty_status !== 'on_duty' &&
        !(
          tripLock.rows[0]?.status === 'IN_PROGRESS' &&
          availability.rows[0]?.duty_status === 'on_trip'
        )
      ) {
        throw new ApiError(
          409,
          'DRIVER_OFF_DUTY',
          'Driver must be on duty to acknowledge',
        );
      }
      const updated = await client.query(
        "update app.driver_assignments set status='ACKNOWLEDGED',acknowledged_at=now() where id=$1 returning *",
        [id],
      );
      // Only a waiting trip advances; a mid-trip reassignment handover keeps IN_PROGRESS
      await client.query(
        "update app.trips set status='ACKNOWLEDGED',version=version+1 where id=$1 and status='AWAITING_ACK'",
        [row.trip_id],
      );
      if (tripLock.rows[0]?.status === 'IN_PROGRESS') {
        await client.query(
          "update app.drivers set duty_status='on_trip' where id=$1",
          [driver.id],
        );
      }
      await client.query(
        "insert into app.trip_events (trip_id,actor_user_id,kind) values ($1,$2,'ASSIGNMENT_ACKNOWLEDGED')",
        [row.trip_id, actor.userId],
      );
      return updated.rows[0];
    });
    response.json({ data: assignment });
  }),
);

router.post(
  '/assignments/:assignmentId/cancel',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const id = parse(uuid, request.params.assignmentId);
    const assignment = await pool.query(
      'select a.*,t.owner_business_id,t.status as trip_status from app.driver_assignments a join app.trips t on t.id=a.trip_id where a.id=$1',
      [id],
    );
    if (!assignment.rows[0])
      throw new ApiError(404, 'NOT_FOUND', 'Assignment not found');
    await requireBusiness(
      actor,
      assignment.rows[0].owner_business_id,
      'FLEET_OPERATOR',
      true,
    );
    const result = await transaction(async (client) => {
      const locked = await client.query(
        'select a.*,t.status as trip_status from app.driver_assignments a join app.trips t on t.id=a.trip_id where a.id=$1 for update of a,t',
        [id],
      );
      const row = locked.rows[0];
      if (
        !row ||
        !['PENDING_ACK', 'ACKNOWLEDGED'].includes(row.status) ||
        !['AWAITING_ACK', 'ACKNOWLEDGED'].includes(row.trip_status)
      ) {
        throw new ApiError(
          409,
          'INVALID_ASSIGNMENT_STATE',
          'Only pre-start assignments can be cancelled',
        );
      }
      const updated = await client.query(
        "update app.driver_assignments set status='CANCELLED' where id=$1 returning *",
        [id],
      );
      await client.query(
        'update app.resource_reservations set active=false where assignment_id=$1',
        [id],
      );
      await client.query(
        "update app.trips set status='PLANNED',version=version+1 where id=$1",
        [row.trip_id],
      );
      await client.query(
        "insert into app.trip_events (trip_id,actor_user_id,kind) values ($1,$2,'ASSIGNMENT_CANCELLED')",
        [row.trip_id, actor.userId],
      );
      return updated.rows[0];
    });
    response.json({ data: result });
  }),
);

export default router;
