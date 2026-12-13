import { Router } from 'express';
import { z } from 'zod';
import { pool, transaction } from '../db.js';
import { bookingLocation } from '../booking-location.js';
import {
  ApiError,
  type AuthedRequest,
  asyncRoute,
  parse,
  requireBusiness,
} from '../http.js';
import {
  bookingLocationSnapshot,
  savedLocationSelection,
} from '../operational-location-snapshot.js';

import { updateLotPackingSchema, replaceLotPacking } from '../lot-packing.js';
import {
  unitCode,
  unitsPerPack,
  createLotSchema as createLot,
} from './catalogue-schema.js';
const router = Router();
const uuid = z.uuid();

router.get(
  '/lots',
  asyncRoute(async (request, response) => {
    const filters = parse(
      z.object({
        q: z.string().trim().min(1).max(100).optional(),
        sellerBusinessId: uuid.optional(),
        commodityId: uuid.optional(),
        categoryId: uuid.optional(),
        categoryName: z.string().trim().min(2).max(120).optional(),
        subcategoryName: z.string().trim().min(2).max(120).optional(),
        commodityName: z.string().trim().min(1).max(160).optional(),
        unitCode: unitCode.optional(),
        minPriceMinor: z.coerce.number().int().nonnegative().safe().optional(),
        maxPriceMinor: z.coerce.number().int().nonnegative().safe().optional(),
        page: z.coerce.number().int().min(1).max(1000).default(1),
        limit: z.coerce.number().int().min(1).max(100).default(20),
      }),
      request.query,
    );
    if (
      filters.minPriceMinor !== undefined &&
      filters.maxPriceMinor !== undefined &&
      filters.minPriceMinor > filters.maxPriceMinor
    ) {
      throw new ApiError(
        400,
        'INVALID_PRICE_RANGE',
        'Minimum price exceeds maximum price',
      );
    }
    const result = await pool.query(
      `select l.id,l.public_ref,l.seller_business_id,l.commodity_id,l.category_id,l.title,l.description,l.unit_code,l.units_per_pack,l.asking_price_minor,
       l.available_qty,l.minimum_order_qty,l.supply_mode,l.origin_location,l.lead_time_days,l.status,l.version,
       l.created_at,l.updated_at,app.lot_packing_view(l.id) as packing_profiles,b.name as seller_name,
       coalesce(g.name,l.custom_category_name) as category_name,
       coalesce(l.subcategory_name,c.specification_schema->>'subcategory') as subcategory_name,
       coalesce(c.name,l.custom_commodity_name) as commodity_name
     from app.product_lots l join app.businesses b on b.id=l.seller_business_id
     left join app.commodities c on c.id=l.commodity_id
     left join app.commodity_categories g on g.id=coalesce(l.category_id,c.category_id)
     where l.status='PUBLISHED' and b.status='ACTIVE' and (l.supply_mode='ON_DEMAND' or l.available_qty >= l.minimum_order_qty)
       and (l.commodity_id is null or exists (
         select 1 from app.commodities c join app.commodity_categories g on g.id=c.category_id
         where c.id=l.commodity_id and c.active and g.active
           and c.specification_schema->>'itemKind' is distinct from 'SERVICE'))
       and ($1::text is null or
         to_tsvector('simple',coalesce(l.title,'') || ' ' || coalesce(l.description,''))
           @@ plainto_tsquery('simple',$1)
         or l.title operator(extensions.%) $1)
       and ($2::uuid is null or l.seller_business_id=$2)
       and ($3::text is null or l.unit_code=$3)
       and ($4::bigint is null or l.asking_price_minor >= $4)
       and ($5::bigint is null or l.asking_price_minor <= $5)
       and ($6::uuid is null or l.commodity_id=$6)
       and ($7::uuid is null or coalesce(l.category_id,c.category_id)=$7)
       and ($8::text is null or lower(coalesce(c.name,l.custom_commodity_name))=lower($8))
       and ($11::text is null or lower(coalesce(g.name,l.custom_category_name))=lower($11))
       and ($12::text is null or lower(coalesce(l.subcategory_name,c.specification_schema->>'subcategory'))=lower($12))
     order by case when $1::text is null then 0 else
       ts_rank(to_tsvector('simple',coalesce(l.title,'') || ' ' || coalesce(l.description,'')),
         plainto_tsquery('simple',$1)) * 2 + extensions.similarity(l.title,$1) end desc,
       l.updated_at desc,l.id desc limit $9 offset $10`,
      [
        filters.q ?? null,
        filters.sellerBusinessId ?? null,
        filters.unitCode ?? null,
        filters.minPriceMinor ?? null,
        filters.maxPriceMinor ?? null,
        filters.commodityId ?? null,
        filters.categoryId ?? null,
        filters.commodityName ?? null,
        filters.limit + 1,
        (filters.page - 1) * filters.limit,
        filters.categoryName ?? null,
        filters.subcategoryName ?? null,
      ],
    );
    response.json({
      data: result.rows.slice(0, filters.limit),
      page: filters.page,
      hasMore: result.rows.length > filters.limit,
    });
  }),
);

