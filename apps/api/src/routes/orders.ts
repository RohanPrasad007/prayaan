import {
  readOrderFreight,
  orderFreightProjection,
} from '../order-freight-view.js';
import {
  orderPaymentSummary,
  successfulDemoPayment,
} from '../order-payment-view.js';
import { readOrderJourney } from '../order-journey.js';
import { initializeLotPacking } from '../lot-packing.js';
import { Router } from 'express';
import { z } from 'zod';
import { pool, transaction } from '../db.js';
import { advanceMinor, orderAdvanceMinor, lineTotalMinor } from '../domain.js';
import { idempotent } from '../idempotency.js';
import {
  ApiError,
  type AuthedRequest,
  asyncRoute,
  parse,
  requireBusiness,
} from '../http.js';
import { cancelConsignmentInTransaction } from './consignments.js';
import { bookingDetails } from '../booking-location.js';
import {
  bookingContact,
  consignmentWithContactView,
  contactInputSchema,
  locationWithContact,
} from '../shipment-contacts.js';
import { bookingLocationSnapshot } from '../operational-location-snapshot.js';
import {
  prepareBookingFreight,
  attachBookingFreight,
  finalizeBookingFreight,
} from '../booking-freight.js';

const router = Router();
const uuid = z.uuid();
const createOrder = z.object({
  buyerBusinessId: uuid,
  items: z
    .array(
      z.object({
        lotId: uuid,
        quantity: z.number().positive().multipleOf(0.0001),
      }),
    )
    .min(1)
    .max(100),
  destination: z.record(z.string(), z.unknown()).default({}),
  deliveryContact: contactInputSchema.optional(),
});

// A reload can outlive order creation but precede its payment/response. Resolve
// the durable agreement link before showing another checkout, scoped to Buyer.
router.get(
  '/orders/negotiated-checkout',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const input = parse(
      z.object({ buyerBusinessId: uuid, agreementId: uuid }),
      request.query,
    );
    await requireBusiness(actor, input.buyerBusinessId, 'BUYER');
    const result = await pool.query(
      'select id,public_ref,status from app.orders where buyer_business_id=$1 and (offer_id=$2 or rfq_id=$2)',
      [input.buyerBusinessId, input.agreementId],
    );
    const row = result.rows[0];
    response.setHeader('Cache-Control', 'private, no-store');
    response.json({
      data: row
        ? { orderId: row.id, orderRef: row.public_ref, status: row.status }
        : null,
    });
  }),
);

