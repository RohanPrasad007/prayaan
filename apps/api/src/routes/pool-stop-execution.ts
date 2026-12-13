import { Router } from 'express';
import { z } from 'zod';
import { pool, transaction } from '../db.js';
import { ApiError, type AuthedRequest, asyncRoute, parse } from '../http.js';
import { requireDriver } from './fleet.js';
import { readPoolExecution } from '../pool-stop-execution.js';
import { prepareSplitDrop } from '../split-stop-execution.js';
import { idempotent } from '../idempotency.js';
import { requireDriverPickupFreight } from '../pickup-freight-guard.js';
import { completePoolStopSchema } from './active-pooling-schema.js';
const router = Router(),
  uuid = z.uuid();
router.get(
  '/driver/trips/:tripId/pool-execution',
  asyncRoute(async (request, response) => {
    const driver = await requireDriver((request as AuthedRequest).actor, false),
      tripId = parse(uuid, request.params.tripId);
    const assignment = await pool.query(
      "select t.version,t.status from app.driver_assignments a join app.trips t on t.id=a.trip_id where t.id=$1 and a.driver_id=$2 and a.status in('ACKNOWLEDGED','COMPLETED')",
      [tripId, driver.id],
    );
    if (!assignment.rowCount)
      throw new ApiError(404, 'NOT_FOUND', 'Assigned trip not found');
    const execution = await readPoolExecution(pool, tripId, driver.id);
    response.setHeader('Cache-Control', 'private, no-store');
    response.json({
      data: execution
        ? {
            ...execution,
            tripVersion: assignment.rows[0].version,
            tripStatus: assignment.rows[0].status,
          }
        : null,
    });
  }),
);
router.post(
  '/driver/trips/:tripId/pool-stops/:stopId/complete',
  idempotent('COMPLETE_POOL_STOP'),
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor,
      driver = await requireDriver(actor),
      tripId = parse(uuid, request.params.tripId),
      stopId = parse(uuid, request.params.stopId);
    const input = parse(completePoolStopSchema, request.body);
    const result = await transaction(async (client) => {
      const trip = await client.query(
        'select * from app.trips where id=$1 for update',
        [tripId],
      );
      const assignment = await client.query(
        "select 1 from app.driver_assignments where trip_id=$1 and driver_id=$2 and status='ACKNOWLEDGED'",
        [tripId, driver.id],
      );
      if (!assignment.rowCount)
        throw new ApiError(
          403,
          'TRIP_ACCESS_DENIED',
          'Current acknowledged driver required',
        );
      if (trip.rows[0]?.status !== 'IN_PROGRESS')
        throw new ApiError(
          409,
          'INVALID_TRIP_STATE',
          'Trip must still be in progress',
        );
      if (trip.rows[0].version !== input.expectedTripVersion)
        throw new ApiError(
          409,
          'STALE_ROUTE',
          'Route changed; refresh before completing a stop',
        );
      const execution = await readPoolExecution(client, tripId),
        stop = execution?.nextStop;
      if (!stop || stop.id !== stopId)
        throw new ApiError(
          409,
          'STOP_SEQUENCE_REQUIRED',
          'Complete the next route stop in order',
        );
      if (stop.splitDropId)
        return prepareSplitDrop(
          client,
          actor.userId,
          driver.id,
          tripId,
          stop,
          input,
        );
      const ids =
        stop.kind === 'PICKUP'
          ? stop.pickupConsignmentIds
          : stop.dropConsignmentIds;
      if (ids.length !== 1)
        throw new ApiError(
          409,
          'STOP_CARGO_CONFLICT',
          'This execution action requires one whole consignment at the current stop',
        );
      const consignmentId = ids[0]!;
      const cargo = await client.query(
        'select * from app.consignments where id=$1 for update',
        [consignmentId],
      );
      const c = cargo.rows[0];
      const kind = stop.kind === 'PICKUP' ? 'LOAD' : 'UNLOAD';
      const load = await client.query(
        'select * from app.load_events where trip_id=$1 and consignment_id=$2 and kind=$3',
        [tripId, consignmentId, kind],
      );
      if (!load.rowCount || load.rows[0].status === 'REVIEW_REQUIRED')
        throw new ApiError(
          409,
          'QUANTITY_REVIEW_REQUIRED',
          'Record and resolve this stop’s measured quantities first',
        );
      if (stop.kind === 'PICKUP') {
        await requireDriverPickupFreight(client, tripId, consignmentId);
        const code = await client.query(
          'select 1 from app.pickup_handoff_codes where trip_id=$1 and consignment_id=$2 and consumed_at is not null and revoked_at is null and verified_by_driver_id=$3',
          [tripId, consignmentId, driver.id],
        );
        if (!code.rowCount || !c.is_cargo_ready || c.status !== 'ASSIGNED')
          throw new ApiError(
            409,
            'PICKUP_CODE_REQUIRED',
            'Ready cargo and this seller’s verified pickup code are required',
          );
        await client.query(
          "update app.consignments set status='IN_TRANSIT',version=version+1 where id=$1",
          [consignmentId],
        );
        await client.query(
          "update app.orders set status='IN_TRANSIT',version=version+1 where id=$1 and status='CONFIRMED'",
          [c.order_id],
        );
        await client.query(
          "insert into app.outbox_events(kind,aggregate_id,payload) values('CONSIGNMENT_IN_TRANSIT',$1,$2)",
          [consignmentId, JSON.stringify({ tripId })],
        );
      } else {
        if (c.status !== 'IN_TRANSIT')
          throw new ApiError(
            409,
            'INVALID_DELIVERY_STATE',
            'Only this in-transit load can be delivered',
          );
        if (!input.evidenceId)
          throw new ApiError(
            400,
            'EVIDENCE_REQUIRED',
            'A separate delivery photo is required',
          );
        const evidence = await client.query(
          "select 1 from app.evidence_records where id=$1 and trip_id=$2 and driver_id=$3 and kind='DELIVERY'",
          [input.evidenceId, tripId, driver.id],
        );
        if (!evidence.rowCount)
          throw new ApiError(
            400,
            'EVIDENCE_REQUIRED',
            'Matching delivery evidence required',
          );
        const reused = await client.query(
          "select 1 from app.trip_events where trip_id=$1 and kind in('POOL_STOP_COMPLETED','POOL_STOP_PREPARED') and details->>'evidenceId'=$2",
          [tripId, input.evidenceId],
        );
        if (reused.rowCount)
          throw new ApiError(
            409,
            'EVIDENCE_ALREADY_USED',
            'Use a separate delivery photo for this buyer',
          );
        const exceptions = await client.query(
          "select 1 from app.trip_exceptions where trip_id=$1 and status='OPEN'",
          [tripId],
        );
        if (exceptions.rowCount)
          throw new ApiError(
            409,
            'OPEN_EXCEPTION',
            'Resolve open trip exceptions first',
          );
        const approval = await client.query(
          "select 1 from app.trip_change_approvals p join app.driver_assignments a on a.id=p.assignment_id where p.trip_id=$1 and p.status in ('PENDING','REJECTED') and a.status='ACKNOWLEDGED' limit 1",
          [tripId],
        );
        if (approval.rowCount)
          throw new ApiError(
            409,
            'TRIP_CHANGE_APPROVAL_REQUIRED',
            'Resolve existing trip change approvals first',
          );
        await client.query(
          "update app.consignments set status='DELIVERY_PENDING_CONFIRMATION',version=version+1 where id=$1",
          [consignmentId],
        );
        // Other orders and their cargo stay in transit. Buyer sign-off remains separate.
        await client.query(
          "insert into app.outbox_events(kind,aggregate_id,payload) values('CONSIGNMENT_DELIVERY_SUBMITTED',$1,$2)",
          [
            consignmentId,
            JSON.stringify({
              tripId,
              orderId: c.order_id,
              evidenceId: input.evidenceId,
            }),
          ],
        );
      }
      await client.query(
        'insert into app.trip_events(trip_id,actor_user_id,kind,details) values($1,$2,$4,$3)',
        [
          tripId,
          actor.userId,
          JSON.stringify({
            stopId,
            consignmentId,
            kind: stop.kind,
            evidenceId: input.evidenceId ?? load.rows[0].evidence_id,
          }),
          stop.kind === 'DROP' ? 'POOL_STOP_PREPARED' : 'POOL_STOP_COMPLETED',
        ],
      );
      const remaining = await client.query(
        "select 1 from app.trip_consignments tc join app.consignments c on c.id=tc.consignment_id where tc.trip_id=$1 and c.status not in('DELIVERED','DELIVERY_PENDING_CONFIRMATION')",
        [tripId],
      );
      const status = remaining.rowCount
        ? 'IN_PROGRESS'
        : 'DELIVERY_PENDING_CONFIRMATION';
      if (!remaining.rowCount) {
        await client.query(
          "insert into app.trip_events(trip_id,actor_user_id,kind,details) values($1,$2,'DELIVERY_SUBMITTED',$3)",
          [tripId, actor.userId, JSON.stringify({ stopId })],
        );
      }
      await client.query(
        'update app.trips set status=$2,version=version+1 where id=$1',
        [tripId, status],
      );
      return {
        tripId,
        stopId,
        consignmentId,
        tripStatus: status,
        tripVersion: input.expectedTripVersion + 1,
        buyerSignoffRequired: stop.kind === 'DROP',
      };
    });
    response.status(201).json({ data: result });
  }),
);
export default router;
