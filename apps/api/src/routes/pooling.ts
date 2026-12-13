import { roadPreviewInput, roadCommitInput } from './road-route-schema.js';
import { allocatePoolFreight } from '../active-pool-plan.js';
import { estimatedDurationSeconds } from '../platform-tariff.js';
import { Router } from 'express';
import { validateSplitRouteBindings } from '../split-route.js';
import { z } from 'zod';
import { pool, transaction } from '../db.js';
import {
  allocateMinor,
  freightCostMinor,
  occupancy,
  validateLegMembership,
} from '../domain.js';
import {
  ApiError,
  type AuthedRequest,
  asyncRoute,
  parse,
  requireBusiness,
} from '../http.js';
import {
  assertVehicleFitsCargo,
  EFFECTIVE_PACKAGE_LENGTH_SQL,
} from '../vehicle-fit.js';
import { requireActiveSubscription } from '../subscription-entitlement.js';
import { validateRouteStopLinkage } from '../route-stop-linkage.js';
import { calculateDirectedRoadPlan } from '../directed-road-plan.js';
import { idempotent } from '../idempotency.js';
import { assertVehicleWindowFree } from '../vehicle-schedule.js';

const router = Router();
const uuid = z.uuid();
const routeInput = z.object({
  vehicleId: uuid,
  rateCardId: uuid,
  stops: z
    .array(
      z.object({
        kind: z.enum(['PICKUP', 'DROP', 'WAYPOINT']),
        splitDropId: z.uuid().optional(),
        address: z.record(z.string(), z.unknown()),
      }),
    )
    .min(2)
    .max(50),
  legs: z
    .array(
      z.object({
        distanceM: z.number().int().positive().safe(),
        tollsMinor: z.number().int().nonnegative().safe().default(0),
        consignmentIds: z.array(uuid).min(1).max(100),
      }),
    )
    .min(1)
    .max(49),
  provisionalCargo: z
    .array(
      z.object({
        consignmentId: uuid,
        weightKg: z.number().positive(),
        volumeM3: z.number().positive(),
        packageEquivalent: z.number().positive(),
        packageCount: z.number().int().positive(),
      }),
    )
    .max(100)
    .optional(),
});

router.post(
  '/trips/:tripId/route/road-preview',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const tripId = parse(uuid, request.params.tripId);
    const input = parse(roadPreviewInput, request.body);
    if (input.legs.length !== input.stops.length - 1)
      throw new ApiError(
        400,
        'INVALID_ROUTE',
        'One leg is required between adjacent stops',
      );
    const trip = await pool.query(
      'select owner_business_id,status,version from app.trips where id=$1',
      [tripId],
    );
    if (!trip.rows[0]) throw new ApiError(404, 'NOT_FOUND', 'Trip not found');
    await requireBusiness(
      actor,
      trip.rows[0].owner_business_id,
      'FLEET_OPERATOR',
      true,
    );
    if (trip.rows[0].status !== 'PLANNED')
      throw new ApiError(
        409,
        'TRIP_LOCKED',
        'Route cannot change after assignment',
      );
    if (trip.rows[0].version !== input.expectedTripVersion)
      throw new ApiError(
        409,
        'STALE_TRIP',
        'Trip changed; refresh before planning a route',
      );
    await transaction((client) =>
      requireActiveSubscription(client, trip.rows[0].owner_business_id),
    );
    const consignments = await pool.query(
      'select c.id,c.origin,c.destination,app.consignment_split_plan_view(c.id) as split_plan from app.trip_consignments tc join app.consignments c on c.id=tc.consignment_id where tc.trip_id=$1',
      [tripId],
    );
    if (!consignments.rows.length)
      throw new ApiError(409, 'EMPTY_TRIP', 'Trip has no consignments');
    validateLegMembership(
      consignments.rows.map((row) => row.id),
      input.legs.map((leg) => leg.consignmentIds),
    );
    validateRouteStopLinkage(consignments.rows, input.stops, input.legs);
    validateSplitRouteBindings(
      consignments.rows.flatMap((c) => (c.split_plan ? [c.split_plan] : [])),
      input.stops,
      input.legs,
    );
    const plan = await calculateDirectedRoadPlan(input.stops);
    const stillCurrent = await pool.query(
      'select status,version from app.trips where id=$1',
      [tripId],
    );
    if (
      stillCurrent.rows[0]?.status !== 'PLANNED' ||
      stillCurrent.rows[0]?.version !== input.expectedTripVersion
    )
      throw new ApiError(
        409,
        'STALE_TRIP',
        'Trip changed while calculating the route',
      );
    response.json({
      data: {
        tripId,
        tripVersion: input.expectedTripVersion,
        ...plan,
        source: 'ROAD_PROVIDER_PREVIEW',
        notice:
          'Car route estimate only; not truck-certified. Geoapify routes require Geoapify and OpenStreetMap attribution.',
      },
    });
  }),
);

