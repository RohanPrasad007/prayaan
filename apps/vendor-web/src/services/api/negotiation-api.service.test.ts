import { afterAll, afterEach, beforeAll, expect, it } from 'vitest';
import { http, HttpResponse } from 'msw';
import { setupServer } from 'msw/node';
import { negotiationApiService } from './negotiation-api.service';

const businessId = '550e8400-e29b-41d4-a716-446655440001';
const lotId = '550e8400-e29b-41d4-a716-446655440002';
const offerId = '550e8400-e29b-41d4-a716-446655440003';
const unavailable = () =>
  HttpResponse.json(
    {
      error: {
        code: 'DATABASE_UNAVAILABLE',
        message: 'Trade conversations unavailable',
      },
    },
    { status: 503 },
  );
const server = setupServer(
  http.get('*/api/v1/offers/mine', unavailable),
  http.get('*/api/v1/offers/:id', unavailable),
  http.post('*/api/v1/offers', unavailable),
  http.post('*/api/v1/offers/:id/respond', unavailable),
);
beforeAll(() => server.listen());
afterEach(() => {
  server.resetHandlers();
  localStorage.removeItem('vt_trade_threads');
});
afterAll(() => server.close());

it('does not show cached local conversations as current when the connected read fails', async () => {
  localStorage.setItem('vt_trade_threads', JSON.stringify([{ id: offerId }]));
  await expect(
    negotiationApiService.getNegotiations(businessId),
  ).rejects.toMatchObject({ status: 503 });
  await expect(
    negotiationApiService.getNegotiationById(offerId),
  ).rejects.toMatchObject({ status: 503 });
});

it('uses canonical participant names and every authorized product in list and detail', async () => {
  const items = [
    {
      lot_id: lotId,
      lot_title: 'Basmati rice',
      unit_code: 'KG',
      unit_price_minor: '9500',
    },
    {
      lot_id: 'second-lot',
      lot_title: 'Mustard oil',
      unit_code: 'LITRE',
      unit_price_minor: '18000',
    },
  ];
  const offer = {
    id: offerId,
    lot_id: lotId,
    buyer_business_id: businessId,
    seller_business_id: 'seller-business',
    buyer_business_name: 'Mumbai Foods',
    seller_business_name: 'Pune Mills',
    status: 'OPEN',
    items,
    total_minor: '27500',
    created_at: '2026-12-01T00:00:00Z',
    updated_at: '2026-12-02T00:00:00Z',
  };
  server.use(
    http.get('*/api/v1/offers/mine', () =>
      HttpResponse.json({ data: [offer] }),
    ),
    http.get('*/api/v1/offers/:id', () =>
      HttpResponse.json({
        data: {
          ...offer,
          versions: [],
          responses: [],
          messages: [
            {
              id: 'message-1',
              sender_business_id: 'seller-business',
              sender_business_name: 'Old Seller Name',
              message: 'Loading tomorrow',
              created_at: '2026-12-02T00:00:00Z',
            },
          ],
        },
      }),
    ),
  );
  const listed = (await negotiationApiService.getNegotiations(businessId))[0];
  expect(listed).toMatchObject({
    buyerName: 'Mumbai Foods',
    sellerName: 'Pune Mills',
    productTitle: 'Basmati rice',
    products: [
      { title: 'Basmati rice', unit: 'KG' },
      { title: 'Mustard oil', unit: 'LITRE' },
    ],
  });
  expect(listed.originalListingAskingPrice).toBe(0);
  const detail = await negotiationApiService.getNegotiationById(offerId);
  expect(detail.products).toEqual(listed.products);
  expect(detail.messages?.[0]).toMatchObject({
    senderName: 'Pune Mills',
    text: 'Loading tomorrow',
  });
});

