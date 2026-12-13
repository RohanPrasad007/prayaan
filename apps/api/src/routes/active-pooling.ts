import { readFleetTripProgress } from '../fleet-trip-progress.js';
import {
  readPoolRouteEditor,
  pooledRoutingCapabilities,
} from '../pool-route-editor.js';
import {
  poolContext as context,
  previewSnapshot,
  calculatePlan,
} from '../pool-planning-context.js';
import {
  PICKUP_SEARCH_METRIC,
  pickupSearchSubject,
  pickupSearchCte,
  pickupSearchParams,
  pickupProximity,
  type PickupSearchSubject,
} from '../pool-pickup-search.js';
import { config } from '../config.js';
import { Router } from 'express';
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
import { idempotent } from '../idempotency.js';
import { requireActiveSubscription } from '../subscription-entitlement.js';
import { assignTransportRequest } from '../transport-request.js';
import { assertFreshPoolPosition } from '../active-pool-plan.js';
import {
  poolFingerprint,
  orderedRemainingStops,
  remainingOccupancy,
  allocateRemainingPoolFreight,
  type RemainingPoolPlan,
} from '../remaining-pool-plan.js';
import {
  assertRoadRouteGeometryBudget,
  validatedRoadGeometry,
} from '../route-geometry.js';
import { addressCoordinate } from '../road-routing.js';
import { poolStopCompletion, poolPickupState } from '../pool-stop-execution.js';
import { projectStopCargoPlan } from '../stop-cargo-plan.js';
import { cargoPriceFingerprint, platformTariff } from '../platform-tariff.js';
import { lockVehicleSchedules } from '../vehicle-schedule.js';

import {
  activePoolPreviewSchema,
  activePoolClaimSchema,
  poolTruckPreferenceSchema,
  poolOpportunityVisibilitySchema,
} from './active-pooling-schema.js';

const router = Router();
const uuid = z.uuid();
const previewInput = activePoolPreviewSchema;
const claimInput = activePoolClaimSchema;
// Unknown Seller waiting is disclosed; it is never invented as a fixed duration.

router.get(
  '/fleet/pooling/invitations',
  asyncRoute(async (request, response) => {
    const businessId = queryBusinessId(request);
    await requireBusiness(
      (request as AuthedRequest).actor,
      businessId,
      'FLEET_OPERATOR',
    );
    const filters = parse(
      z.object({
        offset: z.coerce.number().int().min(0).max(10000).default(0),
      }),
      request.query,
    );
    const matches = await pool.query(
      `select i.id,i.transport_request_id as request_id,i.trip_id,t.public_ref as trip_ref,
      v.registration_number,c.public_ref as cargo_ref,i.extra_distance_m,i.extra_duration_seconds,i.approach_distance_m,
      i.remaining_weight_kg,i.remaining_volume_m3,i.qualified_at,i.expires_at,c.is_cargo_ready,
      c.origin->>'city' as pickup_city,c.destination->>'city' as delivery_city
      from app.pool_match_invitations i join app.trips t on t.id=i.trip_id and t.status='IN_PROGRESS' and t.version=i.trip_version
      join app.vehicles v on v.id=i.vehicle_id and v.accepting_pool_loads and v.status='AVAILABLE' and v.archived_at is null
      join app.transport_requests r on r.id=i.transport_request_id and r.status in ('OPEN','ACCEPTED')
        and (r.owner_business_id is null or r.owner_business_id=$1)
      join app.consignments c on c.id=r.consignment_id and c.version=i.cargo_version and c.status in ('PENDING','READY') and c.is_cargo_ready
      join app.freight_estimates f on f.id=i.freight_estimate_id and f.accepted_at is not null and f.superseded_at is null
      join app.driver_location_pings p on p.id=i.position_id and p.expires_at>now() and p.captured_at>=now()-interval '10 minutes'
      where i.fleet_business_id=$1 and i.expires_at>now()
        and not exists(select 1 from app.pool_opportunity_dismissals h where h.fleet_business_id=$1 and h.transport_request_id=r.id)
        and not exists(select 1 from app.driver_location_pings newer where newer.trip_id=i.trip_id and newer.driver_id=p.driver_id
          and newer.expires_at>now() and (newer.captured_at,newer.id)>(p.captured_at,p.id))
      order by i.approach_distance_m,i.extra_distance_m,i.extra_duration_seconds,i.id limit 21 offset $2`,
      [businessId, filters.offset],
    );
    const outcomes = await pool.query(
      `select outcome,count(*)::int as count from app.pool_match_attempts where fleet_business_id=$1
      and checked_at>now()-interval '10 minutes' group by outcome order by outcome`,
      [businessId],
    );
    response.setHeader('Cache-Control', 'private, no-store');
    response.json({
      data: {
        invitations: matches.rows.slice(0, 20),
        hasMore: matches.rows.length > 20,
        nextOffset: matches.rows.length > 20 ? filters.offset + 20 : null,
        outcomes: outcomes.rows,
        notice:
          'Ranked by actual road approach among evaluated matches in this business. Matching runs incrementally; no invitation reserves capacity. Refresh the road preview and confirm physical fit before assignment.',
      },
    });
  }),
);