router.get(
  '/lots/mine',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const businessId = parse(uuid, request.query.businessId);
    await requireBusiness(actor, businessId, 'SELLER');
    const result = await pool.query(
      `select l.*,app.lot_packing_view(l.id) as packing_profiles,coalesce(g.name,l.custom_category_name) as category_name,
       coalesce(l.subcategory_name,c.specification_schema->>'subcategory') as resolved_subcategory_name,
       coalesce(c.name,l.custom_commodity_name) as commodity_name
     from app.product_lots l
     left join app.commodities c on c.id=l.commodity_id
     left join app.commodity_categories g on g.id=coalesce(l.category_id,c.category_id)
     where l.seller_business_id=$1 order by l.updated_at desc,l.id desc limit 100`,
      [businessId],
    );
    response.json({
      data: result.rows.map((row) => ({
        ...row,
        subcategory_name: row.resolved_subcategory_name,
      })),
    });
  }),
);

router.get(
  '/price-change-quota',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const businessId = parse(uuid, request.query.businessId);
    await requireBusiness(actor, businessId, 'SELLER');
    const result = await pool.query(
      `select (now() at time zone 'Asia/Kolkata')::date::text as ist_day,
       coalesce((select change_count from app.price_change_counters
         where seller_business_id=$1 and ist_day=(now() at time zone 'Asia/Kolkata')::date),0)::int as used`,
      [businessId],
    );
    const used = result.rows[0].used as number;
    response.json({
      data: {
        istDay: result.rows[0].ist_day,
        used,
        remaining: Math.max(0, 2 - used),
        limit: 2,
      },
    });
  }),
);

router.get(
  '/lots/:lotId',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const lotId = parse(uuid, request.params.lotId);
    const result = await pool.query(
      `select l.*,app.lot_packing_view(l.id) as packing_profiles,b.name as seller_name,b.status as seller_status,
       coalesce(g.name,l.custom_category_name) as category_name,
       coalesce(l.subcategory_name,c.specification_schema->>'subcategory') as resolved_subcategory_name,
       coalesce(c.name,l.custom_commodity_name) as commodity_name
     from app.product_lots l join app.businesses b on b.id=l.seller_business_id
     left join app.commodities c on c.id=l.commodity_id
     left join app.commodity_categories g on g.id=coalesce(l.category_id,c.category_id)
     where l.id=$1`,
      [lotId],
    );
    const lot = result.rows[0];
    if (!lot) throw new ApiError(404, 'NOT_FOUND', 'Listing not found');
    if (lot.status !== 'PUBLISHED' || lot.seller_status !== 'ACTIVE') {
      const access = await pool.query(
        "select 1 from app.business_memberships where business_id=$1 and auth_user_id=$2 and status='ACTIVE'",
        [lot.seller_business_id, actor.userId],
      );
      if (!access.rowCount)
        throw new ApiError(404, 'NOT_FOUND', 'Listing not found');
    }
    response.json({ data: lot });
  }),
);

