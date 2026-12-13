/** Public Agmarknet 2.0 market dashboard. It reports modal prices only. */
import { createHash } from 'node:crypto';
import { Redis } from '@upstash/redis';
import { config } from './config.js';
import { reserveAgmarknetModalFetch } from './agmarknet-budget.js';

export type OfficialModalPrice = {
  state: string;
  district: string;
  market: string;
  commodity: string;
  arrivalDate: string;
  modalPriceInrPerQuintal: number;
  source: 'AGMARKNET_OFFICIAL';
  unit: 'INR_PER_QUINTAL';
};

type Filters = {
  cmdt_data?: Array<{ cmdt_id?: unknown; cmdt_name?: unknown }>;
  state_data?: Array<{ state_id?: unknown; state_name?: unknown }>;
};
type Fetch = typeof fetch;
const base = 'https://api.agmarknet.gov.in/v1';
const redis =
  config.UPSTASH_REDIS_REST_URL && config.UPSTASH_REDIS_REST_TOKEN
    ? new Redis({
        url: config.UPSTASH_REDIS_REST_URL,
        token: config.UPSTASH_REDIS_REST_TOKEN,
      })
    : null;
const headers = {
  Accept: 'application/json',
  Origin: 'https://agmarknet.gov.in',
  Referer: 'https://agmarknet.gov.in/',
  'User-Agent': 'Mozilla/5.0',
};

function matchingId(
  rows: Array<Record<string, unknown>> | undefined,
  nameKey: string,
  idKey: string,
  name: string,
): number | null {
  const row = rows?.find(
    (entry) =>
      typeof entry[nameKey] === 'string' &&
      (entry[nameKey] as string).trim().toLocaleLowerCase('en-IN') ===
        name.trim().toLocaleLowerCase('en-IN'),
  );
  const id = row?.[idKey];
  return typeof id === 'number' && Number.isSafeInteger(id) && id > 0
    ? id
    : null;
}

export function parseOfficialModalPage(
  body: unknown,
  commodity: string,
  state: string | undefined,
  arrivalDate: string,
  page: number,
  limit: number,
) {
  if (!body || typeof body !== 'object') return null;
  const result = body as Record<string, unknown>;
  if (result.status === false && result.message === 'No data available.')
    return { prices: [] as OfficialModalPrice[], page, limit, hasMore: false };
  const data = result.data as Record<string, unknown> | undefined;
  const pagination = result.pagination as Record<string, unknown> | undefined;
  if (
    result.status !== 'success' ||
    !Array.isArray(data?.records) ||
    !Number.isSafeInteger(pagination?.total_count) ||
    !Number.isSafeInteger(pagination?.current_page) ||
    pagination?.current_page !== page
  )
    return null;
  const prices: OfficialModalPrice[] = [];
  for (const raw of data.records) {
    if (!raw || typeof raw !== 'object') return null;
    const row = raw as Record<string, unknown>;
    if (row.status !== 'Reported Markets') continue;
    if (
      typeof row.cmdt_name !== 'string' ||
      row.cmdt_name.trim().toLocaleLowerCase('en-IN') !==
        commodity.trim().toLocaleLowerCase('en-IN')
    )
      return null;
    if (
      typeof row.state_name !== 'string' ||
      (state &&
        row.state_name.trim().toLocaleLowerCase('en-IN') !==
          state.trim().toLocaleLowerCase('en-IN'))
    )
      return null;
    if (
      typeof row.mkt_name !== 'string' ||
      !row.mkt_name.trim() ||
      typeof row.district_name !== 'string' ||
      !row.district_name.trim() ||
      row.unit_name_price !== 'Rs./Quintal'
    )
      return null;
    const amount = Number(row.modal_price_wt);
    if (!Number.isFinite(amount) || amount <= 0) return null;
    prices.push({
      state: row.state_name.trim(),
      district: row.district_name.trim(),
      market: row.mkt_name.trim(),
      commodity: row.cmdt_name.trim(),
      arrivalDate,
      modalPriceInrPerQuintal: amount,
      source: 'AGMARKNET_OFFICIAL',
      unit: 'INR_PER_QUINTAL',
    });
  }
  return {
    prices,
    page,
    limit,
    hasMore: page * limit < (pagination!.total_count as number),
  };
}

export async function officialModalPrices(
  input: {
    commodity: string;
    state?: string;
    arrivalDate: string;
    page: number;
    limit: number;
  },
  request: Fetch = fetch,
) {
  const filtersResponse = await request(`${base}/daily-price-arrival/filters`, {
    headers,
    signal: AbortSignal.timeout(8_000),
  });
  if (!filtersResponse.ok) return null;
  const filtersBody = (await filtersResponse.json()) as {
    status?: unknown;
    data?: Filters;
  };
  if (filtersBody.status !== true || !filtersBody.data) return null;
  const commodityId = matchingId(
    filtersBody.data.cmdt_data as Array<Record<string, unknown>>,
    'cmdt_name',
    'cmdt_id',
    input.commodity,
  );
  const stateId = input.state
    ? matchingId(
        filtersBody.data.state_data as Array<Record<string, unknown>>,
        'state_name',
        'state_id',
        input.state,
      )
    : null;
  if (!commodityId || (input.state && !stateId)) return null;
  const response = await request(`${base}/dashboard-data/`, {
    method: 'POST',
    headers: { ...headers, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      dashboard: 'market_details_sp',
      commodity: [commodityId],
      ...(stateId ? { state: [stateId] } : {}),
      date: input.arrivalDate,
      limit: input.limit,
      page: input.page,
      format: 'json',
    }),
    signal: AbortSignal.timeout(12_000),
  });
  if (!response.ok) return null;
  return parseOfficialModalPage(
    await response.json(),
    input.commodity,
    input.state,
    input.arrivalDate,
    input.page,
    input.limit,
  );
}

