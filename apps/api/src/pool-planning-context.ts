import { currentPoolStopLocked } from './pool-route-editor.js';
import type { PoolClient } from 'pg';
import { z } from 'zod';
import { config } from './config.js';
import { ApiError } from './errors.js';
import { EFFECTIVE_PACKAGE_LENGTH_SQL } from './vehicle-fit.js';
import { assertRequestClaimable } from './transport-request.js';
import { assertFreshPoolPosition } from './active-pool-plan.js';
import {
  poolFingerprint,
  planRemainingPool,
  type RemainingStop,
} from './remaining-pool-plan.js';
import { assertRoadRouteGeometryBudget } from './route-geometry.js';
import { addressCoordinate } from './road-routing.js';
import { poolStopCompletion } from './pool-stop-execution.js';
import { projectStopCargoPlan } from './stop-cargo-plan.js';
import { cargoPriceFingerprint, platformTariff } from './platform-tariff.js';
import { assertPoolVehicleEligible } from './active-pool-vehicle.js';
import {
  PICKUP_SEARCH_METRIC,
  pickupSearchSubject,
  assessPickupProximity,
  requirePickupInRange,
} from './pool-pickup-search.js';
import { activePoolPreviewSchema as previewInput } from './routes/active-pooling-schema.js';
export async function poolContext(
  q: Pick<PoolClient, 'query'>,
  tripId: string,
  requestId: string,
  businessId: string,
  lock = false,
  operation: 'ADD' | 'REMOVE' | 'REPLAN' = 'ADD',
) {
  const t = await q.query(
    `select t.*,a.driver_id,a.vehicle_id,a.id as assignment_id from app.trips t
    join app.driver_assignments a on a.trip_id=t.id and a.status='ACKNOWLEDGED'
    join app.drivers d on d.id=a.driver_id and d.status='ACTIVE' and d.kyc_status='APPROVED' and app.manual_driver_ready(d.id)
    where t.id=$1 and t.owner_business_id=$2 ${lock ? 'for update of t,a' : ''}`,
    [tripId, businessId],
  );
  if (t.rows.length !== 1 || t.rows[0].status !== 'IN_PROGRESS')
    throw new ApiError(
      409,
      'ACTIVE_TRIP_REQUIRED',
      'Select one current acknowledged trip already in progress.',
    );
  const trip = t.rows[0];
  const v = await q.query(
    `select *,app.manual_vehicle_ready(id) as manual_ready from app.vehicles where id=$1 ${lock ? 'for update' : ''}`,
    [trip.vehicle_id],
  );
  const vehicle = v.rows[0];
  // Replanning/removal remains possible while Fleet has stopped accepting NEW loads.
  await assertPoolVehicleEligible(
    q,
    operation === 'ADD'
      ? vehicle
      : vehicle && { ...vehicle, accepting_pool_loads: true },
    businessId,
  );
  const r = await q.query(
    `select * from app.transport_requests where id=$1 ${lock ? 'for update' : ''}`,
    [requestId],
  );
  const request = r.rows[0];
  if (!request)
    throw new ApiError(404, 'NOT_FOUND', 'Opportunity unavailable.');
  if (operation === 'ADD') assertRequestClaimable(request, businessId);
  else if (
    request.owner_business_id !== businessId ||
    request.status !== 'ASSIGNED'
  )
    throw new ApiError(
      409,
      'REQUEST_UNAVAILABLE',
      'Only this Fleet’s currently assigned request can be changed.',
    );
  const existing = await q.query(
    `select c.*,app.consignment_split_plan_view(c.id) as split_plan,${EFFECTIVE_PACKAGE_LENGTH_SQL} as max_package_length_m from app.trip_consignments tc join app.consignments c on c.id=tc.consignment_id where tc.trip_id=$1 order by c.id ${lock ? 'for update of c' : ''}`,
    [tripId],
  );
  const incoming =
    operation === 'ADD'
      ? await q.query(
          `select c.*,app.consignment_split_plan_view(c.id) as split_plan,app.actor_pool_request_eligible(c.id) as order_confirmed,${EFFECTIVE_PACKAGE_LENGTH_SQL} as max_package_length_m from app.consignments c where c.id=$1 ${lock ? 'for update' : ''}`,
          [request.consignment_id],
        )
      : { rows: existing.rows.filter((c) => c.id === request.consignment_id) };
  const b = incoming.rows[0];
  if (
    !b ||
    (operation === 'ADD' &&
      (!['PENDING', 'READY'].includes(b.status) || !b.order_confirmed))
  )
    throw new ApiError(
      409,
      'CARGO_UNAVAILABLE',
      'Cargo is unavailable for this planning operation.',
    );
  if (operation === 'ADD' && existing.rows.some((c) => c.id === b.id))
    throw new ApiError(
      409,
      'REQUEST_CLAIMED',
      'This load is already on the trip.',
    );
  const factsResult = await q.query(
    `select
    exists(select 1 from app.pool_opportunity_dismissals where fleet_business_id=$2 and transport_request_id=$3) as hidden,
    coalesce((select jsonb_agg(to_jsonb(e) order by e.id) from app.load_events e where e.trip_id=$1),'[]') as events,
    coalesce((select jsonb_agg(to_jsonb(e) order by e.created_at,e.id) from app.trip_events e where e.trip_id=$1 and e.kind in ('POOL_STOP_COMPLETED','POOL_STOP_PREPARED','DRIVER_ARRIVED')),'[]') as completions,
    coalesce((select jsonb_agg(to_jsonb(s) order by s.sequence) from app.route_stops s where s.trip_id=$1),'[]') as stops,
    coalesce((select jsonb_agg(to_jsonb(l) order by l.sequence) from app.route_legs l where l.trip_id=$1),'[]') as legs,
    coalesce((select jsonb_agg(to_jsonb(x) order by x.leg_id,x.consignment_id) from app.trip_leg_consignments x join app.route_legs l on l.id=x.leg_id where l.trip_id=$1),'[]') as members,
    coalesce((select jsonb_agg(to_jsonb(h) order by h.id) from app.pickup_handoff_codes h where h.trip_id=$1 and h.consumed_at is not null),'[]') as handovers,
    (select to_jsonb(p) from app.driver_location_pings p where p.trip_id=$1 and p.driver_id=$4 and p.expires_at>now() order by p.captured_at desc,p.id desc limit 1) as position`,
    [tripId, businessId, requestId, trip.driver_id],
  );
  const facts = factsResult.rows[0];
  if (operation === 'ADD' && facts.hidden)
    throw new ApiError(
      409,
      'OPPORTUNITY_HIDDEN',
      'Restore this opportunity before accepting.',
    );
  if (facts.events.some((e: any) => e.status === 'REVIEW_REQUIRED'))
    throw new ApiError(
      409,
      'QUANTITY_REVIEW_REQUIRED',
      'Resolve current measured-cargo reviews before changing the remaining route.',
    );
  const projected = projectStopCargoPlan(
    facts.stops,
    facts.legs,
    existing.rows,
    facts.members,
  );
  const stops = poolStopCompletion(
    projected.stops,
    facts.completions,
    existing.rows,
    facts.events,
  );
  const next = stops.find((s) => !s.completed);
  if (!next)
    throw new ApiError(
      409,
      'ROUTE_EXECUTION_CONFLICT',
      'This route has no pending physical stop; do not reopen a closed journey.',
    );
  const lockedNext = currentPoolStopLocked(next, facts);
  if (
    operation === 'REMOVE' &&
    (b.status !== 'ASSIGNED' ||
      facts.events.some((e: any) => e.consignment_id === b.id) ||
      facts.handovers.some((h: any) => h.consignment_id === b.id))
  )
    throw new ApiError(
      409,
      'PICKUP_ALREADY_STARTED',
      'Only an unpicked planned load without a begun handover/measurement can be released.',
    );
  const raw = facts.position;
  const position = raw
    ? {
        ...raw,
        latitude: Number(raw.latitude),
        longitude: Number(raw.longitude),
      }
    : undefined;
  assertFreshPoolPosition(position);
  if (!addressCoordinate(position))
    throw new ApiError(
      409,
      'FRESH_LOCATION_REQUIRED',
      'Refresh uploaded Driver GPS: valid coordinates are required.',
    );
  const pickupSubject = pickupSearchSubject(position, stops, facts.legs);
  const pickupAssessment =
    operation === 'ADD'
      ? await assessPickupProximity(q, pickupSubject, b.origin)
      : null;
  if (pickupAssessment) requirePickupInRange(pickupAssessment);
  const all = operation === 'ADD' ? [...existing.rows, b] : existing.rows;
  const freight = await q.query(
    `select id,consignment_id,amount_minor,quote_terms,pricing_snapshot from app.freight_estimates where consignment_id=any($1::uuid[]) and ((source='CARRIER_QUOTE' and carrier_business_id=$2) or (source='PLATFORM_TARIFF' and (carrier_business_id is null or carrier_business_id=$2))) and accepted_at is not null and superseded_at is null order by consignment_id,id`,
    [all.map((c) => c.id), businessId],
  );
  for (const c of all) {
    const prices = freight.rows.filter((f) => f.consignment_id === c.id);
    if (prices.length !== 1)
      throw new ApiError(
        409,
        'FREIGHT_AGREEMENT_REQUIRED',
        'Each affected cargo needs exactly one fixed Buyer-accepted freight agreement.',
      );
    if (
      !['DELIVERED', 'DELIVERY_PENDING_CONFIRMATION'].includes(c.status) &&
      prices[0].pricing_snapshot?.cargoFingerprint &&
      prices[0].pricing_snapshot.cargoFingerprint !== cargoPriceFingerprint(c)
    )
      throw new ApiError(
        409,
        'PRICED_CARGO_CHANGED',
        'Affected cargo differs from its accepted price; obtain explicit Buyer reapproval.',
      );
  }
  const incomingFreight = freight.rows.find((f) => f.consignment_id === b.id)!;
  const planningCargo = all
    .filter((c) => operation !== 'REMOVE' || c.id !== b.id)
    .map((c) => {
      const measured = facts.events.find(
        (e: any) => e.consignment_id === c.id && e.kind === 'LOAD',
      );
      return {
        ...c,
        weight_kg: measured
          ? Math.max(Number(c.weight_kg), Number(measured.actual_weight_kg))
          : c.weight_kg,
      };
    });
  let planningStops: RemainingStop[] = stops;
  if (operation === 'REMOVE') {
    if (
      stops.some(
        (s) =>
          s.completed &&
          [...s.pickupConsignmentIds, ...s.dropConsignmentIds].includes(b.id),
      )
    )
      throw new ApiError(
        409,
        'PICKUP_ALREADY_STARTED',
        'Completed stop history cannot be removed.',
      );
    planningStops = stops.flatMap((s) => {
      const pickupConsignmentIds = s.pickupConsignmentIds.filter(
          (id) => id !== b.id,
        ),
        dropConsignmentIds = s.dropConsignmentIds.filter((id) => id !== b.id);
      if (
        !s.completed &&
        s.kind !== 'WAYPOINT' &&
        !pickupConsignmentIds.length &&
        !dropConsignmentIds.length
      )
        return [];
      return [{ ...s, pickupConsignmentIds, dropConsignmentIds }];
    });
  }
  return {
    trip,
    vehicle,
    request,
    b,
    position,
    stops,
    planningStops,
    planningCargo,
    lockedNext,
    facts,
    quotes: freight.rows,
    freight: incomingFreight,
    operation,
    pickupAssessment,
  };
}
function vehicleFingerprint(vehicle: Record<string, unknown>) {
  return JSON.stringify(
    [
      'id',
      'payload_kg',
      'volume_m3',
      'package_capacity',
      'body_type',
      'body_type_code',
      'refrigerated',
      'hazmat_permitted',
      'max_cargo_length_m',
    ].map((key) => vehicle[key] ?? null),
  );
}
export function previewSnapshot(
  ctx: Awaited<ReturnType<typeof poolContext>>,
  input: z.infer<typeof previewInput>,
) {
  return {
    ...input,
    policyVersion: 'REMAINING_ROUTE_V6_STOP_ORDER',
    pickupSearch: {
      radiusM: config.VT_POOL_PICKUP_SEARCH_RADIUS_KM * 1000,
      metric: PICKUP_SEARCH_METRIC,
    },
    serviceMinutesPerStop: platformTariff.serviceMinutesPerStop,
    travelBufferBp: platformTariff.travelBufferBp,
    tripVersion: ctx.trip.version,
    cargoVersion: ctx.b.version,
    freightEstimateId: ctx.freight.id,
    fingerprint: poolFingerprint({
      cargo: ctx.planningCargo,
      quotes: ctx.quotes,
      stops: ctx.stops,
      legs: ctx.facts.legs,
      members: ctx.facts.members,
      events: ctx.facts.events,
      completions: ctx.facts.completions,
      handovers: ctx.facts.handovers,
      positionId: ctx.position.id,
      positionFacts: [
        ctx.position.latitude,
        ctx.position.longitude,
        ctx.position.captured_at,
        ctx.position.accuracy_m,
      ],
      vehicle: vehicleFingerprint(ctx.vehicle),
      tripEnd: ctx.trip.planned_end_at,
    }),
  };
}
export async function calculatePlan(
  ctx: Awaited<ReturnType<typeof poolContext>>,
  pendingStopIds?: readonly string[],
) {
  if (pendingStopIds && ctx.operation !== 'REPLAN')
    throw new ApiError(
      400,
      'STOP_ORDER_REPLAN_ONLY',
      'Stop order edits require REPLAN.',
    );
  const plan = await planRemainingPool({
    stops: ctx.planningStops,
    cargo:
      ctx.operation === 'ADD'
        ? ctx.planningCargo.filter((c) => c.id !== ctx.b.id)
        : ctx.planningCargo,
    ...(ctx.operation === 'ADD'
      ? { incoming: ctx.planningCargo.find((c) => c.id === ctx.b.id) }
      : {}),
    vehicle: ctx.vehicle,
    position: ctx.position,
    lockedNext: ctx.lockedNext,
    pendingStopIds,
    plannedEndAt: ctx.trip.planned_end_at,
  });
  assertRoadRouteGeometryBudget([
    ...ctx.facts.legs
      .filter((l: any) => l.sequence < plan.preservedLegCount)
      .map((l: any) => ({ geometry: l.road_geometry })),
    ...plan.legs,
  ]);
  return plan;
}