router.get(
  '/lots/:lotId/stock',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const lotId = parse(uuid, request.params.lotId);
    const lot = await pool.query(
      'select seller_business_id from app.product_lots where id=$1',
      [lotId],
    );
    if (!lot.rows[0]) throw new ApiError(404, 'NOT_FOUND', 'Listing not found');
    await requireBusiness(actor, lot.rows[0].seller_business_id, 'SELLER');
    const result = await pool.query(
      `select id,event_kind,delta_qty,balance_qty,actor_user_id,order_id,consignment_id,occurred_at
     from app.stock_ledger where lot_id=$1 order by occurred_at desc,id desc limit 100`,
      [lotId],
    );
    response.json({ data: result.rows });
  }),
);

router.get(
  '/lots/:lotId/prices',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const lotId = parse(uuid, request.params.lotId);
    const lot = await pool.query(
      'select seller_business_id from app.product_lots where id=$1',
      [lotId],
    );
    if (!lot.rows[0]) throw new ApiError(404, 'NOT_FOUND', 'Listing not found');
    await requireBusiness(actor, lot.rows[0].seller_business_id, 'SELLER');
    const result = await pool.query(
      'select id,version,price_minor,changed_by,created_at from app.listing_price_versions where lot_id=$1 order by version desc limit 100',
      [lotId],
    );
    response.json({ data: result.rows });
  }),
);