router.post(
  '/orders',
  idempotent('CREATE_ORDER'),
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const input = parse(createOrder, request.body);
    await requireBusiness(actor, input.buyerBusinessId, 'BUYER');
    const plannedFreight = await prepareBookingFreight(
      input.buyerBusinessId,
      input.items,
      input.destination,
    );
    const order = await transaction(async (client) => {
      const ids = input.items.map((item) => item.lotId);
      if (new Set(ids).size !== ids.length)
        throw new ApiError(
          400,
          'DUPLICATE_LOT',
          'A lot may appear once per order',
        );
      // Read the proposed price before creating order items. A buyer cannot
      // lock another seller's lot under RLS yet; the inserted order item grants
      // that buyer scoped access for the subsequent lock and stock mutation.
      const lots = await client.query(
        'select * from app.product_lots where id=any($1::uuid[]) order by id',
        [ids],
      );
      if (lots.rowCount !== ids.length)
        throw new ApiError(
          404,
          'LOT_NOT_FOUND',
          'One or more lots were not found',
        );
      const byId = new Map(lots.rows.map((row) => [row.id as string, row]));
      const lines = input.items.map((item) => {
        const lot = byId.get(item.lotId);
        if (
          !lot ||
          lot.status !== 'PUBLISHED' ||
          (lot.supply_mode !== 'ON_DEMAND' &&
            Number(lot.available_qty) < item.quantity) ||
          item.quantity < Number(lot.minimum_order_qty)
        ) {
          throw new ApiError(
            409,
            'LOT_UNAVAILABLE',
            'Lot is unavailable or quantity invalid',
          );
        }
        if (lot.seller_business_id === input.buyerBusinessId) {
          throw new ApiError(
            400,
            'SELF_TRADE',
            'A business cannot buy its own listing',
          );
        }
        return {
          item,
          lot,
          amount: lineTotalMinor(BigInt(lot.asking_price_minor), item.quantity),
        };
      });
      const subtotal = lines.reduce((sum, line) => sum + line.amount, 0n);
      const orderResult = await client.query(
        `insert into app.orders (public_ref,buyer_business_id,goods_subtotal_minor,total_minor,advance_due_minor)
       values ($1,$2,$3,$3,$4) returning *`,
        [
          `ORD-${crypto.randomUUID().slice(0, 12).toUpperCase()}`,
          input.buyerBusinessId,
          subtotal.toString(),
          advanceMinor(subtotal).toString(),
        ],
      );
      const created = orderResult.rows[0];
      // Lock lots in a stable order to avoid deadlocks between multi-lot orders.
      for (const line of [...lines].sort((a, b) =>
        String(a.lot.id).localeCompare(String(b.lot.id)),
      )) {
        await client.query(
          `insert into app.order_items (order_id,seller_business_id,lot_id,title_snapshot,unit_code,units_per_pack_snapshot,quantity,unit_price_minor,line_total_minor,stock_reserved_qty,supply_mode_snapshot)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)`,
          [
            created.id,
            line.lot.seller_business_id,
            line.lot.id,
            line.lot.title,
            line.lot.unit_code,
            line.lot.units_per_pack,
            line.item.quantity,
            line.lot.asking_price_minor,
            line.amount.toString(),
            line.lot.supply_mode === 'ON_DEMAND' ? 0 : line.item.quantity,
            line.lot.supply_mode,
          ],
        );
        // order_items already holds the lot FK's KEY SHARE lock. Upgrading two
        // concurrent Buyers to FOR UPDATE would deadlock those FK locks. Only
        // stock/metadata change here, so NO KEY UPDATE serializes reservations
        // while remaining compatible with the other order's FK check.
        const current = await client.query(
          'select * from app.product_lots where id=$1 for no key update',
          [line.lot.id],
        );
        const locked = current.rows[0];
        if (
          !locked ||
          locked.status !== 'PUBLISHED' ||
          locked.seller_business_id !== line.lot.seller_business_id ||
          locked.unit_code !== line.lot.unit_code ||
          locked.units_per_pack !== line.lot.units_per_pack ||
          locked.asking_price_minor !== line.lot.asking_price_minor ||
          locked.supply_mode !== line.lot.supply_mode ||
          (locked.supply_mode !== 'ON_DEMAND' &&
            Number(locked.available_qty) < line.item.quantity) ||
          line.item.quantity < Number(locked.minimum_order_qty)
        ) {
          throw new ApiError(
            409,
            'LOT_CHANGED',
            'Listing price, stock or terms changed; review the order and retry',
          );
        }
        if (locked.supply_mode === 'ON_DEMAND') continue;
        const balance = await client.query(
          "update app.product_lots set available_qty=available_qty-$2,updated_at=now(),version=version+1 where id=$1 and status='PUBLISHED' and available_qty >= $2 returning available_qty",
          [line.lot.id, line.item.quantity],
        );
        if (!balance.rows[0])
          throw new ApiError(
            409,
            'LOT_CHANGED',
            'Listing stock changed; review the order and retry',
          );
        await client.query(
          `insert into app.stock_ledger (lot_id,event_kind,delta_qty,balance_qty,actor_user_id,order_id)
         values ($1,'ORDER_RESERVED',-($2::numeric),$3,$4,$5)`,
          [
            line.lot.id,
            line.item.quantity,
            balance.rows[0].available_qty,
            actor.userId,
            created.id,
          ],
        );
      }
      const destination = await bookingLocationSnapshot(
        client,
        input.buyerBusinessId,
        'DELIVERY_GATE',
        input.destination,
      );
      for (const sellerId of new Set(
        lines.map((line) => line.lot.seller_business_id as string),
      )) {
        const booking = bookingDetails(
          lines
            .filter((line) => line.lot.seller_business_id === sellerId)
            .map(
              (line) =>
                line.lot as {
                  origin_location: unknown;
                  lead_time_days?: number | null;
                },
            ),
          destination,
        );
        const pickupContact = await bookingContact(
          client,
          created.id,
          sellerId,
          'PICKUP',
          actor,
        );
        const deliveryContact = await bookingContact(
          client,
          created.id,
          input.buyerBusinessId,
          'DELIVERY',
          actor,
          input.deliveryContact,
        );
        const bookedCargoId = crypto.randomUUID();
        await client.query(
          `insert into app.consignments (public_ref,order_id,seller_business_id,origin,destination,target_pickup_at,scheduled_delivery_at,id,pickup_timing_source)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9)`,
          [
            `CON-${crypto.randomUUID().slice(0, 12).toUpperCase()}`,
            created.id,
            sellerId,
            JSON.stringify(locationWithContact(booking.origin, pickupContact)),
            JSON.stringify(
              locationWithContact(booking.destination, deliveryContact),
            ),
            booking.targetPickupAt,
            booking.scheduledDeliveryAt,
            bookedCargoId,
            booking.pickupTimingSource,
          ],
        );
        await initializeLotPacking(client, bookedCargoId);
        await attachBookingFreight(client, bookedCargoId, plannedFreight);
      }
      await client.query(
        `delete from app.cart_items ci using app.carts c
       where ci.cart_id=c.id and c.auth_user_id=$1 and c.buyer_business_id=$2
         and ci.lot_id=any($3::uuid[])`,
        [actor.userId, input.buyerBusinessId, ids],
      );
      await client.query(
        "insert into app.outbox_events (kind,aggregate_id,payload) values ('ORDER_PLACED',$1,$2)",
        [
          created.id,
          JSON.stringify({ buyerBusinessId: input.buyerBusinessId }),
        ],
      );
      return finalizeBookingFreight(client, created.id);
    });
    response.status(201).json({ data: order });
  }),
);

