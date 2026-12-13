import deliveryPinRouter from './delivery-pin.js';
import {
  isFirstPickupCandidate,
  requireFirstPickupCapacity,
} from '../first-pickup-measurement.js';
import { sellerPickupTiming } from '../seller-pickup-timing.js';
import { isProfileAllowance } from '../profile-readiness.js';
import {
  createHmac,
  randomInt,
  randomUUID,
  timingSafeEqual,
} from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import { pool, transaction } from '../db.js';
import {
  ApiError,
  type AuthedRequest,
  asyncRoute,
  parse,
  requireBusiness,
} from '../http.js';
import { requireDriver } from './fleet.js';
import { config } from '../config.js';
import { optionallyIdempotent } from '../idempotency.js';
import { requireConsignmentHandoffActor } from '../consignment-handoff-access.js';
import {
  requireDriverPickupFreight,
  requirePickupFreight,
} from '../pickup-freight-guard.js';
import { reportDriverIncidentSchema } from './incident-schema.js';
import { driverEvidenceSchema } from './driver-media-schema.js';
import {
  projectPickupReadiness,
  type PickupReadinessRow,
} from '../pickup-readiness.js';
import { requireDeliveryReceiptReady } from '../delivery-receipt-readiness.js';
import { assessRecordedWeight } from '../weight-variance.js';
import { assertStoredTripRouteMatchesBookings } from '../stored-trip-route.js';
import { requireEwayForPickup } from '../eway-gate.js';
import { requireManualTripDocuments } from '../manual-document-gate.js';
import {
  assertWholeTripStartCompatible,
  readStopCargoPlan,
} from '../stop-cargo-plan.js';

import {
  assertNextPoolCargo,
  readPoolExecution,
  rejectWholePooledDelivery,
} from '../pool-stop-execution.js';

const router = Router();
const uuid = z.uuid();
const handoffHash = (id: string, code: string) =>
  createHmac('sha256', config.DRIVER_ACTIVATION_PEPPER)
    .update(`delivery-handoff:${id}:${code}`)
    .digest('hex');
const pickupHash = (id: string, code: string) =>
  createHmac('sha256', config.DRIVER_ACTIVATION_PEPPER)
    .update(`pickup-handoff:${id}:${code}`)
    .digest('hex');

// Observation timestamps tolerate the same bounded device skew as future captures.
const ARRIVAL_CLOCK_SKEW_MS = 120_000;

const driverArrivalSchema = z
  .object({
    clientEventId: z.uuid(),
    capturedAt: z.iso.datetime({ offset: true }),
    consignmentId: z.uuid().optional(),
    position: z
      .object({
        latitude: z.number().min(-90).max(90),
        longitude: z.number().min(-180).max(180),
        accuracyM: z.number().min(0).max(10_000),
      })
      .optional(),
  })
  .strict();

// Physical check-in is an observation. It never changes custody or trip status.
router.post(
  '/driver/trips/:tripId/arrival',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const driver = await requireDriver(actor);
    const tripId = parse(uuid, request.params.tripId);
    const input = parse(driverArrivalSchema, request.body);
    const capturedTime = Date.parse(input.capturedAt);
    const result = await transaction(async (client) => {
      // The trip lock serializes retries with reassignments and other arrivals.
      const trip = await client.query(
        'select status from app.trips where id=$1 for update',
        [tripId],
      );
      if (!trip.rows[0]) throw new ApiError(404, 'NOT_FOUND', 'Trip not found');
      const assignment = await client.query(
        `select id,acknowledged_at from app.driver_assignments
       where trip_id=$1 and driver_id=$2 and status='ACKNOWLEDGED'
       order by created_at desc limit 1 for update`,
        [tripId, driver.id],
      );
      if (!assignment.rows[0])
        throw new ApiError(
          403,
          'TRIP_ACCESS_DENIED',
          'Acknowledged assignment required',
        );
      if (input.consignmentId) {
        const target = await client.query(
          'select 1 from app.trip_consignments where trip_id=$1 and consignment_id=$2',
          [tripId, input.consignmentId],
        );
        if (!target.rowCount)
          throw new ApiError(404, 'NOT_FOUND', 'Consignment not on trip');
      }
      const details = {
        assignmentId: assignment.rows[0].id,
        driverId: driver.id,
        clientEventId: input.clientEventId,
        capturedAt: input.capturedAt,
        consignmentId: input.consignmentId ?? null,
        position: input.position ?? null,
      };
      const prior = await client.query(
        `select id,created_at,details=$3::jsonb as same_payload from app.trip_events
       where trip_id=$1 and kind='DRIVER_ARRIVED' and details->>'clientEventId'=$2`,
        [tripId, input.clientEventId, JSON.stringify(details)],
      );
      if (prior.rows[0]) {
        if (!prior.rows[0].same_payload) {
          throw new ApiError(
            409,
            'ARRIVAL_EVENT_CONFLICT',
            'clientEventId was used for another arrival',
          );
        }
        return {
          id: prior.rows[0].id,
          recordedAt: prior.rows[0].created_at,
          replayed: true,
        };
      }
      const pooled = await readPoolExecution(client, tripId);
      if (
        pooled &&
        (!input.consignmentId ||
          pooled.nextStop?.kind !== 'PICKUP' ||
          !pooled.nextStop.pickupConsignmentIds.includes(input.consignmentId))
      )
        throw new ApiError(
          409,
          'STOP_SEQUENCE_REQUIRED',
          'Record arrival only for the current pickup; refresh the route.',
        );
      if (
        capturedTime < Date.now() - 86_400_000 ||
        capturedTime > Date.now() + ARRIVAL_CLOCK_SKEW_MS
      ) {
        throw new ApiError(
          400,
          'ARRIVAL_TIME_WINDOW',
          'New arrival must be captured within the last 24 hours',
        );
      }
      if (
        capturedTime + ARRIVAL_CLOCK_SKEW_MS <
        new Date(assignment.rows[0].acknowledged_at).getTime()
      ) {
        throw new ApiError(
          400,
          'ARRIVAL_BEFORE_ASSIGNMENT',
          'Arrival predates assignment acknowledgement',
        );
      }
      if (!['ACKNOWLEDGED', 'IN_PROGRESS'].includes(trip.rows[0].status)) {
        throw new ApiError(
          409,
          'INVALID_TRIP_STATE',
          'Arrival check-in is only available before departure',
        );
      }
      const created = await client.query(
        `insert into app.trip_events (trip_id,actor_user_id,kind,details)
       values ($1,$2,'DRIVER_ARRIVED',$3::jsonb) returning id,created_at`,
        [tripId, actor.userId, JSON.stringify(details)],
      );
      return {
        id: created.rows[0].id,
        recordedAt: created.rows[0].created_at,
        replayed: false,
      };
    });
    response
      .status(result.replayed ? 200 : 201)
      .json({ data: { tripId, ...result } });
  }),
);

router.get(
  '/driver/trips/:tripId/pickup-readiness',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    await requireDriver(actor);
    const tripId = parse(uuid, request.params.tripId);
    const result = await pool.query<PickupReadinessRow>(
      'select * from app.driver_pickup_readiness($1)',
      [tripId],
    );
    const current = result.rows[0];
    if (!current)
      throw new ApiError(
        404,
        'NOT_FOUND',
        'Current driver assignment not found',
      );
    if (
      !['AWAITING_ACK', 'ACKNOWLEDGED', 'IN_PROGRESS'].includes(
        current.trip_status,
      )
    ) {
      throw new ApiError(
        409,
        'INVALID_TRIP_STATE',
        'Pickup readiness is available before departure',
      );
    }
    response.setHeader('Cache-Control', 'no-store');
    response.json({ data: projectPickupReadiness(tripId, result.rows) });
  }),
);

