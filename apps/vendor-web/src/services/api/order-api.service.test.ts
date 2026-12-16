import {
  bindValidatedVendorScope,
  retireVendorRequests,
} from '@/lib/session-boundary';
import { afterAll, afterEach, beforeAll, expect, it, vi } from 'vitest';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { ApiError } from '@/lib/api-client';
import { orderApiService } from './order-api.service';

const server = setupServer(
  http.get('*/api/v1/orders', () =>
    HttpResponse.json(
      {
        error: { code: 'DATABASE_UNAVAILABLE', message: 'Orders unavailable' },
      },
      { status: 503 },
    ),
  ),
);
beforeAll(() => server.listen());
afterEach(() => {
  server.resetHandlers();
  vi.restoreAllMocks();
});
afterAll(() => server.close());

it('preserves exact listing-linked packing options on order and consignment items without substituting a private library', () => {
  const linked = [
    {
      profileId: 'profile-a',
      profileVersion: 2,
      isDefault: true,
      name: 'Linked bag',
      saleUnitCode: 'KG',
      archived: false,
    },
  ];
  const item = {
    id: 'item-a',
    lot_id: 'lot-a',
    seller_business_id: 'seller-a',
    title_snapshot: 'Wheat',
    quantity: '50',
    unit_code: 'KG',
    unit_price_minor: '100',
    line_total_minor: '5000',
    packing_profiles: linked,
  };
  const order = orderApiService.adaptBackendOrder({
    ...placedOrder,
    items: [item],
    consignments: [
      {
        id: 'cargo-a',
        seller_business_id: 'seller-a',
        status: 'PENDING',
        version: 2,
        items: [item],
      },
    ],
  });
  expect(order.consignments[0].items[0]).toMatchObject({
    listingId: 'lot-a',
    packingProfiles: linked,
  });
  const projected = orderApiService.adaptBackendOrder({
    ...placedOrder,
    items: [item],
    consignments: [
      {
        id: 'cargo-a',
        seller_business_id: 'seller-a',
        status: 'PENDING',
        version: 2,
      },
    ],
  });
  expect(projected.consignments[0].items[0]).toMatchObject({
    listingId: 'lot-a',
    packingProfiles: linked,
  });
});

it('propagates a connected order-list failure instead of returning an empty list', async () => {
  await expect(
    orderApiService.getOrders('550e8400-e29b-41d4-a716-446655440001'),
  ).rejects.toMatchObject({
    status: 503,
    code: 'DATABASE_UNAVAILABLE',
  } satisfies Partial<ApiError>);
});

it('ignores stale browser order IDs and deduplicates UUID/reference list entries', async () => {
  const id = '550e8400-e29b-41d4-a716-446655440009';
  localStorage.setItem(
    'vt_known_order_ids',
    JSON.stringify([id, 'ORD-TEST', 'deleted-order', 'other-account-order']),
  );
  let listRequests = 0;
  let detailRequests = 0;
  server.use(
    http.get('*/api/v1/orders', () => {
      listRequests += 1;
      return HttpResponse.json({
        data: {
          buyerOrders: [{ id, public_ref: 'ORD-TEST', status: 'CONFIRMED' }],
          sellerOrders: [{ id, public_ref: 'ORD-TEST', status: 'CONFIRMED' }],
        },
      });
    }),
    http.get('*/api/v1/orders/:id', () => {
      detailRequests += 1;
      return HttpResponse.json(
        { error: { code: 'NOT_FOUND' } },
        { status: 404 },
      );
    }),
  );
  const first = await orderApiService.getOrderSummaries();
  const second = await orderApiService.getOrderSummaries();
  expect(first.map((order) => order.orderId)).toEqual([id]);
  expect(second.map((order) => order.orderId)).toEqual([id]);
  expect(listRequests).toBe(2);
  expect(detailRequests).toBe(0);
  localStorage.removeItem('vt_known_order_ids');
});

it('preserves direct display-reference lookup without writing the legacy order cache', async () => {
  localStorage.setItem('vt_known_order_ids', '{malformed');
  server.use(
    http.get('*/api/v1/orders/ORD-TEST', () =>
      HttpResponse.json({ data: placedOrder }),
    ),
  );
  const order = await orderApiService.getOrderById('ORD-TEST');
  expect(order.orderId).toBe(orderId);
  expect(order.orderReference).toBe('ORD-TEST');
  expect(localStorage.getItem('vt_known_order_ids')).toBe('{malformed');
  localStorage.removeItem('vt_known_order_ids');
});

const orderId = '550e8400-e29b-41d4-a716-446655440009';
const placedOrder = {
  id: orderId,
  public_ref: 'ORD-TEST',
  financialScope: 'BUYER_ORDER',
  buyer_business_id: '550e8400-e29b-41d4-a716-446655440001',
  status: 'PLACED',
  goods_subtotal_minor: '100000',
  freight_total_minor: '10000',
  total_minor: '110000',
  advance_due_minor: '30000',
  balance_due_minor: '80000',
  placed_at: '2026-12-01T00:00:00Z',
  paymentRecords: [],
};

