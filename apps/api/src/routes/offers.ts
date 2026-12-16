import { initializeLotPacking } from '../lot-packing.js';
import { validateListingPacking } from '../checkout-freight.js';
import {
  prepareBookingFreight,
  attachBookingFreight,
  finalizeBookingFreight,
} from '../booking-freight.js';
import { Router } from 'express';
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
import { bookingDetails } from '../booking-location.js';
import {
  bookingContact,
  contactInputSchema,
  locationWithContact,
} from '../shipment-contacts.js';
import { bookingLocationSnapshot } from '../operational-location-snapshot.js';
import { broadcastBusinessEvent } from '../realtime-broadcast.js';
import { config } from '../config.js';
import { requireOfferUnitSnapshot } from '../offer-unit-snapshot.js';

const router = Router();
const uuid = z.uuid();
const offerItem = z.object({
  lotId: uuid,
  quantity: z.number().positive().max(1_000_000_000).multipleOf(0.0001),
  unitPriceMinor: z.number().int().nonnegative().safe(),
});
const createOffer = z.object({
  lotId: uuid,
  buyerBusinessId: uuid,
  proposedByBusinessId: uuid.optional(),
  validUntil: z.iso.datetime({ offset: true }),
  items: z.array(offerItem).min(1).max(20),
  message: z.string().trim().min(1).max(1000).optional(),
});
const respondToOffer = z.object({
  expectedVersion: z.number().int().positive().optional(),
  responseType: z.enum(['ACCEPT', 'COUNTEROFFER', 'REJECT']),
  businessId: uuid.optional(),
  message: z.string().trim().max(1000).optional(),
  items: z.array(offerItem).min(1).max(20).optional(),
});

function checkDeadline(value: string): void {
  const time = Date.parse(value);
  if (
    !Number.isFinite(time) ||
    time <= Date.now() + 60_000 ||
    time > Date.now() + 90 * 86_400_000
  ) {
    throw new ApiError(
      400,
      'INVALID_DEADLINE',
      'Offer validity must be between one minute and 90 days from now',
    );
  }
}

function amountFor(item: z.infer<typeof offerItem>): bigint {
  const amount = lineTotalMinor(BigInt(item.unitPriceMinor), item.quantity);
  if (amount > 9_223_372_036_854_775_807n)
    throw new ApiError(400, 'INVALID_AMOUNT', 'Offer total is too large');
  return amount;
}

type OfferItem = z.infer<typeof offerItem>;

function checkOfferItems(items: OfferItem[], anchorLotId: string): void {
  const ids = new Set(items.map((item) => item.lotId));
  if (ids.size !== items.length || !ids.has(anchorLotId)) {
    throw new ApiError(
      400,
      'INVALID_OFFER_ITEMS',
      'Offer lots must be unique and include the anchor listing',
    );
  }
}

function offerTotal(items: OfferItem[]): bigint {
  const total = items.reduce((sum, item) => sum + amountFor(item), 0n);
  if (total > 9_223_372_036_854_775_807n)
    throw new ApiError(400, 'INVALID_AMOUNT', 'Offer total is too large');
  return total;
}

function termsSnapshot(
  items: OfferItem[],
  total: bigint,
  validUntil: string,
  message?: string,
  lots?: Map<string, Record<string, unknown>>,
) {
  return {
    ...(items.length === 1
      ? {
          lotId: items[0]!.lotId,
          quantity: items[0]!.quantity,
          unitPriceMinor: items[0]!.unitPriceMinor,
        }
      : {}),
    items: items.map((item) => ({
      ...item,
      ...(lots?.get(item.lotId)
        ? {
            unitCode: lots.get(item.lotId)!.unit_code,
            title: lots.get(item.lotId)!.title,
          }
        : {}),
      lineTotalMinor: amountFor(item).toString(),
    })),
    totalMinor: total.toString(),
    validUntil,
    ...(message ? { message } : {}),
  };
}

async function validateOfferLots(
  client: PoolClient,
  items: OfferItem[],
  sellerBusinessId: string,
) {
  const ids = items.map((item) => item.lotId).sort();
  const lots = await client.query(
    `select id,seller_business_id,status,available_qty,minimum_order_qty,supply_mode,title,unit_code,units_per_pack,origin_location,lead_time_days
     from app.product_lots where id=any($1::uuid[]) order by id`,
    [ids],
  );
  const byId = new Map<string, Record<string, unknown>>(
    lots.rows.map((row) => [row.id as string, row]),
  );
  for (const item of items) {
    const lot = byId.get(item.lotId);
    if (
      !lot ||
      lot.seller_business_id !== sellerBusinessId ||
      lot.status !== 'PUBLISHED' ||
      item.quantity < Number(lot.minimum_order_qty) ||
      (lot.supply_mode !== 'ON_DEMAND' &&
        item.quantity > Number(lot.available_qty))
    ) {
      throw new ApiError(
        409,
        'LOT_UNAVAILABLE',
        'A listing is unavailable for the offered quantity',
      );
    }
  }
  return byId;
}

