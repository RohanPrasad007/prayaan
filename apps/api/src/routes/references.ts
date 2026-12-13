import { Router } from 'express';
import { pool } from '../db.js';
import { ApiError, asyncRoute } from '../http.js';
import { z } from 'zod';
import { parse } from '../http.js';
import { agmarknetPrices } from '../market-data.js';
import { normalizeMarketPrice } from '../market-normalization.js';
import { geocodeIndia, reverseGeocodeIndia } from '../road-routing.js';
import { config } from '../config.js';
import { cachedOfficialModalPrices } from '../agmarknet-official-modal.js';
import { and, asc, eq, sql } from 'drizzle-orm';
import { runtimeDb } from '../db.js';
import {
  commodities,
  commodityCategories,
  packagingTypes,
  units,
  vehicleCategories,
  vehicleModels,
} from '../db-schema.js';

const router = Router();

router.get('/reference/market-prices/official-modal', asyncRoute(async (request, response) => {
  const input = parse(z.object({
    commodity: z.string().trim().min(2).max(80),
    state: z.string().trim().min(2).max(80).optional(),
    arrivalDate: z.iso.date(),
    page: z.coerce.number().int().min(1).max(100).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(50),
  }), request.query);
  const currentIndiaDate = new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);
  if (input.arrivalDate > currentIndiaDate)
    throw new ApiError(400, 'FUTURE_MARKET_DATE', 'Market date is in the future');
  const { page, cacheHit } = await cachedOfficialModalPrices(input);
  response.setHeader('Cache-Control', 'private, max-age=300');
  if (!page) throw new ApiError(503, 'MARKET_SOURCE_UNAVAILABLE', 'Official Agmarknet modal prices are unavailable');
  const reportAgeDays = (Date.parse(currentIndiaDate) - Date.parse(input.arrivalDate)) / 86_400_000;
  response.json({ data: page.prices, source: 'AGMARKNET_OFFICIAL',
    sourceMode: cacheHit ? 'CACHE' : 'LIVE', arrivalDate: input.arrivalDate,
    page: page.page, limit: page.limit, hasMore: page.hasMore,
    status: page.prices.length ? reportAgeDays <= 7 ? 'AVAILABLE' : 'STALE' : 'NO_DATA',
    notice: 'Reported Agmarknet modal price only, in INR per quintal. Minimum, maximum, variety and grade are not provided by this source. Reference data; never an automatic deal price.' });
}));

router.get(
  '/reference/reverse-geocode',
  asyncRoute(async (request, response) => {
    const input = parse(
      z.object({
        latitude: z.coerce.number().finite().min(5).max(39),
        longitude: z.coerce.number().finite().min(67).max(99),
      }),
      request.query,
    );
    let suggestions = null;
    try {
      suggestions = await reverseGeocodeIndia(input);
    } catch {
      /* The user-selected coordinates remain authoritative on provider failure. */
    }
    response.json({
      selectedPin: input,
      data: suggestions ?? [],
      status: suggestions ? 'AVAILABLE' : 'UNAVAILABLE',
      notice:
        'Nearby address suggestion only. The chosen pin is not an independently verified gate or postal address.' +
        (suggestions?.some((item) => item.source === 'GEOAPIFY')
          ? ' Data © Geoapify, © OpenStreetMap contributors.'
          : ''),
    });
  }),
);

router.get(
  '/reference/geocode',
  asyncRoute(async (request, response) => {
    const input = parse(
      z.object({ q: z.string().trim().min(4).max(160) }),
      request.query,
    );
    try {
      const suggestions = await geocodeIndia(input.q);
      response.json({
        data: suggestions ?? [],
        status: suggestions ? 'AVAILABLE' : 'UNAVAILABLE',
        notice:
          'Location suggestion only; confirm the actual pickup or delivery point before planning a trip.' +
          (suggestions?.some((item) => item.source === 'GEOAPIFY')
            ? ' Data © Geoapify, © OpenStreetMap contributors.'
            : ''),
      });
    } catch {
      response.json({ data: [], status: 'UNAVAILABLE' });
    }
  }),
);