router.get(
  '/orders',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const buyerBusinessId =
      request.query.buyerBusinessId === undefined
        ? null
        : parse(uuid, request.query.buyerBusinessId);
    if (buyerBusinessId) await requireBusiness(actor, buyerBusinessId);
    const businessId =
      request.query.businessId === undefined
        ? null
        : parse(uuid, request.query.businessId);
    if (businessId) await requireBusiness(actor, businessId);
    const [buyerOrders, sellerOrders] = await Promise.all([
      pool.query(
        `select o.* from app.orders o
       where ($2::uuid is null or o.buyer_business_id=$2) and ($3::uuid is null or o.buyer_business_id=$3)
         and exists (select 1 from app.business_memberships m
           where m.business_id=o.buyer_business_id and m.auth_user_id=$1 and m.status='ACTIVE')
       order by o.placed_at desc limit 100`,
        [actor.userId, buyerBusinessId, businessId],
      ),
      pool.query(
        `select distinct o.id,o.public_ref,o.status,o.placed_at,o.offer_id from app.orders o
       join app.order_items i on i.order_id=o.id join app.business_memberships m
       on m.business_id=i.seller_business_id and m.auth_user_id=$1 and m.status='ACTIVE'
       where ($2::uuid is null or i.seller_business_id=$2)
       order by o.placed_at desc limit 100`,
        [actor.userId, businessId],
      ),
    ]);
    response.json({
      data: {
        buyerOrders: buyerOrders.rows.map((row) => ({
          ...row,
          financialScope: 'BUYER_ORDER',
        })),
        sellerOrders: sellerOrders.rows,
      },
    });
  }),
);

