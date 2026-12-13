import { finalizeDeliveryPin } from '../delivery-pin-receipt.js';
import {
  splitMeasurementSchema,
  splitReceiptVerificationSchema,
  splitReconciliationSchema,
} from './split-delivery-schema.js';
import {
  randomUUID,
  randomInt,
  createHmac,
  timingSafeEqual,
} from 'node:crypto';
import type { PoolClient } from 'pg';
import { storage } from '../storage.js';
import { config } from '../config.js';
import { requireDriver } from './fleet.js';
import { readPoolExecution } from '../pool-stop-execution.js';
import { splitWeightAssessment } from '../split-delivery.js';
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
import { idempotent } from '../idempotency.js';
import { bookingLocationSnapshot } from '../operational-location-snapshot.js';
import {
  splitPlanSchema,
  splitItemSchema,
  splitRemainingCargo,
  splitUnits,
  validateSplitAllocations,
} from '../split-delivery.js';
import {
  invalidateSplitFreight,
  readSplitPlans,
  readSplitExecution,
} from '../split-delivery-store.js';

const router = Router(),
  uuid = z.uuid();
async function buyerContext(
  actor: AuthedRequest['actor'],
  consignmentId: string,
) {
  const found = await pool.query(
    `select c.*,o.buyer_business_id,o.status as order_status,o.version as order_version
    from app.consignments c join app.orders o on o.id=c.order_id where c.id=$1`,
    [consignmentId],
  );
  if (!found.rows[0])
    throw new ApiError(404, 'NOT_FOUND', 'Consignment not found');
  await requireBusiness(actor, found.rows[0].buyer_business_id, 'BUYER');
  return found.rows[0];
}
router.get(
  '/consignments/:consignmentId/split-plan',
  asyncRoute(async (request, response) => {
    const consignmentId = parse(uuid, request.params.consignmentId),
      actor = (request as AuthedRequest).actor;
    const c = await buyerContext(actor, consignmentId);
    const items = await pool.query(
      `select i.id as "orderItemId",i.quantity::text,i.title_snapshot as title,i.unit_code as "unitCode"
    from app.order_items i
    where i.order_id=$1 and i.seller_business_id=$2 order by i.id`,
      [c.order_id, c.seller_business_id],
    );
    const plans = await readSplitPlans(pool, [consignmentId]);
    const binding = (
      await pool.query(
        `select coalesce((select max(version) from app.consignment_split_plans where consignment_id=$1),0) as latest,
    exists(select 1 from app.trip_consignments where consignment_id=$1) or
    exists(select 1 from app.order_payment_records where order_id=$2 and purpose='ADVANCE' and status='SUCCEEDED_DEMO') or
    exists(select 1 from app.direct_bank_instructions bi join app.consignments bc on bc.id=bi.consignment_id where bc.order_id=$2 and bi.status not in('VOIDED','REVERSED')) as locked`,
        [consignmentId, c.order_id],
      )
    ).rows[0];
    response.setHeader('Cache-Control', 'private, no-store');
    response.json({
      data: {
        consignmentId,
        orderId: c.order_id,
        buyerBusinessId: c.buyer_business_id,
        orderVersion: c.order_version,
        consignmentVersion: c.version,
        orderStatus: c.order_status,
        weightKg: c.weight_kg,
        volumeM3: c.volume_m3,
        packageCount: c.package_count,
        items: items.rows,
        plan: plans[0] ?? null,
        latestPlanVersion: binding.latest,
        editable:
          !binding.locked &&
          Boolean(c.packing_version) &&
          c.order_status === 'PLACED' &&
          ['PENDING', 'READY'].includes(c.status),
      },
    });
  }),
);
router.put(
  '/consignments/:consignmentId/split-plan',
  idempotent('APPROVE_SPLIT_DELIVERY_PLAN'),
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor,
      consignmentId = parse(uuid, request.params.consignmentId);
    const input = parse(splitPlanSchema, request.body),
      before = await buyerContext(actor, consignmentId);
    const result = await transaction(async (client) => {
      const order = (
        await client.query('select * from app.orders where id=$1 for update', [
          before.order_id,
        ])
      ).rows[0];
      const c = (
        await client.query(
          'select * from app.consignments where id=$1 for update',
          [consignmentId],
        )
      ).rows[0];
      if (
        !order ||
        !c ||
        order.version !== input.expectedOrderVersion ||
        c.version !== input.expectedConsignmentVersion
      )
        throw new ApiError(
          409,
          'SPLIT_PLAN_STALE',
          'Order or cargo changed; refresh and approve the complete split again',
        );
      if (
        order.status !== 'PLACED' ||
        !['PENDING', 'READY'].includes(c.status) ||
        !c.packing_version
      )
        throw new ApiError(
          409,
          'SPLIT_BEFORE_ADVANCE_REQUIRED',
          'Approve valid packed cargo and all delivery gates before advance payment or trip booking',
        );
      const blocked = await client.query(
        `select 1 where
      exists(select 1 from app.trip_consignments where consignment_id=$1) or
      exists(select 1 from app.order_payment_records where order_id=$2 and purpose='ADVANCE' and status='SUCCEEDED_DEMO') or
      exists(select 1 from app.direct_bank_instructions bi join app.consignments bc on bc.id=bi.consignment_id where bc.order_id=$2 and bi.status not in('VOIDED','REVERSED'))`,
        [consignmentId, order.id],
      );
      if (blocked.rowCount)
        throw new ApiError(
          409,
          'SPLIT_PLAN_LOCKED',
          'A paid, bank-instructed or booked consignment keeps its approved delivery plan',
        );
      const latest = (
        await client.query(
          'select * from app.consignment_split_plans where consignment_id=$1 order by version desc limit 1 for update',
          [consignmentId],
        )
      ).rows[0];
      if ((latest?.version ?? 0) !== input.expectedPlanVersion)
        throw new ApiError(
          409,
          'SPLIT_PLAN_STALE',
          'Split plan changed; reload before approving',
        );
      const items = await client.query(
        'select id,quantity::text from app.order_items where order_id=$1 and seller_business_id=$2 order by id',
        [order.id, c.seller_business_id],
      );
      validateSplitAllocations(input.drops, {
        weightKg: String(c.weight_kg),
        volumeM3: String(c.volume_m3),
        packageCount: c.package_count,
        items: items.rows.map((i) => ({
          orderItemId: i.id,
          quantity: i.quantity,
        })),
      });
      const addresses: Record<string, unknown>[] = [];
      for (const drop of input.drops)
        addresses.push({
          ...c.destination,
          ...((await bookingLocationSnapshot(
            client,
            order.buyer_business_id,
            'DELIVERY_GATE',
            drop.location,
          )) as Record<string, unknown>),
        });
      if (latest?.status === 'ACTIVE')
        await client.query(
          "update app.consignment_split_plans set status='SUPERSEDED' where id=$1",
          [latest.id],
        );
      const plan = (
        await client.query(
          `insert into app.consignment_split_plans
      (consignment_id,order_id,buyer_business_id,version,status,approved_by,source_consignment_version,source_snapshot)
      values($1,$2,$3,$4,'ACTIVE',$5,$6,$7) returning id`,
          [
            consignmentId,
            order.id,
            order.buyer_business_id,
            input.expectedPlanVersion + 1,
            actor.userId,
            c.version,
            JSON.stringify({
              originalDestination:
                latest?.source_snapshot?.originalDestination ?? c.destination,
              weightKg: c.weight_kg,
              volumeM3: c.volume_m3,
              packageCount: c.package_count,
              items: items.rows,
            }),
          ],
        )
      ).rows[0];
      for (const [sequence, drop] of input.drops.entries())
        await client.query(
          `insert into app.consignment_split_drops
      (plan_id,sequence,address,planned_weight_kg,planned_volume_m3,planned_package_count,items) values($1,$2,$3,$4,$5,$6,$7)`,
          [
            plan.id,
            sequence,
            JSON.stringify(addresses[sequence]),
            drop.plannedWeightKg,
            drop.plannedVolumeM3,
            drop.plannedPackageCount,
            JSON.stringify(drop.items),
          ],
        );
      const destination = { ...c.destination, ...addresses.at(-1) };
      await client.query(
        'update app.consignments set destination=$2,routing_revision=routing_revision+1,version=version+1 where id=$1',
        [consignmentId, JSON.stringify(destination)],
      );
      await client.query(
        'update app.orders set version=version+1 where id=$1',
        [order.id],
      );
      await invalidateSplitFreight(client, consignmentId);
      await client.query(
        "insert into app.outbox_events(kind,aggregate_id,payload) values('SPLIT_DELIVERY_PLAN_APPROVED',$1,$2)",
        [
          consignmentId,
          JSON.stringify({
            planId: plan.id,
            version: input.expectedPlanVersion + 1,
          }),
        ],
      );
      return {
        plan: (await readSplitPlans(client, [consignmentId]))[0],
        freightReapprovalRequired: true,
      };
    });
    response.status(201).json({ data: result });
  }),
);

