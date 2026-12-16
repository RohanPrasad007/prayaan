import { initializeLotPacking } from '../lot-packing.js';
import {
  prepareBookingFreight,
  attachBookingFreight,
  finalizeBookingFreight,
} from '../booking-freight.js';
import { Router } from 'express';
import { bookingDetails } from '../booking-location.js';
import {
  bookingContact,
  contactInputSchema,
  locationWithContact,
} from '../shipment-contacts.js';
import { bookingLocationSnapshot } from '../operational-location-snapshot.js';
import type { PoolClient } from 'pg';
import { z } from 'zod';
import { advanceMinor, lineTotalMinor } from '../domain.js';
import { pool, transaction } from '../db.js';
import {
  ApiError,
  type AuthedRequest,
  asyncRoute,
  parse,
  requireBusiness,
} from '../http.js';
import { idempotent } from '../idempotency.js';
import { createRfqSchema, submitRfqBidSchema } from './rfq-schema.js';

const router = Router();
const uuid = z.uuid();

function requireFuture(value: string, label: string): void {
  const date = Date.parse(value);
  if (
    !Number.isFinite(date) ||
    date <= Date.now() + 60_000 ||
    date > Date.now() + 90 * 24 * 60 * 60_000
  ) {
    throw new ApiError(
      400,
      'INVALID_DEADLINE',
      `${label} must be between one minute and 90 days from now`,
    );
  }
}

async function lockRfq(client: PoolClient, rfqId: string): Promise<void> {
  await client.query('select pg_advisory_xact_lock(hashtextextended($1,0))', [
    `rfq:${rfqId}`,
  ]);
}

router.post(
  '/rfqs',
  idempotent('CREATE_RFQ'),
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const input = parse(createRfqSchema, request.body);
    requireFuture(input.responseDueAt, 'Response deadline');
    await requireBusiness(actor, input.buyerBusinessId, 'BUYER');
    const created = await transaction(async (client) => {
      const destination = input.destination
        ? await bookingLocationSnapshot(
            client,
            input.buyerBusinessId,
            'DELIVERY_GATE',
            input.destination,
          )
        : undefined;
      const targeted = input.items.filter((item) => item.lotId);
      if (
        new Set(targeted.map((item) => item.lotId)).size !== targeted.length
      ) {
        throw new ApiError(
          400,
          'DUPLICATE_LOT',
          'A listing may appear once per RFQ',
        );
      }
      if (targeted.length) {
        const listed = await client.query(
          'select id,unit_code,status from app.product_lots where id=any($1::uuid[])',
          [targeted.map((item) => item.lotId)],
        );
        const byId = new Map(listed.rows.map((row) => [row.id as string, row]));
        if (
          targeted.some(
            (item) =>
              byId.get(item.lotId!)?.status !== 'PUBLISHED' ||
              byId.get(item.lotId!)?.unit_code !== item.unitCode,
          )
        ) {
          throw new ApiError(
            400,
            'INVALID_RFQ_LOT',
            'Targeted listing must be published with the requested unit',
          );
        }
      }
      const result = await client.query(
        `insert into app.rfqs (public_ref,buyer_business_id,created_by_auth_user_id,response_due_at)
       values ($1,$2,$3,$4) returning *`,
        [
          `RFQ-${crypto.randomUUID().slice(0, 12).toUpperCase()}`,
          input.buyerBusinessId,
          actor.userId,
          input.responseDueAt,
        ],
      );
      const rfq = result.rows[0];
      for (const item of input.items) {
        await client.query(
          `insert into app.rfq_items (rfq_id,title,commodity_id,lot_id,quantity,unit_code,specifications)
         values ($1,$2,$3,$4,$5,$6,$7)`,
          [
            rfq.id,
            item.title,
            item.commodityId ?? null,
            item.lotId ?? null,
            item.quantity,
            item.unitCode,
            JSON.stringify({
              ...item.specifications,
              deliveryGate: destination,
            }),
          ],
        );
      }
      return rfq;
    });
    response.status(201).json({ data: created });
  }),
);