async function lockOffer(client: PoolClient, id: string): Promise<void> {
  await client.query('select pg_advisory_xact_lock(hashtextextended($1,0))', [
    `offer:${id}`,
  ]);
}

router.post(
  '/offers',
  idempotent('CREATE_OFFER'),
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const input = parse(createOffer, request.body);
    checkDeadline(input.validUntil);
    checkOfferItems(input.items, input.lotId);
    const created = await transaction(async (client) => {
      const listed = await client.query(
        'select * from app.product_lots where id=$1',
        [input.lotId],
      );
      const lot = listed.rows[0];
      if (!lot) throw new ApiError(404, 'LOT_NOT_FOUND', 'Listing not found');
      if (lot.seller_business_id === input.buyerBusinessId)
        throw new ApiError(400, 'SELF_OFFER', 'Buyer and seller must differ');
      const memberships = await client.query(
        `select business_id from app.business_memberships where business_id=any($1::uuid[])
       and auth_user_id=$2 and status='ACTIVE'`,
        [[lot.seller_business_id, input.buyerBusinessId], actor.userId],
      );
      const memberIds = new Set(
        memberships.rows.map((row) => row.business_id as string),
      );
      if (
        input.proposedByBusinessId &&
        ![lot.seller_business_id, input.buyerBusinessId].includes(
          input.proposedByBusinessId,
        )
      ) {
        throw new ApiError(
          400,
          'INVALID_OFFER_ACTOR',
          'The acting business must be an offer party',
        );
      }
      if (!input.proposedByBusinessId && memberIds.size > 1) {
        throw new ApiError(
          400,
          'BUSINESS_ID_REQUIRED',
          'Select the business making this offer',
        );
      }
      const proposerBusinessId =
        input.proposedByBusinessId ??
        (memberIds.has(lot.seller_business_id)
          ? (lot.seller_business_id as string)
          : input.buyerBusinessId);
      const sellerProposed = proposerBusinessId === lot.seller_business_id;
      await requireBusiness(
        actor,
        proposerBusinessId,
        sellerProposed ? 'SELLER' : 'BUYER',
        false,
        client,
      );
      const buyer = await client.query(
        `select 1 from app.businesses b join app.business_capabilities c on c.business_id=b.id
       where b.id=$1 and b.status='ACTIVE' and c.capability='BUYER' and c.status='ACTIVE'`,
        [input.buyerBusinessId],
      );
      if (!buyer.rowCount)
        throw new ApiError(
          404,
          'BUYER_NOT_FOUND',
          'Active buyer business not found',
        );
      const lots = await validateOfferLots(
        client,
        input.items,
        lot.seller_business_id,
      );
      const total = offerTotal(input.items);
      const result = await client.query(
        `insert into app.offers (public_ref,lot_id,seller_business_id,buyer_business_id,proposed_by_business_id,
         status,valid_until,total_minor,created_by_auth_user_id)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9) returning *`,
        [
          `OFF-${crypto.randomUUID().slice(0, 12).toUpperCase()}`,
          input.lotId,
          lot.seller_business_id,
          input.buyerBusinessId,
          proposerBusinessId,
          sellerProposed ? 'DRAFT' : 'OPEN',
          input.validUntil,
          total.toString(),
          actor.userId,
        ],
      );
      const offer = result.rows[0];
      for (const item of input.items)
        await client.query(
          `insert into app.offer_items (offer_id,lot_id,quantity,unit_price_minor,line_total_minor)
       values ($1,$2,$3,$4,$5)`,
          [
            offer.id,
            item.lotId,
            item.quantity,
            item.unitPriceMinor,
            amountFor(item).toString(),
          ],
        );
      await client.query(
        `insert into app.offer_versions (offer_id,version_number,proposed_by_business_id,terms_snapshot)
       values ($1,1,$2,$3)`,
        [
          offer.id,
          proposerBusinessId,
          JSON.stringify(
            termsSnapshot(
              input.items,
              total,
              input.validUntil,
              input.message,
              lots,
            ),
          ),
        ],
      );
      return offer;
    });
    response.status(201).json({ data: created });
  }),
);

router.post(
  '/offers/:offerId/publish',
  idempotent('PUBLISH_OFFER'),
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const id = parse(uuid, request.params.offerId);
    const published = await transaction(async (client) => {
      await lockOffer(client, id);
      const result = await client.query(
        'select * from app.offers where id=$1 for update',
        [id],
      );
      const offer = result.rows[0];
      if (!offer) throw new ApiError(404, 'NOT_FOUND', 'Offer not found');
      await requireBusiness(
        actor,
        offer.seller_business_id,
        'SELLER',
        false,
        client,
      );
      if (offer.status !== 'DRAFT' || new Date(offer.valid_until) <= new Date())
        throw new ApiError(
          409,
          'OFFER_NOT_PUBLISHABLE',
          'Offer cannot be published',
        );
      const updated = await client.query(
        "update app.offers set status='OPEN',updated_at=now() where id=$1 returning *",
        [id],
      );
      return updated.rows[0];
    });
    response.json({ data: published });
  }),
);