router.get(
  '/reference/market-prices',
  asyncRoute(async (request, response) => {
    const input = parse(
      z.object({
        commodity: z.string().trim().min(2).max(80),
        state: z.string().trim().min(2).max(80).optional(),
        offset: z.coerce.number().int().min(0).max(10000).default(0),
        limit: z.coerce.number().int().min(1).max(99).default(50),
      }),
      request.query,
    );
    let page = null;
    try {
      page = await agmarknetPrices(input.commodity, input.state, {
        offset: input.offset,
        limit: input.limit,
      });
    } catch {
      /* Try a dated snapshot. */
    }
    if (page) {
      response.json({
        data: page.prices,
        source: 'AGMARKNET_DATA_GOV_IN',
        sourceMode: page.cacheHit ? 'CACHE' : 'LIVE',
        fetchedAt: page.fetchedAt,
        offset: input.offset,
        limit: input.limit,
        hasMore: page.hasMore,
        status:
          page.prices.length === 0
            ? 'NO_DATA'
            : page.prices.some((item) => item.freshness === 'CURRENT')
              ? 'AVAILABLE'
              : 'STALE',
        notice:
          'External mandi reference prices per quintal; never an automatic listing or deal price.',
      });
      return;
    }
    const snapshot = await pool.query<{
      prices: unknown[];
      has_more: boolean;
      fetched_at: Date;
    }>(
      `select s.prices,s.has_more,s.fetched_at from app.market_reference_snapshots s
     join app.market_reference_watches w on w.id=s.watch_id
     where lower(w.commodity)=lower($1) and lower(w.state)=lower($2)
       and s.offset_rows=$3 and s.limit_rows=$4
       and ($5::uuid is null or s.source_resource_id=$5)
     order by s.fetched_at desc,s.id desc limit 1`,
      [
        input.commodity,
        input.state ?? '',
        input.offset,
        input.limit,
        config.AGMARKNET_RESOURCE_ID ?? null,
      ],
    );
    const saved = snapshot.rows[0];
    const prices =
      saved && Array.isArray(saved.prices)
        ? saved.prices.map((item) => ({
            ...(item as Record<string, unknown>),
            freshness: 'STALE',
          }))
        : [];
    response.json({
      data: prices,
      source: 'AGMARKNET_DATA_GOV_IN',
      sourceMode: saved ? 'SNAPSHOT' : 'UNAVAILABLE',
      fetchedAt: saved?.fetched_at?.toISOString() ?? null,
      offset: input.offset,
      limit: input.limit,
      hasMore: saved?.has_more ?? false,
      status: saved ? 'STALE' : 'UNAVAILABLE',
      notice: saved
        ? 'Previously observed mandi prices; source is unavailable and these values may be outdated.'
        : 'External mandi reference prices are unavailable; no price can be inferred.',
    });
  }),
);