router.post(
  '/trips/:tripId/route/road',
  idempotent('PLAN_ROAD_ROUTE'),
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const tripId = parse(uuid, request.params.tripId);
    const input = parse(roadCommitInput, request.body);
    if (input.legs.length !== input.stops.length - 1)
      throw new ApiError(
        400,
        'INVALID_ROUTE',
        'One leg is required between adjacent stops',
      );
    const trip = await pool.query(
      'select owner_business_id,status,version from app.trips where id=$1',
      [tripId],
    );
    if (!trip.rows[0]) throw new ApiError(404, 'NOT_FOUND', 'Trip not found');
    await requireBusiness(
      actor,
      trip.rows[0].owner_business_id,
      'FLEET_OPERATOR',
      true,
    );
    if (trip.rows[0].status !== 'PLANNED')
      throw new ApiError(
        409,
        'TRIP_LOCKED',
        'Route cannot change after assignment',
      );
    if (trip.rows[0].version !== input.expectedTripVersion)
      throw new ApiError(
        409,
        'STALE_TRIP',
        'Trip changed; refresh before planning a route',
      );
    await transaction((client) =>
      requireActiveSubscription(client, trip.rows[0].owner_business_id),
    );
    const selectedVehicle = await pool.query(
      'select owner_business_id,status,archived_at from app.vehicles where id=$1',
      [input.vehicleId],
    );
    if (
      !selectedVehicle.rows[0] ||
      selectedVehicle.rows[0].owner_business_id !==
        trip.rows[0].owner_business_id
    )
      throw new ApiError(
        400,
        'INVALID_VEHICLE',
        'Vehicle does not belong to fleet',
      );
    if (
      selectedVehicle.rows[0].archived_at ||
      selectedVehicle.rows[0].status === 'SUSPENDED'
    )
      throw new ApiError(
        409,
        'VEHICLE_UNAVAILABLE',
        'Vehicle is suspended or archived',
      );
    const cargoBeforeLookup = await pool.query(
      'select c.id,c.origin,c.destination,c.packing_version,c.package_equivalent,app.consignment_split_plan_view(c.id) as split_plan from app.trip_consignments tc join app.consignments c on c.id=tc.consignment_id where tc.trip_id=$1',
      [tripId],
    );
    if (!cargoBeforeLookup.rows.length)
      throw new ApiError(409, 'EMPTY_TRIP', 'Trip has no consignments');
    validateLegMembership(
      cargoBeforeLookup.rows.map((row) => row.id),
      input.legs.map((leg) => leg.consignmentIds),
    );
    validateRouteStopLinkage(cargoBeforeLookup.rows, input.stops, input.legs);
    validateSplitRouteBindings(
      cargoBeforeLookup.rows.flatMap((c) =>
        c.split_plan ? [c.split_plan] : [],
      ),
      input.stops,
      input.legs,
    );
    if (
      cargoBeforeLookup.rows.some(
        (row) => row.packing_version && row.package_equivalent === null,
      ) &&
      !input.cargoFitReview
    )
      throw new ApiError(
        409,
        'CARGO_FIT_REVIEW_REQUIRED',
        'A dispatcher must review physical packing against the vehicle before committing this route',
      );
    // Network calls finish before the transaction acquires a trip lock.
    const plan = await calculateDirectedRoadPlan(input.stops, undefined, {
      requireGeometry: true,
    });
    if (plan.legs.some((leg) => !leg.geometry))
      throw new ApiError(
        503,
        'ROUTE_GEOMETRY_UNAVAILABLE',
        'Every road leg needs provider geometry before it can be saved',
      );

    const saved = await transaction(async (client) => {
      const locked = await client.query(
        'select * from app.trips where id=$1 for update',
        [tripId],
      );
      if (locked.rows[0]?.status !== 'PLANNED')
        throw new ApiError(
          409,
          'TRIP_LOCKED',
          'Route cannot change after assignment',
        );
      if (locked.rows[0].version !== input.expectedTripVersion)
        throw new ApiError(
          409,
          'STALE_TRIP',
          'Trip changed while calculating the route',
        );
      await requireActiveSubscription(client, locked.rows[0].owner_business_id);
      const existing = await client.query(
        'select 1 from app.route_stops where trip_id=$1',
        [tripId],
      );
      if (existing.rowCount)
        throw new ApiError(409, 'ROUTE_EXISTS', 'Route already planned');
      await assertVehicleWindowFree(client, {
        vehicleId: input.vehicleId,
        startAt: locked.rows[0].planned_start_at,
        endAt: locked.rows[0].planned_end_at,
        excludeTripId: tripId,
      });
      const vehicleResult = await client.query(
        'select * from app.vehicles where id=$1 for share',
        [input.vehicleId],
      );
      const vehicle = vehicleResult.rows[0];
      if (
        !vehicle ||
        vehicle.owner_business_id !== locked.rows[0].owner_business_id
      )
        throw new ApiError(
          400,
          'INVALID_VEHICLE',
          'Vehicle does not belong to fleet',
        );
      if (vehicle.archived_at || vehicle.status === 'SUSPENDED')
        throw new ApiError(
          409,
          'VEHICLE_UNAVAILABLE',
          'Vehicle is suspended or archived',
        );
      const cardResult = input.rateCardId
        ? await client.query(
            'select * from app.rate_cards where id=$1 for share',
            [input.rateCardId],
          )
        : { rows: [] };
      const card = cardResult.rows[0];
      if (
        input.rateCardId &&
        (!card || card.owner_business_id !== locked.rows[0].owner_business_id)
      )
        throw new ApiError(
          400,
          'INVALID_RATE_CARD',
          'Rate card does not belong to fleet',
        );
      const consignments = await client.query(
        `select c.*,app.consignment_split_plan_view(c.id) as split_plan,${EFFECTIVE_PACKAGE_LENGTH_SQL} as max_package_length_m from app.trip_consignments tc join app.consignments c on c.id=tc.consignment_id where tc.trip_id=$1 for share of c`,
        [tripId],
      );
      const byId = new Map(
        consignments.rows.map((row) => [row.id as string, row]),
      );
      if (!byId.size)
        throw new ApiError(409, 'EMPTY_TRIP', 'Trip has no consignments');
      validateLegMembership(
        [...byId.keys()],
        input.legs.map((leg) => leg.consignmentIds),
      );
      validateRouteStopLinkage(consignments.rows, input.stops, input.legs);
      validateSplitRouteBindings(
        consignments.rows.flatMap((c) => (c.split_plan ? [c.split_plan] : [])),
        input.stops,
        input.legs,
      );
      for (const cargo of consignments.rows)
        assertVehicleFitsCargo(vehicle, cargo);
      const agreed = await client.query(
        `select f.consignment_id,f.amount_minor from app.freight_estimates f
        where f.consignment_id=any($1::uuid[]) and f.accepted_at is not null and f.superseded_at is null
          and f.source in ('CARRIER_QUOTE','PLATFORM_TARIFF') and f.carrier_business_id=$2`,
        [[...byId.keys()], locked.rows[0].owner_business_id],
      );
      const fixed =
        agreed.rows.length === byId.size
          ? allocatePoolFreight(
              plan.legs,
              input.legs.map((l) => l.consignmentIds),
              agreed.rows.map((f) => ({
                consignmentId: f.consignment_id,
                amountMinor: String(f.amount_minor),
              })),
            )
          : null;
      if (!fixed && !card)
        throw new ApiError(
          409,
          'FREIGHT_NOT_ACCEPTED',
          'Buyer-approved freight is required for every load',
        );
      const stops: string[] = [];
      for (const [sequence, stop] of input.stops.entries()) {
        const row = await client.query(
          'insert into app.route_stops (trip_id,sequence,kind,address,split_drop_id) values ($1,$2,$3,$4,$5) returning id',
          [
            tripId,
            sequence,
            stop.kind,
            JSON.stringify(stop.address),
            stop.splitDropId ?? null,
          ],
        );
        stops.push(row.rows[0].id);
      }
      const routeVersion = input.expectedTripVersion + 1;
      let routeTotal = 0n;
      for (const [sequence, legInput] of input.legs.entries()) {
        const leg = plan.legs[sequence]!;
        const loaded = legInput.consignmentIds.map((id) => byId.get(id)!);
        const physicalReviewRequired = loaded.some(
          (row) => row.packing_version && row.package_equivalent === null,
        );
        if (physicalReviewRequired && !input.cargoFitReview)
          throw new ApiError(
            409,
            'CARGO_FIT_REVIEW_REQUIRED',
            'Physical packing review is required after a cargo revision',
          );
        if (
          loaded.some(
            (row) =>
              row.weight_kg === null ||
              row.volume_m3 === null ||
              (row.package_equivalent === null &&
                (!row.packing_version || !row.package_count)),
          )
        )
          throw new ApiError(
            409,
            'CAPACITY_INCOMPLETE',
            'Consignment dimensions required',
          );
        const sums = loaded.reduce(
          (sum, row) => ({
            weight: sum.weight + Number(row.weight_kg),
            volume: sum.volume + Number(row.volume_m3),
            packages: sum.packages + Number(row.package_equivalent ?? 0),
          }),
          { weight: 0, volume: 0, packages: 0 },
        );
        if (
          sums.weight > Number(vehicle.payload_kg) ||
          sums.volume > Number(vehicle.volume_m3) ||
          sums.packages > Number(vehicle.package_capacity)
        )
          throw new ApiError(
            409,
            'CAPACITY_EXCEEDED',
            'Route leg exceeds vehicle capacity',
          );
        const cost = fixed
          ? BigInt(fixed[sequence]!.costMinor)
          : freightCostMinor(
              leg.distanceM,
              BigInt(card.rate_minor_per_km),
              Number(card.body_multiplier_bp),
              0n,
            );
        const shares = loaded.map((row) =>
          occupancy(
            {
              weightKg: Number(row.weight_kg),
              volumeM3: Number(row.volume_m3),
              ...(row.package_equivalent === null
                ? {}
                : { packageEquivalent: Number(row.package_equivalent) }),
            },
            {
              weightKg: Number(vehicle.payload_kg),
              volumeM3: Number(vehicle.volume_m3),
              packageEquivalent: Number(vehicle.package_capacity),
            },
          ),
        );
        const allocations = fixed
          ? legInput.consignmentIds.map((id) =>
              BigInt(fixed[sequence]!.allocations[id]!),
            )
          : allocateMinor(cost, shares);
        const created = await client.query(
          `insert into app.route_legs
           (trip_id,sequence,from_stop_id,to_stop_id,distance_m,cost_minor,rate_card_id,source,
            duration_seconds,road_provider,road_profile,road_observed_at,road_geometry,route_version,
            road_reviewed_at,road_reviewed_by,road_review_note,
            cargo_fit_reviewed_at,cargo_fit_reviewed_by,cargo_fit_review_note)
         values ($1,$2,$3,$4,$5,$6,$7,'ROAD_PROVIDER',$8,$9,$10,$11,$12,$13,now(),$14,$15,
           case when $16::boolean then now() else null end,$17,$18)
         returning id`,
          [
            tripId,
            sequence,
            stops[sequence],
            stops[sequence + 1],
            leg.distanceM,
            cost.toString(),
            input.rateCardId ?? null,
            leg.durationSeconds,
            leg.provider,
            leg.profile,
            leg.observedAt,
            JSON.stringify(leg.geometry),
            routeVersion,
            actor.userId,
            input.operatorReviewNote || null,
            physicalReviewRequired,
            physicalReviewRequired ? actor.userId : null,
            physicalReviewRequired ? input.cargoFitReview!.note || null : null,
          ],
        );
        for (const [index, consignmentId] of legInput.consignmentIds.entries())
          await client.query(
            'insert into app.trip_leg_consignments (leg_id,consignment_id,allocated_minor) values ($1,$2,$3)',
            [created.rows[0].id, consignmentId, allocations[index]!.toString()],
          );
        routeTotal += cost;
      }
      let elapsed = estimatedDurationSeconds(
        0,
        input.stops[0]!.kind === 'WAYPOINT' ? 0 : 1,
      );
      const etaBase = Math.max(
        Date.now(),
        new Date(locked.rows[0].planned_start_at).getTime(),
      );
      for (const [i, leg] of plan.legs.entries()) {
        elapsed += estimatedDurationSeconds(
          leg.durationSeconds,
          input.stops[i + 1]!.kind === 'WAYPOINT' ? 0 : 1,
        );
        const leaving = input.legs[i]!.consignmentIds.filter(
          (id) => !input.legs[i + 1]?.consignmentIds.includes(id),
        );
        for (const id of leaving) {
          const eta = etaBase + elapsed * 1000;
          const deadline = byId.get(id)?.scheduled_delivery_at;
          if (deadline && eta > new Date(deadline).getTime())
            throw new ApiError(
              409,
              'DELIVERY_WINDOW_CONFLICT',
              'Buffered delivery estimate exceeds this cargo’s booked deadline',
            );
          await client.query(
            'update app.consignments set estimated_delivery_at=$2 where id=$1',
            [id, new Date(etaBase + elapsed * 1000).toISOString()],
          );
        }
      }
      if (
        locked.rows[0].planned_end_at &&
        etaBase + elapsed * 1000 >
          new Date(locked.rows[0].planned_end_at).getTime()
      )
        throw new ApiError(
          409,
          'DELIVERY_WINDOW_CONFLICT',
          'Buffered road travel and stop service exceed the planned trip window',
        );
      await client.query(
        'update app.trips set planned_vehicle_id=$2,version=version+1 where id=$1',
        [tripId, input.vehicleId],
      );
      return {
        tripId,
        vehicleId: input.vehicleId,
        routeVersion,
        routeTotalMinor: routeTotal.toString(),
        source: 'ROAD_PROVIDER',
        truckSafe: false,
        tollsIncluded: false,
        cargoFitReviewRequired: consignments.rows.some(
          (row) => row.packing_version && row.package_equivalent === null,
        ),
      };
    });
    response.status(201).json({ data: saved });
  }),
);

