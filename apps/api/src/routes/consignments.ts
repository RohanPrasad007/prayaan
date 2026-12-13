import { Router } from 'express';
import type { PoolClient } from 'pg';
import { z } from 'zod';
import QRCode from 'qrcode';
import { pool, transaction } from '../db.js';
import { orderAdvanceMinor, allocateMinor, occupancy } from '../domain.js';
import { idempotent } from '../idempotency.js';
import {
  ApiError,
  type Actor,
  type AuthedRequest,
  asyncRoute,
  parse,
  requireBusiness,
} from '../http.js';
import { bookingLocation } from '../booking-location.js';
import { assertAssignedPickupUnchanged } from '../assigned-pickup.js';
import { assertVehicleFitsCargo } from '../vehicle-fit.js';
import { requireConsignmentHandoffActor } from '../consignment-handoff-access.js';
import { consignmentReadySchema } from './consignment-ready-schema.js';
import { profileReadiness } from '../profile-readiness.js';
import { cargoPriceFingerprint } from '../platform-tariff.js';
import {
  bookingContactInputSchema,
  contactFromActor,
  contactSnapshot,
  contactFromLocation,
  locationWithContact,
} from '../shipment-contacts.js';
import { calculatePackingPlan, packingLineSchema } from '../packing-plan.js';

const router = Router();
const uuid = z.uuid();

router.post(
  '/packing/plan-preview',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const input = parse(
      z.object({
        sellerBusinessId: uuid,
        lines: z.array(packingLineSchema).min(1).max(100),
      }),
      request.body,
    );
    await requireBusiness(actor, input.sellerBusinessId, 'SELLER');
    response.setHeader('Cache-Control', 'private, no-store');
    response.json({ data: calculatePackingPlan(input.lines) });
  }),
);

router.put(
  '/consignments/:consignmentId/contacts/:kind',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const consignmentId = parse(uuid, request.params.consignmentId);
    const kind = parse(z.enum(['PICKUP', 'DELIVERY']), request.params.kind);
    const input = parse(bookingContactInputSchema, request.body);
    const result = await transaction(async (client) => {
      const found = await client.query(
        `select c.id,c.status,c.version,c.seller_business_id,c.origin,c.destination,o.buyer_business_id
       from app.consignments c join app.orders o on o.id=c.order_id
       where c.id=$1 for update of c`,
        [consignmentId],
      );
      const row = found.rows[0];
      if (!row) throw new ApiError(404, 'NOT_FOUND', 'Consignment not found');
      await requireBusiness(
        actor,
        kind === 'PICKUP' ? row.seller_business_id : row.buyer_business_id,
        kind === 'PICKUP' ? 'SELLER' : 'BUYER',
        true,
        client,
      );
      if (
        input.expectedVersion !== undefined &&
        input.expectedVersion !== Number(row.version)
      )
        throw new ApiError(
          409,
          'CONTACT_BOOKING_CHANGED',
          'The shipment changed. Refresh and review before editing its contact.',
        );
      if (['DELIVERED', 'CANCELLED'].includes(row.status)) {
        throw new ApiError(
          409,
          'CONTACT_HISTORY_LOCKED',
          'Completed or cancelled shipment contacts cannot change',
        );
      }
      const location = (
        kind === 'PICKUP' ? row.origin : row.destination
      ) as Record<string, unknown>;
      const previous = contactFromLocation(location);
      const value = contactFromActor(input, actor);
      if (
        previous.contactName === value.contactName &&
        previous.contactPhone === value.contactPhone &&
        previous.contactPhoneVerification === value.phoneVerification &&
        previous.contactSource === 'BOOKING_UPDATE'
      ) {
        return { contact: previous, changed: false };
      }
      const current = contactSnapshot(value, kind, 'BOOKING_UPDATE');
      const column = kind === 'PICKUP' ? 'origin' : 'destination';
      await client.query(
        `update app.consignments set ${column}=$2,version=version+1 where id=$1`,
        [consignmentId, JSON.stringify(locationWithContact(location, current))],
      );
      await client.query(
        `insert into app.consignment_contact_changes (consignment_id,kind,actor_user_id,previous_contact,current_contact)
       values ($1,$2,$3,$4,$5)`,
        [
          consignmentId,
          kind,
          actor.userId,
          JSON.stringify(previous),
          JSON.stringify(current),
        ],
      );
      return { contact: current, changed: true };
    });
    response.setHeader('Cache-Control', 'no-store');
    response.json({ data: { consignmentId, kind, ...result } });
  }),
);