it('does not manufacture an advance receipt from browser flags or a failed record', () => {
  localStorage.setItem(`vt_order_escrow_paid_${orderId}`, 'true');
  localStorage.setItem('vt_paid_order_ids', JSON.stringify([orderId]));
  const withoutReceipt = orderApiService.adaptBackendOrder(placedOrder);
  expect(withoutReceipt.status).toBe('placed');
  expect(withoutReceipt.advancePaymentRecord).toBeUndefined();
  expect(withoutReceipt.paymentRecords).toEqual([]);

  const failed = orderApiService.adaptBackendOrder({
    ...placedOrder,
    paymentRecords: [
      {
        id: 'failed-payment',
        purpose: 'ADVANCE',
        status: 'FAILED_DEMO',
        amount_minor: '30000',
        method: 'UPI_SIMULATED',
        transaction_reference: 'FAILED-REF',
      },
    ],
  });
  expect(failed.advancePaymentRecord).toBeUndefined();
  localStorage.removeItem(`vt_order_escrow_paid_${orderId}`);
  localStorage.removeItem('vt_paid_order_ids');
});

it('maps only confirmed backend payment receipts with their actual amount and reference', () => {
  const order = orderApiService.adaptBackendOrder({
    ...placedOrder,
    status: 'CONFIRMED',
    paymentRecords: [
      {
        id: 'advance-1',
        purpose: 'ADVANCE',
        status: 'SUCCEEDED_DEMO',
        amount_minor: '30000',
        method: 'NEFT_SIMULATED',
        transaction_reference: 'ADVANCE-REF',
        created_at: '2026-12-01T01:00:00Z',
      },
      {
        id: 'balance-1',
        purpose: 'BALANCE',
        status: 'SUCCEEDED_DEMO',
        amount_minor: '80000',
        method: 'RTGS_SIMULATED',
        transaction_reference: 'BALANCE-REF',
        created_at: '2026-12-02T01:00:00Z',
      },
    ],
  });
  expect(order.advancePaymentRecord).toMatchObject({
    id: 'advance-1',
    amount: 300,
    method: 'neft',
    transactionReference: 'ADVANCE-REF',
  });
  expect(order.balancePaymentRecord).toMatchObject({
    id: 'balance-1',
    amount: 800,
    method: 'rtgs',
    transactionReference: 'BALANCE-REF',
  });
  expect(order.paymentRecords).toHaveLength(2);
});

it('includes freight accepted after advance in the remaining balance', () => {
  const order = orderApiService.adaptBackendOrder({
    ...placedOrder,
    status: 'CONFIRMED',
    goods_subtotal_minor: '100000',
    freight_total_minor: '30000',
    total_minor: '130000',
    advance_due_minor: '20000',
    balance_due_minor: undefined,
    paymentSummary: {
      basis: 'SIMULATION_ONLY',
      state: 'AVAILABLE',
      totalMinor: '130000',
      advanceDueMinor: '20000',
      scheduledBalanceMinor: '110000',
      recordedAdvanceMinor: '20000',
      recordedBalanceMinor: null,
      remainingMinor: '110000',
      balanceDueMinor: '110000',
    },
    paymentRecords: [
      {
        id: 'advance-before-quote',
        purpose: 'ADVANCE',
        status: 'SUCCEEDED_DEMO',
        amount_minor: '20000',
        method: 'UPI_SIMULATED',
        transaction_reference: 'ADVANCE-BEFORE-QUOTE',
      },
    ],
  });
  expect(order.advancePaymentRecord?.amount).toBe(200);
  expect(order.aggregateOrderTotal).toBe(1300);
  expect(order.remainingBalanceAmount).toBe(1100);
});

it('does not report self-dispatch or cargo readiness from browser storage', async () => {
  const consignmentId = '550e8400-e29b-41d4-a716-446655440010';
  localStorage.setItem(
    `vt_seller_dispatch_${consignmentId}`,
    JSON.stringify({ status: 'IN_TRANSIT' }),
  );
  localStorage.setItem(`vt_consignment_ready_${consignmentId}`, 'true');
  const order = orderApiService.adaptBackendOrder({
    ...placedOrder,
    consignments: [
      { id: consignmentId, status: 'ASSIGNED', is_cargo_ready: false },
    ],
  });
  expect(order.consignments[0]?.sellerDispatch).toBeUndefined();
  expect(order.consignments[0]?.isCargoReady).toBe(false);
  server.use(
    http.post('*/api/v1/consignments/:id/self-dispatch', () =>
      HttpResponse.json(
        { error: { code: 'SELF_DISPATCH_DISABLED', message: 'Disabled' } },
        { status: 403 },
      ),
    ),
  );
  await expect(
    orderApiService.selfDispatchConsignment({
      consignmentId,
      vehicleRegistration: 'RJ01AB1234',
      driverName: 'Driver',
      driverPhoneE164: '+919999999999',
    }),
  ).rejects.toMatchObject({ status: 403, code: 'SELF_DISPATCH_DISABLED' });
  localStorage.removeItem(`vt_seller_dispatch_${consignmentId}`);
  localStorage.removeItem(`vt_consignment_ready_${consignmentId}`);
});