router.get(
  '/consignments/:consignmentId/pickup-code-readiness',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const consignmentId = parse(uuid, request.params.consignmentId);
    const visible = await pool.query(
      'select id,seller_business_id,status,is_cargo_ready from app.consignments where id=$1',
      [consignmentId],
    );
    const cargo = visible.rows[0];
    if (!cargo) throw new ApiError(404, 'NOT_FOUND', 'Consignment not found');
    await requireBusiness(actor, cargo.seller_business_id, 'SELLER');
    const state = await pool.query<{
      quote_state: 'ACCEPTED' | 'AWAITING_FLEET' | 'AWAITING_BUYER';
      assignment_ready: boolean;
    }>('select * from app.seller_pickup_quote_state($1)', [consignmentId]);
    const quote = state.rows[0];
    if (!quote) throw new ApiError(404, 'NOT_FOUND', 'Consignment not found');
    const [trips, latest] = await Promise.all([
      pool.query(
        `select t.id,a.driver_id from app.trip_consignments tc join app.trips t on t.id=tc.trip_id
        left join app.driver_assignments a on a.trip_id=t.id and a.status in ('PENDING_ACK','ACKNOWLEDGED')
        where tc.consignment_id=$1 and t.status in ('AWAITING_ACK','ACKNOWLEDGED','IN_PROGRESS') order by t.id`,
        [consignmentId],
      ),
      pool.query(
        'select id,trip_id,created_at,expires_at,revoked_at,consumed_at,verified_by_driver_id from app.pickup_handoff_codes where consignment_id=$1 order by created_at desc,id desc limit 1',
        [consignmentId],
      ),
    ]);
    const current = trips.rows.length === 1 ? trips.rows[0] : null;
    const timing = sellerPickupTiming(
      latest.rows[0],
      current?.id ?? null,
      current?.driver_id ?? null,
    );
    const assignmentReady =
      quote.assignment_ready && Boolean(current?.driver_id);
    const terminal = !['PENDING', 'READY', 'ASSIGNED'].includes(cargo.status);
    const blocker = terminal
      ? {
          code: 'CONSIGNMENT_UNAVAILABLE',
          responsibleRole: 'SELLER',
          action:
            'This consignment is no longer awaiting pickup; review its current delivery status',
        }
      : trips.rows.length > 1
        ? {
            code: 'TRIP_ASSIGNMENT_AMBIGUOUS',
            responsibleRole: 'FLEET',
            action:
              'Fleet must resolve multiple current trip associations before pickup',
          }
        : timing.codeState === 'VERIFIED'
          ? {
              code: 'PICKUP_ALREADY_VERIFIED',
              responsibleRole: 'DRIVER',
              action:
                'Pickup PIN is already verified by the current Driver; continue the loading workflow',
            }
          : timing.retryAfterSeconds > 0
            ? {
                code: 'PICKUP_CODE_RATE_LIMIT',
                responsibleRole: 'SELLER',
                action:
                  'Wait until the displayed reissue time; use the current PIN only with the on-site assigned Driver',
              }
            : quote.quote_state === 'AWAITING_FLEET'
              ? {
                  code: 'FREIGHT_PRICE_REQUIRED',
                  responsibleRole: 'BUYER',
                  action: `After Seller packing and staging, Buyer must calculate ${config.APP_NAME} freight for every active order consignment`,
                }
              : quote.quote_state === 'AWAITING_BUYER'
                ? {
                    code: 'FREIGHT_NOT_ACCEPTED',
                    responsibleRole: 'BUYER',
                    action:
                      'Buyer must accept the current calculated freight for every active order consignment',
                  }
                : !cargo.is_cargo_ready
                  ? {
                      code: 'CARGO_NOT_READY',
                      responsibleRole: 'SELLER',
                      action:
                        'Record cargo measurements and stage it at the loading bay',
                    }
                  : cargo.status !== 'ASSIGNED' || !assignmentReady
                    ? {
                        code: 'TRIP_NOT_ASSIGNED',
                        responsibleRole: 'FLEET',
                        action:
                          'Fleet must assign a driver before the pickup code is issued',
                      }
                    : null;
    response.setHeader('Cache-Control', 'no-store');
    response.json({
      data: {
        consignmentId,
        consignmentStatus: cargo.status,
        cargoReady: cargo.is_cargo_ready,
        quoteState: quote.quote_state,
        assignmentReady,
        tripId: current?.id ?? null,
        ...timing,
        canIssueCode: blocker === null,
        blocker,
      },
    });
  }),
);

router.post(
  '/consignments/:consignmentId/pickup-code',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const consignmentId = parse(uuid, request.params.consignmentId);
    const code = randomInt(0, 1_000_000).toString().padStart(6, '0');
    const issued = await transaction(async (client) => {
      const visible = await client.query(
        'select seller_business_id from app.consignments where id=$1',
        [consignmentId],
      );
      if (!visible.rows[0])
        throw new ApiError(404, 'NOT_FOUND', 'Consignment not found');
      await requireConsignmentHandoffActor(client, actor, visible.rows[0]);
      await requirePickupFreight(client, consignmentId);
      const cargo = await client.query(
        'select * from app.consignments where id=$1 for update',
        [consignmentId],
      );
      if (!cargo.rows[0])
        throw new ApiError(404, 'NOT_FOUND', 'Consignment not found');
      await requireConsignmentHandoffActor(client, actor, cargo.rows[0]);
      if (
        !cargo.rows[0].is_cargo_ready ||
        cargo.rows[0].status !== 'ASSIGNED'
      ) {
        throw new ApiError(
          409,
          'CARGO_NOT_READY',
          'Seller must declare assigned cargo ready before issuing a pickup code',
        );
      }
      const trip = await client.query(
        `select t.id,t.status,a.driver_id from app.trip_consignments tc join app.trips t on t.id=tc.trip_id
       left join app.driver_assignments a on a.trip_id=t.id and a.status in ('PENDING_ACK','ACKNOWLEDGED')
       where tc.consignment_id=$1 and t.status in ('AWAITING_ACK','ACKNOWLEDGED','IN_PROGRESS') order by t.id for update of t`,
        [consignmentId],
      );
      if (trip.rows.length > 1)
        throw new ApiError(
          409,
          'TRIP_ASSIGNMENT_AMBIGUOUS',
          'Fleet must resolve multiple current trip associations before pickup',
        );
      if (
        !trip.rows[0]?.driver_id ||
        !['AWAITING_ACK', 'ACKNOWLEDGED', 'IN_PROGRESS'].includes(
          trip.rows[0].status,
        )
      ) {
        throw new ApiError(
          409,
          'TRIP_NOT_ASSIGNED',
          'A driver assignment is required for pickup',
        );
      }
      if (config.EWAY_GATE_ENABLED === 'true') {
        await requireEwayForPickup(client, consignmentId, trip.rows[0].id);
        await requireManualTripDocuments(client, trip.rows[0].id);
      }
      const recent = await client.query(
        'select created_at,consumed_at,verified_by_driver_id,trip_id from app.pickup_handoff_codes where consignment_id=$1 order by created_at desc,id desc limit 1 for update',
        [consignmentId],
      );
      if (
        recent.rows[0]?.consumed_at &&
        recent.rows[0].trip_id === trip.rows[0].id
      ) {
        const current = await client.query(
          `select driver_id from app.driver_assignments where trip_id=$1 and status in ('PENDING_ACK','ACKNOWLEDGED')
         order by created_at desc limit 1`,
          [trip.rows[0].id],
        );
        if (
          !current.rows[0] ||
          current.rows[0].driver_id === recent.rows[0].verified_by_driver_id
        ) {
          throw new ApiError(
            409,
            'PICKUP_ALREADY_VERIFIED',
            'Pickup was already verified by the assigned driver',
          );
        }
      }
      if (
        recent.rows[0] &&
        new Date(recent.rows[0].created_at).getTime() > Date.now() - 60_000
      ) {
        throw new ApiError(
          429,
          'PICKUP_CODE_RATE_LIMIT',
          'Wait until the current pickup PIN reissue time',
          undefined,
          {
            retryAfterSeconds: Math.max(
              1,
              Math.ceil(
                (new Date(recent.rows[0].created_at).getTime() +
                  60000 -
                  Date.now()) /
                  1000,
              ),
            ),
            reissueAt: new Date(
              new Date(recent.rows[0].created_at).getTime() + 60000,
            ).toISOString(),
            serverNow: new Date().toISOString(),
          },
        );
      }
      await client.query(
        'update app.pickup_handoff_codes set revoked_at=now() where consignment_id=$1 and consumed_at is null and revoked_at is null',
        [consignmentId],
      );
      const id = randomUUID();
      const saved = await client.query(
        `insert into app.pickup_handoff_codes (id,trip_id,consignment_id,issued_by_auth_user_id,code_hash,expires_at)
       values ($1,$2,$3,$4,$5,now()+interval '5 minutes') returning created_at,expires_at,clock_timestamp() as server_now`,
        [
          id,
          trip.rows[0].id,
          consignmentId,
          actor.userId,
          pickupHash(id, code),
        ],
      );
      await client.query(
        "insert into app.trip_events (trip_id,actor_user_id,kind,details) values ($1,$2,'PICKUP_CODE_ISSUED',$3)",
        [trip.rows[0].id, actor.userId, JSON.stringify({ consignmentId })],
      );
      return {
        id,
        tripId: trip.rows[0].id,
        issuedAt: new Date(saved.rows[0].created_at).toISOString(),
        expiresAt: new Date(saved.rows[0].expires_at).toISOString(),
        reissueAt: new Date(
          new Date(saved.rows[0].created_at).getTime() + 60000,
        ).toISOString(),
        serverNow: new Date(saved.rows[0].server_now).toISOString(),
      };
    });
    response.setHeader('Cache-Control', 'no-store');
    response.status(201).json({
      data: {
        challengeId: issued.id,
        tripId: issued.tripId,
        code,
        expiresInSeconds: 300,
        issuedAt: issued.issuedAt,
        expiresAt: issued.expiresAt,
        reissueAt: issued.reissueAt,
        serverNow: issued.serverNow,
      },
    });
  }),
);