router.get(
  '/rfqs/open',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const businessId = parse(uuid, request.query.businessId);
    await requireBusiness(actor, businessId, 'SELLER');
    const result = await pool.query(
      `select r.id,r.public_ref,r.buyer_business_id,r.status,r.response_due_at,r.published_at,r.created_at
       from app.rfqs r where r.status='OPEN' and r.response_due_at>now()
         and r.buyer_business_id<>$1
       order by r.published_at desc,r.id desc limit 100`,
      [businessId],
    );
    response.json({ data: result.rows });
  }),
);

router.get(
  '/rfqs/mine',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const businessId = parse(uuid, request.query.businessId);
    await requireBusiness(actor, businessId, 'BUYER');
    const result = await pool.query(
      `select * from app.rfqs where buyer_business_id=$1 order by created_at desc,id desc limit 100`,
      [businessId],
    );
    response.json({ data: result.rows });
  }),
);

router.get(
  '/rfqs/:rfqId',
  asyncRoute(async (request, response) => {
    const rfqId = parse(uuid, request.params.rfqId);
    const [rfq, items] = await Promise.all([
      pool.query('select * from app.rfqs where id=$1', [rfqId]),
      pool.query(
        'select * from app.rfq_items where rfq_id=$1 order by created_at,id',
        [rfqId],
      ),
    ]);
    if (!rfq.rows[0]) throw new ApiError(404, 'NOT_FOUND', 'RFQ not found');
    response.json({ data: { ...rfq.rows[0], items: items.rows } });
  }),
);

router.post(
  '/rfqs/:rfqId/publish',
  idempotent('PUBLISH_RFQ'),
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const rfqId = parse(uuid, request.params.rfqId);
    const published = await transaction(async (client) => {
      await lockRfq(client, rfqId);
      const result = await client.query(
        'select * from app.rfqs where id=$1 for update',
        [rfqId],
      );
      const rfq = result.rows[0];
      if (!rfq) throw new ApiError(404, 'NOT_FOUND', 'RFQ not found');
      await requireBusiness(
        actor,
        rfq.buyer_business_id,
        'BUYER',
        false,
        client,
      );
      if (rfq.status !== 'DRAFT' || new Date(rfq.response_due_at) <= new Date())
        throw new ApiError(
          409,
          'RFQ_NOT_PUBLISHABLE',
          'RFQ cannot be published',
        );
      const updated = await client.query(
        `update app.rfqs set status='OPEN',published_at=now(),updated_at=now(),version=version+1
       where id=$1 returning *`,
        [rfqId],
      );
      return updated.rows[0];
    });
    response.json({ data: published });
  }),
);