router.post(
  '/lots',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const input = parse(createLot, request.body);
    await requireBusiness(actor, input.sellerBusinessId, 'SELLER');
    if (
      input.supplyMode === 'STOCKED' &&
      input.minimumOrderQty > input.availableQty
    )
      throw new ApiError(
        400,
        'INVALID_QUANTITY',
        'Minimum order quantity exceeds available quantity',
      );
    if (input.supplyMode === 'ON_DEMAND' && !input.leadTimeDays)
      throw new ApiError(
        400,
        'LEAD_TIME_REQUIRED',
        'On-demand supply needs a lead time',
      );
    if (input.categoryId && input.customCategoryName)
      throw new ApiError(
        422,
        'INVALID_TAXONOMY',
        'Choose a reference category or enter another category',
      );
    if (
      input.commodityId &&
      (input.customCommodityName || input.customCategoryName)
    )
      throw new ApiError(
        422,
        'INVALID_TAXONOMY',
        'Reference commodity cannot have custom names',
      );
    if (
      (input.categoryId || input.customCategoryName || input.subcategoryName) &&
      !input.commodityId &&
      !input.customCommodityName
    )
      throw new ApiError(
        422,
        'INVALID_TAXONOMY',
        'Product name required for selected taxonomy',
      );
    if (
      input.customCommodityName &&
      (!input.subcategoryName ||
        (!input.categoryId && !input.customCategoryName))
    )
      throw new ApiError(
        422,
        'INVALID_TAXONOMY',
        'Custom product requires a category and subcategory',
      );
    let categoryId = input.categoryId ?? null;
    let subcategoryName = input.subcategoryName ?? null;
    if (input.commodityId) {
      const reference = await pool.query(
        `select c.category_id,c.specification_schema->>'subcategory' as subcategory_name
       from app.commodities c join app.commodity_categories g on g.id=c.category_id
       where c.id=$1 and c.active and g.active
         and c.specification_schema->>'itemKind' is distinct from 'SERVICE'`,
        [input.commodityId],
      );
      if (!reference.rowCount)
        throw new ApiError(
          422,
          'INVALID_COMMODITY',
          'Active commodity required',
        );
      const row = reference.rows[0];
      if (
        (categoryId && categoryId !== row.category_id) ||
        (subcategoryName && subcategoryName !== row.subcategory_name)
      ) {
        throw new ApiError(
          422,
          'INVALID_TAXONOMY',
          'Commodity does not belong to the selected category and subcategory',
        );
      }
      categoryId = row.category_id;
      subcategoryName = row.subcategory_name;
    } else if (categoryId) {
      const category = await pool.query(
        `select 1 from app.commodity_categories g where g.id=$1 and g.active
       and exists (select 1 from app.commodities c where c.category_id=g.id and c.active
         and c.specification_schema->>'itemKind' is distinct from 'SERVICE')`,
        [categoryId],
      );
      if (!category.rowCount)
        throw new ApiError(422, 'INVALID_CATEGORY', 'Active category required');
    }
    const lot = await transaction(async (client) => {
      const origin =
        input.originLocation == null
          ? null
          : await bookingLocationSnapshot(
              client,
              input.sellerBusinessId,
              'PICKUP_GATE',
              input.originLocation,
            );
      const result = await client.query(
        `insert into app.product_lots (public_ref,seller_business_id,commodity_id,category_id,subcategory_name,custom_category_name,custom_commodity_name,title,description,unit_code,units_per_pack,asking_price_minor,available_qty,minimum_order_qty,supply_mode,lead_time_days,origin_location)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17) returning *`,
        [
          `LOT-${crypto.randomUUID().slice(0, 12).toUpperCase()}`,
          input.sellerBusinessId,
          input.commodityId ?? null,
          categoryId,
          subcategoryName,
          input.customCategoryName ?? null,
          input.customCommodityName ?? null,
          input.title,
          input.description ?? null,
          input.unitCode,
          input.unitsPerPack ?? null,
          input.askingPriceMinor,
          input.availableQty,
          input.minimumOrderQty,
          input.supplyMode,
          input.leadTimeDays ?? null,
          origin ? JSON.stringify(origin) : null,
        ],
      );
      await replaceLotPacking(
        client,
        result.rows[0],
        input.packingProfiles,
        actor.userId,
      );
      await client.query(
        `insert into app.stock_ledger (lot_id,event_kind,delta_qty,balance_qty,actor_user_id)
       values ($1,'LOT_CREATED',$2,$2,$3)`,
        [result.rows[0].id, input.availableQty, actor.userId],
      );
      await client.query(
        `insert into app.listing_price_versions (lot_id,version,price_minor,changed_by)
       values ($1,$2,$3,$4)`,
        [
          result.rows[0].id,
          result.rows[0].version,
          input.askingPriceMinor,
          actor.userId,
        ],
      );
      await client.query(
        `insert into app.listing_supply_versions (lot_id,version,supply_mode,lead_time_days,changed_by)
       values ($1,$2,$3,$4,$5)`,
        [
          result.rows[0].id,
          result.rows[0].version,
          input.supplyMode,
          input.leadTimeDays ?? null,
          actor.userId,
        ],
      );
      return {
        ...result.rows[0],
        packing_profiles: (
          await client.query('select app.lot_packing_view($1) as profiles', [
            result.rows[0].id,
          ])
        ).rows[0].profiles,
      };
    });
    response.status(201).json({ data: lot });
  }),
);

router.patch(
  '/lots/:lotId',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor,
      lotId = parse(uuid, request.params.lotId),
      input = parse(updateLotPackingSchema, request.body);
    const found = await pool.query(
      'select seller_business_id from app.product_lots where id=$1',
      [lotId],
    );
    if (!found.rows[0])
      throw new ApiError(404, 'NOT_FOUND', 'Listing not found');
    await requireBusiness(actor, found.rows[0].seller_business_id, 'SELLER');
    const updated = await transaction(async (client) => {
      const lot = (
        await client.query(
          'select * from app.product_lots where id=$1 for update',
          [lotId],
        )
      ).rows[0];
      if (!lot || lot.status === 'ARCHIVED')
        throw new ApiError(
          409,
          'INVALID_STATE',
          'Archived listing cannot change packing',
        );
      if (lot.version !== input.expectedVersion)
        throw new ApiError(
          409,
          'STALE_LOT',
          'Listing changed; refresh before updating packing',
        );
      await replaceLotPacking(client, lot, input.packingProfiles, actor.userId);
      return (
        await client.query(
          'update app.product_lots set version=version+1,updated_at=now() where id=$1 returning *,app.lot_packing_view(id) as packing_profiles',
          [lotId],
        )
      ).rows[0];
    });
    response.json({ data: updated });
  }),
);