it('labels hidden names and lot metadata as unavailable rather than inventing identities', async () => {
  server.use(
    http.get('*/api/v1/offers/mine', () =>
      HttpResponse.json({
        data: [
          {
            id: offerId,
            lot_id: lotId,
            buyer_business_id: businessId,
            seller_business_id: 'seller-business',
            buyer_business_name: null,
            seller_business_name: null,
            lot_title: null,
            unit_code: null,
            items: [{ lot_id: lotId, lot_title: null, unit_code: null }],
            total_minor: '10000',
          },
        ],
      }),
    ),
  );
  const listed = (await negotiationApiService.getNegotiations(businessId))[0];
  expect(listed).toMatchObject({
    buyerName: 'Business name unavailable',
    sellerName: 'Business name unavailable',
    productTitle: 'Product details unavailable',
    unit: 'Unit unavailable',
  });
});

it('does not create a local offer after the connected create fails', async () => {
  await expect(
    negotiationApiService.createThread({
      listingId: lotId,
      productTitle: 'Wheat',
      sellerId: lotId,
      sellerName: 'Seller',
      originalListingAskingPrice: 100,
      unit: 'MT',
      buyerId: businessId,
      proposedPricePerUnit: 90,
      proposedQuantity: 2,
    }),
  ).rejects.toMatchObject({ status: 503 });
  expect(localStorage.getItem('vt_trade_threads')).toBeNull();
});

it('rejects an offer from the same selected business before sending it', async () => {
  await expect(
    negotiationApiService.createThread({
      listingId: lotId,
      productTitle: 'Wheat',
      sellerId: businessId,
      sellerName: 'Own seller',
      originalListingAskingPrice: 100,
      unit: 'MT',
      buyerId: businessId,
      proposedPricePerUnit: 90,
      proposedQuantity: 2,
    }),
  ).rejects.toThrow('cannot make an offer on its own lot');
});

it('returns the server offer and sends the buyer note when creation succeeds', async () => {
  let postedMessage: unknown;
  server.use(
    http.post('*/api/v1/offers', async ({ request }) => {
      postedMessage = ((await request.json()) as { message?: string }).message;
      return HttpResponse.json(
        {
          data: {
            id: offerId,
            status: 'OPEN',
            lot_id: lotId,
            buyer_business_id: businessId,
            seller_business_id: lotId,
            created_at: '2026-12-01T00:00:00Z',
          },
        },
        { status: 201 },
      );
    }),
    http.get('*/api/v1/offers/:id', unavailable),
  );
  const thread = await negotiationApiService.createThread({
    listingId: lotId,
    productTitle: 'Wheat',
    sellerId: lotId,
    sellerName: 'Seller',
    originalListingAskingPrice: 100,
    unit: 'MT',
    buyerId: businessId,
    proposedPricePerUnit: 90,
    proposedQuantity: 2,
    notes: 'Deliver Tuesday',
  });
  expect(postedMessage).toBe('Deliver Tuesday');
  expect(thread.id).toBe(offerId);
  expect(thread.status).toBe('open');
  expect(localStorage.getItem('vt_trade_threads')).toBeNull();
});

it('publishes a seller draft and reads back the server status', async () => {
  let published = false;
  server.use(
    http.post('*/api/v1/offers/:id/publish', () => {
      published = true;
      return HttpResponse.json({ data: { id: offerId, status: 'OPEN' } });
    }),
    http.get('*/api/v1/offers/:id', () =>
      HttpResponse.json({
        data: {
          id: offerId,
          lot_id: lotId,
          buyer_business_id: businessId,
          seller_business_id: lotId,
          status: published ? 'OPEN' : 'DRAFT',
          items: [
            {
              lot_id: lotId,
              lot_title: 'Wheat',
              unit_code: 'MT',
              unit_price_minor: '9000',
            },
          ],
          versions: [],
          responses: [],
          messages: [],
          created_at: '2026-12-01T00:00:00Z',
        },
      }),
    ),
  );
  expect((await negotiationApiService.getNegotiationById(offerId)).status).toBe(
    'draft',
  );
  expect((await negotiationApiService.publishOffer(offerId)).status).toBe(
    'open',
  );
});