async function driverStop(
  client: PoolClient,
  request: AuthedRequest,
  tripId: string,
  dropId: string,
  version: number,
) {
  const driver = await requireDriver(request.actor);
  const trip = (
    await client.query('select * from app.trips where id=$1 for update', [
      tripId,
    ])
  ).rows[0];
  const assigned = await client.query(
    "select 1 from app.driver_assignments where trip_id=$1 and driver_id=$2 and status='ACKNOWLEDGED'",
    [tripId, driver.id],
  );
  if (!trip || !assigned.rowCount)
    throw new ApiError(
      403,
      'TRIP_ACCESS_DENIED',
      'Current acknowledged Driver required',
    );
  if (trip.status !== 'IN_PROGRESS' || trip.version !== version)
    throw new ApiError(
      409,
      'STALE_ROUTE',
      'Refresh the current in-progress route',
    );
  const execution = await readPoolExecution(client, tripId),
    stop = execution?.nextStop;
  if (!stop || stop.splitDropId !== dropId || !stop.splitDrop)
    throw new ApiError(
      409,
      'STOP_SEQUENCE_REQUIRED',
      'Use the current approved split drop',
    );
  await client.query('select id from app.consignments where id=$1 for update', [
    stop.splitDrop!.consignmentId,
  ]);
  return { driver, trip, stop };
}
router.get(
  '/trips/:tripId/consignments/:consignmentId/split-execution',
  asyncRoute(async (request, response) => {
    const tripId = parse(uuid, request.params.tripId),
      consignmentId = parse(uuid, request.params.consignmentId);
    const allowed = await pool.query(
      `select 1 from app.trip_consignments where trip_id=$1 and consignment_id=$2
    and (app.actor_consignment_buyer(consignment_id) or app.actor_trip_driver(trip_id) or app.actor_trip_owner(trip_id))`,
      [tripId, consignmentId],
    );
    if (!allowed.rowCount)
      throw new ApiError(404, 'NOT_FOUND', 'Split cargo not found');
    response.setHeader('Cache-Control', 'private, no-store');
    response.json({
      data: await readSplitExecution(pool, tripId, consignmentId),
    });
  }),
);
router.post(
  '/driver/trips/:tripId/split-drops/:dropId/measurement',
  idempotent('MEASURE_SPLIT_DROP'),
  asyncRoute(async (request, response) => {
    const tripId = parse(uuid, request.params.tripId),
      dropId = parse(uuid, request.params.dropId),
      input = parse(splitMeasurementSchema, request.body);
    const result = await transaction(async (client) => {
      const { driver, stop } = await driverStop(
        client,
        request as AuthedRequest,
        tripId,
        dropId,
        input.expectedTripVersion,
      );
      const state = await readSplitExecution(
        client,
        tripId,
        stop.splitDrop!.consignmentId,
      );
      if (!state?.loaded)
        throw new ApiError(
          409,
          'LOAD_REQUIRED',
          'Record actual loading before unloading',
        );
      const drop = state.drops.find((d) => d.id === dropId)!;
      if (drop.receipt || drop.prepared)
        throw new ApiError(
          409,
          'DROP_ALREADY_PREPARED',
          'Prepared or signed quantities cannot be changed',
        );
      const previous = drop.measurement;
      if (
        Boolean(previous) !== Boolean(input.correction) ||
        (previous && previous.revision !== input.correction?.expectedRevision)
      )
        throw new ApiError(
          409,
          'MEASUREMENT_STALE',
          'Refresh this drop before recording or correcting quantities',
        );
      const remaining = splitRemainingCargo(
        state.loaded,
        state.drops
          .filter((d) => d.id !== dropId && d.measurement)
          .map((d) => d.measurement!),
      );
      if (
        input.items.length !== state.loaded.items.length ||
        new Set(input.items.map((i) => i.orderItemId)).size !==
          input.items.length ||
        state.loaded.items.some(
          (i: { orderItemId: string }) =>
            !input.items.some((a) => a.orderItemId === i.orderItemId),
        )
      )
        throw new ApiError(
          400,
          'INVALID_ITEM_COUNTS',
          'Provide each actual loaded item once, including zero allocations',
        );
      for (const item of input.items)
        if (
          splitUnits(item.quantity, 4) >
          splitUnits(
            drop.items.find((i) => i.orderItemId === item.orderItemId)
              ?.quantity ?? '0',
            4,
          )
        )
          throw new ApiError(
            409,
            'SPLIT_ALLOCATION_EXCEEDED',
            'Goods cannot be moved to a gate beyond its Buyer-approved allocation',
          );
      splitRemainingCargo(remaining, [input]);
      const evidence = await client.query(
        `select 1 from app.evidence_records e join app.media_assets m on m.id=e.media_asset_id and m.status='READY'
      where e.id=$1 and e.trip_id=$2 and e.driver_id=$3 and e.kind='UNLOADING'
      and not exists(select 1 from app.load_events x where x.evidence_id=e.id and x.id<>coalesce($4::uuid,'00000000-0000-0000-0000-000000000000'::uuid))`,
        [input.evidenceId, tripId, driver.id, previous?.id ?? null],
      );
      if (
        !evidence.rowCount ||
        (previous && previous.evidenceId !== input.evidenceId)
      )
        throw new ApiError(
          400,
          'EVIDENCE_REQUIRED',
          'Use this drop’s separate ready unloading evidence',
        );
      const assessment = splitWeightAssessment(
        drop.plannedWeightKg,
        input.weightKg,
      );
      const itemVariance = input.items.some(
        (i) =>
          splitUnits(i.quantity, 4) !==
          splitUnits(
            drop.items.find((d) => d.orderItemId === i.orderItemId)?.quantity ??
              '0',
            4,
          ),
      );
      const status =
        ['EXACT', 'WITHIN'].includes(assessment.classification) &&
        !itemVariance &&
        input.packageCount === drop.plannedPackageCount
          ? 'RECORDED'
          : 'REVIEW_REQUIRED';
      const measured = previous
        ? (
            await client.query(
              `update app.load_events set actual_weight_kg=$2,actual_package_count=$3,status=$4,variance_note=$5,
      resolution_note=null,resolved_by=null,resolved_at=null,correction_revision=correction_revision+1,correction_reason=$6 where id=$1 returning *`,
              [
                previous.id,
                input.weightKg,
                input.packageCount,
                status,
                input.varianceNote ?? null,
                input.correction!.reason,
              ],
            )
          ).rows[0]
        : (
            await client.query(
              `insert into app.load_events(trip_id,consignment_id,driver_id,kind,planned_weight_kg,actual_weight_kg,
        planned_package_count,actual_package_count,status,evidence_id,variance_note,split_drop_id)
        values($1,$2,$3,'UNLOAD',$4,$5,$6,$7,$8,$9,$10,$11) returning *`,
              [
                tripId,
                state.consignmentId,
                driver.id,
                drop.plannedWeightKg,
                input.weightKg,
                drop.plannedPackageCount,
                input.packageCount,
                status,
                input.evidenceId,
                input.varianceNote ?? null,
                dropId,
              ],
            )
          ).rows[0];
      await client.query(
        `insert into app.load_weight_assessments(load_event_id,policy_id,baseline_kind,baseline_weight_kg,measured_weight_kg,
      delta_weight_kg,delta_percent,classification,measurement_source) values($1,$2,'ORDERED',$3,$4,$5,$6,$7,'DRIVER_REPORTED')
      on conflict(load_event_id) do update set measured_weight_kg=excluded.measured_weight_kg,delta_weight_kg=excluded.delta_weight_kg,
      delta_percent=excluded.delta_percent,classification=excluded.classification`,
        [
          measured.id,
          null,
          drop.plannedWeightKg,
          input.weightKg,
          assessment.deltaKg,
          assessment.deltaPercent,
          assessment.classification,
        ],
      );
      for (const item of input.items)
        await client.query(
          `insert into app.load_event_items(load_event_id,order_item_id,planned_quantity,actual_quantity)
      values($1,$2,$3,$4) on conflict(load_event_id,order_item_id) do update set actual_quantity=excluded.actual_quantity`,
          [
            measured.id,
            item.orderItemId,
            drop.items.find((i) => i.orderItemId === item.orderItemId)
              ?.quantity ?? '0',
            item.quantity,
          ],
        );
      await client.query(
        "insert into app.trip_events(trip_id,actor_user_id,kind,details) values($1,$2,'SPLIT_DROP_MEASURED',$3)",
        [
          tripId,
          (request as AuthedRequest).actor.userId,
          JSON.stringify({
            splitDropId: dropId,
            consignmentId: state.consignmentId,
            loadEventId: measured.id,
            revision: measured.correction_revision,
            status,
          }),
        ],
      );
      return measured;
    });
    response.status(201).json({ data: result });
  }),
);

