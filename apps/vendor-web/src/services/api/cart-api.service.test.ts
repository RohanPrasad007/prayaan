import {
  bindValidatedVendorScope,
  retireVendorRequests,
} from '@/lib/session-boundary';
import { afterAll, afterEach, beforeAll, beforeEach, expect, it } from 'vitest';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { cartApiService } from './cart-api.service';
import { setAuthUser } from '@/lib/api-client';
import {
  readNegotiatedCartItems,
  writeNegotiatedCartItems,
} from './negotiated-cart-storage';
import type { CartItem } from '@/types/cart';
import type { MeResponse } from './auth-api.service';

const businessId = '550e8400-e29b-41d4-a716-446655440001';
const lotId = '550e8400-e29b-41d4-a716-446655440002';
const actor = (userId: string): MeResponse => ({
  userId,
  email: 'buyer@example.com',
  phoneNumber: null,
  profile: null,
  businesses: [
    {
      id: businessId,
      public_ref: 'BUY-1',
      name: 'Buyer',
      kind: 'VENDOR',
      status: 'ACTIVE',
      role: 'OWNER',
      capabilities: ['BUYER'],
    },
  ],
});
const negotiatedDraft = {
  id: 'cart-neg-offer-1',
  listingId: lotId,
  offerId: 'offer-1',
  isNegotiated: true,
  sellerId: 'seller-1',
  sellerBusinessName: 'Seller',
  originLocation: 'Jaipur',
  title: 'Wheat',
  commodity: 'Wheat',
  unit: 'quintal',
  quantity: 1,
  unitPrice: 100,
  lineSubtotal: 100,
  minimumOrderQuantity: 1,
  availableQuantity: 1,
} satisfies CartItem;
const unavailable = () =>
  HttpResponse.json(
    {
      error: {
        code: 'DATABASE_UNAVAILABLE',
        message: 'Cart unavailable',
      },
    },
    { status: 503 },
  );
const server = setupServer(
  http.get('*/api/v1/cart', unavailable),
  http.delete('*/api/v1/cart/items/:lotId', unavailable),
);
beforeAll(() => server.listen());
beforeEach(() => {
  retireVendorRequests();
  setAuthUser(actor('buyer-user-1'));
  bindValidatedVendorScope('buyer-user-1', businessId);
});
afterEach(() => {
  server.resetHandlers();
  localStorage.clear();
  retireVendorRequests();
});
afterAll(() => server.close());

const serverLot = {
  lot_id: lotId,
  title: 'Wheat',
  unit_code: 'quintal',
  seller_business_id: 'seller-1',
  seller_business_name: 'Pune Grain Traders',
  quantity: '4.0000',
  asking_price_minor: '12500',
  available_qty: '12.0000',
  minimum_order_qty: '3.0000',
  status: 'PUBLISHED',
  origin_location: { city: 'Pune', locationName: 'Market Yard' },
};

it('retains declared sale packs and allows zero-stock quantity only for explicit on-demand supply', async () => {
  server.use(
    http.get('*/api/v1/cart', () =>
      HttpResponse.json({
        data: {
          items: [
            {
              ...serverLot,
              quantity: '4.1250',
              units_per_pack: '25.0000',
              supply_mode: 'ON_DEMAND',
              available_qty: '0.0000',
            },
          ],
        },
      }),
    ),
  );
  const result = await cartApiService.getCart(businessId);
  expect(result.items[0]).toMatchObject({
    quantity: 4.125,
    quantityText: '4.1250',
    unitsPerPack: '25.0000',
    supplyMode: 'ON_DEMAND',
  });
  expect(result.items[0].validationIssue).toBeUndefined();
  server.use(
    http.get('*/api/v1/cart', () =>
      HttpResponse.json({
        data: {
          items: [
            {
              ...serverLot,
              units_per_pack: null,
              supply_mode: 'STOCKED',
              available_qty: '0.0000',
            },
          ],
        },
      }),
    ),
  );
  const stocked = await cartApiService.getCart(businessId);
  expect(stocked.items[0].unitsPerPack).toBeNull();
  expect(stocked.items[0].validationIssue?.type).toBe('out_of_stock');
});

it('shows actual seller, pickup origin, stock, and minimum order from the API', async () => {
  server.use(
    http.get('*/api/v1/cart', () =>
      HttpResponse.json({ data: { items: [serverLot] } }),
    ),
  );
  const result = await cartApiService.validateCart();
  expect(result.issuesCount).toBe(0);
  expect(result.cart.items[0]).toMatchObject({
    sellerBusinessName: 'Pune Grain Traders',
    originLocation: 'Market Yard, Pune',
    availableQuantity: 12,
    minimumOrderQuantity: 3,
    quantity: 4,
    unitPrice: 125,
    lineSubtotal: 500,
  });
});

it('flags a listing whose stock has fallen below the cart quantity', async () => {
  server.use(
    http.get('*/api/v1/cart', () =>
      HttpResponse.json({
        data: { items: [{ ...serverLot, available_qty: '3.5000' }] },
      }),
    ),
  );
  const result = await cartApiService.validateCart();
  expect(result.issuesCount).toBe(1);
  expect(result.cart.items[0].validationIssue).toMatchObject({
    type: 'stock_exceeded',
    maxAvailable: 3.5,
  });
});