router.get(
  '/reference/market-prices/mapped',
  asyncRoute(async (request, response) => {
    const input = parse(
      z.object({
        commodityId: z.uuid(),
        state: z.string().trim().max(80).default(''),
        unitCode: z.enum(['KG', 'QUINTAL', 'MT', 'TONNE']),
        offset: z.coerce.number().int().min(0).max(10000).default(0),
        limit: z.coerce.number().int().min(1).max(99).default(50),
      }),
      request.query,
    );
    const mapping = await pool.query<{
      source_commodity: string;
      source_variety: string | null;
      source_market: string | null;
      source_grade: string | null;
      state: string;
      to_base_factor: string;
    }>(
      `select m.source_commodity,m.source_variety,m.source_market,m.source_grade,m.state,u.to_base_factor
     from app.market_commodity_mappings m
     join app.commodities c on c.id=m.commodity_id and c.active
     join app.units u on u.code=$3 and u.dimension='MASS'
     where m.commodity_id=$1 and lower(m.state)=lower($2)`,
      [input.commodityId, input.state, input.unitCode],
    );
    const reviewed = mapping.rows[0];
    if (!reviewed) {
      response.json({
        data: [],
        source: 'AGMARKNET_DATA_GOV_IN',
        status: 'UNMAPPED',
        sourceMode: 'UNAVAILABLE',
        fetchedAt: null,
        mapping: null,
        offset: input.offset,
        limit: input.limit,
        hasMore: false,
        notice:
          'No operator-reviewed commodity, variety, state and mass-unit mapping exists.',
      });
      return;
    }
    let page = null;
    try {
      page = await agmarknetPrices(
        reviewed.source_commodity,
        reviewed.state || undefined,
        { offset: input.offset, limit: input.limit },
      );
    } catch {
      /* Try a dated observation. */
    }
    let sourceMode: 'LIVE' | 'CACHE' | 'SNAPSHOT' | 'UNAVAILABLE' =
      page?.cacheHit ? 'CACHE' : page ? 'LIVE' : 'UNAVAILABLE';
    let fetchedAt: string | null = page?.fetchedAt ?? null;
    let hasMore = page?.hasMore ?? false;
    let prices = page?.prices ?? [];
    if (!page) {
      const snapshot = await pool.query<{
        prices: unknown[];
        has_more: boolean;
        fetched_at: Date;
      }>(
        `select s.prices,s.has_more,s.fetched_at from app.market_reference_snapshots s
       join app.market_reference_watches w on w.id=s.watch_id
       where lower(w.commodity)=lower($1) and lower(w.state)=lower($2)
         and s.offset_rows=$3 and s.limit_rows=$4
         and ($5::uuid is null or s.source_resource_id=$5)
       order by s.fetched_at desc,s.id desc limit 1`,
        [
          reviewed.source_commodity,
          reviewed.state,
          input.offset,
          input.limit,
          config.AGMARKNET_RESOURCE_ID ?? null,
        ],
      );
      const saved = snapshot.rows[0];
      if (saved && Array.isArray(saved.prices)) {
        prices = saved.prices.map((item) => ({
          ...(item as Record<string, unknown>),
          freshness: 'STALE',
        })) as typeof prices;
        sourceMode = 'SNAPSHOT';
        fetchedAt = saved.fetched_at.toISOString();
        hasMore = saved.has_more;
      }
    }
    const compared = prices
      .filter(
        (item) =>
          (!reviewed.source_variety ||
            item.variety.trim().toLowerCase() ===
              reviewed.source_variety.toLowerCase()) &&
          (!reviewed.source_market ||
            item.market.trim().toLowerCase() ===
              reviewed.source_market.toLowerCase()) &&
          (!reviewed.source_grade ||
            item.grade?.trim().toLowerCase() ===
              reviewed.source_grade.toLowerCase()),
      )
      .flatMap((item) => {
        const normalized = normalizeMarketPrice(
          item,
          input.unitCode,
          Number(reviewed.to_base_factor),
        );
        return normalized ? [normalized] : [];
      });
    response.json({
      data: compared,
      source: 'AGMARKNET_DATA_GOV_IN',
      sourceMode,
      fetchedAt,
      mapping: {
        commodityId: input.commodityId,
        sourceCommodity: reviewed.source_commodity,
        sourceVariety: reviewed.source_variety,
        sourceMarket: reviewed.source_market,
        sourceGrade: reviewed.source_grade,
        state: reviewed.state,
        unitCode: input.unitCode,
      },
      offset: input.offset,
      limit: input.limit,
      hasMore,
      status:
        sourceMode === 'UNAVAILABLE'
          ? 'UNAVAILABLE'
          : compared.length === 0
            ? 'NO_DATA'
            : sourceMode === 'SNAPSHOT'
              ? 'STALE'
              : compared.some((item) => item.freshness === 'CURRENT')
                ? 'AVAILABLE'
                : 'STALE',
      notice:
        'Reviewed wholesale source mapping; rounded paise per selected mass unit are reference estimates, never automatic listing or deal prices.',
    });
  }),
);

router.get(
  '/reference/pins/:pinCode',
  asyncRoute(async (request, response) => {
    const pin = parse(z.string().regex(/^\d{6}$/), request.params.pinCode);
    const latest = await pool.query<{ source_date: string | null }>(
      'select max(source_date)::text as source_date from app.pin_directory',
    );
    const sourceDate = latest.rows[0]?.source_date ?? null;
    if (!sourceDate) {
      response.json({
        data: [],
        source: null,
        sourceDate: null,
        status: 'UNAVAILABLE',
        addressVerified: false,
        notice: 'India Post directory has not been imported.',
      });
      return;
    }
    const result = await pool.query(
      `select pin_code,office_name,district,state,office_type,delivery_status,source_date
     from app.pin_directory where pin_code=$1 and source_date=$2::date
     order by office_name limit 100`,
      [pin, sourceDate],
    );
    response.json({
      data: result.rows,
      source: 'INDIA_POST_DIRECTORY',
      sourceDate,
      status: result.rows.length ? 'AVAILABLE' : 'NO_MATCH',
      addressVerified: false,
      notice:
        'Directory entries are location suggestions, not address verification.',
    });
  }),
);

