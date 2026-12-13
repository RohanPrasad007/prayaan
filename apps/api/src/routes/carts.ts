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
import { putCartItemSchema } from './cart-schema.js';

const router = Router();
const uuid = z.uuid();
const reorderInput = z.strictObject({ buyerBusinessId: uuid });

async function cartFor(userId: string, businessId: string): Promise<string> {
  const result = await pool.query(
    `insert into app.carts (buyer_business_id,auth_user_id) values ($1,$2)
     on conflict (buyer_business_id,auth_user_id) do update set updated_at=now()
     returning id`,
    [businessId, userId],
  );
  return result.rows[0].id as string;
}

router.get(
  '/cart',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const businessId = parse(uuid, request.query.businessId);
    await requireBusiness(actor, businessId, 'BUYER');
    const cartId = await cartFor(actor.userId, businessId);
    const result = await pool.query(
      `select ci.lot_id,ci.quantity,ci.added_at,l.title,l.unit_code,l.units_per_pack,l.asking_price_minor,
       l.available_qty,l.minimum_order_qty,l.status,l.version,l.seller_business_id,l.supply_mode,
       l.origin_location,b.name as seller_business_name
     from app.cart_items ci join app.product_lots l on l.id=ci.lot_id
     left join app.businesses b on b.id=l.seller_business_id
     where ci.cart_id=$1 order by ci.added_at`,
      [cartId],
    );
    response.json({
      data: { id: cartId, buyerBusinessId: businessId, items: result.rows },
    });
  }),
);

router.post(
  '/cart/reorder/:orderId',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const orderId = parse(uuid, request.params.orderId);
    const { buyerBusinessId } = parse(reorderInput, request.body);
    await requireBusiness(actor, buyerBusinessId, 'BUYER');
    const result = await transaction(async (client) => {
      const order = await client.query(
        'select buyer_business_id from app.orders where id=$1',
        [orderId],
      );
      if (
        !order.rows[0] ||
        order.rows[0].buyer_business_id !== buyerBusinessId
      ) {
        throw new ApiError(404, 'NOT_FOUND', 'Buyer order not found');
      }
      const previous = await client.query(
        `select lot_id,quantity,seller_business_id,unit_code,units_per_pack_snapshot,unit_price_minor,
         (sum(quantity) over (partition by lot_id))::text as total_quantity from app.order_items
       where order_id=$1 order by lot_id`,
        [orderId],
      );
      if (!previous.rowCount || previous.rowCount > 100) {
        throw new ApiError(
          409,
          'REORDER_UNAVAILABLE',
          'Order lines cannot be reordered',
        );
      }
      const quantities = new Map<string, number>();
      for (const line of previous.rows) {
        quantities.set(line.lot_id, Number(line.total_quantity));
      }
      if (quantities.size > 100)
        throw new ApiError(
          409,
          'REORDER_UNAVAILABLE',
          'Too many distinct lots',
        );
      const cart = await client.query(
        `insert into app.carts (buyer_business_id,auth_user_id) values ($1,$2)
       on conflict (buyer_business_id,auth_user_id) do update set updated_at=now()
       returning id`,
        [buyerBusinessId, actor.userId],
      );
      const cartId = cart.rows[0].id as string;
      await client.query('select id from app.carts where id=$1 for update', [
        cartId,
      ]);
      const count = await client.query(
        'select count(*)::int as n from app.cart_items where cart_id=$1',
        [cartId],
      );
      const existing = await client.query(
        'select lot_id from app.cart_items where cart_id=$1',
        [cartId],
      );
      const existingIds = new Set(
        existing.rows.map((row) => row.lot_id as string),
      );
      const newCount = [...quantities.keys()].filter(
        (id) => !existingIds.has(id),
      ).length;
      if (count.rows[0].n + newCount > 100)
        throw new ApiError(400, 'CART_LIMIT', 'Cart is limited to 100 lots');
      const lots = await client.query(
        'select * from app.product_lots where id=any($1::uuid[]) order by id for share',
        [[...quantities.keys()]],
      );
      const byId = new Map(lots.rows.map((row) => [row.id as string, row]));
      for (const line of previous.rows) {
        const lot = byId.get(line.lot_id as string);
        const quantity = quantities.get(line.lot_id as string)!;
        if (
          !lot ||
          lot.status !== 'PUBLISHED' ||
          lot.seller_business_id === buyerBusinessId ||
          lot.seller_business_id !== line.seller_business_id ||
          lot.unit_code !== line.unit_code ||
          lot.units_per_pack !== line.units_per_pack_snapshot ||
          lot.asking_price_minor !== line.unit_price_minor ||
          quantity < Number(lot.minimum_order_qty) ||
          (lot.supply_mode !== 'ON_DEMAND' &&
            quantity > Number(lot.available_qty))
        ) {
          throw new ApiError(
            409,
            'REORDER_CHANGED',
            'A listing, price, unit or stock changed; review the current catalogue before reordering',
          );
        }
      }
      for (const [lotId, quantity] of quantities) {
        await client.query(
          `insert into app.cart_items (cart_id,lot_id,quantity) values ($1,$2,$3)
         on conflict (cart_id,lot_id) do update set quantity=excluded.quantity`,
          [cartId, lotId, quantity],
        );
      }
      return { cartId, addedLotIds: [...quantities.keys()] };
    });
    response.json({ data: result });
  }),
);