router.get(
  '/orders/:orderId',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const identifier = parse(
      z.string().trim().min(1).max(80),
      request.params.orderId,
    );
    const businessId =
      request.query.businessId === undefined
        ? null
        : parse(uuid, request.query.businessId);
    if (businessId) await requireBusiness(actor, businessId);
    const isUuid = uuid.safeParse(identifier).success;
    const order = await pool.query(
      `select o.*,(select b.name from app.businesses b where b.id=o.buyer_business_id) as buyer_business_name
       from app.orders o where ${isUuid ? 'o.id=$1' : 'o.public_ref=$1'}`,
      [identifier],
    );
    if (!order.rows[0]) throw new ApiError(404, 'NOT_FOUND', 'Order not found');
    response.setHeader('Cache-Control', 'no-store');
    const id = order.rows[0].id as string;
    const isBuyer = await pool.query(
      "select 1 from app.business_memberships where business_id=$1 and auth_user_id=$2 and status='ACTIVE'",
      [order.rows[0].buyer_business_id, actor.userId],
    );
    const consignmentSelect = (includeBuyerFreight: boolean) => `select c.*,
      ${
        includeBuyerFreight
          ? `exists(select 1 from app.trip_consignments tc where tc.consignment_id=c.id
        and app.consignment_delivery_receipt_ready(tc.trip_id,c.id))`
          : 'false'
      } as delivery_receipt_ready,
      ${includeBuyerFreight ? '(select max(h.consumed_at) from app.delivery_handoff_codes h where h.consignment_id=c.id)' : 'null::timestamptz'} as delivery_receipt_verified_at,
      ${
        includeBuyerFreight
          ? `(select jsonb_build_object(
        'consignmentId',c.id,'challengeId',h.id,'tripId',h.trip_id,
        'issuedAt',h.created_at,'expiresAt',h.expires_at,
        'reissueAt',h.created_at+interval '1 minute','serverNow',now(),
        'codeState',case when h.consumed_at is not null then 'VERIFIED'
          when h.revoked_at is not null then 'REVOKED'
          when h.expires_at<=now() then 'EXPIRED'
          when h.attempts>=5 then 'EXHAUSTED' else 'ACTIVE' end)
        from app.delivery_handoff_codes h where h.consignment_id=c.id
        order by h.created_at desc,h.id desc limit 1)`
          : 'null::jsonb'
      } as delivery_code_state,
      (select b.name from app.businesses b where b.id=c.seller_business_id) as seller_business_name,
      coalesce((select sum(i.line_total_minor) from app.order_items i
        where i.order_id=c.order_id and i.seller_business_id=c.seller_business_id),0)::text as goods_subtotal_minor,
      null::text as freight_total_minor
    from app.consignments c`;
    const withFinancials = (
      consignments: Record<string, unknown>[],
      items: Record<string, unknown>[],
      buyer = true,
      components: ReturnType<typeof orderFreightProjection>['components'] = [],
    ) =>
      consignments.map((rawConsignment) => {
        const consignment = consignmentWithContactView(
          rawConsignment as {
            origin: unknown;
            destination: unknown;
            [key: string]: unknown;
          },
        );
        const goods = BigInt(String(consignment.goods_subtotal_minor));
        const component = components.find(
          (r) => r.consignmentId === consignment.id,
        );
        const freightView = !buyer
          ? { state: 'WITHHELD', amountMinor: null, estimateId: null }
          : consignment.status === 'CANCELLED'
            ? { state: 'NOT_REQUIRED', amountMinor: null, estimateId: null }
            : component
              ? {
                  state: component.state,
                  amountMinor: component.amountMinor,
                  estimateId: component.estimateId,
                }
              : { state: 'UNKNOWN', amountMinor: null, estimateId: null };
        const accepted =
          freightView.state === 'ACCEPTED' && freightView.amountMinor !== null;
        const freight = accepted ? BigInt(freightView.amountMinor!) : null;
        return {
          ...consignment,
          freightView,
          freight_total_minor: freight?.toString() ?? null,
          total_minor: !buyer
            ? goods.toString()
            : freight !== null
              ? (goods + freight).toString()
              : null,
          advance_due_minor:
            buyer && freight !== null
              ? orderAdvanceMinor(
                  goods,
                  freight,
                  0n,
                  order.rows[0].advance_schedule,
                ).toString()
              : null,
          // Timing is Buyer-only and never contains the PIN or its hash.
          delivery_code_state: buyer
            ? (consignment.delivery_code_state ?? null)
            : null,
          items: items.filter(
            (item) =>
              item.seller_business_id === consignment.seller_business_id,
          ),
        };
      });
    const paymentHistory = () =>
      pool.query(
        `select id,purpose,method,status,amount_minor,transaction_reference,demo,created_at from app.order_payment_records
     where order_id=$1 order by created_at desc,id desc`,
        [id],
      );
    const journeyFor = (ids: string[]) => readOrderJourney(pool, ids);

    if (
      isBuyer.rowCount &&
      (!businessId || businessId === order.rows[0].buyer_business_id)
    ) {
      const [items, consignments, payments, freightRows] = await Promise.all([
        pool.query(
          'select i.*,app.lot_packing_view(i.lot_id) as packing_profiles from app.order_items i where i.order_id=$1',
          [id],
        ),
        pool.query(
          `${consignmentSelect(true)} where c.order_id=$1 order by c.id`,
          [id],
        ),
        paymentHistory(),
        readOrderFreight(pool, order.rows[0]),
      ]);
      const journey = await journeyFor(
        consignments.rows.map((row) => row.id as string),
      );
      const freightProjection = orderFreightProjection(
        order.rows[0],
        freightRows.rows,
      );
      response.json({
        data: {
          ...order.rows[0],
          freightView: freightProjection.freightView,
          landedTotalMinor: freightProjection.landedTotalMinor,
          freight_total_minor:
            freightProjection.freightView.state === 'ACCEPTED'
              ? freightProjection.freightView.amountMinor
              : null,
          financialScope: 'BUYER_ORDER',
          paymentSummary: orderPaymentSummary(order.rows[0], payments.rows),
          items: items.rows,
          consignments: withFinancials(
            consignments.rows,
            items.rows,
            true,
            freightProjection.components,
          ),
          journey,
          paymentRecords: payments.rows,
          advancePaymentRecord:
            payments.rows.find(
              (row) => row.purpose === 'ADVANCE' && successfulDemoPayment(row),
            ) ?? null,
          balancePaymentRecord:
            payments.rows.find(
              (row) => row.purpose === 'BALANCE' && successfulDemoPayment(row),
            ) ?? null,
        },
      });
      return;
    }
    const [items, consignments] = await Promise.all([
      pool.query(
        `select i.*,app.lot_packing_view(i.lot_id) as packing_profiles from app.order_items i join app.business_memberships m on m.business_id=i.seller_business_id
       and m.auth_user_id=$2 and m.status='ACTIVE' where i.order_id=$1 and ($3::uuid is null or i.seller_business_id=$3)`,
        [id, actor.userId, businessId],
      ),
      pool.query(
        `${consignmentSelect(false)} join app.business_memberships m on m.business_id=c.seller_business_id
       and m.auth_user_id=$2 and m.status='ACTIVE' where c.order_id=$1 and ($3::uuid is null or c.seller_business_id=$3)`,
        [id, actor.userId, businessId],
      ),
    ]);
    if (!items.rowCount)
      throw new ApiError(404, 'NOT_FOUND', 'Order not found');
    const sellerGoods = items.rows.reduce(
      (sum, item) => sum + BigInt(item.line_total_minor),
      0n,
    );
    const journey = await journeyFor(
      consignments.rows.map((row) => row.id as string),
    );
    response.json({
      data: {
        id: order.rows[0].id,
        offer_id: order.rows[0].offer_id,
        buyer_business_id: order.rows[0].buyer_business_id,
        buyer_business_name: order.rows[0].buyer_business_name,
        public_ref: order.rows[0].public_ref,
        publicRef: order.rows[0].public_ref,
        status: order.rows[0].status,
        advance_schedule: order.rows[0].advance_schedule,
        version: order.rows[0].version,
        placed_at: order.rows[0].placed_at,
        placedAt: order.rows[0].placed_at,
        goods_subtotal_minor: sellerGoods.toString(),
        freight_total_minor: null,
        freightView: { state: 'WITHHELD', amountMinor: null },
        landedTotalMinor: null,
        total_minor: sellerGoods.toString(),
        advance_due_minor: null,
        financialScope: 'SELLER_GOODS',
        paymentSummary: null,
        items: items.rows,
        consignments: withFinancials(consignments.rows, items.rows, false),
        journey,
        paymentRecords: [],
        advancePaymentRecord: null,
        balancePaymentRecord: null,
      },
    });
  }),
);