router.post(
  '/rfqs/:rfqId/bids',
  idempotent('SUBMIT_RFQ_BID'),
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const rfqId = parse(uuid, request.params.rfqId);
    const input = parse(submitRfqBidSchema, request.body);
    requireFuture(input.validUntil, 'Bid validity');
    await requireBusiness(actor, input.sellerBusinessId, 'SELLER');
    const bid = await transaction(async (client) => {
      await lockRfq(client, rfqId);
      const rfqResult = await client.query(
        'select * from app.rfqs where id=$1',
        [rfqId],
      );
      const rfq = rfqResult.rows[0];
      if (!rfq) throw new ApiError(404, 'NOT_FOUND', 'RFQ not found');
      if (rfq.status !== 'OPEN' || new Date(rfq.response_due_at) <= new Date())
        throw new ApiError(409, 'RFQ_CLOSED', 'RFQ is not accepting bids');
      if (rfq.buyer_business_id === input.sellerBusinessId)
        throw new ApiError(400, 'SELF_BID', 'Buyer cannot bid on its own RFQ');
      const items = await client.query(
        'select id,quantity,lot_id from app.rfq_items where rfq_id=$1 order by id',
        [rfqId],
      );
      const expected = new Map(
        items.rows.map((item) => [item.id as string, item]),
      );
      if (
        input.items.length !== expected.size ||
        new Set(input.items.map((item) => item.rfqItemId)).size !==
          expected.size
      ) {
        throw new ApiError(
          400,
          'INCOMPLETE_BID',
          'Bid must quote every RFQ item exactly once',
        );
      }
      let total = 0n;
      const lines = input.items.map((item) => {
        const requested = expected.get(item.rfqItemId);
        if (!requested || item.quantity > Number(requested.quantity))
          throw new ApiError(
            400,
            'INVALID_BID_ITEM',
            'Bid item or quantity is invalid',
          );
        const amount = lineTotalMinor(
          BigInt(item.unitPriceMinor),
          item.quantity,
        );
        total += amount;
        return { ...item, amount };
      });
      const lotIds = items.rows.flatMap((item) =>
        item.lot_id ? [item.lot_id as string] : [],
      );
      if (lotIds.length) {
        const listed = await client.query(
          'select id,seller_business_id,status from app.product_lots where id=any($1::uuid[])',
          [lotIds],
        );
        if (
          listed.rows.length !== lotIds.length ||
          listed.rows.some(
            (lot) =>
              lot.seller_business_id !== input.sellerBusinessId ||
              lot.status !== 'PUBLISHED',
          )
        ) {
          throw new ApiError(
            400,
            'BID_LOT_MISMATCH',
            'Seller must own every targeted listing in this RFQ',
          );
        }
      }
      if (total > 9_223_372_036_854_775_807n)
        throw new ApiError(400, 'INVALID_AMOUNT', 'Bid total is too large');
      const origin = input.origin
        ? await bookingLocationSnapshot(
            client,
            input.sellerBusinessId,
            'PICKUP_GATE',
            input.origin,
          )
        : null;
      const result = await client.query(
        `insert into app.rfq_bids (rfq_id,seller_business_id,submitted_by_auth_user_id,valid_until,total_minor,origin_location)
       values ($1,$2,$3,$4,$5,$6) returning *`,
        [
          rfqId,
          input.sellerBusinessId,
          actor.userId,
          input.validUntil,
          total.toString(),
          origin ? JSON.stringify(origin) : null,
        ],
      );
      const created = result.rows[0];
      for (const line of lines) {
        await client.query(
          `insert into app.rfq_bid_items (rfq_id,bid_id,rfq_item_id,quantity,unit_price_minor,line_total_minor)
         values ($1,$2,$3,$4,$5,$6)`,
          [
            rfqId,
            created.id,
            line.rfqItemId,
            line.quantity,
            line.unitPriceMinor,
            line.amount.toString(),
          ],
        );
      }
      return created;
    });
    response.status(201).json({ data: bid });
  }),
);

router.get(
  '/rfqs/:rfqId/bids',
  asyncRoute(async (request, response) => {
    const rfqId = parse(uuid, request.params.rfqId);
    const rfq = await pool.query('select id from app.rfqs where id=$1', [
      rfqId,
    ]);
    if (!rfq.rows[0]) throw new ApiError(404, 'NOT_FOUND', 'RFQ not found');
    const bids = await pool.query(
      `select bid.*,seller.name as seller_business_name
       from app.rfq_bids bid left join app.businesses seller on seller.id=bid.seller_business_id
       where bid.rfq_id=$1 order by bid.created_at,bid.id`,
      [rfqId],
    );
    const items = bids.rows.length
      ? await pool.query(
          'select * from app.rfq_bid_items where bid_id=any($1::uuid[]) order by created_at,id',
          [bids.rows.map((bid) => bid.id)],
        )
      : { rows: [] };
    response.json({
      data: bids.rows.map((bid) => ({
        ...bid,
        items: items.rows.filter((item) => item.bid_id === bid.id),
      })),
    });
  }),
);

router.post(
  '/rfqs/:rfqId/bids/:bidId/withdraw',
  idempotent('WITHDRAW_RFQ_BID'),
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const rfqId = parse(uuid, request.params.rfqId);
    const bidId = parse(uuid, request.params.bidId);
    const withdrawn = await transaction(async (client) => {
      await lockRfq(client, rfqId);
      const rfqResult = await client.query(
        'select * from app.rfqs where id=$1',
        [rfqId],
      );
      const rfq = rfqResult.rows[0];
      if (!rfq) throw new ApiError(404, 'NOT_FOUND', 'RFQ not found');
      const result = await client.query(
        'select * from app.rfq_bids where id=$1 and rfq_id=$2 for update',
        [bidId, rfqId],
      );
      const bid = result.rows[0];
      if (!bid) throw new ApiError(404, 'NOT_FOUND', 'Bid not found');
      await requireBusiness(
        actor,
        bid.seller_business_id,
        'SELLER',
        false,
        client,
      );
      if (bid.status !== 'SUBMITTED' || rfq.status === 'AWARDED')
        throw new ApiError(409, 'BID_LOCKED', 'Bid cannot be withdrawn');
      const updated = await client.query(
        "update app.rfq_bids set status='WITHDRAWN',updated_at=now(),version=version+1 where id=$1 returning *",
        [bidId],
      );
      return updated.rows[0];
    });
    response.json({ data: withdrawn });
  }),
);

