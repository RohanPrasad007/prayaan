import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { ApiError } from '@/lib/api-client';
import { catalogueHandlers, catalogueLot } from '@/test/msw/catalogue-handlers';
import { catalogueApiService } from './catalogue-api.service';
import type { VendorCommodityReference } from '@vt/api-contract';

const server = setupServer(...catalogueHandlers);

describe('catalogue API MSW boundary', () => {
  beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
  afterEach(() => server.resetHandlers());
  afterAll(() => server.close());

  it('uses the real API client and maps a contract-shaped lot without a live service', async () => {
    const products = await catalogueApiService.getProducts({
      searchQuery: 'Wheat',
    });
    expect(products).toHaveLength(3);
    expect(products[0]).toMatchObject({
      title: 'Controlled Wheat Lot',
      originLocation: 'Jaipur',
      availableQuantity: 1200,
      sellerAskingPricePerUnit: 32,
      status: 'active',
    });
  });

  it('preserves a seller draft with zero stock instead of reporting it as published stock', async () => {
    server.use(
      http.get('*/api/v1/lots/:id', () =>
        HttpResponse.json({
          data: {
            ...catalogueLot,
            status: 'DRAFT',
            available_qty: '0',
          },
        }),
      ),
    );
    const product = await catalogueApiService.getProductById(catalogueLot.id);
    expect(product).toMatchObject({
      status: 'draft',
      availableQuantity: 0,
      minimumOrderQuantity: 50,
      askingPriceMinor: 3200,
    });
  });

  it('rejects malformed list and numeric fields instead of showing an empty or free catalogue', async () => {
    server.use(
      http.get('*/api/v1/lots', () => HttpResponse.json({ data: {} })),
    );
    await expect(
      catalogueApiService.getProducts({ searchQuery: 'Wheat' }),
    ).rejects.toThrow('Invalid catalogue response');

    server.use(
      http.get('*/api/v1/lots', () =>
        HttpResponse.json({
          data: [{ ...catalogueLot, minimum_order_qty: 'not-a-number' }],
        }),
      ),
    );
    await expect(
      catalogueApiService.getProducts({ searchQuery: 'Wheat' }),
    ).rejects.toThrow('invalid minimum order quantity');

    server.use(
      http.get('*/api/v1/lots', () =>
        HttpResponse.json({
          data: [{ ...catalogueLot, asking_price_minor: 'not-a-price' }],
        }),
      ),
    );
    await expect(
      catalogueApiService.getProducts({ searchQuery: 'Wheat' }),
    ).rejects.toThrow('invalid asking price');
  });

  it('rejects malformed reference lists instead of showing empty choices', async () => {
    server.use(
      http.get('*/api/v1/reference/commodities', () =>
        HttpResponse.json({ data: {} }),
      ),
      http.get('*/api/v1/reference/units', () =>
        HttpResponse.json({ data: {} }),
      ),
    );
    await expect(catalogueApiService.getFilterTaxonomy()).rejects.toThrow(
      'Invalid commodity reference response',
    );
    await expect(catalogueApiService.getUniqueUnits()).rejects.toThrow(
      'Invalid unit reference response',
    );
  });

  it('derives category and commodity filters from one reference response', async () => {
    const references = [
      {
        id: '00000000-0000-4000-8000-000000000201',
        code: 'WHEAT',
        name: 'Wheat',
        category_id: '00000000-0000-4000-8000-000000000202',
        category_code: 'GRAINS',
        category_name: 'Grains',
        subcategory_name: 'Cereals',
        specification_schema: {},
      },
      {
        id: '00000000-0000-4000-8000-000000000203',
        code: 'RICE',
        name: 'Rice',
        category_id: '00000000-0000-4000-8000-000000000202',
        category_code: 'GRAINS',
        category_name: 'Grains',
        subcategory_name: 'Cereals',
        specification_schema: {},
      },
    ] satisfies VendorCommodityReference[];
    let requests = 0;
    server.use(
      http.get('*/api/v1/reference/commodities', () => {
        requests += 1;
        return HttpResponse.json({ data: references });
      }),
    );
    await expect(catalogueApiService.getFilterTaxonomy()).resolves.toEqual({
      categories: ['Grains'],
      subcategories: [{ category: 'Grains', name: 'Cereals' }],
      commodityPaths: [
        { category: 'Grains', subcategory: 'Cereals', name: 'Wheat' },
        { category: 'Grains', subcategory: 'Cereals', name: 'Rice' },
      ],
      commodities: ['Wheat', 'Rice'],
    });
    expect(requests).toBe(1);
  });

  it('uses category UUID and commodity name for catalogue selections', async () => {
    const categoryId = '00000000-0000-4000-8000-000000000202';
    const commodityId = '00000000-0000-4000-8000-000000000201';
    let requestedCategory: string | null = null;
    let requestedCommodity: string | null = null;
    let requestedCommodityName: string | null = null;
    let requestedCategoryName: string | null = null;
    let referenceRequests = 0;
    let lotRequests = 0;
    server.use(
      http.get('*/api/v1/reference/commodities', () => {
        referenceRequests += 1;
        return HttpResponse.json({
          data: [
            {
              id: commodityId,
              code: 'WHEAT',
              name: 'Wheat',
              category_id: categoryId,
              category_code: 'GRAINS',
              category_name: 'Grains',
              specification_schema: {},
            },
          ] satisfies VendorCommodityReference[],
        });
      }),
      http.get('*/api/v1/lots', ({ request }) => {
        lotRequests += 1;
        requestedCategory = new URL(request.url).searchParams.get('categoryId');
        requestedCommodity = new URL(request.url).searchParams.get(
          'commodityId',
        );
        requestedCommodityName = new URL(request.url).searchParams.get(
          'commodityName',
        );
        requestedCategoryName = new URL(request.url).searchParams.get(
          'categoryName',
        );
        return HttpResponse.json({ data: [], page: 1, hasMore: false });
      }),
    );
    await expect(
      catalogueApiService.getProducts({
        category: 'grains',
        commodity: 'WHEAT',
      }),
    ).resolves.toEqual([]);
    expect(requestedCategory).toBe(categoryId);
    expect(requestedCommodity).toBeNull();
    expect(requestedCommodityName).toBe('Wheat');
    expect(referenceRequests).toBe(1);
    await expect(
      catalogueApiService.getProducts({ commodity: 'wheat' }),
    ).resolves.toEqual([]);
    expect(requestedCommodity).toBeNull();
    expect(requestedCommodityName).toBe('Wheat');
    await expect(
      catalogueApiService.getProducts({ category: 'Unknown' }),
    ).resolves.toEqual([]);
    expect(requestedCategoryName).toBe('Unknown');
    expect(lotRequests).toBe(3);
  });

  it('sends custom category and subcategory filters to the API', async () => {
    let query: URLSearchParams | undefined;
    server.use(
      http.get('*/api/v1/reference/commodities', () =>
        HttpResponse.json({ data: [] }),
      ),
      http.get('*/api/v1/lots', ({ request }) => {
        query = new URL(request.url).searchParams;
        return HttpResponse.json({ data: [], page: 1, hasMore: false });
      }),
    );
    await catalogueApiService.getProducts({
      category: 'Custom goods',
      subcategory: 'Special parts',
      commodity: 'Custom bolt',
    });
    expect(query?.get('categoryName')).toBe('Custom goods');
    expect(query?.get('subcategoryName')).toBe('Special parts');
    expect(query?.get('commodityName')).toBe('Custom bolt');
  });

  it('surfaces an API outage instead of turning it into mock success', async () => {
    server.use(
      http.get('*/api/v1/lots', () =>
        HttpResponse.json(
          {
            error: {
              code: 'DATABASE_UNAVAILABLE',
              message: 'Service unavailable',
            },
          },
          { status: 503 },
        ),
      ),
    );
    await expect(
      catalogueApiService.getProducts({ searchQuery: 'Wheat' }),
    ).rejects.toMatchObject({
      status: 503,
      code: 'DATABASE_UNAVAILABLE',
    } satisfies Partial<ApiError>);
  });

  it.each([
    ['taxonomy', () => catalogueApiService.getFilterTaxonomy()],
    ['units', () => catalogueApiService.getUniqueUnits()],
  ])(
    'surfaces %s reference outages instead of returning fixture options',
    async (_name, load) => {
      server.use(
        http.get('*/api/v1/reference/*', () =>
          HttpResponse.json(
            {
              error: {
                code: 'REFERENCE_UNAVAILABLE',
                message: 'Reference service unavailable',
              },
            },
            { status: 503 },
          ),
        ),
      );
      await expect(load()).rejects.toMatchObject({
        status: 503,
        code: 'REFERENCE_UNAVAILABLE',
      } satisfies Partial<ApiError>);
    },
  );
  it('preserves all 1,464 goods and 352 paths through the real reference HTTP adapter without services or truncation', async () => {
    const { fullTaxonomy } = await import('@/test/fixtures/full-taxonomy');
    server.use(
      http.get('*/api/v1/reference/commodities', () =>
        HttpResponse.json({
          data: [
            ...fullTaxonomy,
            {
              ...fullTaxonomy[0],
              id: 'service',
              category_name: 'Business services (non-physical)',
              item_kind: 'SERVICE',
              name: 'Road freight',
            },
          ],
        }),
      ),
    );
    const result = await catalogueApiService.getFilterTaxonomy();
    expect(result.categories).toHaveLength(36);
    expect(result.subcategories).toHaveLength(352);
    expect(result.commodityPaths).toHaveLength(1464);
    expect(result.commodityPaths.at(-1)?.name).toBe(fullTaxonomy.at(-1)?.name);
    expect(result.categories).not.toContain('Business services (non-physical)');
  });
});

it('projects declared pickup facts without inventing a confirmed gate or missing packing', async () => {
  const server = setupServer(
    http.get('*/api/v1/lots/:id', () =>
      HttpResponse.json({
        data: {
          ...catalogueLot,
          packing_profiles: undefined,
          origin_location: {
            city: 'Mumbai',
            addressLine: 'Warehouse gate',
            sourceLocationVersion: 3,
            confirmationStatus: 'USER_CONFIRMED',
          },
        },
      }),
    ),
  );
  server.listen();
  try {
    const product = await catalogueApiService.getProductById(catalogueLot.id);
    expect(product.pickupLocation).toEqual({
      address: 'Warehouse gate',
      city: 'Mumbai',
      gateVersion: 3,
      confirmed: true,
    });
    expect(product.packingProfiles).toBeUndefined();
  } finally {
    server.close();
  }
});