it('does not present seller-reported self-dispatch as live tracking', () => {
  const order = orderApiService.adaptBackendOrder({
    ...placedOrder,
    seller_dispatch: {
      vehicle_registration: 'RJ01AB1234',
      driver_name: 'Test Driver',
      driver_phone_e164: '+919999999999',
    },
  });
  const dispatchEvent = order.timeline.find((event) =>
    event.id.startsWith('tl-disp-'),
  );
  expect(dispatchEvent?.description).toContain(
    'does not provide live location',
  );
  expect(dispatchEvent?.description).not.toContain('tracking enabled');
});

it('surfaces a failed consignment cancellation to the caller', async () => {
  const consignmentId = '550e8400-e29b-41d4-a716-446655440010';
  vi.spyOn(orderApiService, 'getOrderById').mockResolvedValue({
    consignments: [{ consignmentId, status: 'assigned' }],
  } as any);
  server.use(
    http.post('*/api/v1/consignments/:id/cancel', () =>
      HttpResponse.json(
        { error: { code: 'CANNOT_CANCEL', message: 'Already loading' } },
        { status: 409 },
      ),
    ),
  );
  await expect(orderApiService.cancelOrder(orderId)).rejects.toMatchObject({
    status: 409,
    code: 'CANNOT_CANCEL',
  });
});

it('does not reuse a browser pickup code or invent one after an API rejection', async () => {
  const consignmentId = '550e8400-e29b-41d4-a716-446655440010';
  localStorage.setItem(
    `vt_pickup_code_${consignmentId}`,
    JSON.stringify({
      code: '123456',
      expiresAt: Date.now() + 300000,
    }),
  );
  let attempts = 0;
  server.use(
    http.post('*/api/v1/consignments/:id/pickup-code', () => {
      attempts += 1;
      return HttpResponse.json(
        { error: { code: 'CARGO_NOT_READY', message: 'Cargo not ready' } },
        { status: 409 },
      );
    }),
  );
  await expect(
    orderApiService.generatePickupCode(consignmentId),
  ).rejects.toMatchObject({
    status: 409,
    code: 'CARGO_NOT_READY',
  });
  expect(attempts).toBe(1);
  localStorage.removeItem(`vt_pickup_code_${consignmentId}`);
});

it('sends seller-confirmed cargo measurements without substituting demo defaults', async () => {
  const consignmentId = '550e8400-e29b-41d4-a716-446655440010';
  let body: Record<string, unknown> | undefined;
  server.use(
    http.post('*/api/v1/consignments/:id/ready', async ({ request }) => {
      body = (await request.json()) as Record<string, unknown>;
      return HttpResponse.json({
        data: { id: consignmentId, is_cargo_ready: true },
      });
    }),
  );
  await orderApiService.markConsignmentReady(consignmentId, {
    weightKg: 2730,
    volumeM3: 8.4,
    packageCount: 56,
    packageEquivalent: 61,
  });
  expect(body).toMatchObject({
    weightKg: 2730,
    volumeM3: 8.4,
    packageCount: 56,
    packageEquivalent: 61,
  });
  expect(body).not.toHaveProperty('origin');
});

it('keeps an in-transit consignment in transit after cargo readiness', () => {
  const consignmentId = '550e8400-e29b-41d4-a716-446655440010';
  const order = orderApiService.adaptBackendOrder({
    ...placedOrder,
    consignments: [
      { id: consignmentId, status: 'IN_TRANSIT', is_cargo_ready: true },
    ],
  });
  expect(order.consignments[0]?.status).toBe('in_transit');
  expect(order.consignments[0]?.isCargoReady).toBe(true);
});

const acceptedOfferId = '550e8400-e29b-41d4-a716-446655440012';
const negotiatedCheckout = {
  buyerId: '550e8400-e29b-41d4-a716-446655440001',
  destination: { city: 'Jaipur', address: 'Warehouse Road' },
  cart: {
    items: [
      {
        id: 'cart-offer',
        listingId: '550e8400-e29b-41d4-a716-446655440013',
        sellerId: '550e8400-e29b-41d4-a716-446655440014',
        sellerBusinessName: 'Seller',
        title: 'Wheat',
        commodity: 'Wheat',
        originLocation: 'Jaipur',
        unit: 'KG',
        offerId: acceptedOfferId,
        isNegotiated: true,
        quantity: 10,
        unitPrice: 100,
        minimumOrderQuantity: 1,
        availableQuantity: 100,
        lineSubtotal: 1000,
      },
    ],
    supplierGroups: [],
    totalGoodsAmount: 1000,
    itemCount: 1,
    updatedAt: '2026-12-02',
  },
} satisfies Parameters<typeof orderApiService.createOrderFromCart>[0];

