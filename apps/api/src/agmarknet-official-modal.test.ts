import { expect, it, vi } from 'vitest';
import {
  officialModalPrices,
  parseOfficialModalPage,
  officialModalCacheKey,
  validatedOfficialModalCache,
  claimOfficialModalFetch,
} from './agmarknet-official-modal.js';

const reported = {
  status: 'Reported Markets',
  cmdt_name: 'Wheat',
  state_name: 'Haryana',
  district_name: 'Ambala',
  mkt_name: 'Mullana APMC',
  modal_price_wt: '2200.00',
  unit_name_price: 'Rs./Quintal',
};
const page = {
  status: 'success',
  data: {
    records: [reported, { status: 'Nil Transaction', mkt_name: 'Other APMC' }],
  },
  pagination: { total_count: 3, current_page: 1 },
};

it('keeps only reported modal prices and does not invent a minimum or maximum', () => {
  const result = parseOfficialModalPage(
    page,
    'Wheat',
    'Haryana',
    '2026-12-07',
    1,
    2,
  );
  expect(result).toEqual({
    prices: [
      {
        state: 'Haryana',
        district: 'Ambala',
        market: 'Mullana APMC',
        commodity: 'Wheat',
        arrivalDate: '2026-12-07',
        modalPriceInrPerQuintal: 2200,
        source: 'AGMARKNET_OFFICIAL',
        unit: 'INR_PER_QUINTAL',
      },
    ],
    page: 1,
    limit: 2,
    hasMore: true,
  });
  expect(JSON.stringify(result)).not.toContain('minPrice');
  expect(JSON.stringify(result)).not.toContain('maxPrice');
});

it('rejects contradictory commodity, state, unit or malformed provider pages', () => {
  for (const changed of [
    { ...reported, cmdt_name: 'Rice' },
    { ...reported, state_name: 'Punjab' },
    { ...reported, unit_name_price: 'Rs./Kg' },
    { ...reported, modal_price_wt: 'NR' },
  ]) {
    expect(
      parseOfficialModalPage(
        { ...page, data: { records: [changed] } },
        'Wheat',
        'Haryana',
        '2026-12-07',
        1,
        2,
      ),
    ).toBeNull();
  }
  expect(
    parseOfficialModalPage(
      { ...page, pagination: { total_count: 3, current_page: 2 } },
      'Wheat',
      'Haryana',
      '2026-12-07',
      1,
      2,
    ),
  ).toBeNull();
});

it('uses official commodity and state IDs, with no credentials or captcha bypass', async () => {
  const request = vi.fn(async (_url: string, init?: RequestInit) => {
    if (!init?.method)
      return new Response(
        JSON.stringify({
          status: true,
          data: {
            cmdt_data: [{ cmdt_id: 1, cmdt_name: 'Wheat' }],
            state_data: [{ state_id: 12, state_name: 'Haryana' }],
          },
        }),
      );
    expect(JSON.parse(String(init.body))).toMatchObject({
      dashboard: 'market_details_sp',
      commodity: [1],
      state: [12],
      date: '2026-12-07',
      page: 1,
      limit: 2,
    });
    return new Response(JSON.stringify(page));
  });
  const result = await officialModalPrices(
    {
      commodity: 'Wheat',
      state: 'Haryana',
      arrivalDate: '2026-12-07',
      page: 1,
      limit: 2,
    },
    request as typeof fetch,
  );
  expect(result?.prices).toHaveLength(1);
  expect(request).toHaveBeenCalledTimes(2);
});

it('shares only matching, source-attributed modal pages', () => {
  const input = {
    commodity: 'Wheat',
    state: 'Haryana',
    arrivalDate: '2026-12-07',
    page: 1,
    limit: 2,
  };
  const parsed = parseOfficialModalPage(
    page,
    'Wheat',
    'Haryana',
    input.arrivalDate,
    1,
    2,
  );
  expect(officialModalCacheKey(input)).toBe(
    officialModalCacheKey({ ...input, commodity: ' wheat ' }),
  );
  expect(validatedOfficialModalCache(parsed, input)).toEqual(parsed);
  expect(
    validatedOfficialModalCache(
      { ...parsed, prices: [{ ...parsed!.prices[0], source: 'DEMO' }] },
      input,
    ),
  ).toBeNull();
  expect(
    validatedOfficialModalCache(
      { ...parsed, prices: [{ ...parsed!.prices[0], state: 'Punjab' }] },
      input,
    ),
  ).toBeNull();
  expect(validatedOfficialModalCache({ ...parsed, page: 2 }, input)).toBeNull();
});

it('coalesces identical pages across instances when Redis is configured', async () => {
  const values = new Map<string, string | number>();
  const store = {
    get: vi.fn(async (key: string) => values.get(key) ?? null),
    set: vi.fn(
      async (
        key: string,
        value: string | number,
        options: { nx: boolean; ex: number },
      ) => {
        expect(options.ex).toBeGreaterThan(0);
        if (options.nx && values.has(key)) return null;
        values.set(key, value);
        return 'OK';
      },
    ),
  } as unknown as Parameters<typeof claimOfficialModalFetch>[0];
  expect(await claimOfficialModalFetch(store, 'page-a')).toBe('ACQUIRED');
  expect(await claimOfficialModalFetch(store, 'page-a')).toBe('BUSY');
  expect(await claimOfficialModalFetch(store, 'page-b')).toBe('ACQUIRED');
});