router.get(
  '/reference/units',
  asyncRoute(async (_request, response) => {
    const rows = await runtimeDb
      .select({
        code: units.code,
        dimension: units.dimension,
        to_base_factor: units.toBaseFactor,
      })
      .from(units)
      .orderBy(asc(units.code));
    response.json({ data: rows });
  }),
);
router.get(
  '/reference/commodity-categories',
  asyncRoute(async (_request, response) => {
    const rows = await runtimeDb
      .select({
        id: commodityCategories.id,
        code: commodityCategories.code,
        name: commodityCategories.name,
      })
      .from(commodityCategories)
      .where(eq(commodityCategories.active, true))
      .orderBy(asc(commodityCategories.name));
    response.json({ data: rows });
  }),
);
router.get(
  '/reference/commodities',
  asyncRoute(async (_request, response) => {
    const rows = await runtimeDb
      .select({
        id: commodities.id,
        code: commodities.code,
        name: commodities.name,
        category_id: commodities.categoryId,
        category_code: commodityCategories.code,
        category_name: commodityCategories.name,
        specification_schema: commodities.specificationSchema,
        subcategory_name: sql<
          string | null
        >`${commodities.specificationSchema}->>'subcategory'`,
        item_kind: sql<
          string | null
        >`${commodities.specificationSchema}->>'itemKind'`,
      })
      .from(commodities)
      .innerJoin(
        commodityCategories,
        eq(commodities.categoryId, commodityCategories.id),
      )
      .where(
        and(eq(commodities.active, true), eq(commodityCategories.active, true)),
      )
      .orderBy(asc(commodityCategories.name), asc(commodities.name));
    response.json({ data: rows });
  }),
);
router.get(
  '/reference/vehicle-categories',
  asyncRoute(async (_request, response) => {
    const rows = await runtimeDb
      .select({
        id: vehicleCategories.id,
        code: vehicleCategories.code,
        name: vehicleCategories.name,
      })
      .from(vehicleCategories)
      .where(eq(vehicleCategories.active, true))
      .orderBy(asc(vehicleCategories.name));
    response.json({ data: rows });
  }),
);
router.get(
  '/reference/packaging',
  asyncRoute(async (_request, response) => {
    const rows = await runtimeDb
      .select({
        id: packagingTypes.id,
        code: packagingTypes.code,
        name: packagingTypes.name,
        weight_kg: packagingTypes.weightKg,
        volume_m3: packagingTypes.volumeM3,
        source: packagingTypes.source,
      })
      .from(packagingTypes)
      .where(eq(packagingTypes.active, true))
      .orderBy(asc(packagingTypes.name));
    response.json({ data: rows });
  }),
);
router.get(
  '/reference/vehicle-models',
  asyncRoute(async (_request, response) => {
    const rows = await runtimeDb
      .select({
        id: vehicleModels.id,
        manufacturer: vehicleModels.manufacturer,
        model_name: vehicleModels.modelName,
        catalog_row: vehicleModels.catalogRow,
        body_label: vehicleModels.bodyLabel,
        indicative_payload_text: vehicleModels.indicativePayloadText,
        weight_class_text: vehicleModels.weightClassText,
        typical_use: vehicleModels.typicalUse,
        body_type_options: vehicleModels.bodyTypeOptions,
        fuel_options: vehicleModels.fuelOptions,
        payload_kg: vehicleModels.payloadKg,
        volume_m3: vehicleModels.volumeM3,
        source: vehicleModels.source,
        category_code: vehicleCategories.code,
        category_name: vehicleCategories.name,
      })
      .from(vehicleModels)
      .innerJoin(
        vehicleCategories,
        eq(vehicleModels.categoryId, vehicleCategories.id),
      )
      .where(
        and(eq(vehicleModels.active, true), eq(vehicleCategories.active, true)),
      )
      .orderBy(
        asc(vehicleCategories.name),
        asc(vehicleModels.manufacturer),
        asc(vehicleModels.modelName),
      );
    response.json({ data: rows });
  }),
);

export default router;