router.get(
  '/consignments/:consignmentId/qr.svg',
  asyncRoute(async (request, response) => {
    const id = parse(uuid, request.params.consignmentId);
    const row = await pool.query(
      'select id,public_ref from app.consignments where id=$1',
      [id],
    );
    if (!row.rows[0])
      throw new ApiError(404, 'NOT_FOUND', 'Consignment not found');
    // The QR identifies a record; it is not an authentication token or proof
    // of handoff. The scanner must call the authenticated API for current state.
    // Current Driver also accepts the previously issued vt/vt prefixes.
    const svg = await QRCode.toString(`prayaan:consignment:${id}`, {
      type: 'svg',
      errorCorrectionLevel: 'M',
    });
    response.setHeader('Content-Type', 'image/svg+xml; charset=utf-8');
    response.setHeader('Cache-Control', 'private, no-store');
    response.send(svg);
  }),
);

router.post(
  '/consignments/:consignmentId/ready',
  (request, response, next) => {
    if (request.body?.mode !== 'PROFILE') return next();
    try {
      parse(z.string().min(8).max(120), request.header('Idempotency-Key'));
    } catch (error) {
      return next(error);
    }
    void (async () => {
      const visible = await pool.query(
        'select seller_business_id from app.consignments where id=$1',
        [parse(z.uuid(), request.params.consignmentId)],
      );
      if (!visible.rows[0])
        throw new ApiError(404, 'NOT_FOUND', 'Consignment not found');
      await transaction((client) =>
        requireConsignmentHandoffActor(
          client,
          (request as AuthedRequest).actor,
          visible.rows[0],
        ),
      );
      idempotent('PROFILE_CARGO_READY')(request, response, next);
    })().catch(next);
  },
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const id = parse(uuid, request.params.consignmentId);
    const input = parse(consignmentReadySchema, request.body);
    const updated = await transaction(async (client) => {
      const visible = await client.query(
        'select seller_business_id from app.consignments where id=$1',
        [id],
      );
      if (!visible.rows[0])
        throw new ApiError(404, 'NOT_FOUND', 'Consignment not found');
      await requireConsignmentHandoffActor(client, actor, visible.rows[0]);
      const context = await client.query(
        'select app.lock_readiness_capacity_context($1) as context',
        [id],
      );
      const assignments = context.rows[0]?.context?.assignments;
      if (!Array.isArray(assignments))
        throw new ApiError(
          409,
          'CAPACITY_UNAVAILABLE',
          'Capacity context could not be confirmed. Refresh before readiness.',
        );
      const existing = await client.query(
        'select * from app.consignments where id=$1 for update',
        [id],
      );
      const cargo = existing.rows[0];
      if (!cargo) throw new ApiError(404, 'NOT_FOUND', 'Consignment not found');
      await requireConsignmentHandoffActor(client, actor, cargo);
      if (
        !['PENDING', 'ASSIGNED'].includes(cargo.status) ||
        cargo.is_cargo_ready
      ) {
        throw new ApiError(
          409,
          'INVALID_CONSIGNMENT_STATE',
          'Consignment is already ready or unavailable',
        );
      }
      if (
        input.expectedConsignmentVersion !== undefined &&
        input.expectedConsignmentVersion !== cargo.version
      )
        throw new ApiError(
          409,
          'STALE_CONSIGNMENT',
          'Shipment changed. Refresh its packing, assignment and requirements before confirming.',
        );
      if (
        input.expectedPackingVersion !== undefined &&
        input.expectedPackingVersion !== cargo.packing_version
      )
        throw new ApiError(
          409,
          'STALE_PACKING',
          'Packing changed. Refresh and review before confirming.',
        );
      if (
        input.mode === 'PROFILE' &&
        cargo.status === 'ASSIGNED' &&
        !assignments.length
      )
        throw new ApiError(
          409,
          'CARGO_FIT_REVIEW_REQUIRED',
          'Fleet must confirm a vehicle and reviewed route before assigned cargo can be released.',
        );
      const declared =
        input.mode === 'PROFILE'
          ? await profileReadiness(client, cargo, input)
          : { ...input, source: 'SELLER_CONFIRMED' };
      // A saved true handling requirement cannot be silently weakened by confirmation.
      if (input.mode === 'PROFILE') {
        declared.requiredBodyType =
          cargo.required_body_type ?? declared.requiredBodyType;
        declared.requiresRefrigeration =
          Boolean(cargo.requires_refrigeration) ||
          declared.requiresRefrigeration;
        declared.isHazmat = Boolean(cargo.is_hazmat) || declared.isHazmat;
        declared.maxPackageLengthM =
          Math.max(
            Number(cargo.max_package_length_m ?? 0),
            declared.maxPackageLengthM ?? 0,
          ) || null;
        const accepted = await client.query(
          `select pricing_snapshot from app.freight_estimates where consignment_id=$1 and source='PLATFORM_TARIFF' and accepted_at is not null and superseded_at is null`,
          [id],
        );
        if (
          accepted.rows.some(
            (row) =>
              row.pricing_snapshot?.cargoFingerprint !==
              cargoPriceFingerprint({
                ...cargo,
                weight_kg: declared.weightKg,
                volume_m3: declared.volumeM3,
              }),
          )
        )
          throw new ApiError(
            409,
            'FREIGHT_REVIEW_REQUIRED',
            'Packing differs from the Buyer-approved freight assumptions. Buyer: recalculate/review freight; Fleet: replan before cargo is released. Accepted amounts were not changed.',
          );
      }
      const suppliedOrigin =
        input.mode === 'PROFILE' ? undefined : input.origin;
      const bookedOrigin = bookingLocation.safeParse(cargo.origin);
      if (cargo.status === 'ASSIGNED') {
        assertAssignedPickupUnchanged(cargo.origin, suppliedOrigin);
      }
      const origin =
        cargo.status === 'ASSIGNED' && bookedOrigin.success
          ? bookedOrigin.data
          : (suppliedOrigin ??
            (bookedOrigin.success ? bookedOrigin.data : null));
      if (!origin)
        throw new ApiError(
          400,
          'ORIGIN_REQUIRED',
          'A valid pickup location is required',
        );
      if (bookedOrigin.success && bookedOrigin.data.city !== origin.city) {
        throw new ApiError(
          409,
          'PICKUP_CORRIDOR_CHANGED',
          'Pickup city cannot change after booking; contact dispatch to replan',
        );
      }
      if (
        cargo.status === 'ASSIGNED' &&
        bookedOrigin.success &&
        suppliedOrigin &&
        suppliedOrigin.city !== bookedOrigin.data.city
      ) {
        throw new ApiError(
          409,
          'PICKUP_CORRIDOR_CHANGED',
          'Assigned pickup city cannot change; contact dispatch to replan',
        );
      }
      const capacity = (
        vehicle: Record<string, any>,
        weight: number,
        volume: number,
        packages: number | null,
        leg?: number,
      ) => {
        const values: [string, number, number, string][] = [
          ['Weight', weight, Number(vehicle.payload_kg), 'kg'],
          ['Volume', volume, Number(vehicle.volume_m3), 'm³'],
        ];
        if (packages !== null)
          values.push([
            'Legacy package equivalents',
            packages,
            Number(vehicle.package_capacity),
            'equivalents',
          ]);
        for (const [name, value, limit, unit] of values)
          if (
            !Number.isFinite(value) ||
            !Number.isFinite(limit) ||
            value > limit
          )
            throw new ApiError(
              409,
              'VEHICLE_INCOMPATIBLE',
              `${name} ${value} ${unit} exceeds available capacity ${limit} ${unit}${leg === undefined ? ' on the assigned vehicle' : ` on route leg ${leg + 1}`}. Correct shipment packing or ask Fleet to reassign/replan.`,
              name === 'Volume'
                ? 'volumeM3'
                : name === 'Weight'
                  ? 'weightKg'
                  : 'packageEquivalent',
            );
      };
      for (const vehicle of assignments) {
        try {
          assertVehicleFitsCargo(vehicle, {
            required_body_type: declared.requiredBodyType ?? null,
            requires_refrigeration: declared.requiresRefrigeration,
            is_hazmat: declared.isHazmat,
            max_package_length_m: declared.maxPackageLengthM ?? null,
          });
        } catch (error) {
          throw new ApiError(
            409,
            error instanceof ApiError ? error.code : 'VEHICLE_INCOMPATIBLE',
            `${error instanceof Error ? error.message : 'Cargo requirements do not match'}. Required longest package: ${declared.maxPackageLengthM ?? 'not declared'} m; vehicle limit: ${vehicle.max_cargo_length_m == null ? 'not declared' : `${vehicle.max_cargo_length_m} m`}. Correct packing/requirements or ask Fleet to reassign/replan.`,
          );
        }
        capacity(
          vehicle,
          declared.weightKg,
          declared.volumeM3,
          declared.packageEquivalent,
        );
        const legs = vehicle.legs as Array<{
          sequence: number;
          reviewed: boolean;
          weight: number;
          volume: number;
          packages: number;
          incomplete: boolean;
        }>;
        if (input.mode === 'PROFILE' && !legs.length)
          throw new ApiError(
            409,
            'CARGO_FIT_REVIEW_REQUIRED',
            'Fleet must save the route and its physical cargo-fit review before assigned profile cargo can be released.',
          );
        for (const leg of legs) {
          if (input.mode === 'PROFILE' && !leg.reviewed)
            throw new ApiError(
              409,
              'CARGO_FIT_REVIEW_REQUIRED',
              `Fleet must review floor space, stacking, package orientation and door clearance on route leg ${Number(leg.sequence) + 1}. Physical package count is not a legacy package equivalent.`,
            );
          if (leg.incomplete)
            throw new ApiError(
              409,
              'CAPACITY_INCOMPLETE',
              `Other cargo on route leg ${Number(leg.sequence) + 1} has unconfirmed capacity. Ask Fleet to refresh/replan.`,
            );
          const sums = leg;
          if (
            declared.packageEquivalent === null &&
            Number(vehicle.package_capacity) < Number(sums.packages)
          )
            throw new ApiError(
              409,
              'VEHICLE_INCOMPATIBLE',
              `Legacy package equivalents already exceed route leg ${leg.sequence + 1} capacity. Ask Fleet to replan.`,
            );
          capacity(
            {
              ...vehicle,
              payload_kg: Number(vehicle.payload_kg) - sums.weight,
              volume_m3: Number(vehicle.volume_m3) - sums.volume,
              package_capacity:
                Number(vehicle.package_capacity) - sums.packages,
            },
            declared.weightKg,
            declared.volumeM3,
            declared.packageEquivalent,
            Number(leg.sequence),
          );
        }
      }
      const result = await client.query(
        `update app.consignments set status=case when status='PENDING' then 'READY' else status end,
     is_cargo_ready=true,cargo_measurement_source=$11,origin=$2,weight_kg=$3,volume_m3=$4,
     package_equivalent=$5,package_count=$6,required_body_type=$7,requires_refrigeration=$8,
     is_hazmat=$9,max_package_length_m=$10,version=version+1,
     packing_confirmed_at=case when $11 in ('SELLER_PROFILE_CONFIRMED','SELLER_SHIPMENT_PACKING_CONFIRMED') then now() else null end,
     packing_confirmed_by=case when $11 in ('SELLER_PROFILE_CONFIRMED','SELLER_SHIPMENT_PACKING_CONFIRMED') then $12 else null end
     where id=$1 and status in ('PENDING','ASSIGNED') and is_cargo_ready=false returning *`,
        [
          id,
          JSON.stringify(input.mode === 'PROFILE' ? cargo.origin : origin),
          declared.weightKg,
          declared.volumeM3,
          declared.packageEquivalent,
          declared.packageCount,
          declared.requiredBodyType ?? null,
          declared.requiresRefrigeration,
          declared.isHazmat,
          declared.maxPackageLengthM ?? null,
          declared.source,
          actor.userId,
        ],
      );
      await client.query(
        `insert into app.outbox_events (kind,aggregate_id,payload)
       select 'CONSIGNMENT_READY_FOR_PICKUP',$1,
         jsonb_build_object('consignmentId',$1::uuid,'orderId',$2::uuid,'tripId',tc.trip_id)
       from app.trip_consignments tc where tc.consignment_id=$1`,
        [id, cargo.order_id],
      );
      return result;
    });
    if (!updated.rows[0])
      throw new ApiError(
        409,
        'INVALID_CONSIGNMENT_STATE',
        'Consignment is unavailable',
      );
    response.json({ data: updated.rows[0] });
  }),
);