router.post(
  '/rfqs/:rfqId/award',
  idempotent('AWARD_RFQ'),
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const rfqId = parse(uuid, request.params.rfqId);
    const input = parse(z.object({ bidId: uuid }), request.body);
    const awarded = await transaction(async (client) => {
      await lockRfq(client, rfqId);
      const rfqResult = await client.query(
        'select * from app.rfqs where id=$1 for update',
        [rfqId],
      );
      const rfq = rfqResult.rows[0];
      if (!rfq) throw new ApiError(404, 'NOT_FOUND', 'RFQ not found');
      await requireBusiness(
        actor,
        rfq.buyer_business_id,
        'BUYER',
        false,
        client,
      );
      if (rfq.status !== 'OPEN' && rfq.status !== 'CLOSED')
        throw new ApiError(409, 'RFQ_NOT_AWARDABLE', 'RFQ cannot be awarded');
      const bidResult = await client.query(
        'select * from app.rfq_bids where id=$1 and rfq_id=$2 for update',
        [input.bidId, rfqId],
      );
      const bid = bidResult.rows[0];
      if (
        !bid ||
        bid.status !== 'SUBMITTED' ||
        new Date(bid.valid_until) <= new Date()
      )
        throw new ApiError(
          409,
          'BID_NOT_AWARDABLE',
          'Bid is unavailable or expired',
        );
      await client.query(
        "update app.rfq_bids set status='REJECTED',updated_at=now(),version=version+1 where rfq_id=$1 and id<>$2 and status='SUBMITTED'",
        [rfqId, input.bidId],
      );
      await client.query(
        "update app.rfq_bids set status='ACCEPTED',updated_at=now(),version=version+1 where id=$1",
        [input.bidId],
      );
      const updated = await client.query(
        "update app.rfqs set status='AWARDED',awarded_bid_id=$2,updated_at=now(),version=version+1 where id=$1 returning *",
        [rfqId, input.bidId],
      );
      return updated.rows[0];
    });
    response.json({ data: awarded });
  }),
);

router.post(
  '/rfqs/:rfqId/close',
  idempotent('CLOSE_RFQ'),
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const rfqId = parse(uuid, request.params.rfqId);
    const closed = await transaction(async (client) => {
      await lockRfq(client, rfqId);
      const result = await client.query(
        'select * from app.rfqs where id=$1 for update',
        [rfqId],
      );
      const rfq = result.rows[0];
      if (!rfq) throw new ApiError(404, 'NOT_FOUND', 'RFQ not found');
      await requireBusiness(
        actor,
        rfq.buyer_business_id,
        'BUYER',
        false,
        client,
      );
      if (rfq.status !== 'OPEN')
        throw new ApiError(409, 'RFQ_NOT_OPEN', 'RFQ is not open');
      const updated = await client.query(
        "update app.rfqs set status='CLOSED',updated_at=now(),version=version+1 where id=$1 returning *",
        [rfqId],
      );
      return updated.rows[0];
    });
    response.json({ data: closed });
  }),
);

