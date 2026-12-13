import { afterEach, expect, it, vi } from 'vitest';
vi.mock('@upstash/redis', () => ({
  Redis: class {
    async get() {
      return null;
    }
    async set() {
      return 'OK';
    }
  },
}));
import { config } from './config.js';
import {
  agmarknetPrices,
  marketCacheKey,
  OGD_VARIETY_RESOURCE_ID,
  validatedCachedMarketPage,
} from './market-data.js';

const previousKey = config.DATA_GOV_IN_API_KEY;
const previousId = config.AGMARKNET_RESOURCE_ID;

it('keeps distinct market queries and resource versions in separate cache entries', () => {
  const resource = '00000000-0000-4000-8000-000000000001';
  const key = (commodity: string, state?: string, resourceId = resource) =>
    marketCacheKey(resourceId, commodity, state, 0, 50);
  expect(key('Wheat', undefined)).not.toBe(key('Wheat', 'all'));
  expect(key('A:B', 'C')).not.toBe(key('A', 'B:C'));
  expect(key('Wheat', 'Delhi')).not.toBe(
    key('Wheat', 'Delhi', '00000000-0000-4000-8000-000000000002'),
  );
  expect(key(' Wheat ', 'DELHI')).toBe(key('wheat', 'delhi'));
});
it('recomputes cached freshness at the IST day boundary and rejects mismatched cache rows', () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-11-05T18:25:00.000Z'));
  const cached = {
    offset: 0,
    limit: 50,
    hasMore: false,
    fetchedAt: '2026-11-05T18:25:00.000Z',
    prices: [
      {
        state: 'Delhi',
        district: 'Delhi',
        market: 'Azadpur',
        commodity: 'Wheat',
        variety: 'Other',
        arrivalDate: '2026-10-29',
        minPriceInrPerQuintal: 2000,
        modalPriceInrPerQuintal: 2300,
        maxPriceInrPerQuintal: 2500,
        source: 'AGMARKNET_DATA_GOV_IN',
        unit: 'INR_PER_QUINTAL',
        freshness: 'CURRENT',
        fetchedAt: '2026-11-05T18:25:00.000Z',
        secret: 'do-not-return',
      },
    ],
  };
  expect(
    validatedCachedMarketPage(cached, 'Wheat', 'Delhi', 0, 50)?.prices[0]
      ?.freshness,
  ).toBe('CURRENT');
  expect(
    JSON.stringify(validatedCachedMarketPage(cached, 'Wheat', 'Delhi', 0, 50)),
  ).not.toContain('do-not-return');
  vi.setSystemTime(new Date('2026-11-05T18:35:00.000Z'));
  expect(
    validatedCachedMarketPage(cached, 'Wheat', 'Delhi', 0, 50)?.prices[0]
      ?.freshness,
  ).toBe('STALE');
  expect(validatedCachedMarketPage(cached, 'Rice', 'Delhi', 0, 50)).toBeNull();
  expect(
    validatedCachedMarketPage(
      {
        ...cached,
        prices: [{ ...cached.prices[0], minPriceInrPerQuintal: -1 }],
      },
      'Wheat',
      'Delhi',
      0,
      50,
    ),
  ).toBeNull();
  vi.setSystemTime(new Date('2026-11-05T19:00:01.000Z'));
  expect(validatedCachedMarketPage(cached, 'Wheat', 'Delhi', 0, 50)).toBeNull();
});
afterEach(() => {
  config.DATA_GOV_IN_API_KEY = previousKey;
  config.AGMARKNET_RESOURCE_ID = previousId;
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it('maps the current official OGD variety-wise schema and requests newest prices first', async () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-12-10T10:00:00.000Z'));
  config.DATA_GOV_IN_API_KEY = 'test-key';
  config.AGMARKNET_RESOURCE_ID = OGD_VARIETY_RESOURCE_ID;
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: URL) => {
      expect(input.searchParams.get('filters[Commodity]')).toBe('Wheat');
      expect(input.searchParams.get('filters[State]')).toBe('Madhya Pradesh');
      expect(input.searchParams.get('sort[Arrival_Date]')).toBe('desc');
      expect(input.searchParams.get('limit')).toBe('3');
      return new Response(
        JSON.stringify({
          status: 'ok',
          limit: '3',
          records: [
            {
              Arrival_Date: '09/12/2026',
              Commodity: 'Wheat',
              District: 'Rajgarh',
              Grade: 'Grade Range-1',
              Market: 'Pachaur(F&V) APMC',
              Min_Price: 2400,
              Modal_Price: 2750,
              Max_Price: 3030,
              State: 'Madhya Pradesh',
              Variety: 'Wheat',
            },
          ],
        }),
        { status: 200 },
      );
    }),
  );
  const page = await agmarknetPrices('Wheat', 'Madhya Pradesh', {
    offset: 0,
    limit: 2,
  });
  expect(page).toMatchObject({ offset: 0, limit: 2, hasMore: false });
  expect(page?.prices[0]).toMatchObject({
    source: 'AGMARKNET_DATA_GOV_IN',
    freshness: 'CURRENT',
    arrivalDate: '09/12/2026',
    variety: 'Wheat',
    grade: 'Grade Range-1',
    minPriceInrPerQuintal: 2400,
    modalPriceInrPerQuintal: 2750,
    maxPriceInrPerQuintal: 3030,
  });
});