router.get(
  '/offers/open',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const businessId = parse(uuid, request.query.businessId);
    await requireBusiness(actor, businessId);
    const result = await pool.query(
      `select * from app.offers where (buyer_business_id=$1 or seller_business_id=$1)
       and proposed_by_business_id<>$1 and status in ('OPEN','COUNTERED')
       and valid_until>now() order by created_at desc,id desc limit 100`,
      [businessId],
    );
    response.json({ data: result.rows });
  }),
);

router.get(
  '/offers/mine',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const businessId = parse(uuid, request.query.businessId);
    await requireBusiness(actor, businessId);
    response.json({ data: await participantOffers(businessId) });
  }),
);

async function offerPaymentStates(offerIds: string[]) {
  const states = new Map<string, Record<string, unknown>>();
  if (!offerIds.length) return states;
  const result = await pool.query(
    `select o.offer_id,o.id as order_id,o.public_ref as order_ref,o.status as order_status,
       o.advance_due_minor::text as order_advance_due_minor,
       p.id as payment_id,p.purpose as payment_purpose,p.method as payment_method,
       p.status as payment_status,p.amount_minor::text as payment_amount_minor,
       p.transaction_reference as payment_reference,p.demo as payment_demo,
       p.created_at as payment_created_at
     from app.orders o
     left join lateral (
       select id,purpose,method,status,amount_minor,transaction_reference,demo,created_at
       from app.order_payment_records where order_id=o.id and purpose='ADVANCE'
       order by created_at desc,id desc limit 1
     ) p on true
     where o.offer_id=any($1::uuid[])`,
    [offerIds],
  );
  for (const row of result.rows) {
    const payment = row.payment_id
      ? {
          id: row.payment_id,
          purpose: row.payment_purpose,
          method: row.payment_method,
          status: row.payment_status,
          amount_minor: row.payment_amount_minor,
          transaction_reference: row.payment_reference,
          demo: row.payment_demo,
          created_at: row.payment_created_at,
        }
      : null;
    const paymentStatus =
      row.order_status === 'CANCELLED'
        ? 'ORDER_CANCELLED'
        : row.payment_status === 'SUCCEEDED_DEMO'
          ? 'ADVANCE_PAID_DEMO'
          : row.payment_status === 'FAILED_DEMO'
            ? 'ADVANCE_FAILED_DEMO'
            : row.payment_status === 'CREATED_DEMO'
              ? 'ADVANCE_CREATED_DEMO'
              : 'AWAITING_ADVANCE';
    states.set(row.offer_id, {
      orderId: row.order_id,
      orderRef: row.order_ref,
      orderStatus: row.order_status,
      orderAdvanceDueMinor: row.order_advance_due_minor,
      paymentStatus,
      advancePaymentRecord: payment,
    });
  }
  return states;
}

function paymentStateFor(
  offerId: string,
  states: Map<string, Record<string, unknown>>,
) {
  return (
    states.get(offerId) ?? {
      orderId: null,
      orderRef: null,
      orderStatus: null,
      orderAdvanceDueMinor: null,
      paymentStatus: 'NO_ORDER',
      advancePaymentRecord: null,
    }
  );
}

async function participantOffers(businessId: string) {
  const result = await pool.query(
    `select o.*,v.id as terms_version_id,v.terms_snapshot,v.version_number as terms_version_number,
       buyer.name as buyer_business_name,seller.name as seller_business_name,
       anchor.title as lot_title,anchor.unit_code,
       coalesce((select jsonb_agg(to_jsonb(oi) || jsonb_build_object(
         'quantity',oi.quantity::text,'unit_price_minor',oi.unit_price_minor::text,
         'line_total_minor',oi.line_total_minor::text,'lot_title',lot.title,
         'unit_code',lot.unit_code) order by oi.created_at,oi.id)
         from app.offer_items oi left join app.product_lots lot on lot.id=oi.lot_id
         where oi.offer_id=o.id),'[]'::jsonb) as items
     from app.offers o
     left join app.businesses buyer on buyer.id=o.buyer_business_id
     left join app.businesses seller on seller.id=o.seller_business_id
     left join app.product_lots anchor on anchor.id=o.lot_id
     left join lateral (select id,terms_snapshot,version_number from app.offer_versions
       where id=o.accepted_version_id or (o.accepted_version_id is null and offer_id=o.id)
       order by version_number desc limit 1) v on true
     where o.seller_business_id=$1 or o.buyer_business_id=$1
     order by o.created_at desc,o.id desc limit 100`,
    [businessId],
  );
  const paymentStates = await offerPaymentStates(
    result.rows.map((offer) => offer.id as string),
  );
  return result.rows.map((offer) => {
    const agreedItem = offer.items.length === 1 ? offer.items[0] : null;
    return {
      ...offer,
      termsSnapshot: offer.terms_snapshot,
      termsVersionId: offer.terms_version_id,
      versionNumber: offer.terms_version_number,
      agreedQuantity: agreedItem?.quantity ?? null,
      agreedUnitPriceMinor: agreedItem?.unit_price_minor ?? null,
      advanceDueMinor: advanceMinor(BigInt(offer.total_minor)).toString(),
      ...paymentStateFor(offer.id as string, paymentStates),
    };
  });
}