router.post(
  '/driver/trips/:tripId/consignments/:consignmentId/verify-pickup-otp',
  optionallyIdempotent('DRIVER_VERIFY_PICKUP'),
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const driver = await requireDriver(actor);
    const tripId = parse(uuid, request.params.tripId);
    const consignmentId = parse(uuid, request.params.consignmentId);
    const input = parse(
      z.object({ otp: z.string().regex(/^\d{6}$/) }),
      request.body,
    );
    const verified = await transaction(async (client) => {
      await requireDriverPickupFreight(client, tripId, consignmentId);
      const assignment = await client.query(
        `select t.status from app.driver_assignments a join app.trips t on t.id=a.trip_id
         where a.trip_id=$1 and a.driver_id=$2 and a.status='ACKNOWLEDGED' for update of t`,
        [tripId, driver.id],
      );
      if (!assignment.rowCount)
        throw new ApiError(
          403,
          'TRIP_ACCESS_DENIED',
          'Acknowledged assignment required',
        );
      if (!['ACKNOWLEDGED', 'IN_PROGRESS'].includes(assignment.rows[0].status))
        throw new ApiError(
          409,
          'INVALID_TRIP_STATE',
          'Trip is not awaiting pickup',
        );
      await assertNextPoolCargo(client, tripId, consignmentId, 'LOAD');
      const cargo = await client.query(
        `select c.is_cargo_ready,c.status from app.consignments c join app.trip_consignments tc
         on tc.consignment_id=c.id where tc.trip_id=$1 and c.id=$2 for update of c`,
        [tripId, consignmentId],
      );
      if (!cargo.rows[0])
        throw new ApiError(404, 'NOT_FOUND', 'Consignment not on trip');
      if (!cargo.rows[0].is_cargo_ready)
        throw new ApiError(
          409,
          'CARGO_NOT_READY',
          'Seller has not yet confirmed cargo packaging at the loading bay. Please await seller handover confirmation.',
        );
      if (cargo.rows[0].status !== 'ASSIGNED')
        throw new ApiError(
          409,
          'CONSIGNMENT_UNAVAILABLE',
          'Consignment is not assigned for pickup',
        );
      if (config.EWAY_GATE_ENABLED === 'true') {
        await requireEwayForPickup(client, consignmentId, tripId);
        await requireManualTripDocuments(client, tripId);
      }
      const challenge = await client.query(
        `select * from app.pickup_handoff_codes where trip_id=$1 and consignment_id=$2
         and consumed_at is null and revoked_at is null order by created_at desc limit 1 for update`,
        [tripId, consignmentId],
      );
      const row = challenge.rows[0];
      if (!row || row.attempts >= 5 || new Date(row.expires_at) <= new Date()) {
        throw new ApiError(
          403,
          'INVALID_PICKUP_CODE',
          'Invalid or expired pickup code',
        );
      }
      const actual = Buffer.from(pickupHash(row.id, input.otp), 'hex');
      const expected = Buffer.from(row.code_hash, 'hex');
      if (
        actual.length !== expected.length ||
        !timingSafeEqual(actual, expected)
      ) {
        await client.query(
          'update app.pickup_handoff_codes set attempts=attempts+1 where id=$1',
          [row.id],
        );
        return false;
      }
      await client.query(
        'update app.pickup_handoff_codes set consumed_at=now(),verified_by_driver_id=$2 where id=$1',
        [row.id, driver.id],
      );
      await client.query(
        "insert into app.trip_events (trip_id,actor_user_id,kind,details) values ($1,$2,'PICKUP_CODE_VERIFIED',$3)",
        [tripId, actor.userId, JSON.stringify({ consignmentId })],
      );
      return true;
    });
    if (!verified)
      throw new ApiError(
        403,
        'INVALID_PICKUP_CODE',
        'Invalid or expired pickup code',
      );
    response.json({ data: { tripId, consignmentId, codeVerified: true } });
  }),
);

router.post(
  '/driver/trips/:tripId/start',
  optionallyIdempotent('DRIVER_START_TRIP'),
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const driver = await requireDriver(actor);
    const tripId = parse(uuid, request.params.tripId);
    const trip = await transaction(async (client) => {
      const freightScope = await client.query<{ consignment_id: string }>(
        `select consignment_id from app.trip_consignments where trip_id=$1 order by consignment_id`,
        [tripId],
      );
      for (const consignment of freightScope.rows) {
        await requireDriverPickupFreight(
          client,
          tripId,
          consignment.consignment_id,
        );
      }
      const result = await client.query(
        `select t.* from app.trips t join app.driver_assignments a on a.trip_id=t.id
       where t.id=$1 and a.driver_id=$2 and a.status='ACKNOWLEDGED' for update of t`,
        [tripId, driver.id],
      );
      if (!result.rows[0])
        throw new ApiError(404, 'NOT_FOUND', 'Acknowledged trip not found');
      if (result.rows[0].status !== 'ACKNOWLEDGED')
        throw new ApiError(409, 'INVALID_TRIP_STATE', 'Trip cannot start');
      assertWholeTripStartCompatible(await readStopCargoPlan(client, tripId));
      if (config.EWAY_GATE_ENABLED === 'true') {
        for (const consignment of freightScope.rows) {
          await requireEwayForPickup(
            client,
            consignment.consignment_id,
            tripId,
          );
        }
        await requireManualTripDocuments(client, tripId);
      }
      const cargo = await client.query(
        `select c.id,c.is_cargo_ready,c.status from app.trip_consignments tc
       join app.consignments c on c.id=tc.consignment_id where tc.trip_id=$1 for update of c`,
        [tripId],
      );
      if (
        !cargo.rows.length ||
        cargo.rows.some(
          (row) => !row.is_cargo_ready || row.status !== 'ASSIGNED',
        )
      ) {
        throw new ApiError(
          409,
          'CARGO_NOT_READY',
          'Every consignment must be seller ready before departure',
        );
      }
      await assertStoredTripRouteMatchesBookings(client, tripId);
      const confirmed = await client.query(
        `select distinct consignment_id from app.pickup_handoff_codes
       where trip_id=$1 and consumed_at is not null and revoked_at is null and verified_by_driver_id=$2`,
        [tripId, driver.id],
      );
      if (confirmed.rows.length !== cargo.rows.length) {
        throw new ApiError(
          409,
          'PICKUP_CODE_REQUIRED',
          'Verify the seller pickup code for every consignment before departure',
        );
      }
      const availability = await client.query(
        'select duty_status from app.drivers where id=$1 for update',
        [driver.id],
      );
      if (availability.rows[0]?.duty_status !== 'on_duty')
        throw new ApiError(
          409,
          'DRIVER_OFF_DUTY',
          'Driver must be on duty to start',
        );
      const updated = await client.query(
        "update app.trips set status='IN_PROGRESS',version=version+1 where id=$1 returning *",
        [tripId],
      );
      await client.query(
        "update app.drivers set duty_status='on_trip' where id=$1 and duty_status='on_duty'",
        [driver.id],
      );
      await client.query(
        "update app.consignments set status='IN_TRANSIT',version=version+1 where id in (select consignment_id from app.trip_consignments where trip_id=$1)",
        [tripId],
      );
      await client.query(
        "update app.orders set status='IN_TRANSIT',version=version+1 where id in (select c.order_id from app.trip_consignments tc join app.consignments c on c.id=tc.consignment_id where tc.trip_id=$1) and status in ('PLACED','CONFIRMED')",
        [tripId],
      );
      await client.query(
        "insert into app.trip_events (trip_id,actor_user_id,kind) values ($1,$2,'TRIP_STARTED')",
        [tripId, actor.userId],
      );
      for (const consignment of cargo.rows) {
        await client.query(
          "insert into app.outbox_events (kind,aggregate_id,payload) values ('CONSIGNMENT_IN_TRANSIT',$1,$2)",
          [consignment.id, JSON.stringify({ tripId })],
        );
      }
      return updated.rows[0];
    });
    response.json({ data: trip });
  }),
);