const splitHash = (id: string, code: string) =>
  createHmac('sha256', config.DRIVER_ACTIVATION_PEPPER)
    .update(`split-handoff:${id}:${code}`)
    .digest('hex');
router.post(
  '/trips/:tripId/split-drops/:dropId/receipt-code',
  asyncRoute(async (request, response) => {
    parse(z.strictObject({}), request.body ?? {});
    const tripId = parse(uuid, request.params.tripId),
      dropId = parse(uuid, request.params.dropId),
      actor = (request as AuthedRequest).actor;
    const found = (
      await pool.query(
        `select p.consignment_id from app.consignment_split_drops d join app.consignment_split_plans p on p.id=d.plan_id
    join app.trip_consignments tc on tc.consignment_id=p.consignment_id and tc.trip_id=$1 where d.id=$2 and p.status='ACTIVE'`,
        [tripId, dropId],
      )
    ).rows[0];
    if (!found) throw new ApiError(404, 'NOT_FOUND', 'Approved drop not found');
    await buyerContext(actor, found.consignment_id);
    const code = randomInt(0, 1_000_000).toString().padStart(6, '0');
    const id = await transaction(async (client) => {
      await client.query('select id from app.trips where id=$1 for update', [
        tripId,
      ]);
      if (
        !(
          await client.query(
            'select app.split_drop_receipt_ready($1,$2) as ok',
            [tripId, dropId],
          )
        ).rows[0]?.ok
      )
        throw new ApiError(
          409,
          'DROP_RECEIPT_NOT_READY',
          'The current drop needs reviewed quantities and its own ready delivery proof',
        );
      const last = (
        await client.query(
          'select * from app.split_drop_handoffs where split_drop_id=$1 order by created_at desc limit 1 for update',
          [dropId],
        )
      ).rows[0];
      if (last?.consumed_at)
        throw new ApiError(
          409,
          'DROP_ALREADY_RECEIVED',
          'This drop already has its signed receipt',
        );
      if (last && new Date(last.created_at).getTime() > Date.now() - 60_000)
        throw new ApiError(
          429,
          'RECEIPT_RATE_LIMIT',
          'Wait one minute before replacing this receipt code',
        );
      await client.query(
        'update app.split_drop_handoffs set revoked_at=now() where split_drop_id=$1 and consumed_at is null and revoked_at is null',
        [dropId],
      );
      const id = randomUUID();
      await client.query(
        `insert into app.split_drop_handoffs(id,split_drop_id,trip_id,consignment_id,issued_by,code_hash,expires_at)
      values($1,$2,$3,$4,$5,$6,now()+interval '5 minutes')`,
        [
          id,
          dropId,
          tripId,
          found.consignment_id,
          actor.userId,
          splitHash(id, code),
        ],
      );
      return id;
    });
    response.setHeader('Cache-Control', 'private, no-store');
    response.status(201).json({
      data: {
        challengeId: id,
        code,
        expiresInSeconds: 300,
        notice:
          'Share this PIN only after receiving the goods allocated to this gate. Successful Driver verification is the final receipt for this drop; the parent delivery completes after every required drop and quantity reconciliation.',
      },
    });
  }),
);
router.post(
  '/driver/trips/:tripId/split-drops/:dropId/verify-receipt',
  idempotent('VERIFY_SPLIT_RECEIPT'),
  asyncRoute(async (request, response) => {
    const tripId = parse(uuid, request.params.tripId),
      dropId = parse(uuid, request.params.dropId),
      actor = (request as AuthedRequest).actor;
    const input = parse(splitReceiptVerificationSchema, request.body);
    const result = await transaction(async (client) => {
      await client.query('select id from app.trips where id=$1 for update', [
        tripId,
      ]);
      const replay = (
        await client.query(
          `select h.*,t.status as trip_status,t.version as trip_version,c.status as cargo_status,
        d.sequence=(select max(last.sequence) from app.consignment_split_drops last where last.plan_id=d.plan_id) as final
        from app.split_drop_handoffs h join app.trips t on t.id=h.trip_id join app.consignments c on c.id=h.consignment_id
        join app.consignment_split_drops d on d.id=h.split_drop_id where h.trip_id=$1 and h.split_drop_id=$2
        and h.consumed_at is not null and h.revoked_at is null order by h.created_at desc,h.id desc limit 1`,
          [tripId, dropId],
        )
      ).rows[0];
      if (replay) {
        const driver = await requireDriver(actor);
        const actual = Buffer.from(splitHash(replay.id, input.otp), 'hex'),
          expected = Buffer.from(replay.code_hash, 'hex');
        if (
          replay.verified_by_driver_id !== driver.id ||
          replay.evidence_id !== input.evidenceId ||
          actual.length !== expected.length ||
          !timingSafeEqual(actual, expected)
        )
          throw new ApiError(
            403,
            'INVALID_DELIVERY_CODE',
            'This receipt does not match the selected Driver and proof',
          );
        return {
          tripId,
          splitDropId: dropId,
          receiptId: replay.id,
          final: replay.final,
          tripStatus: replay.trip_status,
          tripVersion: replay.trip_version,
          consignmentStatus: replay.cargo_status,
          buyerConfirmationRequired: false,
          deliveryComplete: true,
          replayed: true,
          legacyReconciliationRequired:
            replay.final && replay.cargo_status !== 'DELIVERED',
        };
      }

      const { driver, stop } = await driverStop(
        client,
        request as AuthedRequest,
        tripId,
        dropId,
        input.expectedTripVersion,
      );
      const handoff = (
        await client.query(
          `select * from app.split_drop_handoffs where split_drop_id=$1 and trip_id=$2
      and consumed_at is null and revoked_at is null order by created_at desc limit 1 for update`,
          [dropId, tripId],
        )
      ).rows[0];
      if (
        !handoff ||
        handoff.attempts >= 5 ||
        new Date(handoff.expires_at) <= new Date()
      )
        throw new ApiError(
          403,
          'INVALID_DELIVERY_CODE',
          'Invalid or expired receipt code',
        );
      const prepared = (
        await client.query(
          "select details from app.trip_events where trip_id=$1 and kind='POOL_STOP_PREPARED' and details->>'stopId'=$2 order by created_at desc limit 1",
          [tripId, stop.id],
        )
      ).rows[0]?.details;
      if (prepared?.evidenceId !== input.evidenceId)
        throw new ApiError(
          409,
          'DELIVERY_PROOF_MISMATCH',
          'Use this gate’s prepared delivery evidence',
        );
      const actual = Buffer.from(splitHash(handoff.id, input.otp), 'hex'),
        expected = Buffer.from(handoff.code_hash, 'hex');
      if (
        actual.length !== expected.length ||
        !timingSafeEqual(actual, expected)
      ) {
        await client.query(
          'update app.split_drop_handoffs set attempts=attempts+1 where id=$1',
          [handoff.id],
        );
        return null;
      }
      await client.query(
        `update app.split_drop_handoffs set consumed_at=now(),verified_by_driver_id=$2,evidence_id=$3 where id=$1`,
        [handoff.id, driver.id, input.evidenceId],
      );
      const final = stop.dropConsignmentIds.includes(
        stop.splitDrop!.consignmentId,
      );
      if (final)
        await client.query('select app.bridge_final_split_receipt($1)', [
          handoff.id,
        ]);
      await client.query(
        "insert into app.trip_events(trip_id,actor_user_id,kind,details) values($1,$2,'POOL_STOP_COMPLETED',$3)",
        [
          tripId,
          actor.userId,
          JSON.stringify({ ...prepared, receiptId: handoff.id }),
        ],
      );
      if (final)
        await finalizeDeliveryPin(
          client,
          tripId,
          stop.splitDrop!.consignmentId,
          handoff.id,
        );
      else
        await client.query(
          'update app.trips set version=version+1 where id=$1',
          [tripId],
        );
      const persisted = (
        await client.query('select status,version from app.trips where id=$1', [
          tripId,
        ])
      ).rows[0];
      return {
        tripId,
        splitDropId: dropId,
        receiptId: handoff.id,
        final,
        tripStatus: persisted.status,
        tripVersion: persisted.version,
        consignmentStatus: final ? 'DELIVERED' : 'IN_TRANSIT',
        buyerConfirmationRequired: false,
        deliveryComplete: true,
        replayed: false,
        legacyReconciliationRequired: false,
      };
    });
    if (!result)
      throw new ApiError(403, 'INVALID_DELIVERY_CODE', 'Invalid receipt code');
    response.status(201).json({ data: result });
  }),
);
router.post(
  '/trips/:tripId/consignments/:consignmentId/split-reconciliation',
  idempotent('RECONCILE_SPLIT_DELIVERY'),
  asyncRoute(async (request, response) => {
    const tripId = parse(uuid, request.params.tripId),
      consignmentId = parse(uuid, request.params.consignmentId),
      actor = (request as AuthedRequest).actor;
    const input = parse(splitReconciliationSchema, request.body);
    const result = await transaction(async (client) => {
      const trip = (
        await client.query('select * from app.trips where id=$1 for update', [
          tripId,
        ])
      ).rows[0];
      if (!trip || trip.status !== 'IN_PROGRESS')
        throw new ApiError(
          409,
          'INVALID_TRIP_STATE',
          'An in-progress trip is required',
        );
      await requireBusiness(
        actor,
        trip.owner_business_id,
        'FLEET_OPERATOR',
        true,
        client,
      );
      const state = await readSplitExecution(client, tripId, consignmentId);
      if (!state?.remaining || state.fingerprint !== input.expectedFingerprint)
        throw new ApiError(
          409,
          'MEASUREMENT_STALE',
          'Refresh actual quantities before accounting',
        );
      if (
        state.remaining.empty ||
        state.drops.some(
          (d) =>
            !d.measurement ||
            !['RECORDED', 'RESOLVED'].includes(d.measurement.status),
        )
      )
        throw new ApiError(
          409,
          'QUANTITY_REVIEW_REQUIRED',
          'Review every measured drop before explicitly accounting for a shortage',
        );
      const row = (
        await client.query(
          `insert into app.split_delivery_reconciliations(plan_id,trip_id,consignment_id,measurement_fingerprint,loss_weight_kg,loss_package_count,loss_items,reason,accounted_by)
      values($1,$2,$3,$4,$5,$6,$7,$8,$9) returning id`,
          [
            state.id,
            tripId,
            consignmentId,
            state.fingerprint,
            state.remaining.weightKg,
            state.remaining.packageCount,
            JSON.stringify(
              Object.fromEntries(
                state.remaining.items.map((i) => [i.orderItemId, i.quantity]),
              ),
            ),
            input.reason,
            actor.userId,
          ],
        )
      ).rows[0];
      return { id: row.id, accountedShortage: state.remaining };
    });
    response.status(201).json({ data: result });
  }),
);