// Compatibility with negotiation clients that request the participant inbox at /offers.
router.get(
  '/offers',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const businessId = parse(uuid, request.query.businessId);
    await requireBusiness(actor, businessId);
    response.json({ data: await participantOffers(businessId) });
  }),
);

router.get(
  '/offers/:offerId',
  asyncRoute(async (request, response) => {
    const id = parse(uuid, request.params.offerId);
    const offer = await pool.query(
      `select o.*,buyer.name as buyer_business_name,seller.name as seller_business_name,
       anchor.title as lot_title,anchor.unit_code
     from app.offers o
     left join app.businesses buyer on buyer.id=o.buyer_business_id
     left join app.businesses seller on seller.id=o.seller_business_id
     left join app.product_lots anchor on anchor.id=o.lot_id
     where o.id=$1`,
      [id],
    );
    if (!offer.rows[0]) throw new ApiError(404, 'NOT_FOUND', 'Offer not found');
    const [items, versions, responses, messages] = await Promise.all([
      pool.query(
        `select oi.*,lot.title as lot_title,lot.unit_code
      from app.offer_items oi left join app.product_lots lot on lot.id=oi.lot_id
      where oi.offer_id=$1 order by oi.created_at,oi.id`,
        [id],
      ),
      pool.query(
        'select * from app.offer_versions where offer_id=$1 order by version_number',
        [id],
      ),
      pool.query(
        'select * from app.offer_responses where offer_id=$1 order by created_at,id',
        [id],
      ),
      pool.query(
        `select m.*,b.name as sender_business_name from app.offer_messages m
      join app.businesses b on b.id=m.sender_business_id where m.offer_id=$1
      order by m.created_at desc,m.id desc limit 51`,
        [id],
      ),
    ]);
    const selectedVersion =
      versions.rows.find(
        (version) => version.id === offer.rows[0].accepted_version_id,
      ) ?? versions.rows.at(-1);
    const agreedItem = items.rows.length === 1 ? items.rows[0] : null;
    const paymentStates = await offerPaymentStates([id]);
    response.json({
      data: {
        ...offer.rows[0],
        items: items.rows,
        versions: versions.rows,
        responses: responses.rows,
        termsSnapshot: selectedVersion?.terms_snapshot ?? null,
        termsVersionId: selectedVersion?.id ?? null,
        versionNumber: selectedVersion?.version_number ?? null,
        agreedQuantity: agreedItem?.quantity ?? null,
        agreedUnitPriceMinor: agreedItem?.unit_price_minor ?? null,
        advanceDueMinor: advanceMinor(
          BigInt(offer.rows[0].total_minor),
        ).toString(),
        ...paymentStateFor(id, paymentStates),
        messages: messages.rows.slice(0, 50).reverse(),
        messagesHasMore: messages.rows.length > 50,
      },
    });
  }),
);

router.get(
  '/offers/:offerId/messages',
  asyncRoute(async (request, response) => {
    const id = parse(uuid, request.params.offerId);
    const input = parse(
      z.object({
        before: uuid.optional(),
        limit: z.coerce.number().int().min(1).max(100).default(50),
      }),
      request.query,
    );
    const offer = await pool.query('select id from app.offers where id=$1', [
      id,
    ]);
    if (!offer.rowCount)
      throw new ApiError(404, 'NOT_FOUND', 'Offer not found');
    const result = await pool.query(
      `select m.*,b.name as sender_business_name from app.offer_messages m
      join app.businesses b on b.id=m.sender_business_id
      where m.offer_id=$1 and ($2::uuid is null or (m.created_at,m.id)<(
        select created_at,id from app.offer_messages where offer_id=$1 and id=$2))
      order by m.created_at desc,m.id desc limit $3`,
      [id, input.before ?? null, input.limit + 1],
    );
    if (input.before) {
      const cursor = await pool.query(
        'select 1 from app.offer_messages where offer_id=$1 and id=$2',
        [id, input.before],
      );
      if (!cursor.rowCount)
        throw new ApiError(
          400,
          'INVALID_CURSOR',
          'Message cursor is not in this offer',
        );
    }
    const page = result.rows.slice(0, input.limit);
    response.json({
      data: page.reverse(),
      page: {
        hasMore: result.rows.length > input.limit,
        nextBefore: result.rows.length > input.limit ? page[0]?.id : null,
      },
    });
  }),
);