router.post(
  '/driver/trips/:tripId/evidence',
  optionallyIdempotent('DRIVER_EVIDENCE'),
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const driver = await requireDriver(actor);
    const tripId = parse(uuid, request.params.tripId);
    const input = parse(driverEvidenceSchema, request.body);
    const assigned = await pool.query(
      `select 1 from app.driver_assignments a join app.trips t on t.id=a.trip_id
     where a.trip_id=$1 and a.driver_id=$2 and a.status='ACKNOWLEDGED'
       and (t.status='IN_PROGRESS' or (t.status='ACKNOWLEDGED' and $3='LOADING'))`,
      [tripId, driver.id, input.kind],
    );
    if (!assigned.rowCount)
      throw new ApiError(
        403,
        'TRIP_ACCESS_DENIED',
        'Active assignment required',
      );
    const asset = await pool.query(
      "select storage_path from app.media_assets where id=$1 and trip_id=$2 and driver_id=$3 and status='READY'",
      [input.mediaAssetId, tripId, driver.id],
    );
    if (!asset.rows[0])
      throw new ApiError(
        400,
        'MEDIA_NOT_VERIFIED',
        'Verified uploaded media required',
      );
    const result = await pool.query(
      'insert into app.evidence_records (trip_id,driver_id,kind,storage_path,media_asset_id,metadata) values ($1,$2,$3,$4,$5,$6) on conflict (media_asset_id) do nothing returning *',
      [
        tripId,
        driver.id,
        input.kind,
        asset.rows[0].storage_path,
        input.mediaAssetId,
        JSON.stringify(input.metadata),
      ],
    );
    if (result.rows[0]) {
      response.status(201).json({ data: result.rows[0] });
      return;
    }
    const prior = await pool.query(
      'select * from app.evidence_records where media_asset_id=$1 and trip_id=$2 and driver_id=$3 and kind=$4 and metadata=$5::jsonb',
      [
        input.mediaAssetId,
        tripId,
        driver.id,
        input.kind,
        JSON.stringify(input.metadata),
      ],
    );
    if (!prior.rows[0])
      throw new ApiError(
        409,
        'EVIDENCE_CONFLICT',
        'Media was already recorded with different evidence details',
      );
    response.json({ data: prior.rows[0] });
  }),
);

router.get(
  '/driver/trips/:tripId/load-manifest',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const driver = await requireDriver(actor);
    const tripId = parse(uuid, request.params.tripId);
    const assigned = await pool.query(
      `select 1 from app.driver_assignments a join app.trips t on t.id=a.trip_id
     where a.trip_id=$1 and a.driver_id=$2 and a.status='ACKNOWLEDGED'
       and t.status in ('ACKNOWLEDGED','IN_PROGRESS')`,
      [tripId, driver.id],
    );
    if (!assigned.rowCount)
      throw new ApiError(
        403,
        'TRIP_ACCESS_DENIED',
        'Current acknowledged assignment required',
      );
    const result = await pool.query(
      `select c.id as consignment_id,c.public_ref as consignment_ref,c.seller_business_id,
       i.id as order_item_id,i.title_snapshot,i.unit_code,i.quantity as ordered_quantity,
       li.actual_quantity as loaded_quantity,le.status as load_status
     from app.trip_consignments tc join app.consignments c on c.id=tc.consignment_id
     left join app.order_items i on i.order_id=c.order_id and i.seller_business_id=c.seller_business_id
     left join app.load_events le on le.trip_id=tc.trip_id and le.consignment_id=c.id and le.kind='LOAD'
     left join app.load_event_items li on li.load_event_id=le.id and li.order_item_id=i.id
     where tc.trip_id=$1 order by c.id,i.id`,
      [tripId],
    );
    if (!result.rows.length || result.rows.some((row) => !row.order_item_id))
      throw new ApiError(
        409,
        'MANIFEST_UNAVAILABLE',
        'Complete seller item lines are required',
      );
    const grouped = new Map<
      string,
      {
        consignmentId: string;
        consignmentRef: string;
        sellerBusinessId: string;
        loadStatus: string | null;
        items: {
          orderItemId: string;
          label: string;
          unitCode: string;
          orderedQuantity: string;
          loadedQuantity: string | null;
        }[];
      }
    >();
    for (const row of result.rows) {
      let cargo = grouped.get(row.consignment_id);
      if (!cargo) {
        cargo = {
          consignmentId: row.consignment_id,
          consignmentRef: row.consignment_ref,
          sellerBusinessId: row.seller_business_id,
          loadStatus: row.load_status,
          items: [],
        };
        grouped.set(row.consignment_id, cargo);
      }
      cargo.items.push({
        orderItemId: row.order_item_id,
        label: row.title_snapshot,
        unitCode: row.unit_code,
        orderedQuantity: row.ordered_quantity,
        loadedQuantity: row.loaded_quantity,
      });
    }
    response.setHeader('Cache-Control', 'private, no-store');
    response.json({
      data: {
        tripId,
        quantityPrecision: '0.0001',
        consignments: [...grouped.values()],
      },
    });
  }),
);