router.get(
  '/trips/:tripId/split-drops/:dropId/proofs',
  asyncRoute(async (request, response) => {
    const tripId = parse(uuid, request.params.tripId),
      dropId = parse(uuid, request.params.dropId);
    const found = (
      await pool.query(
        `select p.consignment_id,s.id as stop_id from app.consignment_split_drops d
  join app.consignment_split_plans p on p.id=d.plan_id and p.status='ACTIVE'
  join app.route_stops s on s.split_drop_id=d.id and s.trip_id=$1
  where d.id=$2 and (app.actor_consignment_buyer(p.consignment_id) or app.actor_trip_driver($1) or app.actor_trip_owner($1))`,
        [tripId, dropId],
      )
    ).rows[0];
    if (!found) throw new ApiError(404, 'NOT_FOUND', 'Drop proofs not found');
    const assets = await pool.query(
      `select distinct e.kind,m.storage_path from app.evidence_records e join app.media_assets m on m.id=e.media_asset_id and m.status='READY'
  where e.trip_id=$1 and (e.id in(select evidence_id from app.load_events where trip_id=$1 and split_drop_id=$2)
   or exists(select 1 from app.trip_events prepared where prepared.trip_id=$1 and prepared.kind='POOL_STOP_PREPARED'
    and prepared.details->>'stopId'=$3 and prepared.details->>'evidenceId'=e.id::text))`,
      [tripId, dropId, found.stop_id],
    );
    const data = [];
    for (const asset of assets.rows) {
      const signed = await storage().createSignedUrl(asset.storage_path, 60);
      if (signed.error || !signed.data)
        throw new ApiError(
          503,
          'STORAGE_UNAVAILABLE',
          'Proof download unavailable',
        );
      data.push({
        kind: asset.kind,
        url: signed.data.signedUrl,
        expiresInSeconds: 60,
      });
    }
    response.setHeader('Cache-Control', 'private, no-store');
    response.json({ data });
  }),
);