router.post(
  '/offers/:offerId/messages',
  idempotent('SEND_OFFER_MESSAGE'),
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const id = parse(uuid, request.params.offerId);
    const input = parse(
      z.object({
        message: z.string().trim().min(1).max(4000),
        businessId: uuid.optional(),
      }),
      request.body,
    );
    const created = await transaction(async (client) => {
      const result = await client.query(
        'select * from app.offers where id=$1 for update',
        [id],
      );
      const offer = result.rows[0];
      if (!offer) throw new ApiError(404, 'NOT_FOUND', 'Offer not found');
      const partyIds = [
        offer.seller_business_id as string,
        offer.buyer_business_id as string,
      ];
      const membership = await client.query(
        `select business_id from app.business_memberships where auth_user_id=$1
       and business_id=any($2::uuid[]) and status='ACTIVE'`,
        [actor.userId, partyIds],
      );
      const memberIds = membership.rows.map((row) => row.business_id as string);
      if (!memberIds.length)
        throw new ApiError(404, 'NOT_FOUND', 'Offer not found');
      if (input.businessId && !memberIds.includes(input.businessId))
        throw new ApiError(
          403,
          'FORBIDDEN',
          'Sender business is not an offer party',
        );
      if (!input.businessId && memberIds.length > 1)
        throw new ApiError(
          400,
          'BUSINESS_ID_REQUIRED',
          'Specify the sending business for this offer',
        );
      const senderBusinessId = input.businessId ?? memberIds[0]!;
      if (
        !['DRAFT', 'OPEN', 'COUNTERED', 'ACCEPTED'].includes(offer.status) ||
        (offer.status !== 'ACCEPTED' &&
          new Date(offer.valid_until) <= new Date()) ||
        (offer.status === 'DRAFT' &&
          senderBusinessId !== offer.seller_business_id)
      ) {
        throw new ApiError(
          409,
          'OFFER_CLOSED',
          'Offer is not accepting messages',
        );
      }
      const inserted = await client.query(
        `insert into app.offer_messages (offer_id,sender_business_id,sender_auth_user_id,message)
       values ($1,$2,$3,$4) returning *`,
        [id, senderBusinessId, actor.userId, input.message],
      );
      if (offer.status !== 'DRAFT')
        await client.query(
          `insert into app.outbox_events (kind,aggregate_id,payload) values ('OFFER_MESSAGE_SENT',$1,$2)`,
          [
            id,
            JSON.stringify({
              messageId: inserted.rows[0].id,
              senderBusinessId,
              senderUserId: actor.userId,
            }),
          ],
        );
      return { message: inserted.rows[0], published: offer.status !== 'DRAFT' };
    });
    // The outbox remains durable for notifications and eventual delivery. A
    // duplicate `changed` frame from the worker only triggers another refetch.
    if (created.published && config.NODE_ENV !== 'test') {
      await broadcastBusinessEvent('OFFER_MESSAGE_SENT', id);
    }
    response.status(201).json({ data: created.message });
  }),
);