router.post(
  '/driver/trips/:tripId/load-events',
  optionallyIdempotent('DRIVER_LOAD_EVENT'),
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const driver = await requireDriver(actor);
    const tripId = parse(uuid, request.params.tripId);
    const input = parse(
      z.object({
        consignmentId: uuid,
        kind: z.enum(['LOAD', 'UNLOAD']),
        correction: z
          .object({
            eventId: uuid,
            expectedRevision: z.number().int().nonnegative(),
            reason: z.string().trim().min(5).max(1000),
          })
          .optional(),
        actualWeightKg: z.number().nonnegative().multipleOf(0.001),
        grossWeightKg: z.number().nonnegative().multipleOf(0.001).optional(),
        tareWeightKg: z.number().nonnegative().multipleOf(0.001).optional(),
        scalePrecisionG: z.number().int().min(1).max(10000).optional(),
        actualPackageCount: z.number().int().nonnegative(),
        evidenceId: uuid,
        varianceNote: z.string().trim().min(3).max(1000).optional(),
        items: z
          .array(
            z.object({
              orderItemId: uuid,
              actualQuantity: z.number().nonnegative().multipleOf(0.0001),
            }),
          )
          .min(1)
          .max(100)
          .optional(),
      }),
      request.body,
    );
    if (
      (input.grossWeightKg === undefined) !==
      (input.tareWeightKg === undefined)
    ) {
      throw new ApiError(
        400,
        'WEIGHT_MEASUREMENT_INCOMPLETE',
        'Gross and tare weights must be supplied together',
      );
    }
    if (
      input.grossWeightKg !== undefined &&
      input.tareWeightKg !== undefined &&
      Math.abs(
        input.grossWeightKg - input.tareWeightKg - input.actualWeightKg,
      ) > 0.000001
    ) {
      throw new ApiError(
        400,
        'WEIGHT_MEASUREMENT_MISMATCH',
        'Net weight must equal gross minus tare',
      );
    }
    const event = await transaction(async (client) => {
      if (input.kind === 'LOAD') {
        const status = await client.query<{ status: string }>(
          'select status from app.trips where id=$1',
          [tripId],
        );
        const loadingCargo = await client.query(
          'select status from app.consignments where id=$1',
          [input.consignmentId],
        );
        if (
          status.rows[0]?.status === 'ACKNOWLEDGED' ||
          loadingCargo.rows[0]?.status === 'ASSIGNED'
        ) {
          await requireDriverPickupFreight(client, tripId, input.consignmentId);
        }
      }
      const assigned = await client.query(
        `select t.status from app.driver_assignments a join app.trips t on t.id=a.trip_id
       where a.trip_id=$1 and a.driver_id=$2 and a.status='ACKNOWLEDGED'
         and (t.status='IN_PROGRESS' or (t.status='ACKNOWLEDGED' and $3='LOAD')) for update of t`,
        [tripId, driver.id, input.kind],
      );
      if (!assigned.rowCount)
        throw new ApiError(
          403,
          'TRIP_ACCESS_DENIED',
          'Active assignment required',
        );
      await assertNextPoolCargo(
        client,
        tripId,
        input.consignmentId,
        input.kind,
      );
      if (input.kind === 'UNLOAD') {
        const split = await client.query(
          "select 1 from app.consignment_split_plans where consignment_id=$1 and status='ACTIVE'",
          [input.consignmentId],
        );
        if (split.rowCount)
          throw new ApiError(
            409,
            'SPLIT_ALLOCATION_REQUIRED',
            'Record the current approved split drop instead of a whole-consignment unload',
          );
      }
      let correctedEvent: any = null;
      if (input.correction) {
        if (!input.items)
          throw new ApiError(
            400,
            'CORRECTION_UNAVAILABLE',
            'Corrections require complete item counts',
          );
        const previous = await client.query(
          'select * from app.load_events where id=$1 and trip_id=$2 and consignment_id=$3 and driver_id=$4 and kind=$5 for update',
          [
            input.correction.eventId,
            tripId,
            input.consignmentId,
            driver.id,
            input.kind,
          ],
        );
        correctedEvent = previous.rows[0];
        if (!correctedEvent)
          throw new ApiError(404, 'NOT_FOUND', 'Saved measurement not found');
        if (
          correctedEvent.correction_revision !==
          input.correction.expectedRevision
        )
          throw new ApiError(
            409,
            'MEASUREMENT_CHANGED',
            'Measurement changed. Refresh before correcting it.',
          );
        const allowed = await client.query(
          'select app.actor_can_correct_measurement($4,$1,$2,$3) as allowed',
          [tripId, input.consignmentId, driver.id, input.kind],
        );
        if (!allowed.rows[0]?.allowed)
          throw new ApiError(
            409,
            'HANDOVER_ALREADY_CONFIRMED',
            'Corrections are closed after pickup completion or receiver handover',
          );
        if (correctedEvent.evidence_id !== input.evidenceId)
          throw new ApiError(
            400,
            'CORRECTION_EVIDENCE_MISMATCH',
            'Retain the recorded evidence when correcting measurements',
          );
      }
      const consignment = await client.query(
        `select c.* from app.consignments c join app.trip_consignments tc on tc.consignment_id=c.id
       where tc.trip_id=$1 and c.id=$2 for update of c`,
        [tripId, input.consignmentId],
      );
      const row = consignment.rows[0];
      if (!row || row.weight_kg === null || row.package_count === null)
        throw new ApiError(
          409,
          'CONSIGNMENT_INCOMPLETE',
          'Consignment has no planned quantities',
        );
      if (input.kind === 'LOAD') {
        if (
          !row.is_cargo_ready ||
          (assigned.rows[0].status === 'ACKNOWLEDGED'
            ? row.status !== 'ASSIGNED'
            : !['ASSIGNED', 'IN_TRANSIT'].includes(row.status))
        ) {
          throw new ApiError(
            409,
            'CARGO_NOT_READY',
            'Seller must confirm assigned cargo is ready before loading',
          );
        }
        const challenge = await client.query(
          `select 1 from app.pickup_handoff_codes where trip_id=$1 and consignment_id=$2
         and consumed_at is not null and revoked_at is null and verified_by_driver_id=$3`,
          [tripId, input.consignmentId, driver.id],
        );
        if (!challenge.rowCount)
          throw new ApiError(
            409,
            'PICKUP_CODE_REQUIRED',
            'Verify the seller pickup code before loading',
          );
      }
      const expectedKind = input.kind === 'LOAD' ? 'LOADING' : 'UNLOADING';
      const evidence = await client.query(
        'select 1 from app.evidence_records where id=$1 and trip_id=$2 and driver_id=$3 and kind=$4',
        [input.evidenceId, tripId, driver.id, expectedKind],
      );
      if (!evidence.rowCount)
        throw new ApiError(
          400,
          'EVIDENCE_REQUIRED',
          'Matching event evidence required',
        );
      let loadedEventId: string | null = null;
      let baselineWeightKg = Number(row.weight_kg);
      let baselinePackageCount = Number(row.package_count);
      if (input.kind === 'UNLOAD') {
        const loaded = await client.query(
          "select id,status,actual_weight_kg,actual_package_count from app.load_events where trip_id=$1 and consignment_id=$2 and kind='LOAD'",
          [tripId, input.consignmentId],
        );
        if (!loaded.rowCount)
          throw new ApiError(
            409,
            'LOAD_REQUIRED',
            'Record loading before unloading',
          );
        // Arrival measures transit against the actual pickup. The original
        // ordered-to-loaded discrepancy remains a separate unresolved report.
        loadedEventId = loaded.rows[0].id;
        baselineWeightKg = Number(loaded.rows[0].actual_weight_kg);
        baselinePackageCount = Number(loaded.rows[0].actual_package_count);
      }
      const orderItems = await client.query(
        'select id,quantity from app.order_items where order_id=$1 and seller_business_id=$2 order by id',
        [row.order_id, row.seller_business_id],
      );
      if (!orderItems.rows.length)
        throw new ApiError(
          409,
          'ORDER_ITEMS_MISSING',
          'Consignment has no order items',
        );
      const loadedItems = loadedEventId
        ? await client.query(
            'select order_item_id,actual_quantity from app.load_event_items where load_event_id=$1',
            [loadedEventId],
          )
        : null;
      if (loadedItems && loadedItems.rows.length !== orderItems.rows.length) {
        throw new ApiError(
          409,
          'LOAD_ITEMS_INCOMPLETE',
          'Loading quantities are incomplete',
        );
      }
      const baselineById = new Map<string, number>(
        loadedItems
          ? loadedItems.rows.map((item) => [
              item.order_item_id as string,
              Number(item.actual_quantity),
            ])
          : orderItems.rows.map((item) => [
              item.id as string,
              Number(item.quantity),
            ]),
      );
      if (orderItems.rows.some((item) => !baselineById.has(item.id))) {
        throw new ApiError(
          409,
          'LOAD_ITEMS_INCOMPLETE',
          'Loading quantities do not match the consignment',
        );
      }
      if (!input.items && orderItems.rows.length > 1) {
        throw new ApiError(
          400,
          'ITEM_COUNTS_REQUIRED',
          'Item-level quantities are required for a multi-line consignment',
        );
      }
      const actualById = new Map(
        input.items?.map((item) => [item.orderItemId, item.actualQuantity]) ?? [
          [
            orderItems.rows[0].id as string,
            baselineById.get(orderItems.rows[0].id)!,
          ],
        ],
      );
      if (
        actualById.size !== orderItems.rows.length ||
        (input.items && actualById.size !== input.items.length) ||
        orderItems.rows.some((item) => !actualById.has(item.id))
      ) {
        throw new ApiError(
          400,
          'INVALID_ITEM_COUNTS',
          'Provide one quantity for every consignment order item',
        );
      }
      const itemVariance = orderItems.rows.some(
        (item) => actualById.get(item.id) !== baselineById.get(item.id),
      );
      const policy = await client.query<{
        id: string;
        version: number;
        ordered_to_loaded_bp: number;
        loaded_to_unloaded_bp: number;
      }>(
        `select p.id,p.version,p.ordered_to_loaded_bp,p.loaded_to_unloaded_bp
       from app.consignment_weight_policies p where p.consignment_id=$1 and p.status='ACTIVE'
       order by p.version desc limit 1`,
        [input.consignmentId],
      );
      const accepted = policy.rows[0];
      const toleranceBp = accepted
        ? input.kind === 'LOAD'
          ? accepted.ordered_to_loaded_bp
          : accepted.loaded_to_unloaded_bp
        : null;
      const profileBaseline =
        input.kind === 'LOAD' &&
        isProfileAllowance(row.cargo_measurement_source);
      const baselineKind =
        input.kind === 'UNLOAD'
          ? 'LOADED'
          : profileBaseline
            ? 'PROFILE_ALLOWANCE'
            : 'ORDERED';
      const assessment = assessRecordedWeight(
        baselineWeightKg,
        input.actualWeightKg,
        toleranceBp,
        baselineKind,
      );
      const firstMeasurementAccepted = isFirstPickupCandidate({
        profileBaseline,
        actualWeightKg: input.actualWeightKg,
        allowanceKg: baselineWeightKg,
        itemVariance: itemVariance || !input.items,
        actualPackages: input.actualPackageCount,
        plannedPackages: baselinePackageCount,
      });
      if (firstMeasurementAccepted)
        await requireFirstPickupCapacity(
          client,
          tripId,
          input.consignmentId,
          input.actualWeightKg,
        );
      const status =
        (firstMeasurementAccepted ||
          ['EXACT', 'WITHIN'].includes(assessment.classification)) &&
        baselinePackageCount === input.actualPackageCount &&
        !itemVariance
          ? 'RECORDED'
          : 'REVIEW_REQUIRED';
      const result = correctedEvent
        ? await client.query(
            `update app.load_events set actual_weight_kg=$2,actual_package_count=$3,status=$4,variance_note=$5,
           resolution_note=null,resolved_by=null,resolved_at=null,correction_revision=correction_revision+1,correction_reason=$6
           where id=$1 returning *`,
            [
              correctedEvent.id,
              input.actualWeightKg,
              input.actualPackageCount,
              status,
              input.varianceNote ?? null,
              input.correction!.reason,
            ],
          )
        : await client.query(
            `insert into app.load_events (trip_id,consignment_id,driver_id,kind,planned_weight_kg,actual_weight_kg,
       planned_package_count,actual_package_count,status,evidence_id,variance_note) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) returning *`,
            [
              tripId,
              input.consignmentId,
              driver.id,
              input.kind,
              baselineWeightKg,
              input.actualWeightKg,
              baselinePackageCount,
              input.actualPackageCount,
              status,
              input.evidenceId,
              input.varianceNote ?? null,
            ],
          );
      await client.query(
        `insert into app.load_weight_assessments
        (load_event_id,policy_id,baseline_kind,baseline_weight_kg,measured_weight_kg,
         delta_weight_kg,delta_percent,classification,measurement_source,scale_precision_g,
         gross_weight_kg,tare_weight_kg)
       values ($1,$2,$3,$4,$5,$6,$7,$8,'DRIVER_REPORTED',$9,$10,$11)
       ${
         correctedEvent
           ? `on conflict(load_event_id) do update set policy_id=excluded.policy_id,
         baseline_kind=excluded.baseline_kind,baseline_weight_kg=excluded.baseline_weight_kg,
         measured_weight_kg=excluded.measured_weight_kg,delta_weight_kg=excluded.delta_weight_kg,
         delta_percent=excluded.delta_percent,classification=excluded.classification,
         measurement_source=excluded.measurement_source,scale_precision_g=excluded.scale_precision_g,
         gross_weight_kg=excluded.gross_weight_kg,tare_weight_kg=excluded.tare_weight_kg`
           : ''
       }`,
        [
          result.rows[0].id,
          profileBaseline ? null : (accepted?.id ?? null),
          baselineKind,
          baselineWeightKg,
          input.actualWeightKg,
          assessment.deltaKg,
          assessment.deltaPercent,
          assessment.classification,
          input.scalePrecisionG ?? null,
          input.grossWeightKg ?? null,
          input.tareWeightKg ?? null,
        ],
      );
      for (const item of orderItems.rows)
        await client.query(
          `insert into app.load_event_items (load_event_id,order_item_id,planned_quantity,actual_quantity)
       values ($1,$2,$3,$4)
       ${correctedEvent ? 'on conflict(load_event_id,order_item_id) do update set actual_quantity=excluded.actual_quantity' : ''}`,
          [
            result.rows[0].id,
            item.id,
            baselineById.get(item.id),
            actualById.get(item.id),
          ],
        );
      await client.query(
        'insert into app.trip_events (trip_id,actor_user_id,kind,details) values ($1,$2,$3,$4)',
        [
          tripId,
          actor.userId,
          correctedEvent ? `${input.kind}_CORRECTED` : input.kind,
          JSON.stringify({
            consignmentId: input.consignmentId,
            status,
            firstMeasurementAccepted,
            ...(input.correction
              ? {
                  correction: input.correction,
                  items: input.items,
                  actualWeightKg: input.actualWeightKg,
                  actualPackageCount: input.actualPackageCount,
                }
              : {}),
          }),
        ],
      );
      if (input.kind === 'LOAD' && status === 'RECORDED') {
        await client.query(
          "insert into app.outbox_events (kind,aggregate_id,payload) values ('LOAD_RECORDED',$1,$2)",
          [
            input.consignmentId,
            JSON.stringify({ tripId, loadEventId: result.rows[0].id }),
          ],
        );
      }
      return {
        ...result.rows[0],
        can_correct:
          (
            await client.query(
              'select app.actor_can_correct_measurement($1,$2,$3,$4) as allowed',
              [input.kind, tripId, input.consignmentId, driver.id],
            )
          ).rows[0]?.allowed === true,
        items: orderItems.rows.map((item) => ({
          order_item_id: item.id,
          planned_quantity: baselineById.get(item.id),
          actual_quantity: actualById.get(item.id),
        })),
        weightAssessment: {
          ...assessment,
          policyId: profileBaseline ? null : (accepted?.id ?? null),
          policyVersion: profileBaseline ? null : (accepted?.version ?? null),
          baselineKind: baselineKind,
          firstMeasurementAccepted,
          measurementSource: 'DRIVER_REPORTED',
        },
      };
    });
    response.status(201).json({ data: event });
  }),
);