it('rejects a sample-key page silently capped below the requested size', async () => {
  config.DATA_GOV_IN_API_KEY = 'test-key';
  config.AGMARKNET_RESOURCE_ID = OGD_VARIETY_RESOURCE_ID;
  vi.stubGlobal(
    'fetch',
    vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            status: 'ok',
            limit: '10',
            records: [],
          }),
          { status: 200 },
        ),
    ),
  );
  expect(await agmarknetPrices('Wheat')).toBeNull();
});

it('treats an India calendar date after UTC midnight as current', async () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-11-05T18:35:00.000Z'));
  config.DATA_GOV_IN_API_KEY = 'test-key';
  config.AGMARKNET_RESOURCE_ID = '00000000-0000-4000-8000-000000000001';
  vi.stubGlobal(
    'fetch',
    vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            records: [
              {
                state: 'Delhi',
                market: 'Azadpur',
                commodity: 'Wheat',
                arrival_date: '06/11/2026',
                min_price: '2000',
                modal_price: '2300',
                max_price: '2500',
              },
            ],
          }),
          { status: 200 },
        ),
    ),
  );
  const page = await agmarknetPrices('Wheat');
  expect(page?.prices[0]?.freshness).toBe('CURRENT');
});

it('labels market prices as external per-quintal references', async () => {
  config.DATA_GOV_IN_API_KEY = 'test-key';
  config.AGMARKNET_RESOURCE_ID = '00000000-0000-4000-8000-000000000001';
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: URL) => {
      expect(input.searchParams.get('filters[commodity]')).toBe('Wheat');
      expect(input.searchParams.get('offset')).toBe('0');
      expect(input.searchParams.get('limit')).toBe('51');
      return new Response(
        JSON.stringify({
          records: [
            {
              state: 'Delhi',
              district: 'Delhi',
              market: 'Azadpur',
              commodity: 'Wheat',
              variety: 'Other',
              grade: 'FAQ',
              arrival_date: '04/11/2026',
              min_price: '2,100',
              max_price: '2500',
              modal_price: '2300',
            },
          ],
        }),
        { status: 200 },
      );
    }),
  );
  const result = await agmarknetPrices('Wheat');
  expect(result?.prices[0]).toMatchObject({
    source: 'AGMARKNET_DATA_GOV_IN',
    unit: 'INR_PER_QUINTAL',
    minPriceInrPerQuintal: 2100,
    modalPriceInrPerQuintal: 2300,
    grade: 'FAQ',
  });
  expect(result).toMatchObject({ offset: 0, limit: 50, hasMore: false });
});