router.post(
  '/rfqs/:rfqId/cancel',
  idempotent('CANCEL_RFQ'),
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const rfqId = parse(uuid, request.params.rfqId);
    const cancelled = await transaction(async (client) => {
      await lockRfq(client, rfqId);
      const result = await client.query(
        'select * from app.rfqs where id=$1 for update',
        [rfqId],
      );
      const rfq = result.rows[0];
      if (!rfq) throw new ApiError(404, 'NOT_FOUND', 'RFQ not found');
      await requireBusiness(
        actor,
        rfq.buyer_business_id,
        'BUYER',
        false,
        client,
      );
      if (rfq.status === 'AWARDED' || rfq.status === 'CANCELLED')
        throw new ApiError(
          409,
          'RFQ_NOT_CANCELLABLE',
          'RFQ cannot be cancelled',
        );
      await client.query(
        "update app.rfq_bids set status='REJECTED',updated_at=now(),version=version+1 where rfq_id=$1 and status='SUBMITTED'",
        [rfqId],
      );
      const updated = await client.query(
        "update app.rfqs set status='CANCELLED',updated_at=now(),version=version+1 where id=$1 returning *",
        [rfqId],
      );
      return updated.rows[0];
    });
    response.json({ data: cancelled });
  }),
);

// An award fixes the negotiated unit prices. Conversion reserves the targeted
// listings atomically; a generic RFQ without listing links needs a separate
// fulfilment decision and cannot silently become an order.
router.post(
  '/rfqs/:rfqId/convert-to-order',
  idempotent('CONVERT_RFQ_TO_ORDER'),
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const rfqId = parse(uuid, request.params.rfqId);
    const input = parse(
      z.object({
        destination: z.record(z.string(), z.unknown()).default({}),
        deliveryContact: contactInputSchema.optional(),
      }),
      request.body ?? {},
    );
    let conversionReused = false;
    const preflight = await transaction(async (client) => {
      const result = await client.query('select * from app.rfqs where id=$1', [
        rfqId,
      ]);
      const rfq = result.rows[0];
      if (!rfq) throw new ApiError(404, 'NOT_FOUND', 'RFQ not found');
      await requireBusiness(
        actor,
        rfq.buyer_business_id,
        'BUYER',
        false,
        client,
      );
      if (
        (
          await client.query('select id from app.orders where rfq_id=$1', [
            rfqId,
          ])
        ).rowCount
      )
        return null;
      if (rfq.status !== 'AWARDED' || !rfq.awarded_bid_id)
        throw new ApiError(
          409,
          'RFQ_NOT_AWARDED',
          'RFQ must be awarded before conversion',
        );
      const items = await client.query(
        `select ri.lot_id,bi.quantity from app.rfq_bid_items bi
         join app.rfq_items ri on ri.id=bi.rfq_item_id and ri.rfq_id=bi.rfq_id
         where bi.bid_id=$1 order by ri.lot_id`,
        [rfq.awarded_bid_id],
      );
      if (!items.rows.length || items.rows.some((r) => !r.lot_id))
        throw new ApiError(
          409,
          'RFQ_NOT_ORDERABLE',
          'Every awarded item must target a listing',
        );
      return {
        buyerBusinessId: rfq.buyer_business_id as string,
        awardedBidId: rfq.awarded_bid_id as string,
        items: items.rows.map((r) => ({
          lotId: r.lot_id as string,
          quantity: Number(r.quantity),
        })),
      };
    });
    const plannedFreight = preflight
      ? await prepareBookingFreight(
          preflight.buyerBusinessId,
          preflight.items,
          input.destination,
          preflight.awardedBidId,
        )
      : null;
    const order = await transaction(async (client) => {
      await lockRfq(client, rfqId);
      const rfqResult = await client.query(
        'select * from app.rfqs where id=$1 for update',
        [rfqId],
      );
      const rfq = rfqResult.rows[0];
      if (!rfq) throw new ApiError(404, 'NOT_FOUND', 'RFQ not found');
      await requireBusiness(
        actor,
        rfq.buyer_business_id,
        'BUYER',
        false,
        client,
      );
      const existing = await client.query(
        'select * from app.orders where rfq_id=$1',
        [rfqId],
      );
      if (existing.rowCount) {
        conversionReused = true;
        return existing.rows[0];
      }
      if (rfq.status !== 'AWARDED' || !rfq.awarded_bid_id)
        throw new ApiError(
          409,
          'RFQ_NOT_AWARDED',
          'RFQ must be awarded before conversion',
        );
      const bidResult = await client.query(
        "select * from app.rfq_bids where id=$1 and rfq_id=$2 and status='ACCEPTED'",
        [rfq.awarded_bid_id, rfqId],
      );
      const bid = bidResult.rows[0];
      if (!bid)
        throw new ApiError(409, 'BID_NOT_ACCEPTED', 'Accepted bid not found');
      const bidItems = await client.query(
        `select bi.id as bid_item_id,bi.quantity,bi.unit_price_minor,bi.line_total_minor,
              ri.lot_id,ri.unit_code from app.rfq_bid_items bi
       join app.rfq_items ri on ri.id=bi.rfq_item_id and ri.rfq_id=bi.rfq_id
       where bi.bid_id=$1 order by bi.id`,
        [bid.id],
      );
      const count = await client.query(
        'select count(*)::int as n from app.rfq_items where rfq_id=$1',
        [rfqId],
      );
      if (
        !bidItems.rows.length ||
        bidItems.rows.length !== count.rows[0].n ||
        bidItems.rows.some((row) => !row.lot_id)
      ) {
        throw new ApiError(
          409,
          'RFQ_NOT_ORDERABLE',
          'Every awarded item must target a listing',
        );
      }
      const lotIds = bidItems.rows.map((row) => row.lot_id as string);
      if (new Set(lotIds).size !== lotIds.length)
        throw new ApiError(
          409,
          'DUPLICATE_LOT',
          'A listing may appear once per order',
        );
      const lots = await client.query(
        'select * from app.product_lots where id=any($1::uuid[]) order by id',
        [lotIds],
      );
      if (lots.rows.length !== lotIds.length)
        throw new ApiError(404, 'LOT_NOT_FOUND', 'One or more lots not found');
      const lotById = new Map(lots.rows.map((row) => [row.id as string, row]));
      const orderLines: Array<{
        lot: Record<string, unknown>;
        bidItemId: string;
        quantity: number;
        unitPriceMinor: bigint;
        amount: bigint;
        unitCode: string;
      }> = [];
      let subtotal = 0n;
      for (const bidItem of bidItems.rows) {
        const lot = lotById.get(bidItem.lot_id as string);
        const qty = Number(bidItem.quantity);
        if (
          !lot ||
          lot.status !== 'PUBLISHED' ||
          lot.seller_business_id !== bid.seller_business_id ||
          lot.unit_code !== bidItem.unit_code ||
          qty < Number(lot.minimum_order_qty) ||
          (lot.supply_mode !== 'ON_DEMAND' && qty > Number(lot.available_qty))
        )
          throw new ApiError(
            409,
            'LOT_CHANGED',
            'Awarded listing is unavailable or its terms changed',
          );
        const price = BigInt(bidItem.unit_price_minor);
        const amount = lineTotalMinor(price, qty);
        if (amount !== BigInt(bidItem.line_total_minor))
          throw new ApiError(
            409,
            'BID_TOTAL_MISMATCH',
            'Accepted bid total is inconsistent',
          );
        subtotal += amount;
        orderLines.push({
          lot,
          bidItemId: bidItem.bid_item_id,
          quantity: qty,
          unitPriceMinor: price,
          amount,
          unitCode: bidItem.unit_code,
        });
      }
      if (subtotal !== BigInt(bid.total_minor))
        throw new ApiError(
          409,
          'BID_TOTAL_MISMATCH',
          'Accepted bid total is inconsistent',
        );
      const orderResult = await client.query(
        `insert into app.orders (public_ref,buyer_business_id,goods_subtotal_minor,total_minor,advance_due_minor,rfq_id,rfq_bid_id)
       values ($1,$2,$3,$3,$4,$5,$6) returning *`,
        [
          `ORD-${crypto.randomUUID().slice(0, 12).toUpperCase()}`,
          rfq.buyer_business_id,
          subtotal.toString(),
          advanceMinor(subtotal).toString(),
          rfqId,
          bid.id,
        ],
      );
      const created = orderResult.rows[0];
      for (const line of orderLines.sort((a, b) =>
        String(a.lot.id).localeCompare(String(b.lot.id)),
      )) {
        await client.query(
          `insert into app.order_items (order_id,seller_business_id,lot_id,title_snapshot,unit_code,units_per_pack_snapshot,quantity,unit_price_minor,line_total_minor,rfq_bid_item_id,stock_reserved_qty,supply_mode_snapshot)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
          [
            created.id,
            line.lot.seller_business_id,
            line.lot.id,
            line.lot.title,
            line.unitCode,
            line.lot.units_per_pack,
            line.quantity,
            line.unitPriceMinor.toString(),
            line.amount.toString(),
            line.bidItemId,
            line.lot.supply_mode === 'ON_DEMAND' ? 0 : line.quantity,
            line.lot.supply_mode,
          ],
        );
        // Serialize reserve writers without upgrading independent FK KEY SHARE locks.
        const current = await client.query(
          'select * from app.product_lots where id=$1 for no key update',
          [line.lot.id],
        );
        const locked = current.rows[0];
        if (
          !locked ||
          locked.status !== 'PUBLISHED' ||
          locked.seller_business_id !== bid.seller_business_id ||
          locked.unit_code !== line.unitCode ||
          locked.units_per_pack !== line.lot.units_per_pack ||
          locked.supply_mode !== line.lot.supply_mode ||
          (locked.supply_mode !== 'ON_DEMAND' &&
            Number(locked.available_qty) < line.quantity) ||
          line.quantity < Number(locked.minimum_order_qty)
        )
          throw new ApiError(
            409,
            'LOT_CHANGED',
            'Listing stock or terms changed; review the award and retry',
          );
        if (locked.supply_mode === 'ON_DEMAND') continue;
        const balance = await client.query(
          `update app.product_lots set available_qty=available_qty-$2,updated_at=now(),version=version+1
         where id=$1 and status='PUBLISHED' and available_qty >= $2 returning available_qty`,
          [line.lot.id, line.quantity],
        );
        if (!balance.rows[0])
          throw new ApiError(
            409,
            'LOT_CHANGED',
            'Listing stock changed; review the award and retry',
          );
        await client.query(
          `insert into app.stock_ledger (lot_id,event_kind,delta_qty,balance_qty,actor_user_id,order_id)
         values ($1,'ORDER_RESERVED',-($2::numeric),$3,$4,$5)`,
          [
            line.lot.id,
            line.quantity,
            balance.rows[0].available_qty,
            actor.userId,
            created.id,
          ],
        );
      }
      const destination = await bookingLocationSnapshot(
        client,
        rfq.buyer_business_id,
        'DELIVERY_GATE',
        input.destination,
      );
      const quoteOrigin = bid.origin_location ?? undefined;
      if (quoteOrigin) {
        const current = await client.query(
          'select app.rfq_bid_pickup_is_current($1) as current',
          [bid.id],
        );
        if (!current.rows[0]?.current)
          throw new ApiError(
            409,
            'STALE_LOCATION_VERSION',
            'The awarded pickup gate changed. Review the quotation and confirm the current gate before creating an order.',
          );
      }
      const booking = bookingDetails(
        orderLines.map(
          (line) =>
            ({
              ...line.lot,
              ...(quoteOrigin ? { origin_location: quoteOrigin } : {}),
            }) as {
              origin_location: unknown;
              lead_time_days?: number | null;
            },
        ),
        destination,
      );
      const pickupContact = await bookingContact(
        client,
        created.id,
        bid.seller_business_id,
        'PICKUP',
        actor,
      );
      const deliveryContact = await bookingContact(
        client,
        created.id,
        rfq.buyer_business_id,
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
          bid.seller_business_id,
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
      if (!plannedFreight)
        throw new ApiError(
          409,
          'CHECKOUT_FREIGHT_CHANGED',
          'Refresh checkout before creating a new order',
        );
      await attachBookingFreight(client, bookedCargoId, plannedFreight);
      await client.query(
        "insert into app.outbox_events (kind,aggregate_id,payload) values ('ORDER_PLACED',$1,$2)",
        [
          created.id,
          JSON.stringify({
            buyerBusinessId: rfq.buyer_business_id,
            sourceRfqId: rfqId,
          }),
        ],
      );
      return finalizeBookingFreight(client, created.id);
    });
    response
      .status(conversionReused ? 200 : 201)
      .json({ data: { ...order, conversionReused } });
  }),
);

export default router;