it('retains an unknown standard booking attempt until confirmed checkout, then permits a deliberate new order', async () => {
  localStorage.clear();
  const keys: Array<string | null> = [];
  const params = {
    ...negotiatedCheckout,
    destination: {
      ...negotiatedCheckout.destination,
      pin: { locationId: 'gate-a', version: 2 },
    },
    cart: {
      ...negotiatedCheckout.cart,
      items: negotiatedCheckout.cart.items.map((item) => ({
        ...item,
        offerId: undefined,
        isNegotiated: false,
      })),
    },
  };
  server.use(
    http.post('*/api/v1/orders', ({ request }) => {
      keys.push(request.headers.get('idempotency-key'));
      return keys.length === 1
        ? HttpResponse.error()
        : HttpResponse.json({ data: { id: orderId } }, { status: 201 });
    }),
    http.get('*/api/v1/orders/:id', () =>
      HttpResponse.json({ data: placedOrder }),
    ),
  );
  await expect(orderApiService.createOrderFromCart(params)).rejects.toThrow();
  await orderApiService.createOrderFromCart(params);
  expect(keys[1]).toBe(keys[0]);
  await orderApiService.finishCheckoutAttempt(params);
  await orderApiService.createOrderFromCart(params);
  expect(keys[2]).not.toBe(keys[1]);
  localStorage.clear();
});

it('converts accepted offer/RFQ using the pinned actual gate and never substitutes a standard-price booking', async () => {
  const bodies: unknown[] = [];
  server.use(
    http.post('*/api/v1/offers/:id/convert-to-order', async ({ request }) => {
      bodies.push(await request.json());
      return HttpResponse.json(
        { error: { code: 'NOT_FOUND', message: 'Not an offer' } },
        { status: 404 },
      );
    }),
    http.post('*/api/v1/rfqs/:id/convert-to-order', async ({ request }) => {
      bodies.push(await request.json());
      return HttpResponse.json({
        data: { id: orderId, conversionReused: true },
      });
    }),
  );
  expect(
    await orderApiService.convertAgreementToOrder(acceptedOfferId, {
      locationId: 'gate-a',
      version: 2,
    }),
  ).toBe(orderId);
  expect(bodies).toEqual([
    { destination: { locationId: 'gate-a', version: 2 } },
    { destination: { locationId: 'gate-a', version: 2 } },
  ]);
});

it('does not replace a rejected negotiated conversion with a regular cart order', async () => {
  const createOrder = vi.spyOn(orderApiService, 'createOrder');
  server.use(
    http.post('*/api/v1/offers/:id/convert-to-order', () =>
      HttpResponse.json(
        {
          error: { code: 'OFFER_NOT_ACCEPTED', message: 'Offer not accepted' },
        },
        { status: 409 },
      ),
    ),
  );
  await expect(
    orderApiService.createOrderFromCart(negotiatedCheckout),
  ).rejects.toMatchObject({
    status: 409,
    code: 'OFFER_NOT_ACCEPTED',
  });
  expect(createOrder).not.toHaveBeenCalled();
});

it.each(['offer', 'rfq'])(
  'recovers an existing %s order without treating it as a new payable checkout',
  async (kind) => {
    const detail = vi.spyOn(orderApiService, 'getOrderById');
    server.use(
      http.post('*/api/v1/offers/:id/convert-to-order', () =>
        kind === 'offer'
          ? HttpResponse.json(
              { data: { id: orderId, conversionReused: true } },
              { status: 200 },
            )
          : HttpResponse.json(
              { error: { code: 'NOT_FOUND' } },
              { status: 404 },
            ),
      ),
      http.post('*/api/v1/rfqs/:id/convert-to-order', () =>
        HttpResponse.json(
          { data: { id: orderId, conversionReused: true } },
          { status: 200 },
        ),
      ),
    );
    await expect(
      orderApiService.createOrderFromCart(negotiatedCheckout),
    ).rejects.toMatchObject({
      code: 'NEGOTIATED_ORDER_EXISTS',
      details: { orderId },
    });
    expect(detail).not.toHaveBeenCalled();
  },
);

it('checks RFQ conversion after an offer 404 and keeps an RFQ rejection visible', async () => {
  const createOrder = vi.spyOn(orderApiService, 'createOrder');
  server.use(
    http.post('*/api/v1/offers/:id/convert-to-order', () =>
      HttpResponse.json(
        { error: { code: 'NOT_FOUND', message: 'Offer not found' } },
        { status: 404 },
      ),
    ),
    http.post('*/api/v1/rfqs/:id/convert-to-order', () =>
      HttpResponse.json(
        { error: { code: 'RFQ_NOT_AWARDED', message: 'RFQ not awarded' } },
        { status: 409 },
      ),
    ),
  );
  await expect(
    orderApiService.createOrderFromCart(negotiatedCheckout),
  ).rejects.toMatchObject({
    status: 409,
    code: 'RFQ_NOT_AWARDED',
  });
  expect(createOrder).not.toHaveBeenCalled();
});