router.delete(
  '/consignments/:consignmentId/split-plan',
  idempotent('RETIRE_SPLIT_DELIVERY_PLAN'),
  asyncRoute(async (request, response) => {
    const consignmentId = parse(uuid, request.params.consignmentId),
      actor = (request as AuthedRequest).actor,
      input = parse(splitPlanSchema.omit({ drops: true }), request.body);
    const before = await buyerContext(actor, consignmentId);
    const data = await transaction(async (client) => {
      const order = (
        await client.query('select * from app.orders where id=$1 for update', [
          before.order_id,
        ])
      ).rows[0];
      const cargo = (
        await client.query(
          'select * from app.consignments where id=$1 for update',
          [consignmentId],
        )
      ).rows[0];
      const plan = (
        await client.query(
          "select * from app.consignment_split_plans where consignment_id=$1 and status='ACTIVE' for update",
          [consignmentId],
        )
      ).rows[0];
      if (
        !order ||
        !cargo ||
        !plan ||
        order.version !== input.expectedOrderVersion ||
        cargo.version !== input.expectedConsignmentVersion ||
        plan.version !== input.expectedPlanVersion
      )
        throw new ApiError(
          409,
          'SPLIT_PLAN_STALE',
          'Refresh before removing this split plan',
        );
      if (
        order.status !== 'PLACED' ||
        !['PENDING', 'READY'].includes(cargo.status) ||
        (
          await client.query(
            `select 1 where exists(select 1 from app.trip_consignments where consignment_id=$1) or exists(select 1 from app.direct_bank_instructions i join app.consignments c on c.id=i.consignment_id where c.order_id=$2 and i.status not in('VOIDED','REVERSED'))`,
            [consignmentId, order.id],
          )
        ).rowCount
      )
        throw new ApiError(
          409,
          'SPLIT_PLAN_LOCKED',
          'A paid, bank-instructed or booked order keeps its approved delivery plan',
        );
      if (!plan.source_snapshot?.originalDestination)
        throw new ApiError(
          409,
          'SPLIT_ORIGINAL_GATE_UNAVAILABLE',
          'The original booked gate cannot be reconstructed; ask support to review the history',
        );
      // The database approval guard rechecks payment, bank instructions and trip linkage.
      await client.query(
        "update app.consignment_split_plans set status='SUPERSEDED' where id=$1",
        [plan.id],
      );
      await client.query(
        'update app.consignments set destination=$2,routing_revision=routing_revision+1,version=version+1 where id=$1',
        [
          consignmentId,
          JSON.stringify(plan.source_snapshot.originalDestination),
        ],
      );
      await client.query(
        'update app.orders set version=version+1 where id=$1',
        [order.id],
      );
      await invalidateSplitFreight(client, consignmentId);
      await client.query(
        "insert into app.outbox_events(kind,aggregate_id,payload) values('SPLIT_DELIVERY_PLAN_REMOVED',$1,$2)",
        [
          consignmentId,
          JSON.stringify({ planId: plan.id, version: plan.version }),
        ],
      );
      return { consignmentId, plan: null, freightReapprovalRequired: true };
    });
    response.json({ data });
  }),
);
export default router;
