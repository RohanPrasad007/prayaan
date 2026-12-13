import express from 'express';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ query: vi.fn(), snapshot: vi.fn() }));
vi.mock('../db.js', async (original) => ({
  ...(await original<typeof import('../db.js')>()),
  transaction: (work: (client: unknown) => unknown) =>
    work({ query: mocks.query }),
}));
vi.mock('../http.js', async (original) => ({
  ...(await original<typeof import('../http.js')>()),
  requireBusiness: vi.fn(async () => undefined),
}));
vi.mock('../idempotency.js', () => ({
  idempotent: () => (_req: unknown, _res: unknown, next: () => void) => next(),
}));
vi.mock('../operational-location-snapshot.js', async (original) => ({
  ...(await original<typeof import('../operational-location-snapshot.js')>()),
  bookingLocationSnapshot: mocks.snapshot,
}));
import router from './rfqs.js';
import { ApiError, errorHandler, type AuthedRequest } from '../http.js';
const buyer = '11111111-1111-4111-8111-111111111111',
  seller = '22222222-2222-4222-8222-222222222222',
  rfq = '33333333-3333-4333-8333-333333333333',
  item = '44444444-4444-4444-8444-444444444444';
const gate = { locationId: '55555555-5555-4555-8555-555555555555', version: 3 };
const snapshot = {
  city: 'Pune',
  address: 'Controlled warehouse entrance',
  sourceLocationId: gate.locationId,
  sourceLocationVersion: 3,
  confirmationStatus: 'USER_CONFIRMED',
  latitude: 18.52,
  longitude: 73.85,
};
const app = express();
app.use(express.json());
app.use((request, _response, next) => {
  (request as AuthedRequest).actor = {
    userId: 'actor',
    sessionId: 'session',
    sessionCreatedAt: new Date(),
  };
  next();
});
app.use(router, errorHandler);
let server: ReturnType<typeof app.listen>;
beforeEach(() => {
  mocks.snapshot.mockReset().mockResolvedValue(snapshot);
  mocks.query.mockReset().mockImplementation(async (sql: string) => {
    if (sql.includes('insert into app.rfqs')) return { rows: [{ id: rfq }] };
    if (sql.includes('select * from app.rfqs'))
      return {
        rows: [
          {
            id: rfq,
            status: 'OPEN',
            buyer_business_id: buyer,
            response_due_at: new Date(Date.now() + 86400000).toISOString(),
          },
        ],
      };
    if (sql.includes('select id,quantity,lot_id'))
      return { rows: [{ id: item, quantity: '10', lot_id: null }] };
    if (sql.includes('insert into app.rfq_bids'))
      return { rows: [{ id: 'bid', origin_location: snapshot }] };
    return { rows: [] };
  });
  server = app.listen(0);
});
afterEach(async () => {
  await new Promise<void>((r) => server.close(() => r()));
});
function post(path: string, body: unknown) {
  const address = server.address();
  if (!address || typeof address === 'string') throw Error('No test port');
  return fetch(`http://127.0.0.1:${address.port}${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });
}
const rfqBody = () => ({
  buyerBusinessId: buyer,
  destination: gate,
  responseDueAt: new Date(Date.now() + 86400000).toISOString(),
  items: [
    {
      title: 'Wheat',
      quantity: 10,
      unitCode: 'KG',
      specifications: { deliveryDestination: 'Pune' },
    },
  ],
});
const bidBody = () => ({
  sellerBusinessId: seller,
  origin: gate,
  validUntil: new Date(Date.now() + 86400000).toISOString(),
  items: [{ rfqItemId: item, quantity: 10, unitPriceMinor: 100 }],
});
it('resolves the buyer gate server-side and stores the RFQ planning snapshot', async () => {
  const response = await post('/rfqs', rfqBody());
  expect(response.status).toBe(201);
  expect(mocks.snapshot).toHaveBeenCalledWith(
    expect.anything(),
    buyer,
    'DELIVERY_GATE',
    gate,
  );
  const write = mocks.query.mock.calls.find(([sql]) =>
    sql.includes('insert into app.rfq_items'),
  );
  expect(JSON.parse(write![1][6])).toMatchObject({ deliveryGate: snapshot });
});
it('persists the resolved seller pickup gate instead of dropping the UI selection', async () => {
  const response = await post(`/rfqs/${rfq}/bids`, bidBody());
  expect(response.status).toBe(201);
  expect(mocks.snapshot).toHaveBeenCalledWith(
    expect.anything(),
    seller,
    'PICKUP_GATE',
    gate,
  );
  const write = mocks.query.mock.calls.find(([sql]) =>
    sql.includes('insert into app.rfq_bids'),
  );
  expect(JSON.parse(write![1][5])).toEqual(snapshot);
});
it('rejects stale/unentitled gate resolution before saving a bid', async () => {
  mocks.snapshot.mockRejectedValue(
    new ApiError(409, 'STALE_LOCATION_VERSION', 'Reload saved gate'),
  );
  const response = await post(`/rfqs/${rfq}/bids`, bidBody());
  expect(response.status).toBe(409);
  expect(
    mocks.query.mock.calls.some(([sql]) =>
      sql.includes('insert into app.rfq_bids'),
    ),
  ).toBe(false);
});
it('rejects client-invented saved-gate provenance before resolver/database work', async () => {
  const response = await post(`/rfqs/${rfq}/bids`, {
    ...bidBody(),
    origin: { ...gate, confirmationStatus: 'USER_CONFIRMED' },
  });
  expect(response.status).toBe(400);
  expect(mocks.snapshot).not.toHaveBeenCalled();
});