it('returns the server order after a successful RFQ conversion', async () => {
  const getOrder = vi
    .spyOn(orderApiService, 'getOrderById')
    .mockResolvedValue({ orderId } as any);
  const createOrder = vi.spyOn(orderApiService, 'createOrder');
  server.use(
    http.post('*/api/v1/offers/:id/convert-to-order', () =>
      HttpResponse.json(
        { error: { code: 'NOT_FOUND', message: 'Offer not found' } },
        { status: 404 },
      ),
    ),
    http.post('*/api/v1/rfqs/:id/convert-to-order', () =>
      HttpResponse.json({ data: { id: orderId } }),
    ),
  );
  await expect(
    orderApiService.createOrderFromCart(negotiatedCheckout),
  ).resolves.toMatchObject({ orderId });
  expect(getOrder).toHaveBeenCalledWith(orderId);
  expect(createOrder).not.toHaveBeenCalled();
});

it('requires negotiated checkout to contain only one supported item', async () => {
  const createOrder = vi.spyOn(orderApiService, 'createOrder');
  await expect(
    orderApiService.createOrderFromCart({
      ...negotiatedCheckout,
      cart: {
        ...negotiatedCheckout.cart,
        items: [
          ...negotiatedCheckout.cart.items,
          { ...negotiatedCheckout.cart.items[0], id: 'second' },
        ],
      },
    }),
  ).rejects.toThrow('Checkout negotiated offers separately');
  expect(createOrder).not.toHaveBeenCalled();
});

it('keeps a summary order without consignment details free of invented transport data', () => {
  const order = orderApiService.adaptBackendOrder(placedOrder);
  expect(order.consignments).toEqual([]);
  expect(order.targetPickupAt).toBeUndefined();
  expect(order.scheduledDeliveryAt).toBeUndefined();
});

it('uses each consignment’s booked destination and accepted freight amount', () => {
  const order = orderApiService.adaptBackendOrder({
    ...placedOrder,
    consignments: [
      {
        id: 'consignment-1',
        status: 'READY',
        freight_total_minor: '25000',
        freightView: {
          state: 'ACCEPTED',
          amountMinor: '25000',
          estimateId: 'quote',
        },
        destination: { city: 'Pune' },
      },
    ],
  });
  expect(order.consignments[0]).toMatchObject({
    destinationLocation: 'Pune',
    allocatedFreight: 250,
  });
});

it.each([
  [
    'DELIVERY_PENDING_CONFIRMATION',
    'IN_PROGRESS',
    'delivery_pending_confirmation',
  ],
  ['DELIVERED', 'IN_PROGRESS', 'delivered'],
  ['DELIVERED', 'DELIVERY_PENDING_CONFIRMATION', 'delivered'],
  ['CANCELLED', 'IN_PROGRESS', 'cancelled'],
  ['IN_TRANSIT', 'IN_PROGRESS', 'in_transit'],
] as const)(
  'preserves pooled cargo %s while shared trip is %s',
  (cargoStatus, tripStatus, expected) => {
    const order = orderApiService.adaptBackendOrder({
      ...placedOrder,
      status: 'IN_TRANSIT',
      consignments: [
        { id: 'cargo-a', status: cargoStatus, is_cargo_ready: true },
      ],
      journey: [
        {
          consignmentId: 'cargo-a',
          trip: { id: 'shared-trip', status: tripStatus },
        },
      ],
    });
    expect(order.consignments[0]?.status).toBe(expected);
    if (
      expected === 'delivered' ||
      expected === 'delivery_pending_confirmation'
    )
      expect(order.status).toBe(expected);
  },
);

it('does not leak a first receiver’s completion into another order on the same trip', () => {
  const order = orderApiService.adaptBackendOrder({
    ...placedOrder,
    status: 'IN_TRANSIT',
    consignments: [
      { id: 'cargo-b', status: 'IN_TRANSIT', is_cargo_ready: true },
    ],
    journey: [
      {
        consignmentId: 'cargo-b',
        trip: { id: 'shared-trip', status: 'IN_PROGRESS' },
      },
    ],
  });
  expect(order.status).toBe('in_transit');
  expect(order.consignments[0]?.status).toBe('in_transit');
});

it('keeps measured cargo requirements and dispatch identity specific to each pooled consignment', () => {
  const first = '550e8400-e29b-41d4-a716-446655440031',
    second = '550e8400-e29b-41d4-a716-446655440032';
  const dispatch = {
    consignment_id: first,
    status: 'IN_TRANSIT',
    vehicle_registration: 'MH12AB1234',
  };
  const adapted = orderApiService.adaptBackendOrder({
    ...placedOrder,
    status: 'IN_TRANSIT',
    seller_dispatch: dispatch,
    consignments: [
      {
        id: first,
        seller_business_id: 'seller-a',
        status: 'IN_TRANSIT',
        required_body_type: 'CLOSED',
        requires_refrigeration: true,
        is_hazmat: false,
        max_package_length_m: '2.5',
      },
      {
        id: second,
        seller_business_id: 'seller-b',
        status: 'ASSIGNED',
        is_cargo_ready: false,
      },
    ],
  });
  expect(adapted.consignments[0]).toMatchObject({
    sellerDispatch: dispatch,
    cargoRequirements: {
      requiredBodyType: 'CLOSED',
      requiresRefrigeration: true,
      isHazmat: false,
      maxPackageLengthM: 2.5,
    },
  });
  expect(adapted.consignments[1]).toMatchObject({
    backendStatus: 'ASSIGNED',
    status: 'assigned',
    isCargoReady: false,
  });
  expect(adapted.consignments[1].sellerDispatch).toBeUndefined();
  expect(
    adapted.consignments[1].cargoRequirements?.requiresRefrigeration,
  ).toBeUndefined();
});