router.put(
  '/lots/:lotId/pack-size',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const lotId = parse(uuid, request.params.lotId);
    const { unitsPerPack: amount, expectedVersion } = parse(
      z.strictObject({
        unitsPerPack: unitsPerPack.nullable(),
        expectedVersion: z.number().int().positive().optional(),
      }),
      request.body,
    );
    const lot = await pool.query(
      'select seller_business_id from app.product_lots where id=$1',
      [lotId],
    );
    if (!lot.rows[0]) throw new ApiError(404, 'NOT_FOUND', 'Listing not found');
    await requireBusiness(actor, lot.rows[0].seller_business_id, 'SELLER');
    const updated = await pool.query(
      `update app.product_lots set units_per_pack=$2,version=version+1,updated_at=now()
       where id=$1 and status<>'ARCHIVED' and ($3::int is null or version=$3) returning *`,
      [lotId, amount, expectedVersion ?? null],
    );
    if (!updated.rows[0] && expectedVersion !== undefined)
      throw new ApiError(
        409,
        'LOT_VERSION_CHANGED',
        'Listing changed or was archived. Reload before changing its pack declaration.',
      );
    if (!updated.rows[0])
      throw new ApiError(
        409,
        'INVALID_STATE',
        'Archived listing cannot change pack size',
      );
    response.json({ data: updated.rows[0] });
  }),
);

router.put(
  '/lots/:lotId/origin-location',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const lotId = parse(uuid, request.params.lotId);
    const input = parse(
      z.union([savedLocationSelection, bookingLocation]),
      request.body,
    );
    const lot = await pool.query(
      'select seller_business_id from app.product_lots where id=$1',
      [lotId],
    );
    if (!lot.rows[0]) throw new ApiError(404, 'NOT_FOUND', 'Listing not found');
    await requireBusiness(actor, lot.rows[0].seller_business_id, 'SELLER');
    const updated = await transaction(async (client) => {
      const origin = await bookingLocationSnapshot(
        client,
        lot.rows[0].seller_business_id,
        'PICKUP_GATE',
        input,
      );
      return client.query(
        `update app.product_lots set origin_location=$2,version=version+1,updated_at=now()
       where id=$1 and status<>'ARCHIVED' returning *`,
        [lotId, JSON.stringify(origin)],
      );
    });
    if (!updated.rows[0])
      throw new ApiError(
        409,
        'INVALID_STATE',
        'Archived listing cannot change pickup location',
      );
    response.json({ data: updated.rows[0] });
  }),
);

router.post(
  '/lots/:lotId/supply-mode',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const lotId = parse(uuid, request.params.lotId);
    const input = parse(
      z.object({
        supplyMode: z.enum(['STOCKED', 'ON_DEMAND']),
        leadTimeDays: z.number().int().min(1).max(365).nullable().optional(),
      }),
      request.body,
    );
    const lot = await pool.query(
      'select seller_business_id from app.product_lots where id=$1',
      [lotId],
    );
    if (!lot.rows[0]) throw new ApiError(404, 'NOT_FOUND', 'Listing not found');
    await requireBusiness(actor, lot.rows[0].seller_business_id, 'SELLER');
    const updated = await transaction(async (client) => {
      const locked = await client.query(
        'select * from app.product_lots where id=$1 for update',
        [lotId],
      );
      const current = locked.rows[0];
      if (current.status === 'ARCHIVED')
        throw new ApiError(
          409,
          'INVALID_STATE',
          'Archived listing cannot change supply mode',
        );
      if (input.supplyMode === 'ON_DEMAND' && !input.leadTimeDays)
        throw new ApiError(
          400,
          'LEAD_TIME_REQUIRED',
          'On-demand supply needs a lead time',
        );
      if (
        input.supplyMode === 'STOCKED' &&
        Number(current.available_qty) < Number(current.minimum_order_qty)
      ) {
        throw new ApiError(
          409,
          'INSUFFICIENT_STOCK',
          'Restore stock before switching to stocked supply',
        );
      }
      const days = input.supplyMode === 'ON_DEMAND' ? input.leadTimeDays : null;
      if (
        current.supply_mode === input.supplyMode &&
        current.lead_time_days === days
      )
        throw new ApiError(400, 'NO_CHANGE', 'Supply terms are unchanged');
      const result = await client.query(
        `update app.product_lots set supply_mode=$2,lead_time_days=$3,version=version+1,updated_at=now()
       where id=$1 returning *`,
        [lotId, input.supplyMode, days],
      );
      await client.query(
        `insert into app.listing_supply_versions (lot_id,version,supply_mode,lead_time_days,changed_by)
       values ($1,$2,$3,$4,$5)`,
        [lotId, result.rows[0].version, input.supplyMode, days, actor.userId],
      );
      return result.rows[0];
    });
    response.json({ data: updated });
  }),
);

