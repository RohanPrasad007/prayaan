import { afterAll, afterEach, beforeAll, expect, it } from 'vitest';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { listingApiService } from './listing-api.service';

const businessId = '550e8400-e29b-41d4-a716-446655440001';
const lotId = '550e8400-e29b-41d4-a716-446655440002';
const packingProfiles = [
  {
    profileId: '550e8400-e29b-41d4-a716-446655440003',
    profileVersion: 2,
    isDefault: true,
  },
];
const server = setupServer();
beforeAll(() => server.listen());
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

const lot = {
  id: lotId,
  seller_business_id: businessId,
  title: 'Wheat',
  unit_code: 'KG',
  asking_price_minor: 12500,
  available_qty: '0',
  minimum_order_qty: '10',
  status: 'DRAFT',
  version: 1,
  created_at: '2026-12-01T00:00:00Z',
};

it('preserves draft status at zero stock without inventing listing details', async () => {
  server.use(
    http.get('*/api/v1/lots/mine', () => HttpResponse.json({ data: [lot] })),
  );
  const [listing] = await listingApiService.getMyListings(businessId);
  expect(listing).toMatchObject({
    id: lotId,
    status: 'draft',
    availableQuantity: 0,
    sellerBusinessName: '',
    originLocation: '',
    packagingType: '',
    images: [],
  });
});

it('retains listing revision and linked profile metadata for the editor', async () => {
  const linked = [
    {
      ...packingProfiles[0],
      name: 'Seller declaration',
      saleUnitCode: 'KG',
      archived: false,
      declaration: { unitsPerPack: '50' },
    },
  ];
  server.use(
    http.get('*/api/v1/lots/mine', () =>
      HttpResponse.json({
        data: [{ ...lot, version: 7, packing_profiles: linked }],
      }),
    ),
  );
  expect((await listingApiService.getMyListings(businessId))[0]).toMatchObject({
    version: 7,
    packingProfiles: linked,
  });
});

it.each(
  [
    [],
    [{ ...packingProfiles[0], isDefault: false }],
    [...packingProfiles, ...packingProfiles],
  ].map((links) => ({ links })),
)(
  'rejects missing, default-less or duplicate packing links before any listing write: $links',
  async ({ links }) => {
    let writes = 0;
    server.use(
      http.post('*/api/v1/lots', () => {
        writes++;
        return HttpResponse.json({ data: { id: lotId } });
      }),
    );
    await expect(
      listingApiService.createListing(
        {
          title: 'Wheat',
          commodity: 'Wheat',
          originLocation: 'Gate',
          originCity: 'Pune',
          unit: 'KG',
          availableQuantity: 50,
          minimumOrderQuantity: 1,
          sellerAskingPricePerUnit: 125,
          packagingType: 'Bag',
          packingProfiles: links,
        },
        businessId,
      ),
    ).rejects.toThrow('choose exactly one default');
    expect(writes).toBe(0);
  },
);

it('shows a published zero-stock lot as out of stock', async () => {
  server.use(
    http.get('*/api/v1/lots/mine', () =>
      HttpResponse.json({ data: [{ ...lot, status: 'PUBLISHED' }] }),
    ),
  );
  expect((await listingApiService.getMyListings(businessId))[0].status).toBe(
    'out_of_stock',
  );
});

it('reports an uncertain creation result when the authoritative detail read fails', async () => {
  server.use(
    http.post('*/api/v1/lots', () =>
      HttpResponse.json({ data: { id: lotId } }, { status: 201 }),
    ),
    http.post('*/api/v1/lots/:id/publish', () =>
      HttpResponse.json({ data: { id: lotId } }),
    ),
    http.get('*/api/v1/lots/:id', () =>
      HttpResponse.json(
        { error: { code: 'DATABASE_UNAVAILABLE', message: 'Unavailable' } },
        { status: 503 },
      ),
    ),
  );
  await expect(
    listingApiService.createListing(
      {
        title: 'Wheat',
        commodity: 'Wheat',
        originLocation: 'Pune',
        originCity: 'Pune',
        unit: 'KG',
        availableQuantity: 50,
        minimumOrderQuantity: 10,
        sellerAskingPricePerUnit: 125,
        packagingType: 'Bag',
        packingProfiles,
      },
      businessId,
    ),
  ).rejects.toThrow('Refresh listings before retrying');
});