router.post(
  '/offers/:offerId/respond',
  idempotent('RESPOND_OFFER'),
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const id = parse(uuid, request.params.offerId);
    const input = parse(respondToOffer, request.body);
    const outcome = await transaction(async (client) => {
      await lockOffer(client, id);
      const result = await client.query(
        'select * from app.offers where id=$1 for update',
        [id],
      );
      const offer = result.rows[0];
      if (!offer) throw new ApiError(404, 'NOT_FOUND', 'Offer not found');
      if (
        !['OPEN', 'COUNTERED'].includes(offer.status) ||
        new Date(offer.valid_until) <= new Date()
      ) {
        throw new ApiError(
          409,
          'OFFER_CLOSED',
          'Offer is not accepting a response',
        );
      }
      const responderBusinessId =
        offer.proposed_by_business_id === offer.seller_business_id
          ? (offer.buyer_business_id as string)
          : (offer.seller_business_id as string);
      if (input.businessId && input.businessId !== responderBusinessId) {
        throw new ApiError(
          403,
          'WRONG_OFFER_ACTOR',
          'Selected business cannot respond to these terms',
        );
      }
      if (!input.businessId) {
        const parties = await client.query(
          `select business_id from app.business_memberships where auth_user_id=$1
         and business_id=any($2::uuid[]) and status='ACTIVE'`,
          [actor.userId, [offer.seller_business_id, offer.buyer_business_id]],
        );
        if (parties.rowCount && parties.rowCount > 1) {
          throw new ApiError(
            400,
            'BUSINESS_ID_REQUIRED',
            'Select the business responding to this offer',
          );
        }
      }
      await requireBusiness(
        actor,
        responderBusinessId,
        undefined,
        false,
        client,
      );
      if (
        input.expectedVersion !== undefined &&
        input.expectedVersion !== Number(offer.version)
      )
        throw new ApiError(
          409,
          'OFFER_VERSION_CHANGED',
          'Offer terms changed. Reload and explicitly review the current version before responding.',
        );
      if (input.responseType !== 'COUNTEROFFER' && input.items)
        throw new ApiError(
          400,
          'UNEXPECTED_TERMS',
          'Only a counteroffer may include revised items',
        );
      if (input.responseType === 'COUNTEROFFER') {
        const items = input.items;
        if (!items)
          throw new ApiError(
            400,
            'INVALID_COUNTEROFFER',
            'Counteroffer items required',
          );
        checkOfferItems(items, offer.lot_id);
        const lots = await validateOfferLots(
          client,
          items,
          offer.seller_business_id,
        );
        const total = offerTotal(items);
        const nextVersion = Number(offer.version) + 1;
        await client.query(
          `update app.offers set status='COUNTERED',total_minor=$2,proposed_by_business_id=$3,
         version=$4,updated_at=now() where id=$1`,
          [id, total.toString(), responderBusinessId, nextVersion],
        );
        await client.query('delete from app.offer_items where offer_id=$1', [
          id,
        ]);
        for (const item of items)
          await client.query(
            `insert into app.offer_items (offer_id,lot_id,quantity,unit_price_minor,line_total_minor)
         values ($1,$2,$3,$4,$5)`,
            [
              id,
              item.lotId,
              item.quantity,
              item.unitPriceMinor,
              amountFor(item).toString(),
            ],
          );
        await client.query(
          `insert into app.offer_versions (offer_id,version_number,proposed_by_business_id,terms_snapshot)
         values ($1,$2,$3,$4)`,
          [
            id,
            nextVersion,
            responderBusinessId,
            JSON.stringify(
              termsSnapshot(
                items,
                total,
                offer.valid_until,
                input.message,
                lots,
              ),
            ),
          ],
        );
      } else if (input.responseType === 'ACCEPT') {
        const current = await client.query(
          'select lot_id,quantity,unit_price_minor from app.offer_items where offer_id=$1',
          [id],
        );
        if (!current.rows.length)
          throw new ApiError(
            409,
            'OFFER_TERMS_MISSING',
            'Offer items are missing',
          );
        const acceptedLots = await validateOfferLots(
          client,
          current.rows.map((row) => ({
            lotId: row.lot_id as string,
            quantity: Number(row.quantity),
            unitPriceMinor: Number(row.unit_price_minor),
          })),
          offer.seller_business_id,
        );
        const version = await client.query(
          'select id,terms_snapshot from app.offer_versions where offer_id=$1 and version_number=$2',
          [id, offer.version],
        );
        if (!version.rows[0])
          throw new ApiError(
            409,
            'OFFER_VERSION_MISSING',
            'Current terms version is missing',
          );
        requireOfferUnitSnapshot(version.rows[0].terms_snapshot, acceptedLots);
        const packing = await client.query(
          'select l.id,l.unit_code,app.lot_packing_view(l.id) as packing_profiles from app.product_lots l where l.id=any($1::uuid[])',
          [current.rows.map((row) => row.lot_id)],
        );
        validateListingPacking(
          packing.rows.map((row) => {
            const lot = acceptedLots.get(row.id)!;
            return {
              lot: {
                ...row,
                seller_business_id: offer.seller_business_id,
                origin_location: lot.origin_location,
              },
              quantity: String(
                current.rows.find((item) => item.lot_id === row.id)!.quantity,
              ),
            };
          }),
        );
        await client.query(
          "update app.offers set status='ACCEPTED',accepted_version_id=$2,updated_at=now() where id=$1",
          [id, version.rows[0].id],
        );
        await client.query(
          "insert into app.outbox_events (kind,aggregate_id,payload) values ('OFFER_ACCEPTED',$1,$2)",
          [id, JSON.stringify({ businessId: offer.buyer_business_id })],
        );
      } else {
        await client.query(
          "update app.offers set status='REJECTED',updated_at=now() where id=$1",
          [id],
        );
      }
      await client.query(
        `insert into app.offer_responses (offer_id,responder_business_id,responder_auth_user_id,response_type,message,version_number)
       values ($1,$2,$3,$4,$5,$6)`,
        [
          id,
          responderBusinessId,
          actor.userId,
          input.responseType,
          input.message ?? null,
          input.responseType === 'COUNTEROFFER'
            ? Number(offer.version) + 1
            : Number(offer.version),
        ],
      );
      const updated = await client.query(
        'select * from app.offers where id=$1',
        [id],
      );
      return updated.rows[0];
    });
    response.json({ data: outcome });
  }),
);