it('preserves seller-managed dispatch across duplicate historical journey join rows', () => {
  const oid = '550e8400-e29b-41d4-a716-446655440091',
    cid = '550e8400-e29b-41d4-a716-446655440092';
  const dispatch = {
    id: '550e8400-e29b-41d4-a716-446655440093',
    status: 'DELIVERY_PENDING_CONFIRMATION',
    consignmentId: cid,
  };
  const adapted = orderApiService.adaptBackendOrder({
    ...placedOrder,
    id: oid,
    consignments: [{ id: cid, status: 'DELIVERY_PENDING_CONFIRMATION' }],
    journey: [
      {
        orderId: oid,
        consignmentId: cid,
        sellerDispatch: dispatch,
        trip: null,
      },
      {
        orderId: oid,
        consignmentId: cid,
        sellerDispatch: dispatch,
        trip: null,
      },
    ],
  });
  expect(adapted.consignments[0]?.sellerDispatch).toEqual(dispatch);
  expect(adapted.consignments[0]?.tripResolution).toEqual({
    state: 'SELLER_MANAGED',
  });
  expect(adapted.consignments[0]?.tripId).toBeUndefined();
});

it('never subtracts a whole-order advance from seller goods and strips leaked legacy receipts', () => {
  const raw = {
    ...placedOrder,
    financialScope: 'SELLER_GOODS',
    goods_subtotal_minor: '20000',
    total_minor: '20000',
    advance_due_minor: null,
    paymentRecords: [
      {
        id: 'large-advance',
        purpose: 'ADVANCE',
        status: 'SUCCEEDED_DEMO',
        amount_minor: '80000',
        method: 'NEFT_SIMULATED',
        transaction_reference: 'WHOLE-ORDER',
      },
    ],
    advancePaymentRecord: {
      id: 'large-advance',
      status: 'SUCCEEDED_DEMO',
      amount_minor: '80000',
      method: 'NEFT_SIMULATED',
      transaction_reference: 'WHOLE-ORDER',
    },
  };
  const seller = orderApiService.adaptBackendOrder(raw);
  expect(seller.aggregateGoodsAmount).toBe(200);
  expect(seller.remainingBalanceAmount).toBeNull();
  expect(seller.advanceAmountRequired).toBeNull();
  expect(seller.paymentRecords).toEqual([]);
  expect(seller.advancePaymentRecord).toBeUndefined();
  const legacy = orderApiService.adaptBackendOrder({
    ...raw,
    financialScope: undefined,
  });
  expect(legacy.financialScope).toBe('UNKNOWN');
  expect(legacy.remainingBalanceAmount).toBeNull();
  expect(legacy.paymentRecords).toEqual([]);
});
it('preserves zero advances and uses a zero remaining balance only from explicit matching server readback', () => {
  const data = {
    ...placedOrder,
    paymentSummary: {
      basis: 'SIMULATION_ONLY',
      state: 'AVAILABLE',
      totalMinor: '110000',
      advanceDueMinor: '0',
      scheduledBalanceMinor: '110000',
      recordedAdvanceMinor: '0',
      recordedBalanceMinor: '110000',
      remainingMinor: '0',
      balanceDueMinor: null,
    },
  };
  const paid = orderApiService.adaptBackendOrder(data);
  expect(paid.advanceAmountRequired).toBe(0);
  expect(paid.remainingBalanceAmount).toBe(0);
  expect(
    orderApiService.adaptBackendOrder({ ...data, total_minor: '120000' })
      .remainingBalanceAmount,
  ).toBeNull();
  expect(
    orderApiService.adaptBackendOrder({ ...data, paymentSummary: undefined })
      .remainingBalanceAmount,
  ).toBeNull();
  expect(
    orderApiService.adaptBackendOrder({
      ...data,
      paymentSummary: {
        ...data.paymentSummary,
        state: 'INCONSISTENT',
        remainingMinor: null,
      },
    }).remainingBalanceAmount,
  ).toBeNull();
  expect(
    orderApiService.adaptBackendOrder(data, 'another-selected-business')
      .paymentSummary,
  ).toBeNull();
});

it('pins selected business to the detail request and its projection even if selection changes during the response', async () => {
  const buyer = placedOrder.buyer_business_id,
    seller = '550e8400-e29b-41d4-a716-446655440099';
  bindValidatedVendorScope('buyer-user', buyer);
  let release!: () => void, started!: () => void;
  const begun = new Promise<void>((resolve) => {
    started = resolve;
  });
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  server.use(
    http.get('*/api/v1/orders/:id', async ({ request }) => {
      expect(new URL(request.url).searchParams.get('businessId')).toBe(buyer);
      started();
      await gate;
      return HttpResponse.json({ data: placedOrder });
    }),
  );
  const pending = orderApiService.getOrderById(orderId);
  await begun;
  bindValidatedVendorScope('buyer-user', seller);
  release();
  expect((await pending).financialScope).toBe('BUYER_ORDER');
  retireVendorRequests();
});

