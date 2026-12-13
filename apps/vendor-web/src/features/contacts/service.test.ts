import { afterAll, afterEach, beforeAll, expect, it, vi } from 'vitest';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { contactService } from './service';
import { orderApiService } from '@/services/api/order-api.service';
import type { AggregateOrder } from '@/types/order';
const server = setupServer();
beforeAll(() => server.listen());
afterEach(() => {
  server.resetHandlers();
  vi.restoreAllMocks();
});
afterAll(() => server.close());
const input = {
    contactName: 'Warehouse receiver',
    contactPhone: '+919876543210',
  },
  record = {
    contact_name: input.contactName,
    phone_e164: input.contactPhone,
    phone_verification: 'UNVERIFIED',
    updated_at: '2026-12-11T00:00:00.123456Z',
  };
it('retains authoritative default identity and sends exact optimistic timestamp instead of blindly overwriting', async () => {
  let body: unknown;
  server.use(
    http.get('*/api/v1/businesses/:id/operation-contacts/:kind', () =>
      HttpResponse.json({
        data: { businessId: 'buyer', kind: 'DELIVERY', contact: record },
      }),
    ),
    http.put(
      '*/api/v1/businesses/:id/operation-contacts/:kind',
      async ({ request }) => {
        body = await request.json();
        return HttpResponse.json({
          data: { businessId: 'buyer', kind: 'DELIVERY', contact: record },
        });
      },
    ),
  );
  expect(await contactService.readDefault('buyer', 'DELIVERY')).toEqual(record);
  expect(
    await contactService.saveDefault(
      'buyer',
      'DELIVERY',
      input,
      record.updated_at,
    ),
  ).toEqual(record);
  expect(body).toEqual({ ...input, expectedUpdatedAt: record.updated_at });
  server.use(
    http.get('*/api/v1/businesses/:id/operation-contacts/:kind', () =>
      HttpResponse.json({
        data: { businessId: 'other', kind: 'DELIVERY', contact: record },
      }),
    ),
  );
  await expect(contactService.readDefault('buyer', 'DELIVERY')).rejects.toThrow(
    'unavailable',
  );
});
it('preserves denied/unavailable contact reads and rejects inconsistent write receipts', async () => {
  server.use(
    http.get('*/api/v1/businesses/:id/operation-contacts/:kind', () =>
      HttpResponse.json(
        {
          error: { code: 'FORBIDDEN', message: 'Business membership required' },
        },
        { status: 403 },
      ),
    ),
    http.put('*/api/v1/businesses/:id/operation-contacts/:kind', () =>
      HttpResponse.json({
        data: {
          businessId: 'buyer',
          kind: 'DELIVERY',
          contact: { ...record, phone_e164: null },
        },
      }),
    ),
  );
  await expect(
    contactService.readDefault('buyer', 'DELIVERY'),
  ).rejects.toMatchObject({ status: 403 });
  await expect(
    contactService.saveDefault('buyer', 'DELIVERY', input, null),
  ).rejects.toThrow('outcome could not be confirmed');
});
it.each(['offers', 'rfqs'])(
  'forwards the explicit receiver outside saved geographic selection in %s conversion',
  async (kind) => {
    let body: unknown;
    server.use(
      http.post('*/api/v1/offers/:id/convert-to-order', async ({ request }) => {
        if (kind === 'rfqs')
          return HttpResponse.json(
            { error: { code: 'NOT_FOUND', message: 'Offer not found' } },
            { status: 404 },
          );
        body = await request.json();
        return HttpResponse.json({ data: { id: 'order' } });
      }),
      http.post('*/api/v1/rfqs/:id/convert-to-order', async ({ request }) => {
        body = await request.json();
        return HttpResponse.json({ data: { id: 'order' } });
      }),
    );
    expect(
      await orderApiService.convertAgreementToOrder(
        'agreement',
        { locationId: 'gate', version: 2 },
        input,
      ),
    ).toBe('order');
    expect(body).toEqual({
      destination: { locationId: 'gate', version: 2 },
      deliveryContact: input,
    });
  },
);
it('forwards confirmed direct checkout contacts and preserves private per-consignment readback in the adapter', async () => {
  let body: unknown;
  const buyer = '550e8400-e29b-41d4-a716-446655440001';
  server.use(
    http.post('*/api/v1/orders', async ({ request }) => {
      body = await request.json();
      return HttpResponse.json({ data: { id: 'order' } });
    }),
  );
  vi.spyOn(orderApiService, 'getOrderById').mockResolvedValue({
    orderId: 'order',
  } as AggregateOrder);
  await orderApiService.createOrderFromCart({
    buyerId: buyer,
    cart: {
      items: [
        {
          id: 'lot',
          listingId: 'lot',
          sellerId: 'seller',
          sellerBusinessName: 'Seller fixture',
          title: 'Fixture grain',
          commodity: 'Grain',
          originLocation: 'Mumbai',
          unit: 'KG',
          unitPrice: 1,
          quantity: 2,
          lineSubtotal: 2,
          minimumOrderQuantity: 1,
          availableQuantity: 10,
        },
      ],
      supplierGroups: [],
      totalGoodsAmount: 0,
      itemCount: 1,
      updatedAt: '',
    } as Parameters<typeof orderApiService.createOrderFromCart>[0]['cart'],
    destination: {
      city: 'Navi Mumbai',
      address: 'Actual gate',
      pin: { locationId: 'gate', version: 2 },
      deliveryContact: input,
      contactConfirmed: true,
    },
  });
  expect(body).toMatchObject({
    buyerBusinessId: buyer,
    destination: { locationId: 'gate', version: 2 },
    deliveryContact: input,
  });
  expect((body as { destination: object }).destination).not.toHaveProperty(
    'contactPhone',
  );
  const snapshot = {
    contactName: 'Receiver fixture',
    contactPhone: input.contactPhone,
    contactRole: 'BUYER_DELIVERY',
    contactSource: 'BOOKING_OVERRIDE',
    contactAvailability: 'AVAILABLE',
    contactPhoneVerification: 'UNVERIFIED',
    contactCapturedAt: '2026-12-11T00:00:00Z',
  };
  const mapped = orderApiService.adaptBackendOrder({
    id: 'order',
    buyer_business_id: buyer,
    items: [],
    consignments: [
      {
        id: 'cargo',
        seller_business_id: 'seller',
        status: 'PENDING',
        origin: { city: 'Mumbai' },
        destination: { city: 'Navi Mumbai', ...snapshot },
      },
    ],
  });
  expect(mapped.consignments[0].deliveryContact).toEqual(snapshot);
  expect(mapped.consignments[0].pickupContact).toBeUndefined();
});