it('uses the selected participant business for a counter response', async () => {
  let postedBusinessId: string | undefined;
  server.use(
    http.get('*/api/v1/offers/:id', () =>
      HttpResponse.json({
        data: {
          id: offerId,
          lot_id: lotId,
          buyer_business_id: businessId,
          seller_business_id: lotId,
          status: 'OPEN',
          items: [
            {
              lot_id: lotId,
              lot_title: 'Wheat',
              unit_code: 'MT',
              unit_price_minor: '9000',
            },
          ],
          versions: [],
          responses: [],
          messages: [],
          created_at: '2026-12-01T00:00:00Z',
        },
      }),
    ),
    http.post('*/api/v1/offers/:id/respond', async ({ request }) => {
      postedBusinessId = ((await request.json()) as { businessId: string })
        .businessId;
      return HttpResponse.json({ data: { id: offerId } });
    }),
  );
  const offer = {
    senderId: businessId,
    senderName: 'Buyer',
    senderRole: 'buyer' as const,
    proposedPricePerUnit: 90,
    proposedQuantity: 2,
    unit: 'MT',
    paymentTerms: 'Direct',
    validUntil: '2026-12-20T00:00:00Z',
  };
  await negotiationApiService.submitOffer(offerId, offer, businessId);
  expect(postedBusinessId).toBe(businessId);
  await expect(
    negotiationApiService.submitOffer(offerId, offer, lotId),
  ).rejects.toThrow('selected business cannot respond');
});

it('returns only a server-confirmed trade message without writing a browser thread', async () => {
  let posted: unknown;
  server.use(
    http.get('*/api/v1/offers/:id', () =>
      HttpResponse.json({
        data: {
          id: offerId,
          lot_id: lotId,
          buyer_business_id: businessId,
          seller_business_id: lotId,
          status: 'OPEN',
          versions: [],
          messages: [],
          created_at: '2026-12-01T00:00:00Z',
          updated_at: '2026-12-01T00:00:00Z',
        },
      }),
    ),
    http.post('*/api/v1/offers/:id/messages', async ({ request }) => {
      posted = await request.json();
      return HttpResponse.json(
        {
          data: {
            id: '550e8400-e29b-41d4-a716-446655440004',
            offer_id: offerId,
            sender_business_id: businessId,
            message: 'Can you confirm loading?',
            created_at: '2026-12-02T09:00:00Z',
          },
        },
        { status: 201 },
      );
    }),
  );
  const updated = await negotiationApiService.sendChatMessage(
    offerId,
    'Can you confirm loading?',
    'buyer',
    'Buyer',
    businessId,
  );
  expect(posted).toEqual({ message: 'Can you confirm loading?', businessId });
  expect(updated.messages?.at(-1)).toMatchObject({
    id: '550e8400-e29b-41d4-a716-446655440004',
    senderId: businessId,
    text: 'Can you confirm loading?',
  });
  expect(localStorage.getItem('vt_trade_threads')).toBeNull();
});

it('does not invent a connected message when the API rejects the send', async () => {
  server.use(
    http.get('*/api/v1/offers/:id', () =>
      HttpResponse.json({
        data: {
          id: offerId,
          lot_id: lotId,
          buyer_business_id: businessId,
          seller_business_id: lotId,
          status: 'OPEN',
          versions: [],
          messages: [],
          created_at: '2026-12-01T00:00:00Z',
          updated_at: '2026-12-01T00:00:00Z',
        },
      }),
    ),
    http.post('*/api/v1/offers/:id/messages', unavailable),
  );
  await expect(
    negotiationApiService.sendChatMessage(
      offerId,
      'Hello',
      'buyer',
      'Buyer',
      businessId,
    ),
  ).rejects.toMatchObject({ status: 503 });
  expect(localStorage.getItem('vt_trade_threads')).toBeNull();
  await expect(
    negotiationApiService.sendChatMessage('local-offer', 'Hello'),
  ).rejects.toThrow('not available on the connected server');
});