router.get(
  '/trips/:tripId/load-events',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const tripId = parse(uuid, request.params.tripId);
    const trip = await pool.query(
      'select owner_business_id from app.trips where id=$1',
      [tripId],
    );
    if (!trip.rows[0]) throw new ApiError(404, 'NOT_FOUND', 'Trip not found');
    await requireBusiness(
      actor,
      trip.rows[0].owner_business_id,
      'FLEET_OPERATOR',
    );
    const events = await pool.query(
      `select e.*,app.actor_can_correct_measurement(e.kind,e.trip_id,e.consignment_id,e.driver_id) as can_correct,(select jsonb_build_object('sequence',d.sequence,'address',d.address) from app.consignment_split_drops d where d.id=e.split_drop_id) as split_drop,(to_jsonb(a) || jsonb_build_object('policy_version',
       (select p.version from app.consignment_weight_policies p where p.id=a.policy_id))) as weight_assessment
     from app.load_events e
     left join app.load_weight_assessments a on a.load_event_id=e.id
     where e.trip_id=$1 order by e.created_at,e.id`,
      [tripId],
    );
    const items = await pool.query(
      'select * from app.load_event_items where load_event_id=any($1::uuid[]) order by order_item_id',
      [events.rows.map((row) => row.id)],
    );
    response.json({
      data: events.rows.map((event) => ({
        ...event,
        items: items.rows.filter((item) => item.load_event_id === event.id),
      })),
    });
  }),
);

router.get(
  '/consignments/:consignmentId/load-events',
  asyncRoute(async (request, response) => {
    const consignmentId = parse(uuid, request.params.consignmentId);
    const visible = await pool.query(
      'select id from app.consignments where id=$1',
      [consignmentId],
    );
    if (!visible.rowCount)
      throw new ApiError(404, 'NOT_FOUND', 'Consignment not found');
    const events = await pool.query(
      `select e.*,app.actor_can_correct_measurement(e.kind,e.trip_id,e.consignment_id,e.driver_id) as can_correct,(select jsonb_build_object('sequence',d.sequence,'address',d.address) from app.consignment_split_drops d where d.id=e.split_drop_id) as split_drop,(to_jsonb(a) || jsonb_build_object('policy_version',
       (select p.version from app.consignment_weight_policies p where p.id=a.policy_id))) as weight_assessment
     from app.load_events e
     left join app.load_weight_assessments a on a.load_event_id=e.id
     where e.consignment_id=$1 order by e.created_at,e.id`,
      [consignmentId],
    );
    const items = await pool.query(
      'select * from app.load_event_items where load_event_id=any($1::uuid[]) order by order_item_id',
      [events.rows.map((row) => row.id)],
    );
    response.json({
      data: events.rows.map((event) => ({
        ...event,
        items: items.rows.filter((item) => item.load_event_id === event.id),
      })),
    });
  }),
);

router.post(
  '/driver/trips/:tripId/load-events/:eventId/recheck',
  asyncRoute(async (request, response) => {
    await requireDriver((request as AuthedRequest).actor);
    const tripId = parse(uuid, request.params.tripId);
    const eventId = parse(uuid, request.params.eventId);
    parse(z.strictObject({}), request.body);
    const result = await transaction(async (client) => {
      const r = await client.query(
        'select app.recheck_profile_pickup($1,$2) as result',
        [tripId, eventId],
      );
      const value = r.rows[0]?.result;
      if (value?.code) throw new ApiError(409, value.code, value.message);
      if (
        value?.eventId !== eventId ||
        value.status !== 'RECORDED' ||
        typeof value.rechecked !== 'boolean'
      )
        throw new ApiError(
          503,
          'PICKUP_RECHECK_UNCONFIRMED',
          'Recheck response could not be confirmed. Refresh the saved pickup before retrying.',
        );
      return value;
    });
    response.json({ data: result });
  }),
);