router.post(
  '/offers/:offerId/convert-to-order',
  idempotent('CONVERT_OFFER_TO_ORDER'),
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const id = parse(uuid, request.params.offerId);
    const input = parse(
      z.object({
        destination: z.record(z.string(), z.unknown()).default({}),
        deliveryContact: contactInputSchema.optional(),
      }),
      request.body ?? {},
    );
    let conversionReused = false;
    const preflight = await transaction(async (client) => {
      const result = await client.query(
        'select * from app.offers where id=$1',
        [id],
      );
      const offer = result.rows[0];
      if (!offer) throw new ApiError(404, 'NOT_FOUND', 'Offer not found');
      await requireBusiness(
        actor,
        offer.buyer_business_id,
        'BUYER',
        false,
        client,
      );
      if (
        (
          await client.query('select id from app.orders where offer_id=$1', [
            id,
          ])
        ).rowCount
      )
        return null;
      if (offer.status !== 'ACCEPTED' || !offer.accepted_version_id)
        throw new ApiError(
          409,
          'OFFER_NOT_ACCEPTED',
          'Offer must be accepted before conversion',
        );
      const items = await client.query(
        'select lot_id,quantity from app.offer_items where offer_id=$1 order by lot_id',
        [id],
      );
      return {
        buyerBusinessId: offer.buyer_business_id as string,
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
        )
      : null;
    const order = await transaction(async (client) => {
      await lockOffer(client, id);
      const offerResult = await client.query(
        'select * from app.offers where id=$1 for update',
        [id],
      );
      const offer = offerResult.rows[0];
      if (!offer) throw new ApiError(404, 'NOT_FOUND', 'Offer not found');
      await requireBusiness(
        actor,
        offer.buyer_business_id,
        'BUYER',
        false,
        client,
      );
      const existing = await client.query(
        'select * from app.orders where offer_id=$1',
        [id],
      );
      if (existing.rowCount) {
        conversionReused = true;
        return existing.rows[0];
      }
      if (offer.status !== 'ACCEPTED' || !offer.accepted_version_id)
        throw new ApiError(
          409,
          'OFFER_NOT_ACCEPTED',
          'Offer must be accepted before conversion',
        );
      const versionResult = await client.query(
        'select * from app.offer_versions where id=$1 and offer_id=$2 and version_number=$3',
        [offer.accepted_version_id, id, offer.version],
      );
      const version = versionResult.rows[0];
      const itemResult = await client.query(
        'select * from app.offer_items where offer_id=$1 order by lot_id',
        [id],
      );
      if (!version || !itemResult.rows.length)
        throw new ApiError(
          409,
          'OFFER_TERMS_MISSING',
          'Accepted terms are incomplete',
        );
      const snapshot = version.terms_snapshot as Record<string, unknown>;
      const items = itemResult.rows.map((row) => ({
        lotId: row.lot_id as string,
        quantity: Number(row.quantity),
        unitPriceMinor: Number(row.unit_price_minor),
      }));
      checkOfferItems(items, offer.lot_id);
      const snapshotItems = Array.isArray(snapshot.items)
        ? (snapshot.items as Record<string, unknown>[])
        : [
            {
              lotId: snapshot.lotId,
              quantity: snapshot.quantity,
              unitPriceMinor: snapshot.unitPriceMinor,
            },
          ];
      const bySnapshotId = new Map(
        snapshotItems.map((item) => [item.lotId, item]),
      );
      const total = offerTotal(items);
      if (
        snapshotItems.length !== items.length ||
        bySnapshotId.size !== items.length ||
        items.some((item, index) => {
          const saved = bySnapshotId.get(item.lotId);
          return (
            !saved ||
            saved.quantity !== item.quantity ||
            saved.unitPriceMinor !== item.unitPriceMinor ||
            (saved.lineTotalMinor !== undefined &&
              saved.lineTotalMinor !== itemResult.rows[index].line_total_minor)
          );
        }) ||
        snapshot.totalMinor !== total.toString() ||
        total !== BigInt(offer.total_minor) ||
        items.some(
          (item, index) =>
            amountFor(item) !== BigInt(itemResult.rows[index].line_total_minor),
        )
      ) {
        throw new ApiError(
          409,
          'OFFER_TERMS_MISMATCH',
          'Accepted terms no longer match the current offer',
        );
      }
      const lots = await validateOfferLots(
        client,
        items,
        offer.seller_business_id,
      );
      requireOfferUnitSnapshot(snapshot, lots);
      const orderResult = await client.query(
        `insert into app.orders (public_ref,buyer_business_id,goods_subtotal_minor,total_minor,advance_due_minor,offer_id,offer_version_id)
       values ($1,$2,$3,$3,$4,$5,$6) returning *`,
        [
          `ORD-${crypto.randomUUID().slice(0, 12).toUpperCase()}`,
          offer.buyer_business_id,
          total.toString(),
          advanceMinor(total).toString(),
          id,
          version.id,
        ],
      );
      const created = orderResult.rows[0];
      for (const item of items) {
        const lot = lots.get(item.lotId)!;
        const amount = amountFor(item);
        await client.query(
          `insert into app.order_items (order_id,seller_business_id,lot_id,title_snapshot,unit_code,units_per_pack_snapshot,quantity,unit_price_minor,line_total_minor,offer_version_id,stock_reserved_qty,supply_mode_snapshot)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
          [
            created.id,
            offer.seller_business_id,
            item.lotId,
            lot.title,
            lot.unit_code,
            lot.units_per_pack,
            item.quantity,
            item.unitPriceMinor,
            amount.toString(),
            version.id,
            lot.supply_mode === 'ON_DEMAND' ? 0 : item.quantity,
            lot.supply_mode,
          ],
        );
        // The buyer gains row-lock visibility through the order item just inserted.
        // Reserve writers still serialize. NO KEY UPDATE remains compatible with
        // independent order-item FK KEY SHARE locks, avoiding upgrade deadlocks.
        // Recheck after locking because another order can reserve stock.
        const locked = await client.query(
          'select status,seller_business_id,unit_code,units_per_pack,available_qty,minimum_order_qty,supply_mode from app.product_lots where id=$1 for no key update',
          [item.lotId],
        );
        const current = locked.rows[0];
        if (
          !current ||
          current.status !== 'PUBLISHED' ||
          current.seller_business_id !== offer.seller_business_id ||
          current.unit_code !== lot.unit_code ||
          current.units_per_pack !== lot.units_per_pack ||
          current.supply_mode !== lot.supply_mode ||
          item.quantity < Number(current.minimum_order_qty) ||
          (current.supply_mode !== 'ON_DEMAND' &&
            item.quantity > Number(current.available_qty))
        ) {
          throw new ApiError(
            409,
            'LOT_CHANGED',
            'Listing stock or terms changed; review the offer and retry',
          );
        }
        if (current.supply_mode === 'ON_DEMAND') continue;
        const balance = await client.query(
          `update app.product_lots set available_qty=available_qty-$2,updated_at=now(),version=version+1
         where id=$1 and status='PUBLISHED' and available_qty >= $2 returning available_qty`,
          [item.lotId, item.quantity],
        );
        if (!balance.rows[0])
          throw new ApiError(
            409,
            'LOT_CHANGED',
            'Listing stock changed; review the offer and retry',
          );
        await client.query(
          `insert into app.stock_ledger (lot_id,event_kind,delta_qty,balance_qty,actor_user_id,order_id)
         values ($1,'ORDER_RESERVED',-($2::numeric),$3,$4,$5)`,
          [
            item.lotId,
            item.quantity,
            balance.rows[0].available_qty,
            actor.userId,
            created.id,
          ],
        );
      }
      const destination = await bookingLocationSnapshot(
        client,
        offer.buyer_business_id,
        'DELIVERY_GATE',
        input.destination,
      );
      const booking = bookingDetails(
        [...lots.values()] as Array<{
          origin_location: unknown;
          lead_time_days?: number | null;
        }>,
        destination,
      );
      const pickupContact = await bookingContact(
        client,
        created.id,
        offer.seller_business_id,
        'PICKUP',
        actor,
      );
      const deliveryContact = await bookingContact(
        client,
        created.id,
        offer.buyer_business_id,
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
          offer.seller_business_id,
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
            buyerBusinessId: offer.buyer_business_id,
            sourceOfferId: id,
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

router.post(
  '/offers/:offerId/withdraw',
  idempotent('WITHDRAW_OFFER'),
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const id = parse(uuid, request.params.offerId);
    const input = parse(
      z.object({ expectedVersion: z.number().int().positive().optional() }),
      request.body ?? {},
    );
    const withdrawn = await transaction(async (client) => {
      await lockOffer(client, id);
      const result = await client.query(
        'select * from app.offers where id=$1 for update',
        [id],
      );
      const offer = result.rows[0];
      if (!offer) throw new ApiError(404, 'NOT_FOUND', 'Offer not found');
      await requireBusiness(
        actor,
        offer.proposed_by_business_id,
        undefined,
        false,
        client,
      );
      if (
        input.expectedVersion !== undefined &&
        input.expectedVersion !== Number(offer.version)
      )
        throw new ApiError(
          409,
          'OFFER_VERSION_CHANGED',
          'Offer terms changed. Reload before withdrawing.',
        );
      if (!['DRAFT', 'OPEN', 'COUNTERED'].includes(offer.status))
        throw new ApiError(
          409,
          'OFFER_NOT_WITHDRAWABLE',
          'Offer cannot be withdrawn',
        );
      let updated;
      try {
        updated = await client.query(
          "update app.offers set status='WITHDRAWN',updated_at=now() where id=$1 returning *",
          [id],
        );
      } catch (error) {
        if (
          error &&
          typeof error === 'object' &&
          'code' in error &&
          error.code === '23514' &&
          'message' in error &&
          /Invalid offer withdrawal|Invalid offer transition/.test(
            String(error.message),
          )
        )
          throw new ApiError(
            503,
            'SCHEMA_MIGRATION_REQUIRED',
            'The proposer withdrawal migration must be deployed before these terms can be withdrawn. No terms were changed.',
          );
        throw error;
      }
      return updated.rows[0];
    });
    response.json({ data: withdrawn });
  }),
);

export default router;