it('does not report an accepted offer when the server rejected the action', async () => {
  await expect(
    negotiationApiService.acceptOffer(offerId),
  ).rejects.toMatchObject({ status: 503 });
});

it('does not promote an unpaid connected offer using browser escrow flags', async () => {
  localStorage.setItem(`vt_order_escrow_paid_${offerId}`, 'true');
  localStorage.setItem(`vt_thread_order_${offerId}`, offerId);
  server.use(
    http.get('*/api/v1/offers/mine', () =>
      HttpResponse.json({
        data: [
          {
            id: offerId,
            lot_id: lotId,
            buyer_business_id: businessId,
            seller_business_id: lotId,
            status: 'ACCEPTED',
            orderId: offerId,
            paymentStatus: 'UNPAID',
            created_at: '2026-12-01T00:00:00Z',
            updated_at: '2026-12-01T00:00:00Z',
          },
        ],
      }),
    ),
    http.get('*/api/v1/offers/:id', () =>
      HttpResponse.json({
        data: {
          id: offerId,
          lot_id: lotId,
          buyer_business_id: businessId,
          seller_business_id: lotId,
          status: 'ACCEPTED',
          orderId: offerId,
          paymentStatus: 'UNPAID',
          versions: [],
          messages: [],
          created_at: '2026-12-01T00:00:00Z',
          updated_at: '2026-12-01T00:00:00Z',
        },
      }),
    ),
  );
  expect(
    (await negotiationApiService.getNegotiations(businessId))[0].isAdvancePaid,
  ).toBe(false);
  expect(
    (await negotiationApiService.getNegotiationById(offerId)).isAdvancePaid,
  ).toBe(false);
  localStorage.removeItem(`vt_order_escrow_paid_${offerId}`);
  localStorage.removeItem(`vt_thread_order_${offerId}`);
});

it('refreshes connected payment state without writing browser escrow flags', async () => {
  server.use(
    http.get('*/api/v1/offers/:id', () =>
      HttpResponse.json({
        data: {
          id: offerId,
          lot_id: lotId,
          buyer_business_id: businessId,
          seller_business_id: lotId,
          status: 'ACCEPTED',
          orderId: offerId,
          paymentStatus: 'ADVANCE_PAID_DEMO',
          advancePaymentRecord: {
            id: 'receipt',
            status: 'SUCCEEDED_DEMO',
            amount_minor: '3600',
            demo: true,
            transaction_reference: 'SIMULATED-RECEIPT',
          },
          orderAdvanceDueMinor: '3600',
          versions: [],
          messages: [],
          created_at: '2026-12-01T00:00:00Z',
          updated_at: '2026-12-01T00:00:00Z',
        },
      }),
    ),
  );
  expect(
    (await negotiationApiService.markAdvancePaid(offerId)).isAdvancePaid,
  ).toBe(true);
  expect(localStorage.getItem(`vt_escrow_paid_${offerId}`)).toBeNull();
  expect(localStorage.getItem(`vt_thread_order_${offerId}`)).toBeNull();
});

it('creates and publishes an RFQ using the selected buyer identity', async () => {
  const calls: string[] = [];
  let posted: unknown;
  server.use(
    http.post('*/api/v1/rfqs', async ({ request }) => {
      calls.push('create');
      posted = await request.json();
      return HttpResponse.json({ data: { id: offerId } }, { status: 201 });
    }),
    http.post('*/api/v1/rfqs/:id/publish', ({ params }) => {
      calls.push(`publish:${params.id}`);
      return HttpResponse.json({
        data: { id: offerId, created_at: '2026-12-04T00:00:00Z' },
      });
    }),
  );
  const result = await negotiationApiService.createRFQ({
    buyerId: businessId,
    buyerBusinessName: 'Selected Buyer',
    commodity: 'Wheat',
    targetQuantity: 25,
    unit: 'Tonne',
    deliveryDestination: 'Pune',
    deliveryGate: { locationId: lotId, version: 3 },
    targetFulfillmentDate: new Date(Date.now() + 14 * 86_400_000)
      .toISOString()
      .slice(0, 10),
    submissionDeadline: new Date(Date.now() + 7 * 86_400_000)
      .toISOString()
      .slice(0, 10),
  });
  expect(calls).toEqual(['create', `publish:${offerId}`]);
  expect(posted).toMatchObject({
    buyerBusinessId: businessId,
    destination: { locationId: lotId, version: 3 },
    items: [{ title: 'Wheat', quantity: 25, unitCode: 'TONNE' }],
  });
  expect(result).toMatchObject({
    id: offerId,
    buyerId: businessId,
    buyerBusinessName: 'Selected Buyer',
    status: 'open',
  });
});