router.post(
  '/trips/:tripId/load-events/:eventId/resolve',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const tripId = parse(uuid, request.params.tripId);
    const eventId = parse(uuid, request.params.eventId);
    const input = parse(
      z.object({ note: z.string().trim().min(5).max(1000) }),
      request.body,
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
    const event = await transaction(async (client) => {
      const lockedTrip = await client.query(
        'select status from app.trips where id=$1 for update',
        [tripId],
      );
      if (lockedTrip.rows[0]?.status !== 'IN_PROGRESS')
        throw new ApiError(
          409,
          'INVALID_TRIP_STATE',
          'Trip is not in progress',
        );
      const found = await client.query(
        'select * from app.load_events where id=$1 and trip_id=$2 for update',
        [eventId, tripId],
      );
      const row = found.rows[0];
      if (!row || row.status !== 'REVIEW_REQUIRED')
        throw new ApiError(
          409,
          'REVIEW_UNAVAILABLE',
          'Open load variance not found',
        );
      if (row.kind === 'LOAD') {
        const consignment = await client.query(
          'select * from app.consignments where id=$1 for update',
          [row.consignment_id],
        );
        const cargo = consignment.rows[0];
        if (!cargo)
          throw new ApiError(
            409,
            'CONSIGNMENT_UNAVAILABLE',
            'Consignment not found',
          );
        const assignment = await client.query(
          `select v.payload_kg,v.package_capacity from app.driver_assignments a
         join app.vehicles v on v.id=a.vehicle_id where a.trip_id=$1
         and a.status in ('PENDING_ACK','ACKNOWLEDGED') order by a.created_at desc limit 1`,
          [tripId],
        );
        if (!assignment.rows[0])
          throw new ApiError(
            409,
            'ASSIGNMENT_REQUIRED',
            'Active vehicle assignment required',
          );
        const legs = await client.query(
          `select coalesce(sum(c.weight_kg),0) as weight,coalesce(sum(c.package_count),0) as packages
         from app.trip_leg_consignments x join app.consignments c on c.id=x.consignment_id
         where x.leg_id in (select leg_id from app.trip_leg_consignments where consignment_id=$1)
         group by x.leg_id`,
          [row.consignment_id],
        );
        const deltaWeight =
          Number(row.actual_weight_kg) - Number(cargo.weight_kg);
        const deltaPackages =
          Number(row.actual_package_count) - Number(cargo.package_count);
        if (
          legs.rows.some(
            (leg) =>
              Number(leg.weight) + deltaWeight >
                Number(assignment.rows[0].payload_kg) ||
              Number(leg.packages) + deltaPackages >
                Number(assignment.rows[0].package_capacity),
          )
        ) {
          throw new ApiError(
            409,
            'CAPACITY_EXCEEDED',
            'Actual cargo exceeds vehicle capacity on a planned leg',
          );
        }
        await client.query(
          'update app.consignments set weight_kg=$2,package_count=$3,version=version+1 where id=$1',
          [row.consignment_id, row.actual_weight_kg, row.actual_package_count],
        );
      }
      const resolved = await client.query(
        `update app.load_events set status='RESOLVED',resolution_note=$2,resolved_by=$3,resolved_at=now()
       where id=$1 returning *`,
        [eventId, input.note, actor.userId],
      );
      await client.query(
        "insert into app.trip_events (trip_id,actor_user_id,kind,details) values ($1,$2,'LOAD_VARIANCE_RESOLVED',$3)",
        [
          tripId,
          actor.userId,
          JSON.stringify({
            eventId,
            consignmentId: row.consignment_id,
            kind: row.kind,
          }),
        ],
      );
      await client.query(
        "insert into app.outbox_events (kind,aggregate_id,payload) values ('LOAD_VARIANCE_RESOLVED',$1,$2)",
        [
          tripId,
          JSON.stringify({ eventId, consignmentId: row.consignment_id }),
        ],
      );
      if (row.kind === 'LOAD') {
        await client.query(
          "insert into app.outbox_events (kind,aggregate_id,payload) values ('LOAD_RECORDED',$1,$2)",
          [
            row.consignment_id,
            JSON.stringify({ tripId, loadEventId: eventId }),
          ],
        );
      }
      return resolved.rows[0];
    });
    response.json({ data: event });
  }),
);

router.post(
  '/driver/trips/:tripId/incidents',
  optionallyIdempotent('DRIVER_INCIDENT'),
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const driver = await requireDriver(actor, false);
    const tripId = parse(uuid, request.params.tripId);
    const input = parse(reportDriverIncidentSchema, request.body);
    const assigned = await pool.query(
      "select 1 from app.driver_assignments where trip_id=$1 and driver_id=$2 and status in ('PENDING_ACK','ACKNOWLEDGED')",
      [tripId, driver.id],
    );
    if (!assigned.rowCount)
      throw new ApiError(403, 'TRIP_ACCESS_DENIED', 'Assignment required');
    const incident = await transaction(async (client) => {
      if (input.evidenceIds.length) {
        const evidence = await client.query(
          `select id from app.evidence_records
         where id = any($1::uuid[]) and trip_id=$2 and driver_id=$3 and kind='INCIDENT'`,
          [input.evidenceIds, tripId, driver.id],
        );
        if (evidence.rowCount !== input.evidenceIds.length) {
          throw new ApiError(
            400,
            'INCIDENT_EVIDENCE_INVALID',
            'Uploaded incident photos from this trip and driver required',
          );
        }
      }
      const result = await client.query(
        'insert into app.incidents (trip_id,reported_by,category,description) values ($1,$2,$3,$4) returning *',
        [tripId, actor.userId, input.category, input.description],
      );
      for (const evidenceId of input.evidenceIds) {
        await client.query(
          `insert into app.incident_evidence (incident_id,evidence_id,trip_id,reported_by,driver_id)
         values ($1,$2,$3,$4,$5)`,
          [result.rows[0].id, evidenceId, tripId, actor.userId, driver.id],
        );
      }
      return { ...result.rows[0], evidence_ids: input.evidenceIds };
    });
    response.status(201).json({ data: incident });
  }),
);

// This records an in-app fleet alert. It does not contact emergency services.
router.post(
  '/driver/sos',
  optionallyIdempotent('DRIVER_SOS'),
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const driver = await requireDriver(actor, false);
    const input = parse(
      z.object({
        tripId: uuid.optional(),
        location: z
          .object({
            latitude: z.number().min(-90).max(90),
            longitude: z.number().min(-180).max(180),
            accuracyMeters: z.number().nonnegative().optional(),
            capturedAt: z.iso.datetime({ offset: true }),
          })
          .optional(),
      }),
      request.body,
    );
    const alert = await transaction(async (client) => {
      if (input.tripId) {
        const assignment = await client.query(
          `select 1 from app.driver_assignments where trip_id=$1 and driver_id=$2
         and status in ('PENDING_ACK','ACKNOWLEDGED')`,
          [input.tripId, driver.id],
        );
        if (!assignment.rowCount)
          throw new ApiError(403, 'TRIP_ACCESS_DENIED', 'Assignment required');
      }
      const recipients = await client.query<{ auth_user_id: string }>(
        'select auth_user_id from app.driver_sos_recipients($1)',
        [driver.id],
      );
      if (!recipients.rowCount)
        throw new ApiError(
          409,
          'NO_FLEET_RECIPIENT',
          'No active fleet member can receive this alert',
        );
      const driverDetails = await client.query<{
        full_name: string;
        phone_e164: string;
      }>('select full_name,phone_e164 from app.drivers where id=$1', [
        driver.id,
      ]);
      const contact = driverDetails.rows[0];
      const createdAt = new Date().toISOString();
      const location =
        input.location &&
        Date.now() - new Date(input.location.capturedAt).getTime() < 300_000 &&
        new Date(input.location.capturedAt).getTime() <= Date.now() + 60_000
          ? input.location
          : null;
      const payload = {
        title: 'Driver emergency alert',
        message: `${contact?.full_name ?? 'A driver'} requested urgent help${input.tripId ? ' on an assigned trip' : ''}. Call ${contact?.phone_e164 ?? 'the driver'} immediately.${location ? ` Reported GPS: ${location.latitude.toFixed(4)}, ${location.longitude.toFixed(4)}.` : ''}`,
        actionUrl: input.tripId ? `/assignments/${input.tripId}` : '/drivers',
        entityKind: input.tripId ? 'ASSIGNMENT' : 'DRIVER',
        entityId: input.tripId ?? driver.id,
        driverId: driver.id,
        tripId: input.tripId ?? null,
        location,
        createdAt,
      };
      for (const recipient of recipients.rows) {
        await client.query(
          "insert into app.notifications (auth_user_id,kind,payload) values ($1,'DRIVER_SOS',$2)",
          [recipient.auth_user_id, JSON.stringify(payload)],
        );
      }
      return { recordedAt: createdAt, recipientCount: recipients.rows.length };
    });
    response.status(201).json({ data: alert });
  }),
);