router.post(
  '/lots/:lotId/publish',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const lotId = parse(uuid, request.params.lotId);
    const lot = await pool.query(
      'select seller_business_id from app.product_lots where id=$1',
      [lotId],
    );
    if (!lot.rows[0]) throw new ApiError(404, 'NOT_FOUND', 'Listing not found');
    await requireBusiness(actor, lot.rows[0].seller_business_id, 'SELLER');
    const result = await transaction(async (client) => {
      const published = await client.query(
        `update app.product_lots l set status='PUBLISHED',updated_at=now(),version=version+1
       where l.id=$1 and l.status in ('DRAFT','PAUSED') and (l.supply_mode='ON_DEMAND' or l.available_qty >= l.minimum_order_qty)
         and (l.commodity_id is null or exists (
           select 1 from app.commodities c join app.commodity_categories g on g.id=c.category_id
           where c.id=l.commodity_id and c.active and g.active
             and c.specification_schema->>'itemKind' is distinct from 'SERVICE')) and exists (
         select 1 from app.subscriptions s where s.business_id=l.seller_business_id and s.status='ACTIVE_DEMO' and s.ends_at>now()) returning *`,
        [lotId],
      );
      if (!published.rows[0])
        throw new ApiError(
          409,
          'ENTITLEMENT_OR_STATE',
          'Active demo subscription and draft/paused listing required',
        );
      await client.query(
        "insert into app.outbox_events (kind,aggregate_id,payload) values ('LISTING_PUBLISHED',$1,$2)",
        [
          lotId,
          JSON.stringify({ businessId: published.rows[0].seller_business_id }),
        ],
      );
      return published.rows[0];
    });
    response.json({ data: result });
  }),
);

router.post(
  '/lots/:lotId/quantity',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const lotId = parse(uuid, request.params.lotId);
    const input = parse(
      z.object({ availableQty: z.number().nonnegative().multipleOf(0.0001) }),
      request.body,
    );
    const lot = await pool.query(
      'select seller_business_id from app.product_lots where id=$1',
      [lotId],
    );
    if (!lot.rows[0]) throw new ApiError(404, 'NOT_FOUND', 'Listing not found');
    await requireBusiness(actor, lot.rows[0].seller_business_id, 'SELLER');
    const updated = await transaction(async (client) => {
      const before = await client.query(
        'select available_qty from app.product_lots where id=$1 for update',
        [lotId],
      );
      const result = await client.query(
        `update app.product_lots set available_qty=$2,updated_at=now(),version=version+1
       where id=$1 and status in ('DRAFT','PAUSED','PUBLISHED') and available_qty<>$2
       returning *`,
        [lotId, input.availableQty],
      );
      if (!result.rows[0])
        throw new ApiError(
          409,
          'INVALID_STATE_OR_NO_CHANGE',
          'Editable listing and a changed quantity required',
        );
      await client.query(
        `insert into app.stock_ledger (lot_id,event_kind,delta_qty,balance_qty,actor_user_id)
       values ($1,'SELLER_ADJUSTMENT',$2::numeric-$3::numeric,$2,$4)`,
        [
          lotId,
          result.rows[0].available_qty,
          before.rows[0].available_qty,
          actor.userId,
        ],
      );
      return result.rows[0];
    });
    response.json({ data: updated });
  }),
);