it('does not report RFQ publication after a rejected publish request', async () => {
  server.use(
    http.post('*/api/v1/rfqs', () =>
      HttpResponse.json({ data: { id: offerId } }, { status: 201 }),
    ),
    http.post('*/api/v1/rfqs/:id/publish', () =>
      HttpResponse.json(
        {
          error: {
            code: 'RFQ_PUBLISH_FAILED',
            message: 'RFQ could not be published',
          },
        },
        { status: 409 },
      ),
    ),
  );
  await expect(
    negotiationApiService.createRFQ({
      buyerId: businessId,
      buyerBusinessName: 'Selected Buyer',
      commodity: 'Wheat',
      targetQuantity: 25,
      unit: 'Tonne',
      deliveryDestination: 'Pune',
      targetFulfillmentDate: new Date(Date.now() + 14 * 86_400_000)
        .toISOString()
        .slice(0, 10),
      submissionDeadline: new Date(Date.now() + 7 * 86_400_000)
        .toISOString()
        .slice(0, 10),
    }),
  ).rejects.toMatchObject({ status: 409, code: 'RFQ_PUBLISH_FAILED' });
});

it('reads the RFQ item and actor-visible bids from the actual API routes', async () => {
  server.use(
    http.get('*/api/v1/rfqs/:id', () =>
      HttpResponse.json({
        data: {
          id: offerId,
          buyer_business_id: businessId,
          status: 'OPEN',
          response_due_at: '2026-12-20T00:00:00Z',
          created_at: '2026-12-01T00:00:00Z',
          items: [
            {
              id: lotId,
              title: 'Wheat',
              quantity: '10',
              unit_code: 'KG',
              lot_id: null,
              specifications: { deliveryDestination: 'Pune' },
            },
          ],
        },
      }),
    ),
    http.get('*/api/v1/rfqs/:id/bids', () =>
      HttpResponse.json({
        data: [
          {
            id: 'bid-1',
            seller_business_id: lotId,
            status: 'SUBMITTED',
            valid_until: '2026-12-10T00:00:00Z',
            created_at: '2026-12-03T00:00:00Z',
            items: [
              { rfq_item_id: lotId, quantity: '10', unit_price_minor: '12500' },
            ],
          },
        ],
      }),
    ),
  );
  const rfq = await negotiationApiService.getRFQById(offerId);
  expect(rfq).toMatchObject({
    commodity: 'Wheat',
    targetQuantity: 10,
    deliveryDestination: 'Pune',
    canConvertToOrder: false,
  });
  expect(rfq.bids[0]).toMatchObject({
    offeredPricePerUnit: 125,
    offeredQuantity: 10,
    isDirectlyComparable: true,
  });
  expect(rfq.referenceLotId).toBeUndefined();
  server.use(
    http.get('*/api/v1/rfqs/:id', () =>
      HttpResponse.json({
        data: {
          id: offerId,
          buyer_business_id: businessId,
          status: 'OPEN',
          response_due_at: '2026-12-20T00:00:00Z',
          created_at: '2026-12-01T00:00:00Z',
          items: [
            {
              id: lotId,
              title: 'Wheat',
              quantity: '10',
              unit_code: 'KG',
              lot_id: lotId,
              specifications: { deliveryDestination: 'Pune' },
            },
          ],
        },
      }),
    ),
  );
  expect(await negotiationApiService.getRFQById(offerId)).toMatchObject({
    referenceLotId: lotId,
    canConvertToOrder: true,
  });
});