it('rejects malformed stock rather than inventing an available amount', async () => {
  server.use(
    http.get('*/api/v1/cart', () =>
      HttpResponse.json({
        data: { items: [{ ...serverLot, available_qty: 'unknown' }] },
      }),
    ),
  );
  await expect(cartApiService.getCart(businessId)).rejects.toThrow(
    'Invalid available quantity',
  );
});

it('uses honest labels when seller or pickup origin is unavailable', async () => {
  server.use(
    http.get('*/api/v1/cart', () =>
      HttpResponse.json({
        data: {
          items: [
            { ...serverLot, seller_business_name: null, origin_location: null },
          ],
        },
      }),
    ),
  );
  const result = await cartApiService.getCart(businessId);
  expect(result.items[0]).toMatchObject({
    sellerBusinessName: 'Seller name unavailable',
    originLocation: '',
  });
});

it('does not turn a connected cart outage into an empty cart', async () => {
  await expect(cartApiService.getCart(businessId)).rejects.toMatchObject({
    status: 503,
    code: 'DATABASE_UNAVAILABLE',
  });
});

it('keeps an in-flight quantity write and follow-up read on its selected business', async () => {
  const selectedBusiness = '550e8400-e29b-41d4-a716-446655440009';
  let writeBusiness = '';
  let readBusiness = '';
  server.use(
    http.put('*/api/v1/cart/items/:lotId', async ({ request }) => {
      writeBusiness = String(
        ((await request.json()) as { buyerBusinessId: string }).buyerBusinessId,
      );
      return HttpResponse.json({ data: { lot_id: lotId } });
    }),
    http.get('*/api/v1/cart', ({ request }) => {
      readBusiness = new URL(request.url).searchParams.get('businessId') ?? '';
      return HttpResponse.json({ data: { items: [] } });
    }),
  );
  await cartApiService.updateQuantity(lotId, 4, selectedBusiness);
  expect(writeBusiness).toBe(selectedBusiness);
  expect(readBusiness).toBe(selectedBusiness);
});

it('does not silently switch businesses when the selected cart is forbidden', async () => {
  server.use(
    http.get('*/api/v1/cart', () =>
      HttpResponse.json(
        {
          error: {
            code: 'FORBIDDEN',
            message: 'Business access denied',
          },
        },
        { status: 403 },
      ),
    ),
  );
  await expect(cartApiService.getCart(businessId)).rejects.toMatchObject({
    status: 403,
    code: 'FORBIDDEN',
  });
});

it('rejects an add without an active buyer business', async () => {
  await expect(cartApiService.addToCart(lotId, 1, 'invalid')).rejects.toThrow(
    'Select an active buyer business',
  );
});

it('reports a failed server removal instead of returning the unchanged cart as success', async () => {
  await expect(
    cartApiService.removeFromCart(lotId, businessId),
  ).rejects.toMatchObject({
    status: 503,
    code: 'DATABASE_UNAVAILABLE',
  });
});

it('removes a server lot without deleting a negotiated item for the same listing', async () => {
  writeNegotiatedCartItems(businessId, [negotiatedDraft]);
  let serverDeleteCount = 0;
  server.use(
    http.delete('*/api/v1/cart/items/:lotId', () => {
      serverDeleteCount += 1;
      return new HttpResponse(null, { status: 204 });
    }),
    http.get('*/api/v1/cart', () => HttpResponse.json({ data: { items: [] } })),
  );
  const result = await cartApiService.removeFromCart(lotId, businessId);
  expect(serverDeleteCount).toBe(1);
  expect(result.items).toMatchObject([negotiatedDraft]);
  expect(readNegotiatedCartItems(businessId)).toMatchObject([negotiatedDraft]);
});

it('does not clear local negotiated items when the server cart cannot be read', async () => {
  writeNegotiatedCartItems(businessId, [negotiatedDraft]);
  await expect(cartApiService.clearCart(businessId)).rejects.toMatchObject({
    status: 503,
  });
  expect(readNegotiatedCartItems(businessId)).toMatchObject([
    { offerId: 'offer-1' },
  ]);
});

it('does not show another user or business negotiated draft in the connected cart', async () => {
  const secondBusiness = '550e8400-e29b-41d4-a716-446655440009';
  writeNegotiatedCartItems(businessId, [negotiatedDraft]);
  localStorage.setItem(
    'vt_negotiated_cart_items',
    JSON.stringify([negotiatedDraft]),
  );
  server.use(
    http.get('*/api/v1/cart', () => HttpResponse.json({ data: { items: [] } })),
  );
  expect((await cartApiService.getCart(secondBusiness)).items).toEqual([]);
  setAuthUser(actor('buyer-user-2'));
  expect((await cartApiService.getCart(businessId)).items).toEqual([]);
  setAuthUser(actor('buyer-user-1'));
  expect((await cartApiService.getCart(businessId)).items).toMatchObject([
    negotiatedDraft,
  ]);
});

it('ignores incomplete browser drafts instead of treating them as cart items', async () => {
  writeNegotiatedCartItems(businessId, [
    { id: 'stale', offerId: 'offer-1', isNegotiated: true } as CartItem,
  ]);
  server.use(
    http.get('*/api/v1/cart', () => HttpResponse.json({ data: { items: [] } })),
  );
  expect((await cartApiService.getCart(businessId)).items).toEqual([]);
});