router.get(
  '/orders/:orderId/tracking',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const orderId = parse(uuid, request.params.orderId);
    const order = await pool.query(
      'select buyer_business_id,status from app.orders where id=$1',
      [orderId],
    );
    if (!order.rows[0]) throw new ApiError(404, 'NOT_FOUND', 'Order not found');
    await requireBusiness(actor, order.rows[0].buyer_business_id, 'BUYER');
    const result = await pool.query(
      'select id,status from app.consignments where order_id=$1 order by id',
      [orderId],
    );
    const journey = await readOrderJourney(
      pool,
      result.rows.map((c) => c.id),
      false,
    );
    const tripIds = journey.flatMap((j) => (j.trip ? [j.trip.id] : []));
    const locations = tripIds.length
      ? await pool.query(
          'select id,app.order_tracking_sample($1,id) as location from app.trips where id=any($2::uuid[])',
          [orderId, tripIds],
        )
      : { rows: [] };
    response.setHeader('Cache-Control', 'no-store');
    response.json({
      data: {
        orderId,
        orderStatus: order.rows[0].status,
        consignments: result.rows.map((row) => {
          const link = journey.find((j) => j.consignmentId === row.id);
          return {
            consignmentId: row.id,
            status: row.status,
            tripId: link?.trip?.id ?? null,
            tripStatus: link?.trip?.status ?? null,
            tripResolution: link?.tripResolution ?? { state: 'MISSING' },
            location: link?.trip
              ? (locations.rows.find((l) => l.id === link.trip!.id)?.location ??
                null)
              : null,
          };
        }),
        pollAfterSeconds: 30,
        locationPrecision: 'APPROXIMATE',
        locationAvailableOnlyDuringTrip: true,
      },
    });
  }),
);

