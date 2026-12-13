import { createHash } from 'node:crypto';
import { Redis } from '@upstash/redis';
import { config } from './config.js';

export type MarketPrice = {
  state: string;
  district: string;
  market: string;
  commodity: string;
  variety: string;
  grade?: string;
  arrivalDate: string;
  minPriceInrPerQuintal: number;
  maxPriceInrPerQuintal: number;
  modalPriceInrPerQuintal: number;
  source: 'AGMARKNET_DATA_GOV_IN';
  fetchedAt: string;
  unit: 'INR_PER_QUINTAL';
  freshness: 'CURRENT' | 'STALE' | 'UNKNOWN';
};
export type MarketPage = {
  prices: MarketPrice[];
  offset: number;
  limit: number;
  hasMore: boolean;
  fetchedAt: string;
  cacheHit?: boolean;
};
/** OGD's live variety-wise resource; unlike the retired resource, fields use title case. */
export const OGD_VARIETY_RESOURCE_ID = '35985678-0d79-46b4-9ed6-6f13308a1d24';
const redis =
  config.UPSTASH_REDIS_REST_URL && config.UPSTASH_REDIS_REST_TOKEN
    ? new Redis({
        url: config.UPSTASH_REDIS_REST_URL,
        token: config.UPSTASH_REDIS_REST_TOKEN,
      })
    : null;
export function marketCacheKey(
  resourceId: string,
  commodity: string,
  state: string | undefined,
  offset: number,
  limit: number,
): string {
  const query = JSON.stringify([
    resourceId,
    commodity.trim().toLowerCase(),
    state === undefined ? null : state.trim().toLowerCase(),
    offset,
    limit,
  ]);
  return `vt:agmarknet:v4:${createHash('sha256').update(query).digest('hex')}`;
}
function sourceField(record: Record<string, unknown>, field: string): unknown {
  return record[field] ?? record[field.toLowerCase()];
}
const number = (value: unknown) => {
  const raw = String(value ?? '').trim();
  if (
    !/^(?:\d+|\d{1,3}(?:,\d{3})+|\d{1,2}(?:,\d{2})+,\d{3})(?:\.\d+)?$/.test(raw)
  )
    return null;
  const parsed = Number(raw.replaceAll(',', ''));
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
};
function arrivalTime(value: string): number | null {
  const dmy = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value);
  const ymd = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!dmy && !ymd) return null;
  const day = Number(dmy?.[1] ?? ymd?.[3]);
  const month = Number(dmy?.[2] ?? ymd?.[2]);
  const year = Number(dmy?.[3] ?? ymd?.[1]);
  const time = Date.UTC(year, month - 1, day);
  const parsed = new Date(time);
  if (
    parsed.getUTCFullYear() !== year ||
    parsed.getUTCMonth() + 1 !== month ||
    parsed.getUTCDate() !== day
  )
    return null;
  const todayInIndia = new Date(Date.now() + 330 * 60_000)
    .toISOString()
    .slice(0, 10);
  return parsed.toISOString().slice(0, 10) <= todayInIndia ? time : null;
}
function freshness(time: number): MarketPrice['freshness'] {
  const ageDays =
    Math.floor((Date.now() + 330 * 60_000) / 86_400_000) -
    Math.floor(time / 86_400_000);
  return !Number.isFinite(ageDays) || ageDays < 0
    ? 'UNKNOWN'
    : ageDays <= 7
      ? 'CURRENT'
      : 'STALE';
}

export function validatedCachedMarketPage(
  value: unknown,
  commodity: string,
  state: string | undefined,
  offset: number,
  limit: number,
): MarketPage | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const page = value as Record<string, unknown>;
  const fetched =
    typeof page.fetchedAt === 'string' ? Date.parse(page.fetchedAt) : NaN;
  if (
    page.offset !== offset ||
    page.limit !== limit ||
    typeof page.hasMore !== 'boolean' ||
    !Array.isArray(page.prices) ||
    page.prices.length > limit ||
    !Number.isFinite(fetched) ||
    fetched > Date.now() + 60_000 ||
    Date.now() - fetched > 30 * 60_000
  )
    return null;
  const prices: MarketPrice[] = [];
  for (const item of page.prices) {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return null;
    const row = item as Record<string, unknown>;
    const observed =
      typeof row.arrivalDate === 'string' ? arrivalTime(row.arrivalDate) : null;
    if (
      row.source !== 'AGMARKNET_DATA_GOV_IN' ||
      row.unit !== 'INR_PER_QUINTAL' ||
      typeof row.commodity !== 'string' ||
      row.commodity.trim().toLowerCase() !== commodity.trim().toLowerCase() ||
      typeof row.state !== 'string' ||
      !row.state.trim() ||
      (state &&
        row.state.trim().toLowerCase() !== state.trim().toLowerCase()) ||
      typeof row.market !== 'string' ||
      !row.market.trim() ||
      typeof row.district !== 'string' ||
      typeof row.variety !== 'string' ||
      observed === null ||
      row.fetchedAt !== page.fetchedAt
    )
      return null;
    const [min, modal, max] = [
      row.minPriceInrPerQuintal,
      row.modalPriceInrPerQuintal,
      row.maxPriceInrPerQuintal,
    ];
    if (
      ![min, modal, max].every(
        (amount) =>
          typeof amount === 'number' && Number.isFinite(amount) && amount > 0,
      ) ||
      (min as number) > (modal as number) ||
      (modal as number) > (max as number)
    )
      return null;
    const valid = row as MarketPrice;
    prices.push({
      state: valid.state,
      district: valid.district,
      market: valid.market,
      commodity: valid.commodity,
      variety: valid.variety,
      grade: typeof row.grade === 'string' ? row.grade : undefined,
      arrivalDate: valid.arrivalDate,
      minPriceInrPerQuintal: valid.minPriceInrPerQuintal,
      maxPriceInrPerQuintal: valid.maxPriceInrPerQuintal,
      modalPriceInrPerQuintal: valid.modalPriceInrPerQuintal,
      source: 'AGMARKNET_DATA_GOV_IN',
      unit: 'INR_PER_QUINTAL',
      fetchedAt: valid.fetchedAt,
      freshness: freshness(observed),
    });
  }
  return {
    prices,
    offset,
    limit,
    hasMore: page.hasMore,
    fetchedAt: page.fetchedAt as string,
  };
}

