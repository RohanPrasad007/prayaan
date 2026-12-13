import {
  bindValidatedVendorScope,
  retireVendorRequests,
} from '@/lib/session-boundary';
import { afterAll, afterEach, beforeAll, beforeEach, expect, it } from 'vitest';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { negotiationApiService } from './negotiation-api.service';
import { readNegotiatedCartItems } from './negotiated-cart-storage';
import { setAuthUser, setActiveBusinessId } from '@/lib/api-client';
const buyer = '550e8400-e29b-41d4-a716-446655440001',
  seller = '550e8400-e29b-41d4-a716-446655440002',
  id = '550e8400-e29b-41d4-a716-446655440003',
  lot = '550e8400-e29b-41d4-a716-446655440004',
  second = '550e8400-e29b-41d4-a716-446655440005';
const items = [
  {
    lotId: lot,
    title: 'Grain',
    unitCode: 'KG',
    quantity: 2,
    unitPriceMinor: 125,
    lineTotalMinor: '250',
  },
  {
    lotId: second,
    title: 'Oil',
    unitCode: 'LITRE',
    quantity: 3,
    unitPriceMinor: 200,
    lineTotalMinor: '600',
  },
];
const snapshot = {
  items,
  totalMinor: '850',
  validUntil: '2099-12-01T00:00:00Z',
};
const raw = {
  id,
  lot_id: lot,
  buyer_business_id: buyer,
  seller_business_id: seller,
  buyer_business_name: 'Buyer',
  seller_business_name: 'Seller',
  status: 'COUNTERED',
  version: 2,
  proposed_by_business_id: seller,
  valid_until: '2099-12-01T00:00:00Z',
  items: items.map((i) => ({
    lot_id: i.lotId,
    lot_title: i.title,
    unit_code: i.unitCode,
    quantity: String(i.quantity),
    unit_price_minor: String(i.unitPriceMinor),
    line_total_minor: i.lineTotalMinor,
  })),
  versions: [
    {
      id: 'v2',
      version_number: 2,
      proposed_by_business_id: seller,
      terms_snapshot: snapshot,
      created_at: 'today',
    },
  ],
  termsSnapshot: snapshot,
};
const server = setupServer();
beforeAll(() => server.listen());
beforeEach(() => {
  setAuthUser({
    id: 'buyer-user',
    userId: 'buyer-user',
    businesses: [{ id: buyer }, { id: seller }],
  });
  setActiveBusinessId(buyer);
  bindValidatedVendorScope('buyer-user', buyer);
});
afterEach(() => {
  server.resetHandlers();
  localStorage.clear();
  retireVendorRequests();
});
afterAll(() => server.close());
function read(value = raw) {
  server.use(
    http.get('*/api/v1/offers/:id', () => HttpResponse.json({ data: value })),
  );
}
it('sends every explicit counter line and the reviewed version; never drops an unedited mixed-unit product', async () => {
  read();
  let body: unknown;
  server.use(
    http.post('*/api/v1/offers/:id/respond', async ({ request }) => {
      body = await request.json();
      return HttpResponse.json({ data: { id } });
    }),
  );
  const thread = await negotiationApiService.getNegotiationById(id);
  await negotiationApiService.submitOffer(
    id,
    {
      items: thread.currentItems!.map((i, index) =>
        index ? { ...i, unitPriceMinor: '225', lineTotalMinor: '675' } : i,
      ),
      expectedVersion: 2,
      senderId: buyer,
      senderName: 'Buyer',
      senderRole: 'buyer',
      proposedPricePerUnit: 0,
      proposedQuantity: 0,
      unit: 'Mixed units',
      paymentTerms: 'As confirmed on order',
      validUntil: raw.valid_until,
    },
    buyer,
  );
  expect(body).toMatchObject({
    businessId: buyer,
    responseType: 'COUNTEROFFER',
    expectedVersion: 2,
    items: [
      { lotId: lot, quantity: 2, unitPriceMinor: 125 },
      { lotId: second, quantity: 3, unitPriceMinor: 225 },
    ],
  });
});
it('blocks stale or incomplete legacy single-anchor counters before posting', async () => {
  read();
  let posts = 0;
  server.use(
    http.post('*/api/v1/offers/:id/respond', () => {
      posts++;
      return HttpResponse.json({ data: { id } });
    }),
  );
  const thread = await negotiationApiService.getNegotiationById(id),
    offer = {
      items: thread.currentItems!,
      expectedVersion: 1,
      senderId: buyer,
      senderName: 'Buyer',
      senderRole: 'buyer' as const,
      proposedPricePerUnit: 1,
      proposedQuantity: 2,
      unit: 'KG',
      paymentTerms: 'As confirmed',
      validUntil: raw.valid_until,
    };
  await expect(
    negotiationApiService.submitOffer(id, offer, buyer),
  ).rejects.toThrow('terms changed');
  await expect(
    negotiationApiService.submitOffer(
      id,
      { ...offer, expectedVersion: 2, items: [thread.currentItems![0]] },
      buyer,
    ),
  ).rejects.toThrow('cannot silently drop');
  await expect(
    negotiationApiService.submitOffer(
      id,
      { ...offer, expectedVersion: 2, items: undefined },
      buyer,
    ),
  ).rejects.toThrow('every intended product');
  expect(posts).toBe(0);
});
it('preserves every exact accepted product in legacy cart handoff and scopes it to the original Buyer', async () => {
  read({ ...raw, status: 'ACCEPTED', accepted_version_id: 'v2' } as typeof raw);
  await negotiationApiService.convertOfferToCart(id);
  const saved = readNegotiatedCartItems(buyer);
  expect(saved).toHaveLength(2);
  expect(new Set(saved.map((i) => i.id)).size).toBe(2);
  expect(saved).toMatchObject([
    {
      listingId: lot,
      quantityText: '2',
      unit: 'KG',
      unitPriceMinor: 125,
      lineSubtotalMinor: 250,
      offerVersionId: 'v2',
    },
    {
      listingId: second,
      quantityText: '3',
      unit: 'LITRE',
      unitPriceMinor: 200,
      lineSubtotalMinor: 600,
      offerVersionId: 'v2',
    },
  ]);
  await negotiationApiService.convertOfferToCart(id);
  expect(readNegotiatedCartItems(buyer)).toHaveLength(2);
  setActiveBusinessId(seller);
  bindValidatedVendorScope('buyer-user', seller);
  await expect(negotiationApiService.convertOfferToCart(id)).rejects.toThrow(
    'Select the buyer business',
  );
  expect(readNegotiatedCartItems(buyer)).toEqual(saved);
});