it('quotes every required RFQ item in minor units and surfaces a rejected bid', async () => {
  let posted: any;
  server.use(
    http.get('*/api/v1/rfqs/:id', () =>
      HttpResponse.json({
        data: {
          items: [{ id: lotId, quantity: '10', unit_code: 'KG' }],
        },
      }),
    ),
    http.post('*/api/v1/rfqs/:id/bids', async ({ request }) => {
      posted = await request.json();
      return HttpResponse.json(
        { error: { code: 'RFQ_CLOSED', message: 'RFQ closed' } },
        { status: 409 },
      );
    }),
  );
  await expect(
    negotiationApiService.submitQuote(offerId, {
      sellerId: businessId,
      offeredQuantity: 5,
      offeredPricePerUnit: 125.5,
      validityDays: 7,
      sellerBusinessName: 'Seller',
      unit: 'KG',
      originLocation: 'Pune',
      pickupGate: { locationId: lotId, version: 4 },
      isDirectlyComparable: false,
    }),
  ).rejects.toMatchObject({ status: 409, code: 'RFQ_CLOSED' });
  expect(posted.items).toEqual([
    { rfqItemId: lotId, quantity: 5, unitPriceMinor: 12550 },
  ]);
  expect(posted.sellerBusinessId).toBe(businessId);
  expect(posted.origin).toEqual({ locationId: lotId, version: 4 });
});

it('loads every multi-item RFQ line into list and detail without a disabled summary', async () => {
  server.use(
    http.get('*/api/v1/rfqs/:id', () =>
      HttpResponse.json({
        data: {
          id: offerId,
          buyer_business_id: businessId,
          status: 'OPEN',
          response_due_at: '2099-01-01T00:00:00Z',
          created_at: '2026-12-01T00:00:00Z',
          items: [
            { id: lotId, title: 'Rice', quantity: '2.5000', unit_code: 'KG' },
            {
              id: 'second-item',
              title: 'Oil',
              quantity: '3',
              unit_code: 'LITRE',
            },
          ],
        },
      }),
    ),
    http.get('*/api/v1/rfqs/:id/bids', () => HttpResponse.json({ data: [] })),
  );
  for (const summary of [true, false]) {
    const rfq = await negotiationApiService.getRFQById(offerId, summary);
    expect(rfq.commodity).toBe('2 requested items');
    expect(rfq.items).toMatchObject([
      { id: lotId, title: 'Rice', quantity: 2.5, unit: 'KG' },
      { id: 'second-item', title: 'Oil', quantity: 3, unit: 'LITRE' },
    ]);
    expect(rfq.canConvertToOrder).toBe(false);
  }
});

it('does not create an RFQ order without an explicit delivery city', async () => {
  let converted = false;
  server.use(
    http.get('*/api/v1/rfqs/:id', () =>
      HttpResponse.json({
        data: {
          id: offerId,
          buyer_business_id: businessId,
          status: 'AWARDED',
          awarded_bid_id: 'bid-1',
          response_due_at: '2026-12-20T00:00:00Z',
          created_at: '2026-12-01T00:00:00Z',
          items: [
            {
              id: lotId,
              title: 'Wheat',
              quantity: '10',
              unit_code: 'KG',
              lot_id: lotId,
              specifications: {},
            },
          ],
        },
      }),
    ),
    http.get('*/api/v1/rfqs/:id/bids', () => HttpResponse.json({ data: [] })),
    http.post('*/api/v1/rfqs/:id/convert-to-order', () => {
      converted = true;
      return HttpResponse.json({ data: { id: 'order-1' } }, { status: 201 });
    }),
  );
  await expect(
    negotiationApiService.convertQuoteToCart(offerId, 'bid-1'),
  ).rejects.toThrow('Enter the delivery city');
  expect(converted).toBe(false);
});