router.post(
  '/lots/:lotId/pause',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const lotId = parse(uuid, request.params.lotId);
    const lot = await pool.query(
      'select seller_business_id from app.product_lots where id=$1',
      [lotId],
    );
    if (!lot.rows[0]) throw new ApiError(404, 'NOT_FOUND', 'Listing not found');
    await requireBusiness(actor, lot.rows[0].seller_business_id, 'SELLER');
    const result = await pool.query(
      "update app.product_lots set status='PAUSED',updated_at=now(),version=version+1 where id=$1 and status='PUBLISHED' returning *",
      [lotId],
    );
    if (!result.rows[0])
      throw new ApiError(409, 'INVALID_STATE', 'Published listing required');
    response.json({ data: result.rows[0] });
  }),
);

router.post(
  '/lots/:lotId/archive',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const lotId = parse(uuid, request.params.lotId);
    const lot = await pool.query(
      'select seller_business_id from app.product_lots where id=$1',
      [lotId],
    );
    if (!lot.rows[0]) throw new ApiError(404, 'NOT_FOUND', 'Listing not found');
    await requireBusiness(actor, lot.rows[0].seller_business_id, 'SELLER');
    const result = await pool.query(
      "update app.product_lots set status='ARCHIVED',updated_at=now(),version=version+1 where id=$1 and status in ('DRAFT','PAUSED','PUBLISHED') returning *",
      [lotId],
    );
    if (!result.rows[0])
      throw new ApiError(409, 'INVALID_STATE', 'Active listing required');
    response.json({ data: result.rows[0] });
  }),
);

router.post(
  '/lots/:lotId/price',
  asyncRoute(async (request, response) => {
    const actor = (request as AuthedRequest).actor;
    const lotId = parse(uuid, request.params.lotId);
    const input = parse(
      z.object({ askingPriceMinor: z.number().int().nonnegative().safe() }),
      request.body,
    );
    const lot = await pool.query(
      'select seller_business_id from app.product_lots where id=$1',
      [lotId],
    );
    if (!lot.rows[0]) throw new ApiError(404, 'NOT_FOUND', 'Listing not found');
    await requireBusiness(actor, lot.rows[0].seller_business_id, 'SELLER');
    const updated = await transaction(async (client) => {
      const locked = await client.query(
        'select * from app.product_lots where id=$1 for update',
        [lotId],
      );
      const current = locked.rows[0];
      if (current.status === 'ARCHIVED')
        throw new ApiError(
          409,
          'INVALID_STATE',
          'Archived listing cannot be repriced',
        );
      if (Number(current.asking_price_minor) === input.askingPriceMinor)
        throw new ApiError(400, 'NO_CHANGE', 'Price is unchanged');
      const counter = await client.query(
        `insert into app.price_change_counters (seller_business_id,ist_day,change_count)
       values ($1,(now() at time zone 'Asia/Kolkata')::date,1)
       on conflict (seller_business_id,ist_day) do update set change_count=price_change_counters.change_count+1
       where price_change_counters.change_count<2 returning change_count`,
        [current.seller_business_id],
      );
      if (!counter.rowCount)
        throw new ApiError(
          429,
          'PRICE_LIMIT',
          'Two price changes per IST day allowed',
        );
      const next = await client.query(
        'update app.product_lots set asking_price_minor=$2,version=version+1,updated_at=now() where id=$1 returning *',
        [lotId, input.askingPriceMinor],
      );
      await client.query(
        'insert into app.listing_price_versions (lot_id,version,price_minor,changed_by) values ($1,$2,$3,$4)',
        [lotId, next.rows[0].version, input.askingPriceMinor, actor.userId],
      );
      return next.rows[0];
    });
    response.json({ data: updated });
  }),
);

export default router;