it.each(['WITHHELD', 'UNKNOWN', 'ESTIMATED', 'ACCEPTED'] as const)(
  'preserves %s freight instead of treating a hidden or proposed zero as accepted',
  (state) => {
    const scope = state === 'WITHHELD' ? 'SELLER_GOODS' : 'BUYER_ORDER';
    const raw = {
      ...placedOrder,
      financialScope: scope,
      charges_minor: '0',
      goods_subtotal_minor: '100000',
      total_minor: '100000',
      freight_total_minor: '0',
      freightView: {
        state,
        amountMinor: ['ESTIMATED', 'ACCEPTED'].includes(state) ? '0' : null,
      },
      landedTotalMinor: state === 'ACCEPTED' ? '100000' : null,
      consignments: [
        {
          id: 'cargo',
          seller_business_id: 'seller',
          status: 'READY',
          goods_subtotal_minor: '100000',
          freight_total_minor: '0',
          total_minor:
            state === 'ACCEPTED' || state === 'WITHHELD' ? '100000' : null,
          freightView: {
            state,
            amountMinor: ['ESTIMATED', 'ACCEPTED'].includes(state) ? '0' : null,
            estimateId: ['ESTIMATED', 'ACCEPTED'].includes(state)
              ? 'quote'
              : null,
          },
        },
      ],
    };
    const result = orderApiService.adaptBackendOrder(raw);
    expect(result.freightView?.state).toBe(state);
    expect(result.aggregateFreightAmount).toBe(state === 'ACCEPTED' ? 0 : null);
    expect(result.consignments[0].allocatedFreight).toBe(
      state === 'ACCEPTED' ? 0 : null,
    );
    expect(result.landedTotalMinor).toBe(
      state === 'ACCEPTED' ? '100000' : null,
    );
  },
);
it('does not infer freight acceptance or zero from legacy raw numeric fields, a mismatched total or cancelled cargo', () => {
  const legacy = orderApiService.adaptBackendOrder({
    ...placedOrder,
    freight_total_minor: '0',
    consignments: [{ id: 'a', status: 'READY', freight_total_minor: '0' }],
  });
  expect(legacy.freightView).toEqual({ state: 'UNKNOWN', amountMinor: null });
  expect(legacy.aggregateFreightAmount).toBeNull();
  expect(legacy.consignments[0].allocatedFreight).toBeNull();
  expect(legacy.consignments[0].consignmentTotal).toBeNull();
  const mismatched = orderApiService.adaptBackendOrder({
    ...placedOrder,
    freightView: { state: 'ACCEPTED', amountMinor: '10000' },
    landedTotalMinor: '110001',
  });
  expect(mismatched.landedTotalMinor).toBeNull();
});

it('does not expose active freight or a landed total from a cancelled cargo snapshot', () => {
  const result = orderApiService.adaptBackendOrder({
    ...placedOrder,
    charges_minor: '0',
    freightView: { state: 'ACCEPTED', amountMinor: '0' },
    landedTotalMinor: placedOrder.total_minor,
    consignments: [
      {
        id: 'closed',
        status: 'CANCELLED',
        freightView: { state: 'ACCEPTED', amountMinor: '0' },
        freight_total_minor: '0',
        total_minor: '110000',
      },
    ],
  });
  expect(result.consignments[0].freightView).toEqual({
    state: 'NOT_REQUIRED',
    amountMinor: null,
  });
  expect(result.consignments[0].allocatedFreight).toBeNull();
  expect(result.landedTotalMinor).toBeNull();
});