router.post(
  '/driver/trips/:tripId/deliver',
  optionallyIdempotent('DRIVER_DELIVER'),
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const driver = await requireDriver(actor);
    const tripId = parse(uuid, request.params.tripId);
    await rejectWholePooledDelivery(pool, tripId);
    const input = parse(z.object({ evidenceId: uuid }), request.body);
    const trip = await transaction(async (client) => {
      const result = await client.query(
        `select t.* from app.trips t join app.driver_assignments a on a.trip_id=t.id
       where t.id=$1 and a.driver_id=$2 and a.status='ACKNOWLEDGED' for update of t`,
        [tripId, driver.id],
      );
      if (!result.rows[0])
        throw new ApiError(404, 'NOT_FOUND', 'Trip not found');
      if (result.rows[0].status !== 'IN_PROGRESS')
        throw new ApiError(
          409,
          'INVALID_TRIP_STATE',
          'Trip is not in progress',
        );
      const openExceptions = await client.query(
        "select 1 from app.trip_exceptions where trip_id=$1 and status='OPEN' limit 1",
        [tripId],
      );
      if (openExceptions.rowCount)
        throw new ApiError(
          409,
          'TRIP_EXCEPTION_OPEN',
          'Resolve open trip exceptions before delivery',
        );
      const pendingApproval = await client.query(
        `select 1 from app.trip_change_approvals p
       join app.driver_assignments a on a.id=p.assignment_id
       where p.trip_id=$1 and p.status in ('PENDING','REJECTED')
         and a.status='ACKNOWLEDGED' limit 1`,
        [tripId],
      );
      if (pendingApproval.rowCount)
        throw new ApiError(
          409,
          'TRIP_CHANGE_APPROVAL_REQUIRED',
          'Affected businesses must approve the trip change before delivery',
        );
      const evidence = await client.query(
        "select 1 from app.evidence_records where id=$1 and trip_id=$2 and driver_id=$3 and kind='DELIVERY'",
        [input.evidenceId, tripId, driver.id],
      );
      if (!evidence.rowCount)
        throw new ApiError(
          400,
          'EVIDENCE_REQUIRED',
          'Delivery evidence required',
        );
      const pending = await client.query(
        `select 1 from app.trip_consignments tc left join app.load_events l
       on l.trip_id=tc.trip_id and l.consignment_id=tc.consignment_id and l.kind='UNLOAD'
       where tc.trip_id=$1 and (l.id is null or l.status='REVIEW_REQUIRED') limit 1`,
        [tripId],
      );
      if (pending.rowCount)
        throw new ApiError(
          409,
          'UNLOADING_REVIEW_REQUIRED',
          'Record and resolve unloading quantities first',
        );
      const updated = await client.query(
        "update app.trips set status='DELIVERY_PENDING_CONFIRMATION',version=version+1 where id=$1 returning *",
        [tripId],
      );
      await client.query(
        "update app.consignments set status='DELIVERY_PENDING_CONFIRMATION',version=version+1 where id in (select consignment_id from app.trip_consignments where trip_id=$1)",
        [tripId],
      );
      await client.query(
        "update app.orders set status='DELIVERY_PENDING_CONFIRMATION',version=version+1 where id in (select c.order_id from app.trip_consignments tc join app.consignments c on c.id=tc.consignment_id where tc.trip_id=$1) and status='IN_TRANSIT'",
        [tripId],
      );
      await client.query(
        "insert into app.trip_events (trip_id,actor_user_id,kind,details) values ($1,$2,'DELIVERY_SUBMITTED',$3)",
        [
          tripId,
          actor.userId,
          JSON.stringify({ evidenceId: input.evidenceId }),
        ],
      );
      await client.query(
        "insert into app.outbox_events (kind,aggregate_id) values ('DELIVERY_SUBMITTED',$1)",
        [tripId],
      );
      return updated.rows[0];
    });
    response.json({ data: trip });
  }),
);

// The buyer sees this code in their authenticated portal and shares it with
// the assigned Driver after receiving the goods. Successful verification is final receipt;
// issuance or display alone never completes the delivery.
router.post(
  '/trips/:tripId/delivery-code',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const tripId = parse(uuid, request.params.tripId);
    await rejectWholePooledDelivery(pool, tripId);
    const buyers = await pool.query(
      `select distinct o.buyer_business_id from app.trip_consignments tc
     join app.consignments c on c.id=tc.consignment_id join app.orders o on o.id=c.order_id
     where tc.trip_id=$1`,
      [tripId],
    );
    if (buyers.rowCount !== 1)
      throw new ApiError(
        409,
        'MULTI_BUYER_CONFIRMATION',
        'Trip needs consignment-level confirmation',
      );
    await requireBusiness(actor, buyers.rows[0].buyer_business_id, 'BUYER');
    const code = randomInt(0, 1_000_000).toString().padStart(6, '0');
    const issued = await transaction(async (client) => {
      const trip = await client.query(
        'select status from app.trips where id=$1 for update',
        [tripId],
      );
      if (trip.rows[0]?.status !== 'DELIVERY_PENDING_CONFIRMATION') {
        throw new ApiError(
          409,
          'INVALID_TRIP_STATE',
          'Driver must submit delivery before a handoff code is issued',
        );
      }
      await requireDeliveryReceiptReady(client, tripId);
      const recent = await client.query(
        `select created_at,consumed_at from app.delivery_handoff_codes
       where trip_id=$1 order by created_at desc limit 1 for update`,
        [tripId],
      );
      if (recent.rows[0]?.consumed_at)
        throw new ApiError(
          409,
          'DELIVERY_CODE_ALREADY_USED',
          'Handoff was already verified',
        );
      if (
        recent.rows[0] &&
        new Date(recent.rows[0].created_at).getTime() > Date.now() - 60_000
      ) {
        throw new ApiError(
          429,
          'DELIVERY_CODE_RATE_LIMIT',
          'Wait one minute before requesting another code',
        );
      }
      await client.query(
        'update app.delivery_handoff_codes set revoked_at=now() where trip_id=$1 and consumed_at is null and revoked_at is null',
        [tripId],
      );
      const id = randomUUID();
      await client.query(
        `insert into app.delivery_handoff_codes (id,trip_id,issued_by_auth_user_id,code_hash,expires_at)
       values ($1,$2,$3,$4,now()+interval '5 minutes')`,
        [id, tripId, actor.userId, handoffHash(id, code)],
      );
      await client.query(
        "insert into app.trip_events (trip_id,actor_user_id,kind) values ($1,$2,'DELIVERY_CODE_ISSUED')",
        [tripId, actor.userId],
      );
      return id;
    });
    response.setHeader('Cache-Control', 'no-store');
    response.status(201).json({
      data: {
        challengeId: issued,
        code,
        expiresInSeconds: 300,
        notice:
          'Share this PIN only after receiving this exact delivery. Successful verification by the assigned Driver confirms goods received and completes this delivery; no additional email confirmation is required.',
      },
    });
  }),
);

// Each consignment needs its own Buyer-issued receipt PIN. Other cargo and
// remaining trip obligations stay independent.
router.post(
  '/trips/:tripId/consignments/:consignmentId/delivery-code',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const tripId = parse(uuid, request.params.tripId);
    const consignmentId = parse(uuid, request.params.consignmentId);
    const owner = await pool.query(
      `select o.buyer_business_id from app.trip_consignments tc
     join app.consignments c on c.id=tc.consignment_id join app.orders o on o.id=c.order_id
     where tc.trip_id=$1 and tc.consignment_id=$2`,
      [tripId, consignmentId],
    );
    if (!owner.rows[0])
      throw new ApiError(404, 'NOT_FOUND', 'Consignment not found on trip');
    await requireBusiness(actor, owner.rows[0].buyer_business_id, 'BUYER');

    const split = await pool.query(
      "select 1 from app.consignment_split_plans where consignment_id=$1 and status='ACTIVE'",
      [consignmentId],
    );
    if (split.rowCount)
      throw new ApiError(
        409,
        'SPLIT_RECEIPT_REQUIRED',
        'Use a separate receipt code for the current allocated drop',
      );
    const code = randomInt(0, 1_000_000).toString().padStart(6, '0');
    const challengeId = await transaction(async (client) => {
      const trip = await client.query(
        'select status from app.trips where id=$1 for update',
        [tripId],
      );
      const consignment = await client.query(
        'select status from app.consignments where id=$1 for update',
        [consignmentId],
      );
      if (
        !['IN_PROGRESS', 'DELIVERY_PENDING_CONFIRMATION'].includes(
          trip.rows[0]?.status,
        ) ||
        consignment.rows[0]?.status !== 'DELIVERY_PENDING_CONFIRMATION'
      ) {
        throw new ApiError(
          409,
          'INVALID_DELIVERY_STATE',
          'Driver must submit this delivery first',
        );
      }
      await requireDeliveryReceiptReady(client, tripId, consignmentId);
      const recent = await client.query(
        `select created_at,consumed_at from app.delivery_handoff_codes
       where consignment_id=$1 order by created_at desc limit 1 for update`,
        [consignmentId],
      );
      if (recent.rows[0]?.consumed_at)
        throw new ApiError(
          409,
          'DELIVERY_CODE_ALREADY_USED',
          'Handoff was already verified',
        );
      if (
        recent.rows[0] &&
        new Date(recent.rows[0].created_at).getTime() > Date.now() - 60_000
      ) {
        throw new ApiError(
          429,
          'DELIVERY_CODE_RATE_LIMIT',
          'Wait one minute before requesting another code',
        );
      }
      await client.query(
        'update app.delivery_handoff_codes set revoked_at=now() where consignment_id=$1 and consumed_at is null and revoked_at is null',
        [consignmentId],
      );
      const id = randomUUID();
      await client.query(
        `insert into app.delivery_handoff_codes (id,trip_id,consignment_id,issued_by_auth_user_id,code_hash,expires_at)
       values ($1,$2,$3,$4,$5,now()+interval '5 minutes')`,
        [id, tripId, consignmentId, actor.userId, handoffHash(id, code)],
      );
      await client.query(
        "insert into app.trip_events (trip_id,actor_user_id,kind,details) values ($1,$2,'DELIVERY_CODE_ISSUED',$3)",
        [tripId, actor.userId, JSON.stringify({ consignmentId })],
      );
      return id;
    });
    response.setHeader('Cache-Control', 'no-store');
    response.status(201).json({
      data: {
        challengeId,
        code,
        tripId,
        consignmentId,
        expiresInSeconds: 300,
        notice:
          'Share this PIN only after receiving this exact delivery. Successful verification by the assigned Driver confirms goods received and completes this delivery; no additional email confirmation is required.',
      },
    });
  }),
);

router.use(deliveryPinRouter);

export default router;
