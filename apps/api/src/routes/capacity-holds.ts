import { Router } from 'express';
import { z } from 'zod';
import { pool, transaction } from '../db.js';
import {
  ApiError,
  asyncRoute,
  parse,
  queryBusinessId,
  requireBusiness,
  type AuthedRequest,
} from '../http.js';
import { idempotent } from '../idempotency.js';
import {
  capacityHoldInput,
  capacityHoldReleaseInput,
  capacityHoldResult,
} from './capacity-hold-schema.js';
import { readCapacityHold } from '../capacity-hold.js';
import {
  assertRequestClaimable,
  bindAcceptedRequestFreight,
} from '../transport-request.js';
import { requireActiveSubscription } from '../subscription-entitlement.js';
import {
  lockVehicleSchedules,
  assertVehicleWindowFree,
} from '../vehicle-schedule.js';
import { previewTransportVehicleFit } from '../transport-static-fit.js';
import { EFFECTIVE_PACKAGE_LENGTH_SQL } from '../vehicle-fit.js';
import { validateRouteStopLinkage } from '../route-stop-linkage.js';
import { validateSplitRouteBindings } from '../split-route.js';
import { calculateDirectedRoadPlan } from '../directed-road-plan.js';
const router = Router();
router.get(
  '/transport-requests/:requestId/capacity-hold',
  asyncRoute(async (req, res) => {
    const id = parse(z.uuid(), req.params.requestId),
      businessId = queryBusinessId(req);
    await requireBusiness(
      (req as AuthedRequest).actor,
      businessId,
      'FLEET_OPERATOR',
      true,
    );
    res.setHeader('Cache-Control', 'private, no-store');
    res.json(
      capacityHoldResult.parse({
        data: await readCapacityHold(pool, id, businessId),
      }),
    );
  }),
);
router.post(
  '/transport-requests/:requestId/capacity-hold',
  idempotent('CREATE_CAPACITY_HOLD'),
  asyncRoute(async (req, res) => {
    const id = parse(z.uuid(), req.params.requestId),
      input = parse(capacityHoldInput, req.body),
      actor = (req as AuthedRequest).actor;
    await requireBusiness(actor, input.businessId, 'FLEET_OPERATOR', true);
    if (Date.parse(input.plannedEndAt) <= Date.now())
      throw new ApiError(
        409,
        'CAPACITY_WINDOW_ENDED',
        'Choose a future delivery window before reserving.',
      );
    // Provider IO happens before locking. Exact booked stops and cargo are rechecked below.
    await readCapacityHold(pool, id, input.businessId);
    const road = await calculateDirectedRoadPlan(input.stops, undefined, {
      requireGeometry: true,
    });
    if (
      Date.parse(input.plannedEndAt) - Date.parse(input.plannedStartAt) <
      road.durationSeconds * 1000
    )
      throw new ApiError(
        409,
        'CAPACITY_WINDOW_TOO_SHORT',
        'The selected window is shorter than the actual road driving time.',
      );
    await transaction(async (q) => {
      const r = (
        await q.query(
          'select * from app.transport_requests where id=$1 for update',
          [id],
        )
      ).rows[0];
      if (!r)
        throw new ApiError(404, 'NOT_FOUND', 'Transport request not found');
      assertRequestClaimable(r, input.businessId);
      const c = (
        await q.query(
          `select c.*,${EFFECTIVE_PACKAGE_LENGTH_SQL} as max_package_length_m,app.consignment_split_plan_view(c.id) as split_plan from app.consignments c where c.id=$1 for update`,
          [r.consignment_id],
        )
      ).rows[0];
      if (
        !c ||
        !['PENDING', 'READY'].includes(c.status) ||
        c.version !== input.cargoVersion ||
        c.packing_version !== input.packingVersion
      )
        throw new ApiError(
          409,
          'CAPACITY_HOLD_STALE',
          'Refresh the current cargo and packing before reserving.',
        );
      validateRouteStopLinkage([c], input.stops, input.legs);
      validateSplitRouteBindings(
        c.split_plan ? [c.split_plan] : [],
        input.stops,
        input.legs,
      );
      if (
        input.legs.some(
          (l) => l.consignmentIds.length !== 1 || l.consignmentIds[0] !== c.id,
        )
      )
        throw new ApiError(
          409,
          'EXACT_CARGO_REQUIRED',
          'Reserve only this request’s exact cargo. Additional loads need their own capacity review.',
        );
      await requireActiveSubscription(q, input.businessId);
      const prior = (
        await q.query(
          "select * from app.vehicle_capacity_holds where transport_request_id=$1 and status='ACTIVE'",
          [id],
        )
      ).rows[0];
      await lockVehicleSchedules(q, [
        input.vehicleId,
        ...(prior ? [prior.vehicle_id] : []),
      ]);
      if (prior && new Date(prior.expires_at) > new Date())
        throw new ApiError(
          409,
          'CAPACITY_HOLD_EXISTS',
          'A hold already exists. Refresh it, use it or explicitly release it before reserving again.',
        );
      if (prior)
        await q.query(
          "update app.vehicle_capacity_holds set status='EXPIRED' where id=$1",
          [prior.id],
        );
      const v = (
        await q.query(
          `select v.*,app.manual_vehicle_ready(v.id) as manual_review_ready from app.vehicles v where v.id=$1 and v.owner_business_id=$2 and v.archived_at is null for update`,
          [input.vehicleId, input.businessId],
        )
      ).rows[0];
      if (!v) throw new ApiError(404, 'NOT_FOUND', 'Fleet vehicle not found');
      const fit = previewTransportVehicleFit(c, {
        ...v,
        reserved_in_window: null,
        planned_window_conflict: null,
        held_in_window: null,
      });
      if (
        !fit.staticChecksPassed ||
        !(Number(c.weight_kg) > 0) ||
        !(Number(c.volume_m3) > 0)
      )
        throw new ApiError(
          409,
          'CAPACITY_HOLD_UNQUALIFIED',
          `Resolve vehicle/cargo checks: ${fit.reasons.join(', ')}`,
        );
      await assertVehicleWindowFree(q, {
        vehicleId: v.id,
        startAt: input.plannedStartAt,
        endAt: input.plannedEndAt,
      });
      if (r.status === 'OPEN') {
        const accepted = (
          await q.query(
            "update app.transport_requests set owner_business_id=$2,status='ACCEPTED',accepted_at=now(),accepted_by_auth_user_id=$3 where id=$1 returning *",
            [id, input.businessId, actor.userId],
          )
        ).rows[0];
        await bindAcceptedRequestFreight(q, accepted, input.businessId);
        await q.query(
          "insert into app.outbox_events(kind,aggregate_id,payload) values('TRANSPORT_REQUEST_ACCEPTED',$1,$2)",
          [
            id,
            JSON.stringify({
              fleetBusinessId: input.businessId,
              consignmentId: c.id,
            }),
          ],
        );
      }
      await q.query(
        `insert into app.vehicle_capacity_holds(transport_request_id,fleet_business_id,vehicle_id,during,cargo_version,packing_version,expires_at,claimed_by_auth_user_id,qualification)
   values($1,$2,$3,tstzrange($4,$5,'[)'),$6,$7,now()+interval '15 minutes',$8,$9)`,
        [
          id,
          input.businessId,
          v.id,
          input.plannedStartAt,
          input.plannedEndAt,
          c.version,
          c.packing_version,
          actor.userId,
          JSON.stringify({
            operatorReviewConfirmed: true,
            operatorReviewNote: input.operatorReviewNote ?? null,
            reviewedBy: actor.userId,
            checkedAt: new Date().toISOString(),
            distanceM: road.distanceM,
            durationSeconds: road.durationSeconds,
            routing: road.legs.map((l) => ({
              provider: l.provider,
              profile: l.profile,
              observedAt: l.observedAt,
            })),
            truckSafe: false,
            driverReserved: false,
          }),
        ],
      );
    });
    res.setHeader('Cache-Control', 'private, no-store');
    res.status(201).json(
      capacityHoldResult.parse({
        data: await readCapacityHold(pool, id, input.businessId),
      }),
    );
  }),
);
router.post(
  '/transport-requests/:requestId/capacity-hold/release',
  idempotent('RELEASE_CAPACITY_HOLD'),
  asyncRoute(async (req, res) => {
    const id = parse(z.uuid(), req.params.requestId),
      input = parse(capacityHoldReleaseInput, req.body),
      actor = (req as AuthedRequest).actor;
    await requireBusiness(actor, input.businessId, 'FLEET_OPERATOR', true);
    await transaction(async (q) => {
      await q.query(
        'select id from app.transport_requests where id=$1 for update',
        [id],
      );
      const h = (
        await q.query(
          'select * from app.vehicle_capacity_holds where id=$1 and transport_request_id=$2 and fleet_business_id=$3',
          [input.holdId, id, input.businessId],
        )
      ).rows[0];
      if (!h) throw new ApiError(404, 'NOT_FOUND', 'Hold not found');
      await lockVehicleSchedules(q, [h.vehicle_id]);
      if (h.status === 'CONSUMED')
        throw new ApiError(
          409,
          'CAPACITY_ALREADY_BOOKED',
          'Open the recorded trip; a booking cannot be released as a temporary hold.',
        );
      if (h.status === 'ACTIVE')
        await q.query(
          "update app.vehicle_capacity_holds set status=case when expires_at<=now() then 'EXPIRED' else 'RELEASED' end where id=$1",
          [h.id],
        );
    });
    res.setHeader('Cache-Control', 'private, no-store');
    res.json(
      capacityHoldResult.parse({
        data: await readCapacityHold(pool, id, input.businessId),
      }),
    );
  }),
);
export default router;