router.put(
  '/cart/items/:lotId',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const lotId = parse(uuid, request.params.lotId);
    const input = parse(putCartItemSchema, request.body);
    await requireBusiness(actor, input.buyerBusinessId, 'BUYER');
    const lot = await pool.query('select * from app.product_lots where id=$1', [
      lotId,
    ]);
    const row = lot.rows[0];
    if (
      !row ||
      row.status !== 'PUBLISHED' ||
      input.quantity < Number(row.minimum_order_qty) ||
      (row.supply_mode !== 'ON_DEMAND' &&
        input.quantity > Number(row.available_qty))
    ) {
      throw new ApiError(
        409,
        'LOT_UNAVAILABLE',
        'Published lot and available quantity required',
      );
    }
    if (row.seller_business_id === input.buyerBusinessId) {
      throw new ApiError(
        400,
        'SELF_TRADE',
        'A business cannot buy its own listing',
      );
    }
    const cartId = await cartFor(actor.userId, input.buyerBusinessId);
    const result = await transaction(async (client) => {
      await client.query('select id from app.carts where id=$1 for update', [
        cartId,
      ]);
      const count = await client.query(
        'select count(*)::int as n from app.cart_items where cart_id=$1',
        [cartId],
      );
      const exists = await client.query(
        'select 1 from app.cart_items where cart_id=$1 and lot_id=$2',
        [cartId, lotId],
      );
      if (!exists.rowCount && count.rows[0].n >= 100)
        throw new ApiError(400, 'CART_LIMIT', 'Cart is limited to 100 lots');
      return client.query(
        `insert into app.cart_items (cart_id,lot_id,quantity) values ($1,$2,$3)
       on conflict (cart_id,lot_id) do update set quantity=excluded.quantity returning *`,
        [cartId, lotId, input.quantity],
      );
    });
    response.json({ data: result.rows[0] });
  }),
);

router.delete(
  '/cart/items/:lotId',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const lotId = parse(uuid, request.params.lotId);
    const businessId = parse(uuid, request.query.businessId);
    await requireBusiness(actor, businessId, 'BUYER');
    const result = await pool.query(
      `delete from app.cart_items ci using app.carts c where ci.cart_id=c.id and ci.lot_id=$1
     and c.buyer_business_id=$2 and c.auth_user_id=$3 returning ci.lot_id`,
      [lotId, businessId, actor.userId],
    );
    if (!result.rowCount)
      throw new ApiError(404, 'NOT_FOUND', 'Cart item not found');
    response.json({ data: { removedLotId: lotId } });
  }),
);

export default router;