const cache = new Map<
  string,
  {
    expiresAt: number;
    value: Promise<Awaited<ReturnType<typeof officialModalPrices>>>;
  }
>();
type ModalInput = Parameters<typeof officialModalPrices>[0];
type ModalPage = NonNullable<Awaited<ReturnType<typeof officialModalPrices>>>;
type SharedModalStore = Pick<Redis, 'get' | 'set'>;

export function officialModalCacheKey(input: ModalInput): string {
  const parts = JSON.stringify([
    input.commodity.trim().toLocaleLowerCase('en-IN'),
    input.state?.trim().toLocaleLowerCase('en-IN') ?? null,
    input.arrivalDate,
    input.page,
    input.limit,
  ]);
  return `vt:agmarknet:official-modal:v1:${createHash('sha256').update(parts).digest('hex')}`;
}

export function validatedOfficialModalCache(
  value: unknown,
  input: ModalInput,
): ModalPage | null {
  if (!value || typeof value !== 'object') return null;
  const page = value as Record<string, unknown>;
  if (
    page.page !== input.page ||
    page.limit !== input.limit ||
    typeof page.hasMore !== 'boolean' ||
    !Array.isArray(page.prices) ||
    page.prices.length > input.limit
  )
    return null;
  for (const raw of page.prices) {
    if (!raw || typeof raw !== 'object') return null;
    const price = raw as Record<string, unknown>;
    if (
      price.source !== 'AGMARKNET_OFFICIAL' ||
      price.unit !== 'INR_PER_QUINTAL' ||
      price.arrivalDate !== input.arrivalDate ||
      typeof price.commodity !== 'string' ||
      price.commodity.trim().toLocaleLowerCase('en-IN') !==
        input.commodity.trim().toLocaleLowerCase('en-IN') ||
      (input.state &&
        (typeof price.state !== 'string' ||
          price.state.trim().toLocaleLowerCase('en-IN') !==
            input.state.trim().toLocaleLowerCase('en-IN'))) ||
      !['state', 'district', 'market'].every(
        (field) =>
          typeof price[field] === 'string' && !!(price[field] as string).trim(),
      ) ||
      typeof price.modalPriceInrPerQuintal !== 'number' ||
      !Number.isFinite(price.modalPriceInrPerQuintal) ||
      price.modalPriceInrPerQuintal <= 0
    )
      return null;
  }
  return value as ModalPage;
}

/** A short optional Redis lock coalesces identical cross-instance requests. */
export async function claimOfficialModalFetch(
  store: SharedModalStore,
  cacheKey: string,
): Promise<'ACQUIRED' | 'BUSY'> {
  const lock = await store.set(`${cacheKey}:fetch-lock`, '1', {
    nx: true,
    ex: 30,
  });
  if (lock !== 'OK') return 'BUSY';
  return 'ACQUIRED';
}

/** Bound calls to the public provider within one API process. */
export async function cachedOfficialModalPrices(
  input: Parameters<typeof officialModalPrices>[0],
) {
  const key = JSON.stringify([
    input.commodity.trim().toLocaleLowerCase('en-IN'),
    input.state?.trim().toLocaleLowerCase('en-IN') ?? null,
    input.arrivalDate,
    input.page,
    input.limit,
  ]);
  const found = cache.get(key);
  if (found && found.expiresAt > Date.now())
    return { page: await found.value, cacheHit: true };
  if (cache.size >= 100) cache.clear();
  let sharedHit = false;
  const value = (async () => {
    if (redis) {
      try {
        const sharedKey = officialModalCacheKey(input);
        const shared = validatedOfficialModalCache(
          await redis.get(sharedKey),
          input,
        );
        if (shared) {
          sharedHit = true;
          return shared;
        }
        const reservation = await claimOfficialModalFetch(redis, sharedKey);
        if (reservation === 'BUSY') {
          for (let attempt = 0; attempt < 8; attempt++) {
            await new Promise((resolve) => setTimeout(resolve, 250));
            const filled = validatedOfficialModalCache(
              await redis.get(sharedKey),
              input,
            );
            if (filled) {
              sharedHit = true;
              return filled;
            }
          }
          return null;
        }
      } catch {
        // A failed shared lock must not issue an uncoalesced provider call.
        return null;
      }
    }
    try {
      if (
        !(await reserveAgmarknetModalFetch(
          config.AGMARKNET_MODAL_DAILY_FETCH_LIMIT,
        ))
      )
        return null;
    } catch {
      // The Postgres counter is mandatory even when optional Redis is absent.
      return null;
    }
    const fresh = await officialModalPrices(input);
    if (fresh && redis) {
      try {
        await redis.set(officialModalCacheKey(input), fresh, { ex: 30 * 60 });
      } catch {
        // The verified response remains usable when cache storage is unavailable.
      }
    }
    return fresh;
  })()
    .catch(() => null)
    .then((page) => {
      if (!page)
        cache.set(key, {
          expiresAt: Date.now() + 60_000,
          value: Promise.resolve(null),
        });
      return page;
    });
  cache.set(key, { expiresAt: Date.now() + 30 * 60_000, value });
  return { page: await value, cacheHit: sharedHit };
}