it('submits every current item exactly once and preserves the retry key and validity after an unknown outcome', async () => {
  const attempts: { key: string | null; body: any }[] = [];
  server.use(
    http.get('*/api/v1/rfqs/:id', () =>
      HttpResponse.json({
        data: {
          status: 'OPEN',
          buyer_business_id: lotId,
          items: [
            { id: 'rice', quantity: '2.5' },
            { id: 'oil', quantity: '3' },
          ],
        },
      }),
    ),
    http.post('*/api/v1/rfqs/:id/bids', async ({ request }) => {
      attempts.push({
        key: request.headers.get('idempotency-key'),
        body: await request.json(),
      });
      return attempts.length === 1
        ? HttpResponse.error()
        : HttpResponse.json({ data: { id: 'confirmed-bid' } }, { status: 201 });
    }),
  );
  const params = {
    sellerId: businessId,
    sellerBusinessName: 'Seller',
    offeredPricePerUnit: 1.01,
    offeredQuantity: 2.5,
    unit: 'KG',
    originLocation: '',
    validityDays: 7,
    isDirectlyComparable: true,
    items: [
      { rfqItemId: 'oil', offeredQuantity: 3, offeredPricePerUnit: 0.1 },
      { rfqItemId: 'rice', offeredQuantity: 2.5, offeredPricePerUnit: 1.01 },
    ],
  };
  await expect(
    negotiationApiService.submitQuote(offerId, params),
  ).rejects.toThrow();
  await negotiationApiService.submitQuote(offerId, params);
  expect(attempts).toHaveLength(2);
  expect(attempts[0].key).toBeTruthy();
  expect(attempts[0]).toEqual(attempts[1]);
  expect(attempts[1].body.items).toEqual([
    { rfqItemId: 'rice', quantity: 2.5, unitPriceMinor: 101 },
    { rfqItemId: 'oil', quantity: 3, unitPriceMinor: 10 },
  ]);
});

it.each(
  [
    [{ rfqItemId: 'rice', offeredQuantity: 2.5, offeredPricePerUnit: 1 }],
    [
      { rfqItemId: 'rice', offeredQuantity: 2.5, offeredPricePerUnit: 1 },
      { rfqItemId: 'rice', offeredQuantity: 3, offeredPricePerUnit: 1 },
    ],
    [
      { rfqItemId: 'rice', offeredQuantity: 9, offeredPricePerUnit: 1 },
      { rfqItemId: 'oil', offeredQuantity: 3, offeredPricePerUnit: 1 },
    ],
    [
      { rfqItemId: 'rice', offeredQuantity: 2.5, offeredPricePerUnit: 1 },
      { rfqItemId: 'foreign', offeredQuantity: 3, offeredPricePerUnit: 1 },
    ],
  ].map((items) => ({ items })),
)(
  'never posts an incomplete, repeated, over-quantity or foreign item set %#',
  async ({ items }) => {
    let posted = false;
    server.use(
      http.get('*/api/v1/rfqs/:id', () =>
        HttpResponse.json({
          data: {
            items: [
              { id: 'rice', quantity: '2.5' },
              { id: 'oil', quantity: '3' },
            ],
          },
        }),
      ),
      http.post('*/api/v1/rfqs/:id/bids', () => {
        posted = true;
        return HttpResponse.json({ data: { id: 'unexpected' } });
      }),
    );
    await expect(
      negotiationApiService.submitQuote(offerId, {
        sellerId: businessId,
        sellerBusinessName: 'Seller',
        offeredPricePerUnit: 1,
        offeredQuantity: 1,
        unit: 'KG',
        originLocation: '',
        validityDays: 7,
        isDirectlyComparable: false,
        items,
      }),
    ).rejects.toThrow();
    expect(posted).toBe(false);
  },
);