// Master plan §7.7 — pre-loading cancellation of one consignment:
// zero cancellation fee, only this consignment cancels, affected future
// legs are re-planned, and the aggregate order total / 20% advance are
// recalculated (§8.5) with a simulated refund or remaining amount due.
export async function cancelConsignmentInTransaction(
  client: PoolClient,
  actor: Actor,
  id: string,
  reason: string,
  orderId: string,
) {
  const orderResult = await client.query(
    'select * from app.orders where id=$1 for update',
    [orderId],
  );
  const order = orderResult.rows[0];
  if (!order || order.status === 'CANCELLED' || order.status === 'DELIVERED') {
    throw new ApiError(409, 'INVALID_ORDER_STATE', 'Order cannot be cancelled');
  }
  const consResult = await client.query(
    'select * from app.consignments where id=$1 for update',
    [id],
  );
  const consignment = consResult.rows[0];
  if (
    !consignment ||
    !['PENDING', 'READY', 'ASSIGNED'].includes(consignment.status)
  ) {
    throw new ApiError(
      409,
      'INVALID_CONSIGNMENT_STATE',
      'Only an unloaded consignment can be cancelled',
    );
  }
  // §7.7.1 / §7.7.8 — loading has not started and the trip has not departed
  const loading = await client.query(
    'select 1 from app.load_events where consignment_id=$1',
    [id],
  );
  if (loading.rowCount)
    throw new ApiError(
      409,
      'LOADING_STARTED',
      'Loading already started; use the incident workflow',
    );
  const tripRows = await client.query(
    `select t.id,t.status from app.trip_consignments tc join app.trips t on t.id=tc.trip_id
       where tc.consignment_id=$1 for update of t`,
    [id],
  );
  if (
    tripRows.rows.some((row) =>
      ['IN_PROGRESS', 'DELIVERY_PENDING_CONFIRMATION', 'DELIVERED'].includes(
        row.status,
      ),
    )
  ) {
    throw new ApiError(
      409,
      'LOADING_STARTED',
      'Trip already in progress; use the incident workflow',
    );
  }

  // §7.7.2 — zero cancellation fee; §7.7.3 — cancel only this consignment
  await client.query(
    "update app.consignments set status='CANCELLED',version=version+1 where id=$1",
    [id],
  );
  await client.query(
    "update app.transport_requests set status='CANCELLED' where consignment_id=$1 and status in ('OPEN','ACCEPTED')",
    [id],
  );

  // §7.7.4 — remove from affected future route legs and re-plan them
  await client.query(
    'delete from app.trip_leg_consignments where consignment_id=$1',
    [id],
  );
  await client.query(
    'delete from app.trip_consignments where consignment_id=$1',
    [id],
  );
  for (const trip of tripRows.rows) {
    const tripRow = (
      await client.query('select * from app.trips where id=$1', [trip.id])
    ).rows[0];
    const vehicle = tripRow.planned_vehicle_id
      ? (
          await client.query('select * from app.vehicles where id=$1', [
            tripRow.planned_vehicle_id,
          ])
        ).rows[0]
      : undefined;
    const legs = await client.query(
      'select id,cost_minor from app.route_legs where trip_id=$1',
      [trip.id],
    );
    for (const leg of legs.rows) {
      const remaining = await client.query(
        `select c.id,c.weight_kg,c.volume_m3,c.package_equivalent from app.trip_leg_consignments tlc
           join app.consignments c on c.id=tlc.consignment_id where tlc.leg_id=$1`,
        [leg.id],
      );
      if (!remaining.rows.length || !vehicle) continue;
      const shares = remaining.rows.map((row) =>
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
      const allocations = allocateMinor(BigInt(leg.cost_minor), shares);
      for (const [index, row] of remaining.rows.entries()) {
        await client.query(
          'update app.trip_leg_consignments set allocated_minor=$3 where leg_id=$1 and consignment_id=$2',
          [leg.id, row.id, allocations[index]!.toString()],
        );
      }
    }
    const left = await client.query(
      'select 1 from app.trip_consignments where trip_id=$1',
      [trip.id],
    );
    if (left.rowCount) {
      await client.query(
        "insert into app.trip_events (trip_id,actor_user_id,kind,details) values ($1,$2,'ROUTE_REPLANNED',$3)",
        [
          trip.id,
          actor.userId,
          JSON.stringify({ removedConsignmentId: id, reason }),
        ],
      );
      continue;
    }
    // The shared trip survives §7.7.3, but an empty trip is meaningless
    const cancelledTrip = await client.query(
      "update app.trips set status='CANCELLED',version=version+1 where id=$1 and status in ('PLANNED','AWAITING_ACK','ACKNOWLEDGED') returning id",
      [trip.id],
    );
    if (cancelledTrip.rowCount) {
      const assignments = await client.query(
        "update app.driver_assignments set status='CANCELLED' where trip_id=$1 and status in ('PENDING_ACK','ACKNOWLEDGED') returning id",
        [trip.id],
      );
      for (const assignment of assignments.rows) {
        await client.query(
          'update app.resource_reservations set active=false where assignment_id=$1',
          [assignment.id],
        );
      }
    }
    await client.query(
      "insert into app.trip_events (trip_id,actor_user_id,kind,details) values ($1,$2,'TRIP_CANCELLED_EMPTY',$3)",
      [
        trip.id,
        actor.userId,
        JSON.stringify({ removedConsignmentId: id, reason }),
      ],
    );
  }

  // §8.5 — recomputed goods: this seller's lines leave the subtotal and lot stock returns
  const restored = await client.query(
    `update app.product_lots pl set available_qty = pl.available_qty + i.stock_reserved_qty, updated_at=now(), version=version+1
       from app.order_items i where i.lot_id=pl.id and i.order_id=$1 and i.seller_business_id=$2
         and i.stock_reserved_qty>0
       returning pl.id,pl.available_qty,i.stock_reserved_qty as quantity`,
    [order.id, consignment.seller_business_id],
  );
  for (const row of restored.rows) {
    await client.query(
      `insert into app.stock_ledger (lot_id,event_kind,delta_qty,balance_qty,actor_user_id,order_id,consignment_id)
         values ($1,'CONSIGNMENT_CANCELLED',$2,$3,$4,$5,$6)`,
      [row.id, row.quantity, row.available_qty, actor.userId, order.id, id],
    );
  }
  const goodsResult = await client.query(
    `select coalesce(sum(i.line_total_minor),0)::text as goods from app.order_items i
       join app.consignments c on c.order_id=i.order_id and c.seller_business_id=i.seller_business_id
       where i.order_id=$1 and c.status<>'CANCELLED'`,
    [order.id],
  );
  const goods = BigInt(goodsResult.rows[0].goods);
  const freightResult = await client.query(
    `select coalesce(sum(f.amount_minor),0)::text as freight from app.freight_estimates f
       join app.consignments c on c.id=f.consignment_id
       where c.order_id=$1 and c.status <> 'CANCELLED' and f.accepted_at is not null and f.superseded_at is null`,
    [order.id],
  );
  const freight = BigInt(freightResult.rows[0].freight);
  const active = await client.query(
    "select 1 from app.consignments where order_id=$1 and status <> 'CANCELLED'",
    [order.id],
  );
  const charges = active.rowCount ? BigInt(order.charges_minor) : 0n;
  const total = goods + freight + charges;
  const advance = orderAdvanceMinor(
    goods,
    freight,
    charges,
    order.advance_schedule,
  );
  const updated = await client.query(
    `update app.orders set goods_subtotal_minor=$2,freight_total_minor=$3,total_minor=$4,advance_due_minor=$5,status=$6,
       charges_minor=$7,version=version+1
       where id=$1 returning *`,
    [
      order.id,
      goods.toString(),
      freight.toString(),
      total.toString(),
      advance.toString(),
      active.rowCount ? order.status : 'CANCELLED',
      charges.toString(),
    ],
  );

  // §8.5 — compare simulated advance already paid with the revised requirement
  const paidResult = await client.query(
    "select coalesce(sum(amount_minor),0)::text as paid from app.order_payment_records where order_id=$1 and purpose='ADVANCE' and status='SUCCEEDED_DEMO'",
    [order.id],
  );
  const paid = BigInt(paidResult.rows[0].paid);
  const adjustments: Array<Record<string, unknown>> = [];
  const record = async (
    type: 'REVISED_ADVANCE_DUE' | 'SIMULATED_REFUND' | 'ADDITIONAL_AMOUNT_DUE',
    amount: bigint,
  ): Promise<void> => {
    const row = await client.query(
      `insert into app.order_payment_adjustments (order_id,adjustment_type,amount_minor,reason,related_consignment_id)
         values ($1,$2,$3,$4,$5) returning *`,
      [order.id, type, amount.toString(), reason, id],
    );
    adjustments.push(row.rows[0]);
  };
  await record('REVISED_ADVANCE_DUE', advance);
  const difference = paid - advance;
  if (paid > 0n && difference > 0n)
    await record('SIMULATED_REFUND', difference);
  if (paid > 0n && difference < 0n)
    await record('ADDITIONAL_AMOUNT_DUE', -difference);

  await client.query(
    "insert into app.outbox_events (kind,aggregate_id,payload) values ('CONSIGNMENT_CANCELLED',$1,$2)",
    [order.id, JSON.stringify({ consignmentId: id, reason })],
  );
  return {
    consignment: (
      await client.query('select * from app.consignments where id=$1', [id])
    ).rows[0],
    order: updated.rows[0],
    paidAdvanceMinor: paid.toString(),
    adjustments,
    refundRecorded: adjustments.some(
      (entry) => entry.adjustment_type === 'SIMULATED_REFUND',
    ),
  };
}

router.post(
  '/consignments/:consignmentId/cancel',
  idempotent('CANCEL_CONSIGNMENT'),
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const id = parse(uuid, request.params.consignmentId);
    const input = parse(
      z.object({ reason: z.string().trim().min(3).max(500).optional() }),
      request.body ?? {},
    );
    const lookup = await pool.query(
      'select c.order_id,o.buyer_business_id from app.consignments c join app.orders o on o.id=c.order_id where c.id=$1',
      [id],
    );
    if (!lookup.rows[0])
      throw new ApiError(404, 'NOT_FOUND', 'Consignment not found');
    await requireBusiness(actor, lookup.rows[0].buyer_business_id, 'BUYER');
    const outcome = await transaction((client) =>
      cancelConsignmentInTransaction(
        client,
        actor,
        id,
        input.reason ?? 'Pre-loading cancellation',
        lookup.rows[0].order_id,
      ),
    );
    response.json({
      data: outcome,
      ...(outcome.refundRecorded
        ? { notice: 'DEMO — NO REAL MONEY MOVED' }
        : {}),
    });
  }),
);

export default router;