it('pages source records and excludes records outside the requested market filter', async () => {
  config.DATA_GOV_IN_API_KEY = 'test-key';
  config.AGMARKNET_RESOURCE_ID = '00000000-0000-4000-8000-000000000001';
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: URL) => {
      expect(input.searchParams.get('filters[state]')).toBe('Delhi');
      expect(input.searchParams.get('offset')).toBe('20');
      expect(input.searchParams.get('limit')).toBe('3');
      return new Response(
        JSON.stringify({
          records: [
            {
              state: 'Delhi',
              district: 'Delhi',
              market: 'Azadpur',
              commodity: 'Wheat',
              variety: 'Other',
              arrival_date: '04/11/2026',
              min_price: '2000',
              max_price: '2500',
              modal_price: '2300',
            },
            {
              state: 'Haryana',
              district: 'Panipat',
              market: 'Panipat',
              commodity: 'Wheat',
              variety: 'Other',
              arrival_date: '04/11/2026',
              min_price: '2000',
              max_price: '2500',
              modal_price: '2300',
            },
            {
              state: 'Delhi',
              district: 'Delhi',
              market: 'Narela',
              commodity: 'Wheat',
              variety: 'Other',
              arrival_date: '04/11/2026',
              min_price: '2100',
              max_price: '2600',
              modal_price: '2400',
            },
          ],
        }),
        { status: 200 },
      );
    }),
  );
  const page = await agmarknetPrices('Wheat', 'Delhi', {
    offset: 20,
    limit: 2,
  });
  expect(page).toMatchObject({ offset: 20, limit: 2, hasMore: true });
  expect(page?.prices).toHaveLength(1);
});

it('drops blank, inverted, and invalid-date provider prices', async () => {
  config.DATA_GOV_IN_API_KEY = 'test-key';
  config.AGMARKNET_RESOURCE_ID = '00000000-0000-4000-8000-000000000001';
  const base = {
    state: 'Delhi',
    district: 'Delhi',
    market: 'Azadpur',
    commodity: 'Wheat',
    variety: 'Other',
    arrival_date: '2026-11-04',
    min_price: '2000',
    modal_price: '2300',
    max_price: '2500',
  };
  vi.stubGlobal(
    'fetch',
    vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            records: [
              { ...base, min_price: '' },
              { ...base, modal_price: '2600' },
              { ...base, arrival_date: '31/02/2026' },
              { ...base, arrival_date: '01/01/2099' },
              { ...base, market: '' },
              null,
              base,
            ],
          }),
          { status: 200 },
        ),
    ),
  );
  const page = await agmarknetPrices('Wheat');
  expect(page?.prices).toHaveLength(1);
  expect(page?.prices[0]).toMatchObject({
    minPriceInrPerQuintal: 2000,
    modalPriceInrPerQuintal: 2300,
    maxPriceInrPerQuintal: 2500,
  });
});

it('treats a wholly malformed source page as unavailable', async () => {
  config.DATA_GOV_IN_API_KEY = 'test-key';
  config.AGMARKNET_RESOURCE_ID = '00000000-0000-4000-8000-000000000001';
  vi.stubGlobal(
    'fetch',
    vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            records: [
              {
                state: 'Delhi',
                market: 'Azadpur',
                commodity: 'Wheat',
                arrival_date: '31/02/2026',
                min_price: '',
                modal_price: '2300',
                max_price: '2500',
              },
            ],
          }),
          { status: 200 },
        ),
    ),
  );
  expect(await agmarknetPrices('Wheat')).toBeNull();
});

it('does not convert a provider rate limit into authoritative no-data', async () => {
  config.DATA_GOV_IN_API_KEY = 'test-key';
  config.AGMARKNET_RESOURCE_ID = '00000000-0000-4000-8000-000000000001';
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response('rate limited', { status: 429 })),
  );
  expect(await agmarknetPrices('Wheat')).toBeNull();
});

it('accepts Indian digit grouping without treating arbitrary commas as a price', async () => {
  config.DATA_GOV_IN_API_KEY = 'test-key';
  config.AGMARKNET_RESOURCE_ID = '00000000-0000-4000-8000-000000000001';
  vi.stubGlobal(
    'fetch',
    vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            records: [
              {
                state: 'Delhi',
                market: 'Azadpur',
                commodity: 'Wheat',
                arrival_date: '04/11/2026',
                min_price: '1,23,456',
                modal_price: '125000',
                max_price: '130000',
              },
              {
                state: 'Delhi',
                market: 'Azadpur',
                commodity: 'Wheat',
                arrival_date: '04/11/2026',
                min_price: '12,34,5',
                modal_price: '125000',
                max_price: '130000',
              },
            ],
          }),
          { status: 200 },
        ),
    ),
  );
  const page = await agmarknetPrices('Wheat');
  expect(page?.prices).toHaveLength(1);
  expect(page?.prices[0]?.minPriceInrPerQuintal).toBe(123456);
});