router.get(
  '/fleet/pooling',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor,
      businessId = queryBusinessId(request);
    await requireBusiness(actor, businessId, 'FLEET_OPERATOR');
    const filters = parse(
      z.object({
        requestId: z.uuid().optional(),
        tripId: z.uuid().optional(),
        searchTripId: z.uuid().optional(),
        limit: z.coerce.number().int().min(1).max(100).default(50),
        tripOffset: z.coerce.number().int().min(0).max(10000).default(0),
        requestOffset: z.coerce.number().int().min(0).max(10000).default(0),
      }),
      request.query,
    );
    const tripDiscoverySql = `select t.id,t.public_ref,t.version,v.id as vehicle_id,v.registration_number,v.accepting_pool_loads,d.full_name as driver_name,
    gps.captured_at as gps_captured_at,gps.accuracy_m as gps_accuracy_m,gps.id as gps_position_id,gps.latitude as gps_latitude,gps.longitude as gps_longitude,
    v.status as vehicle_status,v.archived_at as vehicle_archived_at,v.verification_status as vehicle_verification,app.manual_vehicle_ready(v.id) as vehicle_documents_ready,
    d.status as driver_status,d.kyc_status as driver_kyc_status,app.manual_driver_ready(d.id) as driver_documents_ready,t.planned_end_at
  from app.trips t join app.driver_assignments a on a.trip_id=t.id and a.status='ACKNOWLEDGED'
  join app.vehicles v on v.id=a.vehicle_id join app.drivers d on d.id=a.driver_id
  left join lateral (select p.id,p.latitude,p.longitude,p.captured_at,p.accuracy_m from app.driver_location_pings p
    where p.trip_id=t.id and p.driver_id=a.driver_id and p.expires_at>now()
    order by p.captured_at desc,p.id desc limit 1) gps on true
  where t.owner_business_id=$1 and t.status='IN_PROGRESS'
    and ($2::uuid is null or t.id=$2)
  order by t.created_at desc,t.id desc limit $3 offset $4`;
    const trips = await pool.query(tripDiscoverySql, [
      businessId,
      filters.tripId ?? null,
      filters.limit + 1,
      filters.tripId ? 0 : filters.tripOffset,
    ]);
    const searchTripId = filters.searchTripId ?? filters.tripId;
    let selected = searchTripId
      ? trips.rows.find((t) => t.id === searchTripId)
      : undefined;
    if (searchTripId && !selected && filters.searchTripId) {
      selected = (
        await pool.query(tripDiscoverySql, [businessId, searchTripId, 2, 0])
      ).rows[0];
    }
    if (searchTripId && !selected)
      throw new ApiError(
        404,
        'NOT_FOUND',
        'Current trip is not in the selected Fleet business.',
      );
    let subject: PickupSearchSubject | undefined;
    let searchBlocker: string | null = searchTripId
      ? null
      : 'SELECT_TRIP_REQUIRED';
    if (selected) {
      const position = {
        id: selected.gps_position_id,
        latitude: Number(selected.gps_latitude),
        longitude: Number(selected.gps_longitude),
        captured_at: selected.gps_captured_at,
        accuracy_m: selected.gps_accuracy_m,
      };
      try {
        assertFreshPoolPosition(position);
        if (
          selected.gps_latitude == null ||
          selected.gps_longitude == null ||
          !addressCoordinate(position)
        )
          throw new Error('Missing GPS coordinates');
      } catch {
        searchBlocker = 'FRESH_LOCATION_REQUIRED';
      }
      if (!searchBlocker) {
        const route = await pool.query(
          `select
          coalesce((select jsonb_agg(to_jsonb(c) || jsonb_build_object('split_plan',app.consignment_split_plan_view(c.id))) from app.trip_consignments tc join app.consignments c on c.id=tc.consignment_id where tc.trip_id=$1),'[]') as cargo,
          coalesce((select jsonb_agg(to_jsonb(s) order by s.sequence) from app.route_stops s where s.trip_id=$1),'[]') as stops,
          coalesce((select jsonb_agg(to_jsonb(l) order by l.sequence) from app.route_legs l where l.trip_id=$1),'[]') as legs,
          coalesce((select jsonb_agg(to_jsonb(m)) from app.trip_leg_consignments m join app.route_legs l on l.id=m.leg_id where l.trip_id=$1),'[]') as members,
          coalesce((select jsonb_agg(to_jsonb(e)) from app.trip_events e where e.trip_id=$1 and e.kind in('POOL_STOP_COMPLETED','POOL_STOP_PREPARED','DRIVER_ARRIVED')),'[]') as completions,
          coalesce((select jsonb_agg(to_jsonb(e)) from app.load_events e where e.trip_id=$1),'[]') as events`,
          [selected.id],
        );
        const f = route.rows[0];
        try {
          const projected = projectStopCargoPlan(
            f.stops,
            f.legs,
            f.cargo,
            f.members,
          );
          subject = pickupSearchSubject(
            position,
            poolStopCompletion(
              projected.stops,
              f.completions,
              f.cargo,
              f.events,
            ),
            f.legs,
          );
        } catch {
          subject = pickupSearchSubject(position, [], []);
        }
      }
    }
    const requests = await pool.query(
      `${pickupSearchCte}
      select r.id,r.public_ref,c.id as consignment_id,c.version,c.origin,c.destination,c.weight_kg,c.volume_m3,c.package_count,c.packing_version,c.routing_revision,c.is_cargo_ready,c.target_pickup_at,c.pickup_timing_source,c.scheduled_delivery_at,c.status as cargo_status,r.status as request_status,
      extensions.ST_Distance(c.origin_geog,s.truck) as pickup_truck_distance_m,
      extensions.ST_Distance(c.origin_geog,s.route) as pickup_route_distance_m,
      extensions.ST_DWithin(c.origin_geog,s.area,$3::double precision) as pickup_within_range,
    (select to_jsonb(f) from app.freight_estimates f where f.consignment_id=c.id and f.accepted_at is not null and f.superseded_at is null and ((f.source='PLATFORM_TARIFF' and (f.carrier_business_id is null or f.carrier_business_id=$4)) or (f.source='CARRIER_QUOTE' and f.carrier_business_id=$4)) order by f.id limit 1) as price,
  exists(select 1 from app.pool_opportunity_dismissals h where h.fleet_business_id=$4 and h.transport_request_id=r.id) as hidden
  from app.transport_requests r join app.consignments c on c.id=r.consignment_id cross join pickup_search s
  where ((r.status='OPEN' and (r.owner_business_id is null or r.owner_business_id=$4))
      or (r.status='ACCEPTED' and r.owner_business_id=$4)
      or ($5::uuid is not null and r.owner_business_id=$4))
    and ($5::uuid is null or r.id=$5)
    and ($8::boolean=false or $5::uuid is not null or extensions.ST_DWithin(c.origin_geog,s.area,$3::double precision))
  order by case when $8::boolean then extensions.ST_Distance(c.origin_geog,s.area) else null end asc nulls last,r.created_at desc,r.id desc limit $6 offset $7`,
      [
        ...pickupSearchParams(subject),
        businessId,
        filters.requestId ?? null,
        filters.limit + 1,
        filters.requestId ? 0 : filters.requestOffset,
        Boolean(searchTripId),
      ],
    );
    response.setHeader('Cache-Control', 'private, no-store');
    response.json({
      data: {
        trips: trips.rows
          .slice(0, filters.limit)
          .map(
            ({
              gps_captured_at,
              gps_accuracy_m,
              gps_position_id: _position,
              gps_latitude: _latitude,
              gps_longitude: _longitude,
              ...trip
            }) => {
              let gpsReady = true;
              try {
                assertFreshPoolPosition(
                  gps_captured_at
                    ? {
                        captured_at: gps_captured_at,
                        accuracy_m: gps_accuracy_m,
                      }
                    : undefined,
                );
              } catch {
                gpsReady = false;
              }
              const code = !trip.accepting_pool_loads
                ? 'TRUCK_NOT_ACCEPTING'
                : trip.vehicle_status !== 'AVAILABLE' ||
                    trip.vehicle_archived_at
                  ? 'VEHICLE_INELIGIBLE'
                  : trip.vehicle_verification !== 'VERIFIED' ||
                      !trip.vehicle_documents_ready
                    ? 'VEHICLE_DOCUMENTS_REQUIRED'
                    : trip.driver_status !== 'ACTIVE' ||
                        trip.driver_kyc_status !== 'APPROVED' ||
                        !trip.driver_documents_ready
                      ? 'DRIVER_DOCUMENTS_REQUIRED'
                      : !gpsReady
                        ? 'FRESH_LOCATION_REQUIRED'
                        : new Date(trip.planned_end_at).getTime() <= Date.now()
                          ? 'DELIVERY_WINDOW_CONFLICT'
                          : null;
              return {
                ...trip,
                planningEligible: !code,
                blocker: code
                  ? {
                      code,
                      responsibleRole: code.endsWith('DOCUMENTS_REQUIRED')
                        ? 'ADMIN'
                        : code === 'FRESH_LOCATION_REQUIRED'
                          ? 'DRIVER'
                          : 'FLEET',
                    }
                  : null,
                gpsReady,
                gpsCapturedAt: gps_captured_at ?? null,
                gpsAccuracyM:
                  gps_accuracy_m != null &&
                  Number.isFinite(Number(gps_accuracy_m))
                    ? Number(gps_accuracy_m)
                    : null,
                gpsAgeSeconds:
                  gps_captured_at &&
                  Number.isFinite(Date.parse(gps_captured_at))
                    ? Math.max(
                        0,
                        Math.floor(
                          (Date.now() - Date.parse(gps_captured_at)) / 1000,
                        ),
                      )
                    : null,
              };
            },
          ),
        requests: requests.rows.slice(0, filters.limit).map((row) => {
          const priced =
            row.price &&
            (!row.price.pricing_snapshot?.cargoFingerprint ||
              row.price.pricing_snapshot.cargoFingerprint ===
                cargoPriceFingerprint({ ...row, id: row.consignment_id }));
          const packing =
            row.packing_version &&
            [row.weight_kg, row.volume_m3, row.package_count].every(
              (v) => v != null && Number.isFinite(Number(v)) && Number(v) > 0,
            );
          const proximity = subject ? pickupProximity(row, subject) : null;
          const proximityBlocker = searchTripId
            ? searchBlocker ||
              (proximity && !proximity.withinRange
                ? proximity.status === 'UNAVAILABLE'
                  ? 'PICKUP_SEARCH_UNAVAILABLE'
                  : 'PICKUP_OUTSIDE_SEARCH_RANGE'
                : null)
            : null;
          const code = row.hidden
            ? 'OPPORTUNITY_HIDDEN'
            : !['OPEN', 'ACCEPTED'].includes(row.request_status) ||
                !['PENDING', 'READY'].includes(row.cargo_status)
              ? 'REQUEST_UNAVAILABLE'
              : !packing
                ? 'PACKING_REQUIRED'
                : !priced
                  ? 'FREIGHT_AGREEMENT_REQUIRED'
                  : proximityBlocker;
          const {
            price,
            pickup_truck_distance_m: _truckDistance,
            pickup_route_distance_m: _routeDistance,
            pickup_within_range: _within,
            ...visible
          } = row;
          return {
            ...visible,
            planningEligible: !code,
            pickupProximity: proximity,
            pickupReady: row.is_cargo_ready === true,
            pickupState: poolPickupState({ ...row, status: row.cargo_status }),
            blocker: code
              ? {
                  code,
                  responsibleRole:
                    code === 'PACKING_REQUIRED'
                      ? 'SELLER'
                      : code === 'FREIGHT_AGREEMENT_REQUIRED'
                        ? 'BUYER'
                        : code === 'FRESH_LOCATION_REQUIRED'
                          ? 'DRIVER'
                          : 'FLEET',
                }
              : null,
          };
        }),
        pickupSearch: {
          radiusM: config.VT_POOL_PICKUP_SEARCH_RADIUS_KM * 1000,
          metric: PICKUP_SEARCH_METRIC,
          tripId: searchTripId ?? null,
          status:
            searchBlocker ??
            (subject?.routeGeometryStatus === 'COMPLETE'
              ? 'READY'
              : 'PARTIAL_ROUTE'),
          routeGeometryStatus: subject?.routeGeometryStatus ?? 'UNAVAILABLE',
          gpsMaximumAccuracyM: 200,
          gpsMaximumAgeSeconds: 600,
        },
        scope: 'REMAINING_ROUTE_V2',
        pagination: {
          limit: filters.limit,
          tripHasMore: trips.rows.length > filters.limit,
          requestHasMore: requests.rows.length > filters.limit,
          nextTripOffset:
            trips.rows.length > filters.limit
              ? filters.tripOffset + filters.limit
              : null,
          nextRequestOffset:
            requests.rows.length > filters.limit
              ? filters.requestOffset + filters.limit
              : null,
        },
        exactRequest: filters.requestId
          ? {
              requestId: filters.requestId,
              found: requests.rows.some((r) => r.id === filters.requestId),
            }
          : null,
      },
    });
  }),
);
router.put(
  '/fleet/vehicles/:vehicleId/pooling',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor,
      vehicleId = parse(uuid, request.params.vehicleId);
    const input = parse(poolTruckPreferenceSchema, request.body);
    await requireBusiness(actor, input.fleetBusinessId, 'FLEET_OPERATOR', true);
    const result = await pool.query(
      `update app.vehicles set accepting_pool_loads=$3 where id=$1 and owner_business_id=$2 and archived_at is null returning id,accepting_pool_loads`,
      [vehicleId, input.fleetBusinessId, input.acceptingMoreLoads],
    );
    if (!result.rowCount)
      throw new ApiError(404, 'NOT_FOUND', 'Truck not found');
    response.json({ data: result.rows[0] });
  }),
);
router.put(
  '/fleet/pooling/:requestId/visibility',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor,
      requestId = parse(uuid, request.params.requestId);
    const input = parse(poolOpportunityVisibilitySchema, request.body);
    await requireBusiness(actor, input.fleetBusinessId, 'FLEET_OPERATOR', true);
    const visible = await pool.query(
      `select 1 from app.transport_requests where id=$1 and ((status='OPEN' and (owner_business_id is null or owner_business_id=$2))
        or (status='ACCEPTED' and owner_business_id=$2))`,
      [requestId, input.fleetBusinessId],
    );
    if (!visible.rowCount)
      throw new ApiError(404, 'NOT_FOUND', 'Available opportunity not found');
    if (input.hidden)
      await pool.query(
        'insert into app.pool_opportunity_dismissals(fleet_business_id,transport_request_id) values($1,$2) on conflict do nothing',
        [input.fleetBusinessId, requestId],
      );
    else
      await pool.query(
        'delete from app.pool_opportunity_dismissals where fleet_business_id=$1 and transport_request_id=$2',
        [input.fleetBusinessId, requestId],
      );
    response.json({ data: { requestId, hidden: input.hidden } });
  }),
);
router.get(
  '/fleet/pooling/trips/:tripId/progress',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor,
      businessId = queryBusinessId(request),
      tripId = parse(uuid, request.params.tripId);
    await requireBusiness(actor, businessId, 'FLEET_OPERATOR');
    const data = await transaction((client) =>
      readFleetTripProgress(client, tripId, businessId),
    );
    response.setHeader('Cache-Control', 'private, no-store');
    response.json({ data });
  }),
);
router.get(
  '/fleet/pooling/trips/:tripId',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor,
      businessId = queryBusinessId(request),
      tripId = parse(uuid, request.params.tripId);
    await requireBusiness(actor, businessId, 'FLEET_OPERATOR');
    const owned = await pool.query(
      'select id from app.trips where id=$1 and owner_business_id=$2',
      [tripId, businessId],
    );
    if (!owned.rowCount)
      throw new ApiError(404, 'NOT_FOUND', 'Trip unavailable.');
    const rows = await pool.query(
      `select c.id as consignment_id,c.public_ref,c.status,c.is_cargo_ready,r.id as request_id,
    not exists(select 1 from app.load_events e where e.trip_id=$1 and e.consignment_id=c.id)
      and not exists(select 1 from app.pickup_handoff_codes h where h.trip_id=$1 and h.consignment_id=c.id and h.consumed_at is not null) as unpicked
    from app.trip_consignments tc join app.consignments c on c.id=tc.consignment_id join app.transport_requests r on r.consignment_id=c.id
    where tc.trip_id=$1 and r.owner_business_id=$2 order by c.id`,
      [tripId, businessId],
    );
    response.setHeader('Cache-Control', 'private, no-store');
    response.json({
      data: {
        tripId,
        consignments: rows.rows,
        route: await readPoolRouteEditor(pool, tripId, businessId),
      },
    });
  }),
);
router.post(
  '/fleet/pooling/preview',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor,
      input = parse(previewInput, request.body);
    await requireBusiness(actor, input.fleetBusinessId, 'FLEET_OPERATOR', true);
    const ctx = await context(
      pool,
      input.tripId,
      input.requestId,
      input.fleetBusinessId,
      false,
      input.operation,
    );
    const snapshot = previewSnapshot(ctx, input),
      plan = await calculatePlan(ctx, input.pendingStopIds);
    const current = await context(
      pool,
      input.tripId,
      input.requestId,
      input.fleetBusinessId,
      false,
      input.operation,
    );
    if (
      JSON.stringify(previewSnapshot(current, input)) !==
      JSON.stringify(snapshot)
    )
      throw new ApiError(
        409,
        'STALE_POOL_PREVIEW',
        'Trip, cargo, completion, position, vehicle or commercial state changed; preview again.',
      );
    const stored = await pool.query(
      'insert into app.pool_route_previews(fleet_business_id,trip_id,transport_request_id,actor_user_id,snapshot,plan) values($1,$2,$3,$4,$5,$6) returning id',
      [
        input.fleetBusinessId,
        input.tripId,
        input.requestId,
        actor.userId,
        JSON.stringify(snapshot),
        JSON.stringify(plan),
      ],
    );
    response.setHeader('Cache-Control', 'private, no-store');
    response.json({
      data: {
        ...plan,
        previewId: stored.rows[0].id,
        tripId: input.tripId,
        requestId: input.requestId,
        operation: input.operation,
        pickupProximity: ctx.pickupAssessment,
        routingCapabilities: pooledRoutingCapabilities,
        pendingStopIds: input.pendingStopIds ?? null,
        tripVersion: ctx.trip.version,
        cargoVersion: ctx.b.version,
        freightEstimateId: ctx.freight.id,
        freightAmountMinor: String(ctx.freight.amount_minor),
        tripFreightAmountMinor: ctx.quotes
          .filter(
            (q) =>
              input.operation !== 'REMOVE' || q.consignment_id !== ctx.b.id,
          )
          .reduce((n, q) => n + BigInt(q.amount_minor), 0n)
          .toString(),
        deliveryEstimates: plan.deliveryEstimates.map((eta) => {
          const c = ctx.planningCargo.find((c) => c.id === eta.consignmentId)!;
          return {
            ...eta,
            destinationCity: String(
              c.destination.city ||
                c.destination.locationName ||
                'Delivery gate',
            ),
            isExistingLoad:
              input.operation !== 'ADD' || eta.consignmentId !== ctx.b.id,
          };
        }),
        calculationPolicy: {
          version: 'REMAINING_ROUTE_V2',
          serviceMinutesPerStop: platformTariff.serviceMinutesPerStop,
          travelBufferBp: platformTariff.travelBufferBp,
        },
        notice: plan.readinessUncertain
          ? 'Arrival estimates are conditional on Seller readiness. Waiting time is unknown; Driver must wait and Fleet must explicitly replan or release an unpicked stop if necessary. No automatic skipping. Fixed accepted freight is unchanged.'
          : 'Review physical fit and truck access for every future leg. Completed history and accepted prices remain fixed. This preview reserves nothing.',
      },
    });
  }),
);
router.post(
  '/fleet/pooling/claim',
  idempotent('CLAIM_ACTIVE_POOL'),
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor,
      input = parse(claimInput, request.body);
    await requireBusiness(actor, input.fleetBusinessId, 'FLEET_OPERATOR', true);
    if (
      input.operation === 'REMOVE' &&
      (!input.operatorReviewNote || input.operatorReviewNote.trim().length < 20)
    )
      throw new ApiError(
        400,
        'RELEASE_REASON_REQUIRED',
        'Enter at least 20 characters explaining why this unpicked load is released from this route. Fleet retains its commercial obligation.',
      );
    const before = await context(
      pool,
      input.tripId,
      input.requestId,
      input.fleetBusinessId,
      false,
      input.operation,
    );
    const stored = await pool.query(
      'select snapshot,plan,created_at from app.pool_route_previews where id=$1 and actor_user_id=$2 and fleet_business_id=$3 and trip_id=$4 and transport_request_id=$5',
      [
        input.previewId,
        actor.userId,
        input.fleetBusinessId,
        input.tripId,
        input.requestId,
      ],
    );
    const evidence = stored.rows[0],
      matchingInput = previewInput.parse({
        fleetBusinessId: input.fleetBusinessId,
        tripId: input.tripId,
        requestId: input.requestId,
        operation: input.operation,
        ...(input.pendingStopIds
          ? { pendingStopIds: input.pendingStopIds }
          : {}),
      });
    if (
      !evidence ||
      poolFingerprint(evidence.snapshot) !==
        poolFingerprint(previewSnapshot(before, matchingInput)) ||
      before.trip.version !== input.expectedTripVersion ||
      before.b.version !== input.expectedCargoVersion ||
      before.freight.id !== input.expectedFreightEstimateId
    )
      throw new ApiError(
        409,
        'STALE_POOL_PREVIEW',
        'Saved preview no longer matches the current trip, cargo, route or policy. Refresh before committing.',
      );
    const plan = evidence.plan as RemainingPoolPlan;
    const result = await transaction(async (client) => {
      await lockVehicleSchedules(client, [before.trip.vehicle_id]);
      const ctx = await context(
        client,
        input.tripId,
        input.requestId,
        input.fleetBusinessId,
        true,
        input.operation,
      );
      if (
        poolFingerprint(previewSnapshot(ctx, matchingInput)) !==
        poolFingerprint(evidence.snapshot)
      )
        throw new ApiError(
          409,
          'STALE_POOL_PREVIEW',
          'A locked planning fact changed; preview again.',
        );
      await requireActiveSubscription(client, input.fleetBusinessId);
      // Deadlines move with wall clock even when the saved fact fingerprint is unchanged.
      const newestEstimate = plan.deliveryEstimates.at(-1)?.estimatedDeliveryAt;
      const age = Date.now() - new Date(evidence.created_at).getTime();
      if (
        !Number.isFinite(age) ||
        age < 0 ||
        age > 120000 ||
        (newestEstimate &&
          Date.parse(newestEstimate) + age >
            new Date(ctx.trip.planned_end_at).getTime())
      )
        throw new ApiError(
          409,
          'STALE_POOL_PREVIEW',
          'Preview timing expired. Recalculate the remaining route before committing.',
        );
      for (const eta of plan.deliveryEstimates) {
        const c = ctx.planningCargo.find((c) => c.id === eta.consignmentId);
        if (
          c?.scheduled_delivery_at &&
          Date.parse(eta.estimatedDeliveryAt) + age >
            new Date(c.scheduled_delivery_at).getTime()
        )
          throw new ApiError(
            409,
            'DELIVERY_WINDOW_CONFLICT',
            'Remaining delivery deadline changed while reviewing.',
          );
      }
      const prefix = plan.preservedStopCount;
      if (
        !Number.isInteger(prefix) ||
        prefix < 1 ||
        plan.preservedLegCount !== prefix - 1 ||
        poolFingerprint(plan.stops.slice(0, prefix)) !==
          poolFingerprint(ctx.planningStops.slice(0, prefix)) ||
        plan.legs.length !== plan.stops.length - prefix ||
        plan.legCargo.length !== plan.legs.length
      )
        throw new ApiError(
          409,
          'INVALID_ROUTE',
          'Saved remaining-route structure is inconsistent.',
        );
      if (input.operation === 'REPLAN' && input.pendingStopIds) {
        const expected = orderedRemainingStops(
          ctx.planningStops,
          input.pendingStopIds,
          ctx.lockedNext,
        );
        if (
          poolFingerprint(plan.stops.slice(prefix).map((s) => s.id)) !==
          poolFingerprint(expected.map((s) => s.id))
        )
          throw new ApiError(
            409,
            'INVALID_STOP_ORDER',
            'Saved preview differs from the requested pending order.',
          );
      }
      const pastLegs = ctx.facts.legs.filter(
        (l: any) => l.sequence < plan.preservedLegCount,
      );
      const past = ctx.facts.members.filter((m: any) =>
        pastLegs.some((l: any) => l.id === m.leg_id),
      );
      const proposedLegs = plan.legs.map((l, i) => ({
        id: `future-${i}`,
        sequence: prefix - 1 + i,
        from_stop_id: plan.stops[prefix - 1 + i]!.id,
        to_stop_id: plan.stops[prefix + i]!.id,
        distance_m: l.distanceM,
        source: 'ROAD_PROVIDER',
        route_version: ctx.trip.version + 1,
      }));
      const proposedMembers = plan.legCargo.flatMap((ids, i) =>
        ids.map((id) => ({ leg_id: `future-${i}`, consignment_id: id })),
      );
      const projection = projectStopCargoPlan(
        plan.stops,
        [...pastLegs, ...proposedLegs],
        ctx.planningCargo,
        [...past, ...proposedMembers],
      );
      for (const [i, stop] of projection.stops.entries()) {
        if (
          poolFingerprint([
            stop.pickupConsignmentIds,
            stop.dropConsignmentIds,
            stop.partialDropConsignmentIds ?? [],
          ]) !==
          poolFingerprint([
            plan.stops[i]!.pickupConsignmentIds,
            plan.stops[i]!.dropConsignmentIds,
            plan.stops[i]!.partialDropConsignmentIds ?? [],
          ])
        )
          throw new ApiError(
            409,
            'INVALID_ROUTE',
            'Saved route cargo transitions differ from the booked gates.',
          );
      }
      const aboard = new Set<string>();
      for (const stop of plan.stops.slice(0, prefix)) {
        stop.dropConsignmentIds.forEach((id) => aboard.delete(id));
        stop.pickupConsignmentIds.forEach((id) => aboard.add(id));
      }
      const occupancy = remainingOccupancy(
        plan.stops.slice(prefix),
        [...aboard],
        ctx.planningCargo,
        ctx.vehicle,
      );
      if (
        poolFingerprint(occupancy.legCargo) !== poolFingerprint(plan.legCargo)
      )
        throw new ApiError(
          409,
          'INVALID_ROUTE',
          'Saved occupancy is inconsistent.',
        );
      for (const [i, leg] of plan.legs.entries()) {
        const from = addressCoordinate(
            i === 0 ? ctx.position : plan.stops[prefix + i - 1]!.address,
          ),
          to = addressCoordinate(plan.stops[prefix + i]!.address);
        if (
          !from ||
          !to ||
          !Number.isFinite(leg.distanceM) ||
          leg.distanceM < 0 ||
          !Number.isFinite(leg.durationSeconds) ||
          leg.durationSeconds < 0 ||
          !validatedRoadGeometry(leg.geometry, from, to)
        )
          throw new ApiError(
            409,
            'INVALID_ROUTE',
            'Saved provider geometry is incomplete or does not match the current gates.',
          );
      }
      assertRoadRouteGeometryBudget([
        ...pastLegs.map((l: any) => ({ geometry: l.road_geometry })),
        ...plan.legs,
      ]);
      if (
        input.operation === 'REMOVE' &&
        past.some((m: any) => m.consignment_id === ctx.b.id)
      )
        throw new ApiError(
          409,
          'PICKUP_ALREADY_STARTED',
          'Historical freight/membership cannot be removed.',
        );
      const prices = allocateRemainingPoolFreight(
        plan,
        ctx.quotes
          .filter(
            (q) =>
              input.operation !== 'REMOVE' || q.consignment_id !== ctx.b.id,
          )
          .map((q) => ({
            consignmentId: q.consignment_id,
            amountMinor: String(q.amount_minor),
          })),
        past,
      );
      const review = JSON.stringify({
        kind: 'POOL_ROUTE_CONFIRMATION',
        operation: input.operation,
        physicalFitConfirmed: input.physicalFitConfirmed,
        roadAccessConfirmed: true,
        confirmedBy: actor.userId,
        confirmedAt: new Date().toISOString(),
        policyVersion: 'REMAINING_ROUTE_V6_STOP_ORDER',
        note: input.operatorReviewNote || null,
      });
      if (input.operation === 'ADD') {
        if (
          (
            await client.query(
              "select 1 from app.vehicle_capacity_holds where transport_request_id=$1 and status='ACTIVE' and expires_at>now()",
              [input.requestId],
            )
          ).rowCount
        )
          throw new ApiError(
            409,
            'CAPACITY_HOLD_EXISTS',
            'Release the single-request vehicle hold explicitly before adding this load to a travelling truck.',
          );
        const other = await client.query(
          'select 1 from app.trip_consignments where consignment_id=$1',
          [ctx.b.id],
        );
        if (other.rowCount)
          throw new ApiError(
            409,
            'REQUEST_CLAIMED',
            'Another trip already contains this load.',
          );
        await assignTransportRequest(
          client,
          ctx.request,
          input.fleetBusinessId,
        );
        await client.query(
          'insert into app.trip_consignments(trip_id,consignment_id) values($1,$2)',
          [input.tripId, ctx.b.id],
        );
        await client.query(
          "update app.consignments set status='ASSIGNED',version=version+1 where id=$1",
          [ctx.b.id],
        );
      }
      await client.query(
        'insert into app.pool_route_revisions(trip_id,transport_request_id,trip_version,previous_route,revised_route,current_position,operator_note,created_by,operation) values($1,$2,$3,$4,$5,$6,$7,$8,$9)',
        [
          input.tripId,
          input.requestId,
          ctx.trip.version + 1,
          JSON.stringify({
            stops: ctx.stops,
            legs: ctx.facts.legs,
            members: ctx.facts.members,
          }),
          JSON.stringify(plan),
          JSON.stringify(ctx.position),
          review,
          actor.userId,
          input.operation,
        ],
      );
      // Backfill an audit reference for evidence-derived legacy pickup completion.
      // Physical completion was validated from custody status and recorded load evidence above.
      for (const stop of ctx.stops.slice(0, prefix)) {
        if (
          !ctx.facts.completions.some(
            (e: any) =>
              e.kind === 'POOL_STOP_COMPLETED' && e.details?.stopId === stop.id,
          )
        )
          await client.query(
            "insert into app.trip_events(trip_id,actor_user_id,kind,details) values($1,$2,'POOL_STOP_COMPLETED',$3)",
            [
              input.tripId,
              actor.userId,
              JSON.stringify({
                stopId: stop.id,
                kind: stop.kind,
                source: 'RECORDED_LOAD_CUSTODY',
                evidenceIds: ctx.facts.events
                  .filter(
                    (e: any) =>
                      e.kind === 'LOAD' &&
                      stop.pickupConsignmentIds.includes(e.consignment_id),
                  )
                  .map((e: any) => e.evidence_id),
              }),
            ],
          );
      }
      // Retain every leg that ended at a physically completed stop, including its exact allocation.
      await client.query(
        'delete from app.trip_leg_consignments where leg_id in(select id from app.route_legs where trip_id=$1 and sequence>=$2)',
        [input.tripId, plan.preservedLegCount],
      );
      await client.query(
        'delete from app.route_legs where trip_id=$1 and sequence>=$2',
        [input.tripId, plan.preservedLegCount],
      );
      await client.query(
        'update app.route_stops set sequence=sequence+10000 where trip_id=$1 and sequence>=$2',
        [input.tripId, prefix],
      );
      const kept = new Set(plan.stops.map((s) => s.id));
      for (const stop of ctx.stops.filter((s) => !kept.has(s.id)))
        await client.query(
          'delete from app.route_stops where trip_id=$1 and id=$2',
          [input.tripId, stop.id],
        );
      const original = new Set(ctx.stops.map((s) => s.id));
      for (const stop of plan.stops.slice(prefix)) {
        if (original.has(stop.id))
          await client.query(
            'update app.route_stops set sequence=$2 where id=$1',
            [stop.id, stop.sequence],
          );
        else
          await client.query(
            'insert into app.route_stops(id,trip_id,sequence,kind,address,split_drop_id) values($1,$2,$3,$4,$5,$6)',
            [
              stop.id,
              input.tripId,
              stop.sequence,
              stop.kind,
              JSON.stringify(stop.address),
              stop.splitDropId ?? null,
            ],
          );
      }
      for (const [i, leg] of plan.legs.entries()) {
        const offset = prefix - 1 + i;
        const created = await client.query(
          `insert into app.route_legs(trip_id,sequence,from_stop_id,to_stop_id,distance_m,source,duration_seconds,road_provider,road_profile,road_observed_at,road_geometry,route_version,road_reviewed_at,road_reviewed_by,road_review_note,cargo_fit_reviewed_at,cargo_fit_reviewed_by,cargo_fit_review_note,cost_minor)
        values($1,$2,$3,$4,$5,'ROAD_PROVIDER',$6,$7,$8,$9,$10,$11,now(),$12,$13,now(),$12,$13,$14) returning id`,
          [
            input.tripId,
            offset,
            plan.stops[offset]!.id,
            plan.stops[offset + 1]!.id,
            leg.distanceM,
            leg.durationSeconds,
            leg.provider,
            leg.profile,
            leg.observedAt,
            JSON.stringify(leg.geometry),
            ctx.trip.version + 1,
            actor.userId,
            review,
            prices[i]!.costMinor,
          ],
        );
        for (const id of plan.legCargo[i]!)
          await client.query(
            'insert into app.trip_leg_consignments(leg_id,consignment_id,allocated_minor) values($1,$2,$3)',
            [created.rows[0].id, id, prices[i]!.allocations[id] || '0'],
          );
      }
      if (input.operation === 'REMOVE') {
        await client.query(
          'delete from app.trip_consignments where trip_id=$1 and consignment_id=$2',
          [input.tripId, ctx.b.id],
        );
        await client.query(
          "update app.consignments set status=case when is_cargo_ready then 'READY' else 'PENDING' end,estimated_delivery_at=null,version=version+1 where id=$1",
          [ctx.b.id],
        );
        // Release only route membership. Keep this Fleet's accepted carrier/Buyer commitment.
        await client.query(
          "update app.transport_requests set status='ACCEPTED',accepted_at=coalesce(accepted_at,now()),accepted_by_auth_user_id=coalesce(accepted_by_auth_user_id,$3) where id=$1 and owner_business_id=$2",
          [ctx.request.id, input.fleetBusinessId, actor.userId],
        );
        await client.query(
          'update app.pickup_handoff_codes set revoked_at=now() where trip_id=$1 and consignment_id=$2 and consumed_at is null and revoked_at is null',
          [input.tripId, ctx.b.id],
        );
      }
      for (const eta of plan.deliveryEstimates)
        await client.query(
          'update app.consignments set estimated_delivery_at=$2 where id=$1',
          [
            eta.consignmentId,
            new Date(Date.parse(eta.estimatedDeliveryAt) + age).toISOString(),
          ],
        );
      const physicalFinished = plan.stops.every((s) => s.completed);
      const allReceipted =
        physicalFinished &&
        ctx.planningCargo.length > 0 &&
        ctx.planningCargo.every((c) => c.status === 'DELIVERED');
      await client.query(
        "update app.trips set version=version+1,status=case when $3 then 'DELIVERED' when $2 then 'DELIVERY_PENDING_CONFIRMATION' else status end where id=$1",
        [input.tripId, physicalFinished, allReceipted],
      );
      if (allReceipted) {
        await client.query(
          "update app.drivers set duty_status='on_duty' where id=$1 and duty_status='on_trip'",
          [ctx.trip.driver_id],
        );
        await client.query(
          "update app.driver_assignments set status='COMPLETED' where trip_id=$1 and status='ACKNOWLEDGED'",
          [input.tripId],
        );
        await client.query(
          'update app.resource_reservations set active=false where assignment_id in(select id from app.driver_assignments where trip_id=$1)',
          [input.tripId],
        );
        await client.query(
          "insert into app.trip_events(trip_id,actor_user_id,kind,details) values($1,$2,'DELIVERY_CONFIRMED',$3)",
          [
            input.tripId,
            actor.userId,
            JSON.stringify({
              source: 'UNPICKED_LOAD_RELEASE',
              allBuyerReceiptsAlreadyConfirmed: true,
            }),
          ],
        );
        await client.query(
          "insert into app.outbox_events(kind,aggregate_id) values('TRIP_DELIVERED',$1)",
          [input.tripId],
        );
      }
      await client.query(
        'insert into app.trip_events(trip_id,actor_user_id,kind,details) values($1,$2,$3,$4)',
        [
          input.tripId,
          actor.userId,
          input.operation === 'ADD'
            ? 'POOL_PICKUP_ADDED'
            : input.operation === 'REMOVE'
              ? 'POOL_PICKUP_RELEASED'
              : 'POOL_ROUTE_REPLANNED',
          JSON.stringify({
            consignmentId: ctx.b.id,
            requestId: input.requestId,
            routeVersion: ctx.trip.version + 1,
            reason: input.operatorReviewNote || null,
          }),
        ],
      );
      await client.query(
        "insert into app.outbox_events(kind,aggregate_id,payload) values('POOL_ROUTE_UPDATED',$1,$2)",
        [
          input.tripId,
          JSON.stringify({
            driverId: ctx.trip.driver_id,
            consignmentId: ctx.b.id,
            operation: input.operation,
            routeVersion: ctx.trip.version + 1,
          }),
        ],
      );
      return {
        tripId: input.tripId,
        consignmentId: ctx.b.id,
        tripVersion: ctx.trip.version + 1,
        assignmentId: ctx.trip.assignment_id,
        operation: input.operation,
        notificationStatus: 'QUEUED' as const,
      };
    });
    response.status(201).json({ data: result });
  }),
);
export default router;