export async function agmarknetPrices(
  commodity: string,
  state?: string,
  pagination: { offset: number; limit: number } = { offset: 0, limit: 50 },
  useCache = true,
): Promise<MarketPage | null> {
  if (!config.DATA_GOV_IN_API_KEY || !config.AGMARKNET_RESOURCE_ID) return null;
  const { offset, limit } = pagination;
  if (
    !Number.isSafeInteger(offset) ||
    offset < 0 ||
    !Number.isSafeInteger(limit) ||
    limit < 1 ||
    limit > 99
  ) {
    throw new RangeError('Invalid market page');
  }
  const key = marketCacheKey(
    config.AGMARKNET_RESOURCE_ID,
    commodity,
    state,
    offset,
    limit,
  );
  if (redis && useCache) {
    try {
      const cached = validatedCachedMarketPage(
        await redis.get(key),
        commodity,
        state,
        offset,
        limit,
      );
      if (cached) return { ...cached, cacheHit: true };
    } catch {
      /* Optional cache. */
    }
  }
  const url = new URL(
    `https://api.data.gov.in/resource/${config.AGMARKNET_RESOURCE_ID}`,
  );
  url.searchParams.set('api-key', config.DATA_GOV_IN_API_KEY);
  url.searchParams.set('format', 'json');
  url.searchParams.set('limit', String(limit + 1));
  url.searchParams.set('offset', String(offset));
  const varietyResource =
    config.AGMARKNET_RESOURCE_ID === OGD_VARIETY_RESOURCE_ID;
  url.searchParams.set(
    varietyResource ? 'filters[Commodity]' : 'filters[commodity]',
    commodity,
  );
  if (state)
    url.searchParams.set(
      varietyResource ? 'filters[State]' : 'filters[state]',
      state,
    );
  // The OGD resource defaults to oldest-first (2007). Show recent reports first.
  if (varietyResource) url.searchParams.set('sort[Arrival_Date]', 'desc');
  const response = await fetch(url, { signal: AbortSignal.timeout(7_000) });
  if (!response.ok) return null;
  const body = (await response.json()) as {
    records?: Array<Record<string, unknown>>;
    status?: string;
    limit?: string | number;
  };
  if (!Array.isArray(body.records) || (body.status && body.status !== 'ok'))
    return null;
  // OGD's public sample key silently caps the page at ten. Never present that
  // truncated page as a complete 50-row result or use the sample key in VT.
  if (
    body.limit !== undefined &&
    (!Number.isSafeInteger(Number(body.limit)) ||
      Number(body.limit) < limit + 1)
  )
    return null;
  const fetchedAt = new Date().toISOString();
  const prices = body.records
    .slice(0, limit)
    .flatMap((record): MarketPrice[] => {
      if (!record || typeof record !== 'object' || Array.isArray(record))
        return [];
      if (
        String(sourceField(record, 'Commodity') ?? '')
          .trim()
          .toLowerCase() !== commodity.trim().toLowerCase() ||
        (state &&
          String(sourceField(record, 'State') ?? '')
            .trim()
            .toLowerCase() !== state.trim().toLowerCase())
      )
        return [];
      const min = number(sourceField(record, 'Min_Price')),
        max = number(sourceField(record, 'Max_Price')),
        modal = number(sourceField(record, 'Modal_Price'));
      const arrivalDate = String(
        sourceField(record, 'Arrival_Date') ?? '',
      ).trim();
      const observed = arrivalTime(arrivalDate);
      if (
        min === null ||
        max === null ||
        modal === null ||
        min > modal ||
        modal > max ||
        observed === null ||
        !String(sourceField(record, 'State') ?? '').trim() ||
        !String(sourceField(record, 'Market') ?? '').trim()
      )
        return [];
      return [
        {
          state: String(sourceField(record, 'State') ?? ''),
          district: String(sourceField(record, 'District') ?? ''),
          market: String(sourceField(record, 'Market') ?? ''),
          commodity: String(sourceField(record, 'Commodity') ?? ''),
          variety: String(sourceField(record, 'Variety') ?? ''),
          grade: String(sourceField(record, 'Grade') ?? ''),
          arrivalDate,
          minPriceInrPerQuintal: min,
          maxPriceInrPerQuintal: max,
          modalPriceInrPerQuintal: modal,
          source: 'AGMARKNET_DATA_GOV_IN',
          fetchedAt,
          unit: 'INR_PER_QUINTAL',
          freshness: freshness(observed),
        },
      ];
    });
  // A nonempty but wholly invalid source page is a provider failure, not an
  // authoritative "no prices" result. Keep the previous snapshot available.
  if (body.records.length > 0 && prices.length === 0) return null;
  const page = {
    prices,
    offset,
    limit,
    hasMore: body.records.length > limit,
    fetchedAt,
  };
  if (redis && useCache) {
    try {
      await redis.set(key, page, { ex: 60 * 30 });
    } catch {
      /* Optional cache. */
    }
  }
  return page;
}
