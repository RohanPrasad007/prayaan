import { afterAll, afterEach, beforeAll, expect, it, vi } from 'vitest';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { reorderService } from './reorder-service';
import { orderApiService } from '@/services/api/order-api.service';
import { cartApiService } from '@/services/api/cart-api.service';
vi.mock('@/services/api/negotiated-cart-storage', () => ({
  readNegotiatedCartItems: () => [],
}));
const order = '550e8400-e29b-41d4-a716-446655440001',
  buyer = '550e8400-e29b-41d4-a716-446655440002',
  seller = '550e8400-e29b-41d4-a716-446655440003',
  lot = '550e8400-e29b-41d4-a716-446655440004';
const previous = {
  lot_id: lot,
  seller_business_id: seller,
  title_snapshot: 'Wheat',
  unit_code: 'KG',
  quantity: '0.1',
  unit_price_minor: '100',
  units_per_pack_snapshot: '25',
};
const current = {
  id: lot,
  version: 3,
  seller_business_id: seller,
  unit_code: 'KG',
  units_per_pack: '25.0000',
  asking_price_minor: '100',
  available_qty: '10',
  minimum_order_qty: '0.1',
  status: 'PUBLISHED',
  supply_mode: 'STOCKED',
};
const server = setupServer();
beforeAll(() => server.listen());
afterEach(() => {
  server.resetHandlers();
  vi.restoreAllMocks();
});
afterAll(() => server.close());
function reads(changes = {}, oldChanges = {}) {
  server.use(
    http.get('*/api/v1/orders/:id', () =>
      HttpResponse.json({
        data: {
          id: order,
          buyer_business_id: buyer,
          items: [
            { ...previous, ...oldChanges },
            { ...previous, quantity: '0.2', ...oldChanges },
          ],
        },
      }),
    ),
    http.get('*/api/v1/lots/:id', () =>
      HttpResponse.json({ data: { ...current, ...changes } }),
    ),
  );
}
it('groups duplicate historical lots with exact decimal quantities and nullable pack comparison', async () => {
  reads();
  const result = await reorderService.preview(order, buyer);
  expect(result.lines).toHaveLength(1);
  expect(result.lines[0]).toMatchObject({
    quantity: '0.3',
    issues: [],
    previousPack: '25',
    currentPack: '25.0000',
    version: 3,
  });
  expect(JSON.parse(result.fingerprint).buyerBusinessId).toBe(buyer);
});
it.each([
  [{ asking_price_minor: '200' }, 'price differs'],
  [{ unit_code: 'BOX' }, 'unit changed'],
  [{ seller_business_id: buyer }, 'Seller changed'],
  [{ units_per_pack: null }, 'pack changed'],
  [{ minimum_order_qty: '1' }, 'below the current minimum'],
  [{ available_qty: '0.2' }, 'exceeds current stock'],
  [{ status: 'DRAFT' }, 'not published'],
])('blocks changed current terms %j', async (changes, message) => {
  reads(changes);
  const result = await reorderService.preview(order, buyer);
  expect(result.lines[0].issues.join(' ')).toContain(message);
  await expect(reorderService.apply(result)).rejects.toThrow('Review changed');
});
it('permits only explicit on-demand supply to exceed current stock', async () => {
  reads({ supply_mode: 'ON_DEMAND', available_qty: '0' });
  expect((await reorderService.preview(order, buyer)).lines[0].issues).toEqual(
    [],
  );
});
it('reports inaccessible listings and rejects mismatched original buyers or malformed current data', async () => {
  reads();
  await expect(reorderService.preview(order, seller)).rejects.toThrow(
    'original order',
  );
  server.use(
    http.get('*/api/v1/lots/:id', () =>
      HttpResponse.json(
        { error: { code: 'NOT_FOUND', message: 'Not found' } },
        { status: 404 },
      ),
    ),
  );
  expect(
    (await reorderService.preview(order, buyer)).lines[0].issues.join(),
  ).toContain('unavailable');
  reads({ asking_price_minor: 'unknown' });
  await expect(reorderService.preview(order, buyer)).rejects.toThrow(
    'incomplete',
  );
});
it('verifies the atomic receipt and current cart instead of navigating on an unverified accepted write', async () => {
  reads();
  const preview = await reorderService.preview(order, buyer);
  const post = vi
    .spyOn(orderApiService, 'reorder')
    .mockResolvedValue({ cartId: 'cart', addedLotIds: [lot] });
  const read = vi.spyOn(cartApiService, 'getCart').mockResolvedValue({
    items: [
      {
        id: lot,
        listingId: lot,
        sellerId: seller,
        sellerBusinessName: 'Seller',
        title: 'Wheat',
        commodity: 'Wheat',
        originLocation: 'Delhi',
        unit: 'KG',
        quantity: 0.3,
        quantityText: '0.3',
        unitPrice: 1,
        unitPriceMinor: 100,
        lineSubtotal: 0.3,
        minimumOrderQuantity: 0.1,
        availableQuantity: 10,
      },
    ],
    supplierGroups: [],
    itemCount: 1,
    totalGoodsAmount: 0.3,
    updatedAt: '',
  } as Awaited<ReturnType<typeof cartApiService.getCart>>);
  await reorderService.apply(preview);
  expect(post).toHaveBeenCalledWith(order, buyer);
  expect(read).toHaveBeenCalledWith(buyer);
  read.mockRejectedValue(Error('Offline'));
  await expect(reorderService.apply(preview)).rejects.toThrow('accepted, but');
  post.mockResolvedValue({ cartId: 'cart', addedLotIds: [] });
  await expect(reorderService.apply(preview)).rejects.toThrow(
    'different reorder lines',
  );
});