router.post(
  '/orders/:orderId/cancel',
  idempotent('CANCEL_ORDER'),
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const orderId = parse(uuid, request.params.orderId);
    const input = parse(
      z.object({ reason: z.string().trim().min(3).max(500).optional() }),
      request.body ?? {},
    );
    const found = await pool.query(
      'select buyer_business_id from app.orders where id=$1',
      [orderId],
    );
    if (!found.rows[0]) throw new ApiError(404, 'NOT_FOUND', 'Order not found');
    await requireBusiness(actor, found.rows[0].buyer_business_id, 'BUYER');
    const reason = input.reason ?? 'Order cancellation before loading';
    const outcome = await transaction(async (client) => {
      const locked = await client.query(
        'select status from app.orders where id=$1 for update',
        [orderId],
      );
      if (
        !locked.rows[0] ||
        ['CANCELLED', 'DELIVERED'].includes(locked.rows[0].status)
      ) {
        throw new ApiError(
          409,
          'INVALID_ORDER_STATE',
          'Order cannot be cancelled',
        );
      }
      const consignments = await client.query(
        "select id from app.consignments where order_id=$1 and status<>'CANCELLED' order by id",
        [orderId],
      );
      if (!consignments.rowCount)
        throw new ApiError(
          409,
          'NO_ACTIVE_CONSIGNMENTS',
          'Order has no active consignments',
        );
      for (const row of consignments.rows) {
        await cancelConsignmentInTransaction(
          client,
          actor,
          row.id,
          reason,
          orderId,
        );
      }
      const order = await client.query('select * from app.orders where id=$1', [
        orderId,
      ]);
      await client.query(
        "insert into app.outbox_events (kind,aggregate_id,payload) values ('ORDER_CANCELLED',$1,$2)",
        [orderId, JSON.stringify({ reason })],
      );
      return {
        order: order.rows[0],
        cancelledConsignmentIds: consignments.rows.map((row) => row.id),
      };
    });
    response.json({
      data: outcome,
      notice: 'Any payment refund is simulated; no real money moved',
    });
  }),
);

export default router;