it('sends the seller-entered pickup city and location without inferred address fields', async () => {
  let posted: unknown;
  server.use(
    http.post('*/api/v1/lots', async ({ request }) => {
      posted = await request.json();
      return HttpResponse.json({ data: { id: lotId } }, { status: 201 });
    }),
    http.post('*/api/v1/lots/:id/publish', () =>
      HttpResponse.json({ data: { id: lotId } }),
    ),
    http.get('*/api/v1/lots/:id', () =>
      HttpResponse.json({
        data: {
          ...lot,
          status: 'PUBLISHED',
          available_qty: '50',
          origin_location: { city: 'Pune', locationName: 'Market Yard' },
        },
      }),
    ),
  );
  await listingApiService.createListing(
    {
      title: 'Wheat',
      commodity: 'Wheat',
      categoryId: '550e8400-e29b-41d4-a716-446655440003',
      subcategoryName: 'Grains',
      customCommodityName: 'Local wheat blend',
      originLocation: 'Market Yard',
      originCity: 'Pune',
      unit: 'Quintal',
      availableQuantity: 50,
      minimumOrderQuantity: 10,
      sellerAskingPricePerUnit: 125,
      packagingType: 'Bag',
      packingProfiles,
    },
    businessId,
  );
  expect(posted).toMatchObject({
    categoryId: '550e8400-e29b-41d4-a716-446655440003',
    subcategoryName: 'Grains',
    customCommodityName: 'Local wheat blend',
    unitCode: 'QUINTAL',
    availableQty: 50,
    packingProfiles,
    originLocation: { city: 'Pune', locationName: 'Market Yard' },
  });
  expect(
    (posted as { originLocation: Record<string, unknown> }).originLocation,
  ).toEqual({
    city: 'Pune',
    locationName: 'Market Yard',
  });
});

it('rejects a connected listing without an entered pickup city', async () => {
  await expect(
    listingApiService.createListing(
      {
        title: 'Wheat',
        commodity: 'Wheat',
        originLocation: 'Market Yard',
        unit: 'KG',
        availableQuantity: 50,
        minimumOrderQuantity: 10,
        sellerAskingPricePerUnit: 125,
        packagingType: 'Bag',
        packingProfiles,
      },
      businessId,
    ),
  ).rejects.toThrow('actual pickup city');
});

it('rejects unsupported connected detail edits before claiming success', async () => {
  await expect(
    listingApiService.updateListing(lotId, { title: 'New title' }, businessId),
  ).rejects.toThrow('stock and price changes only');
});

it('loads the exact management record and refuses a different Seller', async () => {
  server.use(
    http.get('*/api/v1/lots/:id', () => HttpResponse.json({ data: lot })),
  );
  expect(
    await listingApiService.getListingForManagement(lotId, businessId),
  ).toMatchObject({ id: lotId, sellerId: businessId });
  await expect(
    listingApiService.getListingForManagement(lotId, 'another-business'),
  ).rejects.toThrow('Current listing could not be confirmed');
});
it('keeps the publication blocker when creation succeeds as draft', async () => {
  server.use(
    http.post('*/api/v1/lots', () =>
      HttpResponse.json({ data: { id: lotId } }),
    ),
    http.post('*/api/v1/lots/:id/publish', () =>
      HttpResponse.json(
        {
          error: {
            code: 'GATE_REQUIRED',
            message: 'Confirm the pickup gate before publication',
          },
        },
        { status: 409 },
      ),
    ),
    http.get('*/api/v1/lots/:id', () => HttpResponse.json({ data: lot })),
  );
  const created = await listingApiService.createListing(
    {
      title: 'Wheat',
      commodity: 'Wheat',
      unit: 'KG',
      availableQuantity: 100,
      minimumOrderQuantity: 10,
      sellerAskingPricePerUnit: 125,
      originLocation: 'Gate',
      originCity: 'Mumbai',
      packagingType: 'bag',
      packingProfiles,
    },
    businessId,
  );
  expect(created.status).toBe('draft');
  expect(created.publicationNotice).toContain('Confirm the pickup gate');
});

it('retains explicit publication and leaves absent packing metadata unknown', async () => {
  server.use(
    http.get('*/api/v1/lots/mine', () =>
      HttpResponse.json({ data: [{ ...lot, status: 'PUBLISHED' }] }),
    ),
  );
  const [projected] = await listingApiService.getMyListings(businessId);
  expect(projected.publicationStatus).toBe('PUBLISHED');
  expect(projected.packingProfiles).toBeUndefined();
});
it('preserves a specific publish blocker instead of rewriting every conflict as subscription failure', async () => {
  server.use(
    http.post('*/api/v1/lots/:id/publish', () =>
      HttpResponse.json(
        {
          error: {
            code: 'PACKING_CHANGED',
            message: 'Linked packing changed. Review it.',
          },
        },
        { status: 409 },
      ),
    ),
  );
  await expect(listingApiService.publishListing(lotId)).rejects.toThrow(
    'Linked packing changed. Review it.',
  );
});
it('requires an authoritative published readback before reporting publication success', async () => {
  server.use(
    http.post('*/api/v1/lots/:id/publish', () =>
      HttpResponse.json({ data: { ...lot, status: 'PUBLISHED' } }),
    ),
    http.get('*/api/v1/lots/:id', () => HttpResponse.json({ data: lot })),
  );
  await expect(listingApiService.publishListing(lotId)).rejects.toThrow(
    'Publication outcome could not be confirmed',
  );
});