it('hydrates dashboard orders from the chosen role before applying the bounded detail limit', async () => {
  const business = '550e8400-e29b-41d4-a716-446655440001';
  const sellerOrder = '550e8400-e29b-41d4-a716-446655440098';
  retireVendorRequests();
  bindValidatedVendorScope('dashboard-user', business);
  server.use(
    http.get('*/api/v1/orders', () =>
      HttpResponse.json({
        data: {
          buyerOrders: Array.from({ length: 20 }, (_, i) => ({
            id: `550e8400-e29b-41d4-a716-${String(i + 10).padStart(12, '0')}`,
          })),
          sellerOrders: [{ id: sellerOrder }],
        },
      }),
    ),
  );
  const detail = vi.spyOn(orderApiService, 'getOrderById').mockResolvedValue({
    orderId: sellerOrder,
    buyerId: 'other',
    consignments: [{ supplierId: business }],
  } as Awaited<ReturnType<typeof orderApiService.getOrderById>>);
  const result = await orderApiService.getDashboardOrders(business, 'SELLER');
  expect(result.orders).toHaveLength(1);
  expect(result.unavailableCount).toBe(0);
  expect(detail).toHaveBeenCalledExactlyOnceWith(sellerOrder, business);
});
it('reports partial dashboard detail failures instead of silently projecting empty summaries', async () => {
  const business = '550e8400-e29b-41d4-a716-446655440001';
  retireVendorRequests();
  bindValidatedVendorScope('dashboard-user', business);
  const rows = Array.from({ length: 18 }, (_, i) => ({
    id: `550e8400-e29b-41d4-a716-${String(i + 10).padStart(12, '0')}`,
    placed_at: '2026-12-14T00:00:00Z',
  }));
  server.use(
    http.get('*/api/v1/orders', () =>
      HttpResponse.json({ data: { buyerOrders: rows, sellerOrders: [] } }),
    ),
  );
  const detail = vi
    .spyOn(orderApiService, 'getOrderById')
    .mockImplementation(async (id) => {
      if (id === rows[0].id) throw Error('detail unavailable');
      return {
        ...orderApiService.adaptBackendOrder({
          ...placedOrder,
          id,
          buyer_business_id: business,
        }),
        orderId: id,
        buyerId: business,
        consignments: [],
      } as Awaited<ReturnType<typeof orderApiService.getOrderById>>;
    });
  const result = await orderApiService.getDashboardOrders(business, 'BUYER');
  expect(detail).toHaveBeenCalledTimes(15);
  expect(result).toMatchObject({ unavailableCount: 1, hasMore: true });
  expect(result.orders).toHaveLength(14);
});

it('does not invent a current timestamp for an undated order', () => {
  const projected = orderApiService.adaptBackendOrder({
    ...placedOrder,
    placed_at: undefined,
    created_at: undefined,
    updated_at: undefined,
  });
  expect(projected.createdAt).toBe('');
  expect(projected.updatedAt).toBe('');
});

it('hydrates the requested role page in newest order and reports unavailable references without fabricated cargo', async () => {
  const business = '550e8400-e29b-41d4-a716-446655440001';
  retireVendorRequests();
  bindValidatedVendorScope('order-list-user', business);
  const rows = Array.from({ length: 18 }, (_, i) => ({
    id: `550e8400-e29b-41d4-a716-${String(i + 10).padStart(12, '0')}`,
    public_ref: `ORD-PAGE-${i}`,
    placed_at: `2026-12-${String(i + 1).padStart(2, '0')}T00:00:00Z`,
  }));
  server.use(
    http.get('*/api/v1/orders', () =>
      HttpResponse.json({ data: { buyerOrders: [], sellerOrders: rows } }),
    ),
  );
  const detail = vi
    .spyOn(orderApiService, 'getOrderById')
    .mockImplementation(async (id) => {
      if (id === rows[1].id) throw Error('unavailable');
      return {
        orderId: id,
        buyerId: 'other',
        consignments: [{ supplierId: business }],
      } as Awaited<ReturnType<typeof orderApiService.getOrderById>>;
    });
  const result = await orderApiService.getDashboardOrders(business, 'SELLER', {
    page: 2,
  });
  expect(detail.mock.calls.map((call) => call[0])).toEqual([
    rows[2].id,
    rows[1].id,
    rows[0].id,
  ]);
  expect(result).toMatchObject({
    page: 2,
    totalCount: 18,
    hasMore: false,
    unavailableCount: 1,
    unavailableOrders: [{ id: rows[1].id, reference: rows[1].public_ref }],
  });
  expect(result.orders).toHaveLength(2);
});

it('normalizes Buyer-only non-secret delivery timing and retains the real consignment reference', () => {
  const cid = '550e8400-e29b-41d4-a716-446655440003';
  const bid = '550e8400-e29b-41d4-a716-446655440002';
  const raw = {
    id: '550e8400-e29b-41d4-a716-446655440006',
    financialScope: 'BUYER_ORDER',
    buyer_business_id: bid,
    items: [],
    consignments: [
      {
        id: cid,
        public_ref: 'CON-QA-RECEIPT',
        status: 'DELIVERY_PENDING_CONFIRMATION',
        delivery_code_state: {
          consignmentId: cid,
          challengeId: '550e8400-e29b-41d4-a716-446655440005',
          tripId: '550e8400-e29b-41d4-a716-446655440004',
          issuedAt: '2026-12-14T00:00:00Z',
          expiresAt: '2026-12-14T00:05:00Z',
          reissueAt: '2026-12-14T00:01:00Z',
          serverNow: '2026-12-14T00:00:10Z',
          codeState: 'ACTIVE',
          code: 'PRIVATE-EXTRA',
          code_hash: 'PRIVATE-HASH',
        },
      },
    ],
  };
  const result = orderApiService.adaptBackendOrder(raw, bid).consignments[0];
  expect(result.consignmentReference).toBe('CON-QA-RECEIPT');
  expect(result.deliveryCodeState?.codeState).toBe('ACTIVE');
  expect(result.deliveryCodeState).not.toHaveProperty('code');
  expect(result.deliveryCodeState).not.toHaveProperty('code_hash');
  const other = orderApiService.adaptBackendOrder(
    raw,
    '550e8400-e29b-41d4-a716-446655440001',
  ).consignments[0];
  expect(other.deliveryCodeState).toBeUndefined();
});