router.post(
  '/trips/:tripId/route/demo',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const tripId = parse(uuid, request.params.tripId);
    const input = parse(routeInput, request.body);
    if (input.legs.length !== input.stops.length - 1)
      throw new ApiError(
        400,
        'INVALID_ROUTE',
        'One leg is required between adjacent stops',
      );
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
    const planned = await transaction(async (client) => {
      const locked = await client.query(
        'select * from app.trips where id=$1 for update',
        [tripId],
      );
      if (locked.rows[0].status !== 'PLANNED')
        throw new ApiError(
          409,
          'TRIP_LOCKED',
          'Route cannot change after assignment',
        );
      await requireActiveSubscription(client, locked.rows[0].owner_business_id);
      const existing = await client.query(
        'select 1 from app.route_stops where trip_id=$1',
        [tripId],
      );
      if (existing.rowCount)
        throw new ApiError(409, 'ROUTE_EXISTS', 'Route already planned');
      await assertVehicleWindowFree(client, {
        vehicleId: input.vehicleId,
        startAt: locked.rows[0].planned_start_at,
        endAt: locked.rows[0].planned_end_at,
        excludeTripId: tripId,
      });
      const vehicleResult = await client.query(
        'select * from app.vehicles where id=$1',
        [input.vehicleId],
      );
      const vehicle = vehicleResult.rows[0];
      if (
        !vehicle ||
        vehicle.owner_business_id !== locked.rows[0].owner_business_id
      )
        throw new ApiError(
          400,
          'INVALID_VEHICLE',
          'Vehicle does not belong to fleet',
        );
      const cardResult = await client.query(
        'select * from app.rate_cards where id=$1',
        [input.rateCardId],
      );
      const card = cardResult.rows[0];
      if (!card || card.owner_business_id !== locked.rows[0].owner_business_id)
        throw new ApiError(
          400,
          'INVALID_RATE_CARD',
          'Rate card does not belong to fleet',
        );
      if (
        input.provisionalCargo &&
        new Set(input.provisionalCargo.map((item) => item.consignmentId))
          .size !== input.provisionalCargo.length
      ) {
        throw new ApiError(
          400,
          'DUPLICATE_CARGO_PLAN',
          'Each consignment may have one provisional cargo plan',
        );
      }
      for (const plan of input.provisionalCargo ?? []) {
        const result = await client.query(
          `update app.consignments c set weight_kg=$3,volume_m3=$4,package_equivalent=$5,package_count=$6,
           cargo_measurement_source='PROVISIONAL',version=version+1
         where c.id=$2 and c.status='ASSIGNED' and c.is_cargo_ready=false
           and exists (select 1 from app.trip_consignments tc where tc.trip_id=$1 and tc.consignment_id=c.id)
         returning c.id`,
          [
            tripId,
            plan.consignmentId,
            plan.weightKg,
            plan.volumeM3,
            plan.packageEquivalent,
            plan.packageCount,
          ],
        );
        if (!result.rows[0])
          throw new ApiError(
            409,
            'CARGO_PLAN_UNAVAILABLE',
            'Provisional measurements require assigned, not-yet-ready cargo on this trip',
          );
      }
      const consignments = await client.query(
        `select c.*,app.consignment_split_plan_view(c.id) as split_plan,${EFFECTIVE_PACKAGE_LENGTH_SQL} as max_package_length_m from app.trip_consignments tc join app.consignments c on c.id=tc.consignment_id where tc.trip_id=$1`,
        [tripId],
      );
      const byId = new Map(
        consignments.rows.map((row) => [row.id as string, row]),
      );
      if (!byId.size)
        throw new ApiError(409, 'EMPTY_TRIP', 'Trip has no consignments');
      for (const cargo of consignments.rows)
        assertVehicleFitsCargo(vehicle, cargo);
      validateLegMembership(
        [...byId.keys()],
        input.legs.map((leg) => leg.consignmentIds),
      );
      validateRouteStopLinkage(consignments.rows, input.stops, input.legs);
      validateSplitRouteBindings(
        consignments.rows.flatMap((c) => (c.split_plan ? [c.split_plan] : [])),
        input.stops,
        input.legs,
      );
      const stops: string[] = [];
      for (const [sequence, stop] of input.stops.entries()) {
        const result = await client.query(
          'insert into app.route_stops (trip_id,sequence,kind,address,split_drop_id) values ($1,$2,$3,$4,$5) returning id',
          [
            tripId,
            sequence,
            stop.kind,
            JSON.stringify(stop.address),
            stop.splitDropId ?? null,
          ],
        );
        stops.push(result.rows[0].id);
      }
      let routeTotal = 0n;
      for (const [sequence, leg] of input.legs.entries()) {
        const loaded = leg.consignmentIds.map((id) => byId.get(id)!);
        if (
          loaded.some(
            (row) =>
              row.weight_kg === null ||
              row.volume_m3 === null ||
              row.package_equivalent === null,
          )
        ) {
          throw new ApiError(
            409,
            'CAPACITY_INCOMPLETE',
            'Consignment dimensions required',
          );
        }
        const sums = loaded.reduce(
          (sum, row) => ({
            weight: sum.weight + Number(row.weight_kg),
            volume: sum.volume + Number(row.volume_m3),
            packages: sum.packages + Number(row.package_equivalent),
          }),
          { weight: 0, volume: 0, packages: 0 },
        );
        if (
          sums.weight > Number(vehicle.payload_kg) ||
          sums.volume > Number(vehicle.volume_m3) ||
          sums.packages > Number(vehicle.package_capacity)
        ) {
          throw new ApiError(
            409,
            'CAPACITY_EXCEEDED',
            'Route leg exceeds vehicle capacity',
          );
        }
        const cost = freightCostMinor(
          leg.distanceM,
          BigInt(card.rate_minor_per_km),
          Number(card.body_multiplier_bp),
          BigInt(leg.tollsMinor),
        );
        const shares = loaded.map((row) =>
          occupancy(
            {
              weightKg: Number(row.weight_kg),
              volumeM3: Number(row.volume_m3),
              packageEquivalent: Number(row.package_equivalent),
            },
            {
              weightKg: Number(vehicle.payload_kg),
              volumeM3: Number(vehicle.volume_m3),
              packageEquivalent: Number(vehicle.package_capacity),
            },
          ),
        );
        const allocations = allocateMinor(cost, shares);
        const created = await client.query(
          `insert into app.route_legs (trip_id,sequence,from_stop_id,to_stop_id,distance_m,cost_minor,rate_card_id,source)
         values ($1,$2,$3,$4,$5,$6,$7,'DEMO') returning id`,
          [
            tripId,
            sequence,
            stops[sequence],
            stops[sequence + 1],
            leg.distanceM,
            cost.toString(),
            input.rateCardId,
          ],
        );
        for (const [index, consignmentId] of leg.consignmentIds.entries()) {
          await client.query(
            'insert into app.trip_leg_consignments (leg_id,consignment_id,allocated_minor) values ($1,$2,$3)',
            [created.rows[0].id, consignmentId, allocations[index]!.toString()],
          );
        }
        routeTotal += cost;
      }
      await client.query(
        'update app.trips set planned_vehicle_id=$2,version=version+1 where id=$1',
        [tripId, input.vehicleId],
      );
      return {
        tripId,
        vehicleId: input.vehicleId,
        routeTotalMinor: routeTotal.toString(),
        source: 'DEMO',
      };
    });
    response.status(201).json({ data: planned });
  }),
);

export default router;
