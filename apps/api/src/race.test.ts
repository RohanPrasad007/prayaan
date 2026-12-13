/**
 * Transaction/concurrency suite (master plan §v9.3).
 *
 * Boots the real Express app on an ephemeral port against the configured dev
 * database and races concurrent requests at the guarantees that matter:
 * idempotent order creation, single-effect cancellation, single active
 * assignment, and activation-code attempt exhaustion.
 *
 * Run explicitly with Vitest against a disposable test database. This suite
 * creates synthetic users and marketplace records and is not in `npm test`.
 */
import { randomInt, randomUUID } from 'node:crypto';
import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { Pool } from 'pg';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { config } from './config.js';
import { createApp } from './server.js';
import { actorContext, pool } from './db.js';
import { closeExpiredRfqs } from './worker.js';
import { simulatedVerificationEnabled } from './verification-mode.js';
import { testDatabaseSsl } from './test-database.js';

const pg = new Pool({
  connectionString: config.DATABASE_URL,
  ssl: testDatabaseSsl(config.DATABASE_URL),
  max: 2,
});
pg.on('error', (error) => {
  // The hosted pooler can close an idle fixture connection during a long suite.
  // A later query obtains a fresh connection from the pool.
  console.warn('Owner fixture pool lost an idle connection', error.message);
});

let server: Server;
let base = '';
const runId = `${Date.now().toString(36)}-${Math.floor(Math.random() * 1e6).toString(36)}`;

interface ApiResponse {
  status: number;
  body: Record<string, unknown>;
  raw: string;
  setCookies: string[];
}

async function api(
  method: string,
  path: string,
  options: { cookie?: string; key?: string; body?: unknown } = {},
): Promise<ApiResponse> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (options.cookie) headers.Cookie = options.cookie;
  if (options.key) headers['Idempotency-Key'] = options.key;
  const response = await fetch(`${base}${path}`, {
    method,
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
  const raw = await response.text();
  let parsed: unknown = null;
  try {
    parsed = raw ? JSON.parse(raw) : null;
  } catch {
    parsed = raw;
  }
  return {
    status: response.status,
    body: parsed as Record<string, unknown>,
    raw,
    setCookies: response.headers.getSetCookie(),
  };
}

function dataOf(response: ApiResponse, label: string): Record<string, unknown> {
  if (response.status >= 400) {
    throw new Error(
      `${label} failed HTTP ${response.status}: ${response.raw.slice(0, 300)}`,
    );
  }
  return response.body.data as Record<string, unknown>;
}

function errorOf(response: ApiResponse): string {
  const error = response.body.error as { code?: string } | undefined;
  return error?.code ?? '';
}

async function acceptCarrierQuotes(
  orderId: string,
  buyerCookie: string,
): Promise<string[]> {
  const detail = dataOf(
    await api('GET', `/api/v1/orders/${orderId}`, { cookie: buyerCookie }),
    'quote order detail',
  );
  const consignments = detail.consignments as Array<{ id: string }>;
  const invited = dataOf(
    await api('POST', `/api/v1/orders/${orderId}/freight-quote-invitations`, {
      cookie: buyerCookie,
      key: `invite-${randomUUID()}`,
      body: { fleetBusinessId: state.fleetBusinessId },
    }),
    'fleet quote invitation',
  ) as unknown as Array<{ id: string; consignment_id: string }>;
  const estimates: string[] = [];
  for (const consignment of consignments) {
    const invitation = invited.find(
      (row) => row.consignment_id === consignment.id,
    );
    if (!invitation)
      throw new Error(`Missing quote invitation for ${consignment.id}`);
    const quote = dataOf(
      await api(
        'POST',
        `/api/v1/freight-quote-invitations/${invitation.id}/quotes`,
        {
          cookie: state.fleetCookie,
          key: `carrier-quote-${randomUUID()}`,
          body: {
            amountMinor: '50000',
            terms: 'Carrier pickup and delivery included',
            expiresAt: new Date(Date.now() + 86400000).toISOString(),
          },
        },
      ),
      'carrier quote',
    );
    estimates.push(quote.id as string);
  }
  dataOf(
    await api('POST', `/api/v1/orders/${orderId}/accept-freight`, {
      cookie: buyerCookie,
      key: `accept-${randomUUID()}`,
      body: { estimateIds: estimates },
    }),
    'carrier quote acceptance',
  );
  return estimates;
}

async function signIn(): Promise<{ cookie: string; phone: string }> {
  const phone = `+919${String(randomInt(100000000, 999999999))}`.replace(
    '919919',
    '919903',
  );
  await pg.query(
    `insert into app.onboarding_phones (phone_e164,purpose,expires_at) values ($1,'BUSINESS',now()+interval '7 days')
     on conflict (phone_e164) do update set purpose='BUSINESS',expires_at=excluded.expires_at`,
    [phone],
  );
  return otpSession(phone);
}

async function otpSession(
  phone: string,
): Promise<{ cookie: string; phone: string }> {
  const sent = await api('POST', '/api/auth/phone-number/send-otp', {
    body: { phoneNumber: phone },
  });
  expect(sent.status, `send-otp ${sent.raw}`).toBe(200);
  const stored = await pg.query(
    `select left(value,6) as code from better_auth.verification where identifier=$1 order by "createdAt" desc limit 1`,
    [phone],
  );
  const verified = await api('POST', '/api/auth/phone-number/verify', {
    body: { phoneNumber: phone, code: stored.rows[0].code },
  });
  expect(verified.status, `verify ${verified.raw}`).toBe(200);
  const cookie = verified.setCookies
    .map((line) => line.split(';')[0])
    .join('; ');
  expect(cookie).toContain('better-auth.session_token');
  return { cookie, phone };
}

const state = {
  vendorCookie: '',
  vendorBusinessId: '',
  buyerBusinessId: '',
  lotId: '',
  fleetCookie: '',
  fleetBusinessId: '',
  vehicleId: '',
  driverId: '',
  driverCookie: '',
  rateCardId: '',
  tripId: '',
  driver2Id: '',
  driver2Phone: '',
  driver2Code: '',
};

async function seedDemoVehicleDocuments(vehicleId: string): Promise<void> {
  const owner = await pg.query(
    `select v.owner_business_id,m.auth_user_id from app.vehicles v
     join app.business_memberships m on m.business_id=v.owner_business_id
       and m.role='OWNER' and m.status='ACTIVE' where v.id=$1 limit 1`,
    [vehicleId],
  );
  const row = owner.rows[0];
  if (!row) throw new Error('Vehicle owner missing in test fixture');
  for (const kind of [
    'REGISTRATION_CERTIFICATE',
    'FITNESS_CERTIFICATE',
    'INSURANCE_POLICY',
    'POLLUTION_UNDER_CONTROL',
  ]) {
    await pg.query(
      `insert into app.vehicle_documents (vehicle_id,owner_business_id,document_type,file_name,
       storage_path,mime_type,file_size_bytes,status,uploaded_at,reviewed_at,
       reviewed_by_auth_user_id,valid_until)
       values ($1,$2,$3,$4,$5,'image/png',68,'DEMO_VERIFIED',now(),now(),$6,
         (now() at time zone 'Asia/Kolkata')::date+365)`,
      [
        vehicleId,
        row.owner_business_id,
        kind,
        `${kind}.png`,
        `tests/vehicles/${vehicleId}/${kind}-${randomUUID()}.png`,
        row.auth_user_id,
      ],
    );
  }
}

beforeAll(async () => {
  await pg.query('select 1');
  const app = createApp();
  server = app.listen(0);
  await once(server, 'listening');
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

  // Vendor with one published lot
  const vendor = await signIn();
  state.vendorCookie = vendor.cookie;
  const business = await api('POST', '/api/v1/businesses', {
    cookie: vendor.cookie,
    body: {
      name: `Race Vendor ${runId}`,
      kind: 'VENDOR',
      capabilities: ['BUYER', 'SELLER'],
    },
  });
  state.vendorBusinessId = dataOf(business, 'vendor business').id as string;
  const vendorUserId = dataOf(
    await api('GET', '/api/v1/me', { cookie: vendor.cookie }),
    'vendor profile',
  ).userId as string;
  const buyingBusiness = await pg.query(
    `insert into app.businesses (public_ref,name,kind,created_by)
     values ($1,$2,'VENDOR',$3) returning id`,
    [`BIZ-BUYER-${runId}`, `Race Buyer ${runId}`, vendorUserId],
  );
  state.buyerBusinessId = buyingBusiness.rows[0].id as string;
  await pg.query(
    "insert into app.business_capabilities (business_id,capability) values ($1,'BUYER')",
    [state.buyerBusinessId],
  );
  await pg.query(
    "insert into app.business_memberships (business_id,auth_user_id,role) values ($1,$2,'OWNER')",
    [state.buyerBusinessId, vendorUserId],
  );
  const lot = await pg.query(
    `insert into app.product_lots (public_ref,seller_business_id,title,unit_code,asking_price_minor,available_qty,minimum_order_qty,status,origin_location)
     values ($1,$2,$3,'KG',27000,5000,800,'PUBLISHED','{"city":"jaipur"}') returning id`,
    [`LOT-RACE-${runId}`, state.vendorBusinessId, 'Race lot'],
  );
  state.lotId = lot.rows[0].id;
  await pg.query(
    `insert into app.stock_ledger (lot_id,event_kind,delta_qty,balance_qty)
     values ($1,'OPENING_SNAPSHOT',5000,5000)`,
    [state.lotId],
  );

  // Fleet with vehicle and activated driver (needed for the assignment race)
  const fleet = await signIn();
  state.fleetCookie = fleet.cookie;
  const fleetBusiness = await api('POST', '/api/v1/businesses', {
    cookie: fleet.cookie,
    body: {
      name: `Race Fleet ${runId}`,
      kind: 'FLEET_OWNER',
      capabilities: ['FLEET_OPERATOR'],
    },
  });
  state.fleetBusinessId = dataOf(fleetBusiness, 'fleet business').id as string;
  dataOf(
    await api('POST', '/api/v1/subscriptions/demo', {
      cookie: fleet.cookie,
      key: `${runId}-fleet-subscription`,
      body: { businessId: state.fleetBusinessId, method: 'UPI_SIMULATED' },
    }),
    'fleet subscription',
  );
  const vehicle = await api('POST', '/api/v1/vehicles', {
    cookie: fleet.cookie,
    body: {
      ownerBusinessId: state.fleetBusinessId,
      registrationNumber: `RJ14SR${randomInt(1000, 9999)}`,
      bodyType: 'Open flatbed',
      maxCargoLengthM: 6.25,
      payloadKg: 9000,
      volumeM3: 40,
      packageCapacity: 100,
    },
  });
  state.vehicleId = dataOf(vehicle, 'vehicle').id as string;
  await seedDemoVehicleDocuments(state.vehicleId);
  await api('POST', `/api/v1/vehicles/${state.vehicleId}/demo-verification`, {
    cookie: fleet.cookie,
  });
  const driver = await api('POST', '/api/v1/drivers', {
    cookie: fleet.cookie,
    body: {
      ownerBusinessId: state.fleetBusinessId,
      fullName: 'Race Driver One',
      phoneNumber: `+919${String(randomInt(100000000, 999999999))}`.replace(
        '919919',
        '919904',
      ),
    },
  });
  state.driverId = dataOf(driver, 'driver').id as string;
  await api('POST', `/api/v1/drivers/${state.driverId}/demo-kyc`, {
    cookie: fleet.cookie,
  });
  const activation = await api(
    'POST',
    `/api/v1/drivers/${state.driverId}/activation-code`,
    { cookie: fleet.cookie },
  );
  const activationCode = dataOf(activation, 'activation code').code as string;
  const driverPhone = (driver.body.data as Record<string, unknown>)
    .phone_e164 as string;
  const challenge = await api('POST', '/api/v1/driver/activation-challenge', {
    body: { phoneNumber: driverPhone, code: activationCode },
  });
  expect(challenge.status, `activation-challenge ${challenge.raw}`).toBe(200);
  const driverSession = await otpSession(driverPhone);
  state.driverCookie = driverSession.cookie;
  const activated = await api('POST', '/api/v1/driver/activate', {
    cookie: driverSession.cookie,
    body: { code: activationCode },
  });
  dataOf(activated, 'driver activate');
  const standing = await api(
    'PATCH',
    `/api/v1/drivers/${state.driverId}/standing-vehicle`,
    {
      cookie: state.fleetCookie,
      body: { vehicleId: state.vehicleId },
    },
  );
  dataOf(standing, 'standing vehicle');
  const onDuty = await api('PUT', '/api/v1/driver/duty-status', {
    cookie: state.driverCookie,
    body: { dutyStatus: 'on_duty' },
  });
  dataOf(onDuty, 'driver on duty');

  const rateCard = await api('POST', '/api/v1/rate-cards/demo', {
    cookie: fleet.cookie,
    body: {
      ownerBusinessId: state.fleetBusinessId,
      rateMinorPerKm: 500,
      bodyMultiplierBp: 10000,
    },
  });
  state.rateCardId = dataOf(rateCard, 'rate card').id as string;

  // Fixture journey: order → freight → advance → ready → trip → route
  const orderBody = {
    buyerBusinessId: state.buyerBusinessId,
    items: [{ lotId: state.lotId, quantity: 800 }],
    destination: { city: 'Jodhpur', state: 'RJ' },
  };
  const order = await api('POST', '/api/v1/orders', {
    cookie: state.vendorCookie,
    key: `${runId}-fix-order`,
    body: orderBody,
  });
  const orderRow = dataOf(order, 'fixture order');
  const orderId = orderRow.id as string;
  const detail = await api('GET', `/api/v1/orders/${orderId}`, {
    cookie: state.vendorCookie,
  });
  const consignmentId = (
    dataOf(detail, 'order detail').consignments as Record<string, unknown>[]
  )[0]!.id as string;
  await acceptCarrierQuotes(orderId, state.vendorCookie);
  const pay = await api('POST', `/api/v1/orders/${orderId}/payments/demo`, {
    cookie: state.vendorCookie,
    key: `${runId}-fix-advance`,
    body: { purpose: 'ADVANCE', method: 'UPI_SIMULATED' },
  });
  dataOf(pay, 'advance payment');
  const ready = await api(
    'POST',
    `/api/v1/consignments/${consignmentId}/ready`,
    {
      cookie: state.vendorCookie,
      body: {
        origin: { city: 'Jaipur' },
        weightKg: 5000,
        volumeM3: 30,
        packageEquivalent: 40,
        packageCount: 40,
      },
    },
  );
  dataOf(ready, 'consignment ready');
  const transport = await api('POST', '/api/v1/transport-requests', {
    cookie: state.vendorCookie,
    body: { consignmentId, fleetBusinessId: state.fleetBusinessId },
  });
  const requestId = dataOf(transport, 'transport request').id as string;
  const trip = await api('POST', '/api/v1/trips', {
    cookie: state.fleetCookie,
    key: `${runId}-fix-trip`,
    body: {
      requestId,
      plannedStartAt: new Date(Date.now() + 7_200_000)
        .toISOString()
        .replace('Z', '+00:00'),
      plannedEndAt: new Date(Date.now() + 28_800_000)
        .toISOString()
        .replace('Z', '+00:00'),
    },
  });
  state.tripId = dataOf(trip, 'trip').id as string;
  const booked = await pg.query(
    'select origin,destination from app.consignments where id=$1',
    [consignmentId],
  );
  const route = await api('POST', `/api/v1/trips/${state.tripId}/route/demo`, {
    cookie: state.fleetCookie,
    body: {
      vehicleId: state.vehicleId,
      rateCardId: state.rateCardId,
      stops: [
        { kind: 'PICKUP', address: booked.rows[0].origin },
        { kind: 'DROP', address: booked.rows[0].destination },
      ],
      legs: [
        {
          distanceM: 300000,
          tollsMinor: 5000,
          consignmentIds: [consignmentId],
        },
      ],
    },
  });
  dataOf(route, 'route');

  // Second driver stays un-activated: subject of the attempt-exhaustion race
  const driver2Phone = `+919${String(randomInt(100000000, 999999999))}`.replace(
    '919919',
    '919905',
  );
  const driver2 = await api('POST', '/api/v1/drivers', {
    cookie: state.fleetCookie,
    body: {
      ownerBusinessId: state.fleetBusinessId,
      fullName: 'Race Driver Two',
      phoneNumber: driver2Phone,
    },
  });
  state.driver2Id = dataOf(driver2, 'driver2').id as string;
  await api('POST', `/api/v1/drivers/${state.driver2Id}/demo-kyc`, {
    cookie: state.fleetCookie,
  });
  const activation2 = await api(
    'POST',
    `/api/v1/drivers/${state.driver2Id}/activation-code`,
    {
      cookie: state.fleetCookie,
    },
  );
  state.driver2Phone = driver2Phone;
  state.driver2Code = dataOf(activation2, 'activation2').code as string;
}, 300_000);

it('a standing truck is owner-assigned and visible before a trip', async () => {
  const dashboard = await api('GET', '/api/v1/driver/dashboard', {
    cookie: state.driverCookie,
  });
  const view = dataOf(dashboard, 'driver dashboard');
  expect((view.driver as Record<string, unknown>).status).toBe('ACTIVE');
  expect((view.driver as Record<string, unknown>).dutyStatus).toBe('on_duty');
  expect((view.displayVehicle as Record<string, unknown>).id).toBe(
    state.vehicleId,
  );
  expect((view.displayVehicle as Record<string, unknown>).source).toBe(
    'STANDING_ASSIGNMENT',
  );
  const duplicate = await api(
    'PATCH',
    `/api/v1/drivers/${state.driver2Id}/standing-vehicle`,
    {
      cookie: state.fleetCookie,
      body: { vehicleId: state.vehicleId },
    },
  );
  expect(duplicate.status).toBe(409);
}, 30_000);

it('concurrent duplicate order submissions create exactly one order', async () => {
  const key = `${runId}-race-order`;
  const body = {
    buyerBusinessId: state.buyerBusinessId,
    items: [{ lotId: state.lotId, quantity: 800 }],
    destination: { city: 'Jodhpur', state: 'RJ' },
  };
  const [first, second] = await Promise.all([
    api('POST', '/api/v1/orders', { cookie: state.vendorCookie, key, body }),
    api('POST', '/api/v1/orders', { cookie: state.vendorCookie, key, body }),
  ]);
  const responses = [first, second];
  const ok = responses.filter((response) => response.status === 201);
  expect(ok.length).toBeGreaterThanOrEqual(1);
  const ids = new Set(
    ok.map((response) => (response.body.data as Record<string, unknown>).id),
  );
  expect(ids.size).toBe(1);
  for (const response of responses) {
    expect([201, 409]).toContain(response.status);
    if (response.status === 409)
      expect(errorOf(response)).toBe('REQUEST_IN_PROGRESS');
  }
  const retry = await api('POST', '/api/v1/orders', {
    cookie: state.vendorCookie,
    key,
    body,
  });
  expect(retry.status).toBe(201);
  expect((retry.body.data as Record<string, unknown>).id).toBe([...ids][0]);
  const count = await pg.query(
    'select count(*)::int as n from app.orders where buyer_business_id=$1',
    [state.buyerBusinessId],
  );
  expect(count.rows[0].n).toBe(2);
  const reservations = await pg.query(
    "select count(*)::int as n from app.stock_ledger where order_id=$1 and event_kind='ORDER_RESERVED'",
    [[...ids][0]],
  );
  expect(reservations.rows[0].n).toBe(1);
}, 30_000);

it('reusing a key with a different payload is rejected', async () => {
  const response = await api('POST', '/api/v1/orders', {
    cookie: state.vendorCookie,
    key: `${runId}-race-order`,
    body: {
      buyerBusinessId: state.buyerBusinessId,
      items: [{ lotId: state.lotId, quantity: 400 }],
      destination: { city: 'Jodhpur', state: 'RJ' },
    },
  });
  expect(response.status).toBe(409);
  expect(errorOf(response)).toBe('IDEMPOTENCY_MISMATCH');
  const count = await pg.query(
    'select count(*)::int as n from app.orders where buyer_business_id=$1',
    [state.buyerBusinessId],
  );
  expect(count.rows[0].n).toBe(2);
}, 30_000);

it('concurrent pre-loading cancellations apply exactly once', async () => {
  const order = await api('POST', '/api/v1/orders', {
    cookie: state.vendorCookie,
    key: `${runId}-order-cancel`,
    body: {
      buyerBusinessId: state.buyerBusinessId,
      items: [{ lotId: state.lotId, quantity: 800 }],
      destination: { city: 'Jodhpur', state: 'RJ' },
    },
  });
  const orderId = dataOf(order, 'cancel-race order').id as string;
  const detail = await api('GET', `/api/v1/orders/${orderId}`, {
    cookie: state.vendorCookie,
  });
  const consignmentId = (
    dataOf(detail, 'order detail').consignments as Record<string, unknown>[]
  )[0]!.id as string;
  const body = { reason: 'race cancellation' };
  const [first, second] = await Promise.all([
    api('POST', `/api/v1/consignments/${consignmentId}/cancel`, {
      cookie: state.vendorCookie,
      key: `${runId}-cancel-a`,
      body,
    }),
    api('POST', `/api/v1/consignments/${consignmentId}/cancel`, {
      cookie: state.vendorCookie,
      key: `${runId}-cancel-b`,
      body,
    }),
  ]);
  const ok = [first, second].filter((response) => response.status === 200);
  expect(ok.length).toBe(1);
  const loser = [first, second].find((response) => response.status !== 200)!;
  expect(loser.status).toBe(409);
  // The loser is rejected at whichever lock it reaches second: the order lock
  // (single-consignment order now CANCELLED) or the consignment state check.
  expect(['INVALID_ORDER_STATE', 'INVALID_CONSIGNMENT_STATE']).toContain(
    errorOf(loser),
  );

  const consignment = await pg.query(
    'select status from app.consignments where id=$1',
    [consignmentId],
  );
  expect(consignment.rows[0].status).toBe('CANCELLED');
  const adjustments = await pg.query(
    'select adjustment_type from app.order_payment_adjustments where related_consignment_id=$1',
    [consignmentId],
  );
  expect(adjustments.rows.length).toBe(1);
  expect(adjustments.rows[0].adjustment_type).toBe('REVISED_ADVANCE_DUE');
  const cancelledOrder = await pg.query(
    'select status,total_minor,advance_due_minor from app.orders where id=$1',
    [orderId],
  );
  expect(cancelledOrder.rows[0].status).toBe('CANCELLED');
  expect(String(cancelledOrder.rows[0].total_minor)).toBe('0');
  expect(String(cancelledOrder.rows[0].advance_due_minor)).toBe('0');
  const restocks = await pg.query(
    "select count(*)::int as n from app.stock_ledger where consignment_id=$1 and event_kind='CONSIGNMENT_CANCELLED'",
    [consignmentId],
  );
  expect(restocks.rows[0].n).toBe(1);
}, 30_000);

it('concurrent assignments create exactly one active assignment', async () => {
  const body = { driverId: state.driverId, vehicleId: state.vehicleId };
  const [first, second] = await Promise.all([
    api('POST', `/api/v1/trips/${state.tripId}/assign`, {
      cookie: state.fleetCookie,
      key: `${runId}-assign-a`,
      body,
    }),
    api('POST', `/api/v1/trips/${state.tripId}/assign`, {
      cookie: state.fleetCookie,
      key: `${runId}-assign-b`,
      body,
    }),
  ]);
  const ok = [first, second].filter((response) => response.status === 201);
  expect(ok.length).toBe(1);
  const assigned = dataOf(ok[0]!, 'enriched assignment');
  expect(assigned.driver_name).toBeTruthy();
  expect(assigned.vehicle_registration).toBeTruthy();
  expect(assigned.transport_request_id).toBeTruthy();
  expect(assigned.transport_request_ref).toBeTruthy();
  const assignmentList = dataOf(
    await api(
      'GET',
      `/api/v1/assignments?businessId=${state.fleetBusinessId}`,
      {
        cookie: state.fleetCookie,
      },
    ),
    'fleet assignment list',
  ) as unknown as Record<string, unknown>[];
  expect(assignmentList.find((row) => row.id === assigned.id)).toMatchObject({
    transport_request_id: assigned.transport_request_id,
    transport_request_ref: assigned.transport_request_ref,
  });
  const assignmentDetail = dataOf(
    await api(
      'GET',
      `/api/v1/assignments/${assigned.id}?businessId=${state.fleetBusinessId}`,
      {
        cookie: state.fleetCookie,
      },
    ),
    'fleet assignment detail',
  ) as Record<string, unknown>;
  expect(assignmentDetail).toMatchObject({
    id: assigned.id,
    trip_id: state.tripId,
  });
  const wrongActor = await api(
    'GET',
    `/api/v1/assignments/${assigned.id}?businessId=${state.fleetBusinessId}`,
    {
      cookie: state.vendorCookie,
    },
  );
  expect(wrongActor.status).toBe(403);
  const loser = [first, second].find((response) => response.status !== 201)!;
  expect(loser.status).toBe(409);
  expect(errorOf(loser)).toBe('INVALID_TRIP_STATE');
  const active = await pg.query(
    "select count(*)::int as n from app.driver_assignments where trip_id=$1 and status in ('PENDING_ACK','ACKNOWLEDGED')",
    [state.tripId],
  );
  expect(active.rows[0].n).toBe(1);
  const trip = await pg.query('select status from app.trips where id=$1', [
    state.tripId,
  ]);
  expect(trip.rows[0].status).toBe('AWAITING_ACK');
}, 30_000);

it('activation code is exhausted after five wrong attempts', async () => {
  const wrong = 'A'.repeat(32);
  const attempts = await Promise.all(
    Array.from({ length: 6 }, () =>
      api('POST', '/api/v1/driver/activation-challenge', {
        body: { phoneNumber: state.driver2Phone, code: wrong },
      }),
    ),
  );
  for (const response of attempts) {
    expect(response.status).toBe(403);
    expect(errorOf(response)).toBe('INVALID_ACTIVATION');
  }
  const correct = await api('POST', '/api/v1/driver/activation-challenge', {
    body: { phoneNumber: state.driver2Phone, code: state.driver2Code },
  });
  expect(correct.status).toBe(403);
  const codes = await pg.query(
    'select attempts from app.driver_activation_codes where driver_id=$1',
    [state.driver2Id],
  );
  expect(codes.rows[0].attempts).toBeGreaterThanOrEqual(5);
}, 30_000);

it('seller stock adjustment is recorded with the resulting balance', async () => {
  const before = await pg.query(
    'select available_qty from app.product_lots where id=$1',
    [state.lotId],
  );
  const previous = Number(before.rows[0].available_qty);
  const result = await api('POST', `/api/v1/lots/${state.lotId}/quantity`, {
    cookie: state.vendorCookie,
    body: { availableQty: previous + 1 },
  });
  expect(result.status).toBe(200);
  const ledger = await pg.query(
    `select event_kind,delta_qty,balance_qty from app.stock_ledger
     where lot_id=$1 order by occurred_at desc,id desc limit 1`,
    [state.lotId],
  );
  expect(ledger.rows[0].event_kind).toBe('SELLER_ADJUSTMENT');
  expect(Number(ledger.rows[0].delta_qty)).toBe(1);
  expect(Number(ledger.rows[0].balance_qty)).toBe(previous + 1);
}, 30_000);

it('new listing records its opening stock and asking price', async () => {
  const created = await api('POST', '/api/v1/lots', {
    cookie: state.vendorCookie,
    body: {
      sellerBusinessId: state.vendorBusinessId,
      title: `Ledger lot ${runId}`,
      unitCode: 'KG',
      askingPriceMinor: 12500,
      availableQty: 12,
      minimumOrderQty: 1,
    },
  });
  const lotId = dataOf(created, 'new lot').id as string;
  const [stock, price] = await Promise.all([
    pg.query(
      'select event_kind,delta_qty,balance_qty from app.stock_ledger where lot_id=$1',
      [lotId],
    ),
    pg.query(
      'select version,price_minor from app.listing_price_versions where lot_id=$1',
      [lotId],
    ),
  ]);
  expect(stock.rows).toMatchObject([
    { event_kind: 'LOT_CREATED', delta_qty: '12.0000', balance_qty: '12.0000' },
  ]);
  expect(price.rows).toMatchObject([{ version: 1, price_minor: '12500' }]);
}, 30_000);

it('profile name updates and a restricted profile cannot use the API', async () => {
  const me = dataOf(
    await api('GET', '/api/v1/me', { cookie: state.vendorCookie }),
    'profile',
  );
  const userId = me.userId as string;
  const updated = await api('PATCH', '/api/v1/me/profile', {
    cookie: state.vendorCookie,
    body: { displayName: 'Race Vendor' },
  });
  expect(updated.status).toBe(200);
  expect(dataOf(updated, 'profile update').display_name).toBe('Race Vendor');
  await pg.query(
    "update app.profiles set status='RESTRICTED' where auth_user_id=$1",
    [userId],
  );
  try {
    const denied = await api('GET', '/api/v1/me', {
      cookie: state.vendorCookie,
    });
    expect(denied.status).toBe(403);
    expect(errorOf(denied)).toBe('PROFILE_RESTRICTED');
  } finally {
    await pg.query(
      "update app.profiles set status='ACTIVE' where auth_user_id=$1",
      [userId],
    );
  }
}, 30_000);

it('trip participants can read and respond to an incident', async () => {
  const inserted = await pg.query(
    "insert into app.incidents (trip_id,reported_by,category,description) values ($1,$2,'DELAY','Test delay report') returning id",
    [state.tripId, 'race-fixture'],
  );
  const incidentId = inserted.rows[0].id as string;
  const fleetView = await api('GET', `/api/v1/incidents/${incidentId}`, {
    cookie: state.fleetCookie,
  });
  expect(fleetView.status).toBe(200);
  const vendorView = await api('GET', `/api/v1/incidents/${incidentId}`, {
    cookie: state.vendorCookie,
  });
  expect(vendorView.status).toBe(200);
  const response = await api(
    'POST',
    `/api/v1/incidents/${incidentId}/updates`,
    {
      cookie: state.vendorCookie,
      body: { message: 'We are reviewing the delay.' },
    },
  );
  expect(response.status).toBe(201);
  const status = await pg.query(
    'select status from app.incidents where id=$1',
    [incidentId],
  );
  expect(status.rows[0].status).toBe('RESPONDED');
}, 30_000);

it('reference, cart, and seller listing routes enforce ownership', async () => {
  const units = dataOf(
    await api('GET', '/api/v1/reference/units', { cookie: state.vendorCookie }),
    'units',
  );
  expect(Array.isArray(units)).toBe(true);
  const cartPut = await api('PUT', `/api/v1/cart/items/${state.lotId}`, {
    cookie: state.vendorCookie,
    body: { buyerBusinessId: state.buyerBusinessId, quantity: 800 },
  });
  expect(cartPut.status).toBe(200);
  const cart = dataOf(
    await api('GET', `/api/v1/cart?businessId=${state.buyerBusinessId}`, {
      cookie: state.vendorCookie,
    }),
    'cart',
  );
  expect(
    (cart.items as Record<string, unknown>[]).some(
      (item) => item.lot_id === state.lotId,
    ),
  ).toBe(true);
  const deniedCart = await api(
    'GET',
    `/api/v1/cart?businessId=${state.buyerBusinessId}`,
    {
      cookie: state.fleetCookie,
    },
  );
  expect(deniedCart.status).toBe(403);
  const ownLots = dataOf(
    await api('GET', `/api/v1/lots/mine?businessId=${state.vendorBusinessId}`, {
      cookie: state.vendorCookie,
    }),
    'own lots',
  );
  expect(
    (ownLots as unknown as Record<string, unknown>[]).some(
      (lot) => lot.id === state.lotId,
    ),
  ).toBe(true);
  const deniedStock = await api('GET', `/api/v1/lots/${state.lotId}/stock`, {
    cookie: state.fleetCookie,
  });
  expect(deniedStock.status).toBe(403);
  const removed = await api(
    'DELETE',
    `/api/v1/cart/items/${state.lotId}?businessId=${state.buyerBusinessId}`,
    {
      cookie: state.vendorCookie,
    },
  );
  expect(removed.status).toBe(200);
}, 30_000);

it('fleet owner can read trip detail with route, assignment, and event collections', async () => {
  const detail = dataOf(
    await api('GET', `/api/v1/trips/${state.tripId}`, {
      cookie: state.fleetCookie,
    }),
    'fleet trip detail',
  );
  expect(detail.id).toBe(state.tripId);
  for (const key of [
    'consignments',
    'stops',
    'legs',
    'assignments',
    'events',
  ]) {
    expect(Array.isArray(detail[key]), `${key} should be an array`).toBe(true);
  }
  expect((detail.stops as unknown[]).length).toBe(2);
  expect((detail.legs as unknown[]).length).toBe(1);
  const allocations = (
    detail.legs as Array<{
      allocations: Array<{ consignmentId: string; allocatedMinor: string }>;
    }>
  )[0]?.allocations;
  expect(allocations).toHaveLength(1);
  expect(allocations?.[0]?.consignmentId).toBe(
    (detail.consignments as Array<{ id: string }>)[0]?.id,
  );
  expect(BigInt(allocations?.[0]?.allocatedMinor ?? '0') > 0n).toBe(true);
  const stops = detail.stops as Array<{
    contactCandidates: Array<{
      consignmentId: string;
      contact: Record<string, unknown>;
    }>;
  }>;
  expect(stops[0]?.contactCandidates[0]?.consignmentId).toBe(
    allocations?.[0]?.consignmentId,
  );
  expect(stops[1]?.contactCandidates[0]?.consignmentId).toBe(
    allocations?.[0]?.consignmentId,
  );
  expect(stops[0]?.contactCandidates[0]?.contact.contactRole).toBe(
    'SELLER_PICKUP',
  );
  expect(stops[1]?.contactCandidates[0]?.contact.contactRole).toBe(
    'BUYER_DELIVERY',
  );
}, 30_000);

it("an unrelated account cannot read or mutate another tenant's resources", async () => {
  const outsider = await signIn();
  const outsiderId = dataOf(
    await api('GET', '/api/v1/me', { cookie: outsider.cookie }),
    'outsider profile',
  ).userId as string;
  const order = await pg.query(
    `select c.order_id from app.trip_consignments tc join app.consignments c on c.id=tc.consignment_id
     where tc.trip_id=$1 limit 1`,
    [state.tripId],
  );
  const orderId = order.rows[0].order_id as string;
  const checks = await Promise.all([
    api('GET', `/api/v1/orders/${orderId}`, { cookie: outsider.cookie }),
    api('GET', `/api/v1/trips/${state.tripId}`, { cookie: outsider.cookie }),
    api('GET', `/api/v1/lots/${state.lotId}/stock`, {
      cookie: outsider.cookie,
    }),
    api('GET', `/api/v1/cart?businessId=${state.buyerBusinessId}`, {
      cookie: outsider.cookie,
    }),
    api('GET', `/api/v1/vehicles?businessId=${state.fleetBusinessId}`, {
      cookie: outsider.cookie,
    }),
    api('POST', `/api/v1/lots/${state.lotId}/quantity`, {
      cookie: outsider.cookie,
      body: { availableQty: 9999 },
    }),
  ]);
  expect(checks.map((response) => response.status)).toEqual([
    404, 404, 403, 403, 403, 403,
  ]);
  const unchanged = await pg.query(
    'select available_qty from app.product_lots where id=$1',
    [state.lotId],
  );
  expect(Number(unchanged.rows[0].available_qty)).not.toBe(9999);
  const direct = await actorContext.run(outsiderId, async () =>
    Promise.all([
      pool.query('select id from app.orders where id=$1', [orderId]),
      pool.query('select id from app.drivers where id=$1', [state.driverId]),
      pool.query(
        'select id from app.driver_activation_codes where driver_id=$1',
        [state.driver2Id],
      ),
      pool.query(
        'update app.product_lots set available_qty=9999 where id=$1 returning id',
        [state.lotId],
      ),
    ]),
  );
  expect(direct.map((result) => result.rowCount)).toEqual([0, 0, 0, 0]);
  const anonymousRows = await Promise.all([
    pool.query('select count(*)::int as n from app.drivers'),
    pool.query('select count(*)::int as n from app.driver_activation_codes'),
    pool.query('select count(*)::int as n from app.onboarding_phones'),
  ]);
  expect(anonymousRows.map((result) => result.rows[0].n)).toEqual([0, 0, 0]);
}, 30_000);

it("a separate buyer can reserve a seller's published lot through RLS", async () => {
  const buyer = await signIn();
  const business = dataOf(
    await api('POST', '/api/v1/businesses', {
      cookie: buyer.cookie,
      body: {
        name: `Independent Buyer ${runId}`,
        kind: 'VENDOR',
        capabilities: ['BUYER'],
      },
    }),
    'independent buyer',
  );
  const lot = await pg.query(
    `insert into app.product_lots (public_ref,seller_business_id,title,unit_code,asking_price_minor,available_qty,minimum_order_qty,status,origin_location)
     values ($1,$2,'Cross-business lot','KG',10000,100,1,'PUBLISHED','{"city":"jaipur"}') returning id`,
    [`LOT-CROSS-${runId}`, state.vendorBusinessId],
  );
  const lotId = lot.rows[0].id as string;
  const created = dataOf(
    await api('POST', '/api/v1/orders', {
      cookie: buyer.cookie,
      key: `cross-order-${runId}`,
      body: {
        buyerBusinessId: business.id,
        items: [{ lotId, quantity: 2 }],
        destination: { city: 'Jaipur' },
      },
    }),
    'cross-business order',
  );
  expect(created.goods_subtotal_minor).toBe('20000');
  const reordered = await api('POST', `/api/v1/cart/reorder/${created.id}`, {
    cookie: buyer.cookie,
    body: { buyerBusinessId: business.id },
  });
  expect(reordered.status, reordered.raw).toBe(200);
  const reorderedCart = dataOf(
    await api('GET', `/api/v1/cart?businessId=${business.id}`, {
      cookie: buyer.cookie,
    }),
    'independent buyer reorder cart',
  );
  expect(
    (reorderedCart.items as Array<{ lot_id: string }>).map(
      (item) => item.lot_id,
    ),
  ).toEqual([lotId]);
  expect(
    (
      await api('POST', `/api/v1/cart/reorder/${created.id}`, {
        cookie: state.vendorCookie,
        body: { buyerBusinessId: business.id },
      })
    ).status,
  ).toBe(403);
  const buyerOrderByRef = dataOf(
    await api('GET', `/api/v1/orders/${created.public_ref}`, {
      cookie: buyer.cookie,
    }),
    'buyer order by public reference',
  );
  expect(buyerOrderByRef.id).toBe(created.id);
  const buyerList = dataOf(
    await api('GET', `/api/v1/orders?buyerBusinessId=${business.id}`, {
      cookie: buyer.cookie,
    }),
    'buyer orders by business',
  );
  expect(
    (buyerList.buyerOrders as Record<string, unknown>[]).some(
      (row) => row.id === created.id,
    ),
  ).toBe(true);
  expect(
    (
      await api('GET', `/api/v1/orders?buyerBusinessId=${business.id}`, {
        cookie: state.vendorCookie,
      })
    ).status,
  ).toBe(403);
  await acceptCarrierQuotes(created.id as string, buyer.cookie);
  const paid = dataOf(
    await api('POST', `/api/v1/orders/${created.id}/payments/demo`, {
      cookie: buyer.cookie,
      key: `cross-advance-${runId}`,
      body: { purpose: 'ADVANCE', method: 'UPI_SIMULATED' },
    }),
    'cross-business demo advance',
  );
  expect(paid.status).toBe('SUCCEEDED_DEMO');
  const sellerOrder = dataOf(
    await api('GET', `/api/v1/orders/${created.id}`, {
      cookie: state.vendorCookie,
    }),
    'seller order invoice',
  );
  const sellerOrderByRef = dataOf(
    await api('GET', `/api/v1/orders/${created.public_ref}`, {
      cookie: state.vendorCookie,
    }),
    'seller order by public reference',
  );
  expect(sellerOrderByRef.id).toBe(created.id);
  expect(sellerOrder.goods_subtotal_minor).toBe('20000');
  expect(sellerOrder.advance_due_minor).toBeNull();
  expect(sellerOrder.financialScope).toBe('SELLER_GOODS');
  expect(sellerOrder.paymentSummary).toBeNull();
  expect(
    (sellerOrder.items as Record<string, unknown>[])[0]?.unit_price_minor,
  ).toBe('10000');
  const sellerConsignment = (
    sellerOrder.consignments as Record<string, unknown>[]
  )[0];
  expect(sellerConsignment?.goods_subtotal_minor).toBe('20000');
  expect(sellerConsignment?.items as Record<string, unknown>[]).toHaveLength(1);
  expect(sellerOrder.advancePaymentRecord).toBeNull();
  expect(sellerOrder.balancePaymentRecord).toBeNull();
  expect(sellerOrder.paymentRecords).toEqual([]);
  const balance = await pg.query(
    'select available_qty from app.product_lots where id=$1',
    [lotId],
  );
  expect(Number(balance.rows[0].available_qty)).toBe(98);
}, 90_000);

it.skipIf(!simulatedVerificationEnabled())(
  'only the seller can confirm cargo and issue pickup code',
  async () => {
    const buyer = await signIn();
    const buyerBusiness = dataOf(
      await api('POST', '/api/v1/businesses', {
        cookie: buyer.cookie,
        body: {
          name: `Demo Handoff Buyer ${runId}`,
          kind: 'VENDOR',
          capabilities: ['BUYER'],
        },
      }),
      'demo handoff buyer',
    );
    const outsider = await signIn();
    const order = dataOf(
      await api('POST', '/api/v1/orders', {
        cookie: buyer.cookie,
        key: `${runId}-handoff-order`,
        body: {
          buyerBusinessId: buyerBusiness.id,
          items: [{ lotId: state.lotId, quantity: 800 }],
          destination: { city: 'Jodhpur' },
        },
      }),
      'demo handoff order',
    );
    const detail = dataOf(
      await api('GET', `/api/v1/orders/${order.id}`, { cookie: buyer.cookie }),
      'demo handoff detail',
    );
    const consignmentId = (detail.consignments as Record<string, unknown>[])[0]!
      .id as string;
    const acceptedEstimateIds = await acceptCarrierQuotes(
      order.id as string,
      buyer.cookie,
    );
    const payment = dataOf(
      await api('POST', `/api/v1/orders/${order.id}/payments/demo`, {
        cookie: buyer.cookie,
        key: `${runId}-handoff-advance`,
        body: {
          purpose: 'ADVANCE',
          method: 'UPI_SIMULATED',
          fleetBusinessId: state.fleetBusinessId,
        },
      }),
      'demo handoff advance',
    );
    const readyBody = {
      weightKg: 1000,
      volumeM3: 5,
      packageEquivalent: 10,
      packageCount: 10,
    };
    expect(
      errorOf(
        await api('POST', `/api/v1/consignments/${consignmentId}/ready`, {
          cookie: outsider.cookie,
          body: readyBody,
        }),
      ),
    ).toBe('NOT_FOUND');
    const buyerReady = await api(
      'POST',
      `/api/v1/consignments/${consignmentId}/ready`,
      {
        cookie: buyer.cookie,
        body: readyBody,
      },
    );
    expect([403, 404]).toContain(buyerReady.status);
    const ready = dataOf(
      await api('POST', `/api/v1/consignments/${consignmentId}/ready`, {
        cookie: state.vendorCookie,
        body: readyBody,
      }),
      'seller ready',
    );
    expect(ready).toMatchObject({
      is_cargo_ready: true,
      cargo_measurement_source: 'SELLER_CONFIRMED',
    });

    const requestId = (
      payment.transportRequests as Record<string, unknown>[]
    )[0]!.id as string;
    const trip = dataOf(
      await api('POST', '/api/v1/trips', {
        cookie: state.fleetCookie,
        key: `${runId}-handoff-trip`,
        body: {
          requestId,
          fleetBusinessId: state.fleetBusinessId,
          plannedStartAt: new Date(Date.now() + 60_000).toISOString(),
          plannedEndAt: new Date(Date.now() + 3_600_000).toISOString(),
        },
      }),
      'demo handoff trip',
    );
    dataOf(
      await api('POST', `/api/v1/trips/${trip.id}/route/demo`, {
        cookie: state.fleetCookie,
        body: {
          vehicleId: state.vehicleId,
          rateCardId: state.rateCardId,
          stops: [
            { kind: 'PICKUP', address: { city: 'Jaipur' } },
            { kind: 'DROP', address: { city: 'Jodhpur' } },
          ],
          legs: [
            {
              distanceM: 300000,
              tollsMinor: 5000,
              consignmentIds: [consignmentId],
            },
          ],
        },
      }),
      'demo handoff route',
    );
    dataOf(
      await api('POST', `/api/v1/trips/${trip.id}/assign`, {
        cookie: state.fleetCookie,
        key: `${runId}-handoff-assign`,
        body: { driverId: state.driverId, vehicleId: state.vehicleId },
      }),
      'demo handoff assignment',
    );
    expect(
      errorOf(
        await api('POST', `/api/v1/consignments/${consignmentId}/pickup-code`, {
          cookie: outsider.cookie,
        }),
      ),
    ).toBe('NOT_FOUND');
    const buyerCode = await api(
      'POST',
      `/api/v1/consignments/${consignmentId}/pickup-code`,
      {
        cookie: buyer.cookie,
      },
    );
    expect([403, 404]).toContain(buyerCode.status);
    const code = dataOf(
      await api('POST', `/api/v1/consignments/${consignmentId}/pickup-code`, {
        cookie: state.vendorCookie,
      }),
      'seller pickup code',
    );
    expect(String(code.code)).toMatch(/^\d{6}$/);
    const stored = await pg.query(
      'select issued_by_auth_user_id from app.pickup_handoff_codes where id=$1',
      [code.challengeId],
    );
    expect(stored.rows[0]?.issued_by_auth_user_id).toBeTruthy();
    const afterPickupAcceptance = await api(
      'POST',
      `/api/v1/orders/${order.id}/accept-freight`,
      {
        cookie: buyer.cookie,
        key: `${runId}-late-pickup-acceptance`,
        body: { estimateIds: acceptedEstimateIds },
      },
    );
    expect(errorOf(afterPickupAcceptance)).toBe('PICKUP_STARTED');
    const invitations = dataOf(
      await api(
        'GET',
        `/api/v1/freight-quote-invitations?fleetBusinessId=${state.fleetBusinessId}`,
        { cookie: state.fleetCookie },
      ),
      'fleet invitations after pickup',
    ) as unknown as Array<{ id: string; consignment_id: string }>;
    const invitation = invitations.find(
      (row) => row.consignment_id === consignmentId,
    )!;
    const lateQuote = await api(
      'POST',
      `/api/v1/freight-quote-invitations/${invitation.id}/quotes`,
      {
        cookie: state.fleetCookie,
        key: `${runId}-late-pickup-quote`,
        body: {
          amountMinor: '60000',
          terms: 'Late revision',
          reason: 'Attempt after pickup code',
          expiresAt: new Date(Date.now() + 86400000).toISOString(),
        },
      },
    );
    expect(errorOf(lateQuote)).toBe('INVALID_ORDER_STATE');
  },
  120_000,
);

it("driver SOS records an alert only for active members of the driver's fleet", async () => {
  const before = await pg.query(
    "select count(*)::int as count from app.notifications where kind='DRIVER_SOS' and payload->>'driverId'=$1",
    [state.driverId],
  );
  const key = `${runId}-sos-alert`;
  const alert = dataOf(
    await api('POST', '/api/v1/driver/sos', {
      cookie: state.driverCookie,
      key,
      body: {},
    }),
    'driver SOS alert',
  );
  expect(alert.recipientCount).toBeGreaterThan(0);
  expect(alert.recordedAt).toBeTruthy();
  const replay = dataOf(
    await api('POST', '/api/v1/driver/sos', {
      cookie: state.driverCookie,
      key,
      body: {},
    }),
    'idempotent driver SOS alert',
  );
  expect(replay).toEqual(alert);
  const after = await pg.query(
    "select auth_user_id,payload from app.notifications where kind='DRIVER_SOS' and payload->>'driverId'=$1",
    [state.driverId],
  );
  expect(after.rowCount! - Number(before.rows[0].count)).toBe(
    alert.recipientCount,
  );
  const members = await pg.query(
    "select auth_user_id from app.business_memberships where business_id=$1 and status='ACTIVE'",
    [state.fleetBusinessId],
  );
  expect(
    after.rows.every((row) =>
      members.rows.some((member) => member.auth_user_id === row.auth_user_id),
    ),
  ).toBe(true);
  expect(
    (
      await api('POST', '/api/v1/driver/sos', {
        cookie: state.vendorCookie,
        body: {},
      })
    ).status,
  ).toBe(403);
}, 60_000);

it('RFQ bids stay private to each seller and a buyer can award one bid', async () => {
  async function seller(
    name: string,
  ): Promise<{ cookie: string; businessId: string }> {
    const account = await signIn();
    const business = dataOf(
      await api('POST', '/api/v1/businesses', {
        cookie: account.cookie,
        body: { name, kind: 'VENDOR', capabilities: ['SELLER'] },
      }),
      'RFQ seller business',
    );
    return { cookie: account.cookie, businessId: business.id as string };
  }
  const first = await seller(`RFQ Seller A ${runId}`);
  const second = await seller(`RFQ Seller B ${runId}`);
  const created = dataOf(
    await api('POST', '/api/v1/rfqs', {
      cookie: state.vendorCookie,
      key: `rfq-create-${runId}`,
      body: {
        buyerBusinessId: state.buyerBusinessId,
        responseDueAt: new Date(Date.now() + 86_400_000).toISOString(),
        items: [{ title: 'Test grain', quantity: 10, unitCode: 'KG' }],
      },
    }),
    'RFQ create',
  );
  const rfqId = created.id as string;
  dataOf(
    await api('POST', `/api/v1/rfqs/${rfqId}/publish`, {
      cookie: state.vendorCookie,
      key: `rfq-publish-${runId}`,
    }),
    'RFQ publish',
  );
  const detail = dataOf(
    await api('GET', `/api/v1/rfqs/${rfqId}`, { cookie: first.cookie }),
    'RFQ detail',
  );
  const firstItem = (detail.items as Record<string, unknown>[])[0];
  expect(firstItem).toBeDefined();
  const itemId = firstItem!.id as string;
  const bidBody = (sellerBusinessId: string, unitPriceMinor: number) => ({
    sellerBusinessId,
    validUntil: new Date(Date.now() + 86_400_000).toISOString(),
    items: [{ rfqItemId: itemId, quantity: 10, unitPriceMinor }],
  });
  const firstBid = dataOf(
    await api('POST', `/api/v1/rfqs/${rfqId}/bids`, {
      cookie: first.cookie,
      key: `rfq-bid-a-${runId}`,
      body: bidBody(first.businessId, 100),
    }),
    'first bid',
  );
  const firstUserId = dataOf(
    await api('GET', '/api/v1/me', { cookie: first.cookie }),
    'seller profile',
  ).userId as string;
  await expect(
    actorContext.run(firstUserId, () =>
      pool.query(
        'update app.rfq_bids set total_minor=1,version=version+1 where id=$1',
        [firstBid.id],
      ),
    ),
  ).rejects.toMatchObject({ code: '23514' });
  const otherView = dataOf(
    await api('GET', `/api/v1/rfqs/${rfqId}/bids`, { cookie: second.cookie }),
    'competitor bids',
  );
  expect(otherView).toEqual([]);
  const secondBid = dataOf(
    await api('POST', `/api/v1/rfqs/${rfqId}/bids`, {
      cookie: second.cookie,
      key: `rfq-bid-b-${runId}`,
      body: bidBody(second.businessId, 90),
    }),
    'second bid',
  );
  const firstView = dataOf(
    await api('GET', `/api/v1/rfqs/${rfqId}/bids`, { cookie: first.cookie }),
    'first seller bids',
  );
  expect(
    (firstView as unknown as Record<string, unknown>[]).map((bid) => bid.id),
  ).toEqual([firstBid.id]);
  const buyerView = dataOf(
    await api('GET', `/api/v1/rfqs/${rfqId}/bids`, {
      cookie: state.vendorCookie,
    }),
    'buyer bids',
  );
  expect(
    (buyerView as unknown as Record<string, unknown>[]).map((bid) => bid.id),
  ).toEqual([firstBid.id, secondBid.id]);
  expect(
    (buyerView as unknown as Record<string, unknown>[]).map(
      (bid) => bid.seller_business_name,
    ),
  ).toEqual([`RFQ Seller A ${runId}`, `RFQ Seller B ${runId}`]);
  await pg.query(
    "update app.rfqs set response_due_at=now()-interval '1 second' where id=$1",
    [rfqId],
  );
  await closeExpiredRfqs();
  const closed = dataOf(
    await api('GET', `/api/v1/rfqs/${rfqId}`, { cookie: state.vendorCookie }),
    'closed RFQ',
  );
  expect(closed.status).toBe('CLOSED');
  const awarded = dataOf(
    await api('POST', `/api/v1/rfqs/${rfqId}/award`, {
      cookie: state.vendorCookie,
      key: `rfq-award-${runId}`,
      body: { bidId: secondBid.id },
    }),
    'RFQ award',
  );
  expect(awarded.status).toBe('AWARDED');
  expect(awarded.awarded_bid_id).toBe(secondBid.id);
  const final = dataOf(
    await api('GET', `/api/v1/rfqs/${rfqId}/bids`, {
      cookie: state.vendorCookie,
    }),
    'final bids',
  ) as unknown as Record<string, unknown>[];
  expect(final.map((bid) => bid.status)).toEqual(['REJECTED', 'ACCEPTED']);
  const cannotCancelAwarded = await api(
    'POST',
    `/api/v1/rfqs/${rfqId}/cancel`,
    {
      cookie: state.vendorCookie,
      key: `rfq-cancel-awarded-${runId}`,
    },
  );
  expect(cannotCancelAwarded.status).toBe(409);
  const draft = dataOf(
    await api('POST', '/api/v1/rfqs', {
      cookie: state.vendorCookie,
      key: `rfq-draft-${runId}`,
      body: {
        buyerBusinessId: state.buyerBusinessId,
        responseDueAt: new Date(Date.now() + 86_400_000).toISOString(),
        items: [{ title: 'Cancelled grain', quantity: 5, unitCode: 'KG' }],
      },
    }),
    'second RFQ create',
  );
  const cancelled = dataOf(
    await api('POST', `/api/v1/rfqs/${draft.id}/cancel`, {
      cookie: state.vendorCookie,
      key: `rfq-cancel-draft-${runId}`,
    }),
    'RFQ cancel',
  );
  expect(cancelled.status).toBe('CANCELLED');
}, 120_000);

it('an awarded RFQ converts once at its negotiated price and reserves stock', async () => {
  const buyer = await signIn();
  const business = dataOf(
    await api('POST', '/api/v1/businesses', {
      cookie: buyer.cookie,
      body: {
        name: `RFQ Buyer ${runId}`,
        kind: 'VENDOR',
        capabilities: ['BUYER'],
      },
    }),
    'RFQ buyer business',
  );
  const lot = await pg.query(
    `insert into app.product_lots (public_ref,seller_business_id,title,unit_code,units_per_pack,asking_price_minor,available_qty,minimum_order_qty,status,origin_location)
     values ($1,$2,'Negotiated lot','KG',25,10000,100,1,'PUBLISHED','{"city":"jaipur"}') returning id`,
    [`LOT-RFQ-${runId}`, state.vendorBusinessId],
  );
  const lotId = lot.rows[0].id as string;
  const rfq = dataOf(
    await api('POST', '/api/v1/rfqs', {
      cookie: buyer.cookie,
      key: `rfq-convert-create-${runId}`,
      body: {
        buyerBusinessId: business.id,
        responseDueAt: new Date(Date.now() + 86_400_000).toISOString(),
        items: [
          { title: 'Negotiated lot', lotId, quantity: 2, unitCode: 'KG' },
        ],
      },
    }),
    'targeted RFQ',
  );
  dataOf(
    await api('POST', `/api/v1/rfqs/${rfq.id}/publish`, {
      cookie: buyer.cookie,
      key: `rfq-convert-publish-${runId}`,
    }),
    'targeted RFQ publish',
  );
  const detail = dataOf(
    await api('GET', `/api/v1/rfqs/${rfq.id}`, { cookie: state.vendorCookie }),
    'targeted RFQ detail',
  );
  const item = (detail.items as Record<string, unknown>[])[0];
  expect(item).toBeDefined();
  const bid = dataOf(
    await api('POST', `/api/v1/rfqs/${rfq.id}/bids`, {
      cookie: state.vendorCookie,
      key: `rfq-convert-bid-${runId}`,
      body: {
        sellerBusinessId: state.vendorBusinessId,
        validUntil: new Date(Date.now() + 86_400_000).toISOString(),
        items: [{ rfqItemId: item!.id, quantity: 2, unitPriceMinor: 9000 }],
      },
    }),
    'negotiated bid',
  );
  dataOf(
    await api('POST', `/api/v1/rfqs/${rfq.id}/award`, {
      cookie: buyer.cookie,
      key: `rfq-convert-award-${runId}`,
      body: { bidId: bid.id },
    }),
    'negotiated award',
  );
  const converted = dataOf(
    await api('POST', `/api/v1/rfqs/${rfq.id}/convert-to-order`, {
      cookie: buyer.cookie,
      key: `rfq-convert-order-${runId}`,
      body: {
        destination: { city: 'Jaipur' },
        deliveryContact: {
          contactName: 'RFQ Receiver',
          contactPhone: '+919876543216',
        },
      },
    }),
    'RFQ conversion',
  );
  expect(converted.goods_subtotal_minor).toBe('18000');
  const order = await pg.query(
    'select rfq_id,rfq_bid_id from app.orders where id=$1',
    [converted.id],
  );
  expect(order.rows[0]).toMatchObject({ rfq_id: rfq.id, rfq_bid_id: bid.id });
  const rfqContact = await pg.query(
    'select origin,destination from app.consignments where order_id=$1',
    [converted.id],
  );
  expect(rfqContact.rows[0].origin.contactSource).toBe('MISSING');
  expect(rfqContact.rows[0].destination).toMatchObject({
    contactName: 'RFQ Receiver',
    contactPhone: '+919876543216',
    contactSource: 'BOOKING_OVERRIDE',
  });
  const line = await pg.query(
    'select unit_price_minor,units_per_pack_snapshot,rfq_bid_item_id from app.order_items where order_id=$1',
    [converted.id],
  );
  expect(line.rows[0].unit_price_minor).toBe('9000');
  expect(line.rows[0].units_per_pack_snapshot).toBe('25.0000');
  expect(line.rows[0].rfq_bid_item_id).toBeTruthy();
  const stock = await pg.query(
    'select available_qty from app.product_lots where id=$1',
    [lotId],
  );
  expect(Number(stock.rows[0].available_qty)).toBe(98);
  const duplicate = await api(
    'POST',
    `/api/v1/rfqs/${rfq.id}/convert-to-order`,
    {
      cookie: buyer.cookie,
      key: `rfq-convert-other-key-${runId}`,
      body: { destination: { city: 'Jaipur' } },
    },
  );
  expect(duplicate.status).toBe(409);
}, 120_000);

it('private offers alternate proposals and accept an exact version', async () => {
  const buyer = await signIn();
  const business = dataOf(
    await api('POST', '/api/v1/businesses', {
      cookie: buyer.cookie,
      body: {
        name: `Offer Buyer ${runId}`,
        kind: 'VENDOR',
        capabilities: ['BUYER'],
      },
    }),
    'offer buyer business',
  );
  const lot = await pg.query(
    `insert into app.product_lots (public_ref,seller_business_id,title,unit_code,units_per_pack,asking_price_minor,available_qty,minimum_order_qty,status,origin_location)
     values ($1,$2,'Offer lot','KG',25,10000,100,1,'PUBLISHED','{"city":"jaipur"}') returning id`,
    [`LOT-OFFER-${runId}`, state.vendorBusinessId],
  );
  const lotId = lot.rows[0].id as string;
  const offer = dataOf(
    await api('POST', '/api/v1/offers', {
      cookie: state.vendorCookie,
      key: `offer-create-${runId}`,
      body: {
        lotId,
        buyerBusinessId: business.id,
        validUntil: new Date(Date.now() + 86_400_000).toISOString(),
        items: [{ lotId, quantity: 2, unitPriceMinor: 9000 }],
      },
    }),
    'offer create',
  );
  expect(
    (await api('GET', `/api/v1/offers/${offer.id}`, { cookie: buyer.cookie }))
      .status,
  ).toBe(404);
  expect(
    (
      await api('GET', `/api/v1/offers/${offer.id}/messages`, {
        cookie: buyer.cookie,
      })
    ).status,
  ).toBe(404);
  dataOf(
    await api('POST', `/api/v1/offers/${offer.id}/publish`, {
      cookie: state.vendorCookie,
      key: `offer-publish-${runId}`,
    }),
    'offer publish',
  );
  const inbox = dataOf(
    await api('GET', `/api/v1/offers/open?businessId=${business.id}`, {
      cookie: buyer.cookie,
    }),
    'offer inbox',
  ) as unknown as Record<string, unknown>[];
  expect(inbox.map((row) => row.id)).toContain(offer.id);
  const denied = await api('GET', `/api/v1/offers/${offer.id}`, {
    cookie: state.fleetCookie,
  });
  expect(denied.status).toBe(404);
  const counter = dataOf(
    await api('POST', `/api/v1/offers/${offer.id}/respond`, {
      cookie: buyer.cookie,
      key: `offer-counter-${runId}`,
      body: {
        responseType: 'COUNTEROFFER',
        items: [{ lotId, quantity: 2, unitPriceMinor: 8500 }],
      },
    }),
    'offer counter',
  );
  expect(counter.status).toBe('COUNTERED');
  expect(counter.version).toBe(2);
  const accepted = dataOf(
    await api('POST', `/api/v1/offers/${offer.id}/respond`, {
      cookie: state.vendorCookie,
      key: `offer-accept-${runId}`,
      body: { responseType: 'ACCEPT' },
    }),
    'offer accept',
  );
  expect(accepted.status).toBe('ACCEPTED');
  expect(accepted.accepted_version_id).toBeTruthy();
  const detail = dataOf(
    await api('GET', `/api/v1/offers/${offer.id}`, { cookie: buyer.cookie }),
    'accepted offer',
  );
  expect(detail).toMatchObject({
    buyer_business_name: `Offer Buyer ${runId}`,
    seller_business_name: `Race Vendor ${runId}`,
    lot_title: 'Offer lot',
    unit_code: 'KG',
  });
  expect((detail.versions as Record<string, unknown>[]).length).toBe(2);
  expect((detail.items as Record<string, unknown>[])[0]).toMatchObject({
    lot_title: 'Offer lot',
    unit_code: 'KG',
    quantity: '2.0000',
    unit_price_minor: '8500',
    line_total_minor: '17000',
  });
  expect(detail.paymentStatus).toBe('NO_ORDER');
  const buyerId = dataOf(
    await api('GET', '/api/v1/me', { cookie: buyer.cookie }),
    'offer buyer profile',
  ).userId as string;
  await expect(
    actorContext.run(buyerId, () =>
      pool.query('update app.offers set total_minor=1 where id=$1', [offer.id]),
    ),
  ).rejects.toMatchObject({ code: '23514' });
  const converted = dataOf(
    await api('POST', `/api/v1/offers/${offer.id}/convert-to-order`, {
      cookie: buyer.cookie,
      key: `offer-order-${runId}`,
      body: {
        destination: { city: 'Jaipur' },
        deliveryContact: {
          contactName: 'Offer Receiver',
          contactPhone: '+919876543217',
        },
      },
    }),
    'offer conversion',
  );
  expect(converted.goods_subtotal_minor).toBe('17000');
  const offerContact = await pg.query(
    'select origin,destination from app.consignments where order_id=$1',
    [converted.id],
  );
  expect(offerContact.rows[0].origin.contactSource).toBe('MISSING');
  expect(offerContact.rows[0].destination).toMatchObject({
    contactName: 'Offer Receiver',
    contactPhone: '+919876543217',
    contactSource: 'BOOKING_OVERRIDE',
  });
  const offeredPack = await pg.query(
    'select units_per_pack_snapshot from app.order_items where order_id=$1',
    [converted.id],
  );
  expect(offeredPack.rows[0].units_per_pack_snapshot).toBe('25.0000');
  const negotiatedReorder = await api(
    'POST',
    `/api/v1/cart/reorder/${converted.id}`,
    {
      cookie: buyer.cookie,
      body: { buyerBusinessId: business.id },
    },
  );
  expect(errorOf(negotiatedReorder)).toBe('REORDER_CHANGED');
  const negotiatedCart = dataOf(
    await api('GET', `/api/v1/cart?businessId=${business.id}`, {
      cookie: buyer.cookie,
    }),
    'negotiated reorder cart',
  );
  expect(negotiatedCart.items).toEqual([]);
  const source = await pg.query(
    'select offer_id,offer_version_id from app.orders where id=$1',
    [converted.id],
  );
  expect(source.rows[0]).toMatchObject({
    offer_id: offer.id,
    offer_version_id: accepted.accepted_version_id,
  });
  const sellerOrders = dataOf(
    await api('GET', '/api/v1/orders', {
      cookie: state.vendorCookie,
    }),
    'seller orders',
  ) as Record<string, unknown>;
  expect(
    (sellerOrders.sellerOrders as Record<string, unknown>[]).find(
      (row) => row.id === converted.id,
    )?.offer_id,
  ).toBe(offer.id);
  const sellerOrder = dataOf(
    await api('GET', `/api/v1/orders/${converted.id}`, {
      cookie: state.vendorCookie,
    }),
    'seller order detail',
  );
  expect(sellerOrder.offer_id).toBe(offer.id);
  const beforePayment = dataOf(
    await api('GET', `/api/v1/offers/${offer.id}`, {
      cookie: state.vendorCookie,
    }),
    'offer before payment',
  );
  expect(beforePayment).toMatchObject({
    orderId: converted.id,
    orderStatus: 'PLACED',
    paymentStatus: 'AWAITING_ADVANCE',
    advancePaymentRecord: null,
  });
  const payment = dataOf(
    await api('POST', `/api/v1/orders/${converted.id}/payments/demo`, {
      cookie: buyer.cookie,
      key: `offer-payment-${runId}`,
      body: { purpose: 'ADVANCE', method: 'UPI_SIMULATED' },
    }),
    'offer order advance',
  );
  expect(payment.status).toBe('SUCCEEDED_DEMO');
  expect(payment.amount_minor).toBe('3400');
  expect(payment.dispatchStatus).toBe('OPEN_POOL');
  const sellerOffers = dataOf(
    await api(
      'GET',
      `/api/v1/offers/mine?businessId=${state.vendorBusinessId}`,
      {
        cookie: state.vendorCookie,
      },
    ),
    'seller offers',
  ) as unknown as Record<string, unknown>[];
  const linkedOffer = sellerOffers.find((row) => row.id === offer.id);
  expect(linkedOffer).toMatchObject({
    orderId: converted.id,
    orderStatus: 'CONFIRMED',
    paymentStatus: 'ADVANCE_PAID_DEMO',
  });
  expect(
    (linkedOffer?.advancePaymentRecord as Record<string, unknown>)?.id,
  ).toBe(payment.id);
  const paidDetail = dataOf(
    await api('GET', `/api/v1/offers/${offer.id}`, {
      cookie: buyer.cookie,
    }),
    'paid offer detail',
  );
  expect(paidDetail.paymentStatus).toBe('ADVANCE_PAID_DEMO');
  expect(
    (paidDetail.advancePaymentRecord as Record<string, unknown>)?.amount_minor,
  ).toBe(payment.amount_minor);
  const balance = await pg.query(
    'select available_qty from app.product_lots where id=$1',
    [lotId],
  );
  expect(Number(balance.rows[0].available_qty)).toBe(98);
  const duplicate = await api(
    'POST',
    `/api/v1/offers/${offer.id}/convert-to-order`,
    {
      cookie: buyer.cookie,
      key: `offer-order-other-key-${runId}`,
      body: { destination: { city: 'Jaipur' } },
    },
  );
  expect(duplicate.status).toBe(409);
}, 180_000);

it('fleet documents are private and a partial set cannot demo verify a truck', async () => {
  const vehicle = dataOf(
    await api('POST', '/api/v1/vehicles', {
      cookie: state.fleetCookie,
      body: {
        ownerBusinessId: state.fleetBusinessId,
        registrationNumber: `RJ14DC${randomInt(1000, 9999)}`,
        bodyType: 'Open flatbed',
        maxCargoLengthM: 6.25,
        payloadKg: 9000,
        volumeM3: 40,
        packageCapacity: 100,
      },
    }),
    'compliance fixture vehicle',
  );
  const vehicleId = vehicle.id as string;
  const blocked = await api(
    'POST',
    `/api/v1/vehicles/${vehicleId}/demo-verification`,
    {
      cookie: state.fleetCookie,
    },
  );
  expect(errorOf(blocked)).toBe('VEHICLE_DOCUMENTS_REQUIRED');
  const intent = dataOf(
    await api('POST', `/api/v1/vehicles/${vehicleId}/document-upload-intents`, {
      cookie: state.fleetCookie,
      body: {
        documentType: 'REGISTRATION_CERTIFICATE',
        fileName: 'rc.png',
        mimeType: 'image/png',
        sizeBytes: 68,
        documentNumber: 'RJ14TEST1234',
      },
    }),
    'RC upload intent',
  );
  expect(intent.status).toBe('UPLOAD_PENDING');
  expect(intent.bucket).toBe(config.FLEET_DOCUMENT_BUCKET);
  const listed = dataOf(
    await api(
      'GET',
      `/api/v1/documents?businessId=${state.fleetBusinessId}&vehicleId=${vehicleId}`,
      {
        cookie: state.fleetCookie,
      },
    ),
    'fleet document list',
  ) as unknown as Record<string, unknown>[];
  expect(listed).toHaveLength(1);
  expect(listed[0]?.verificationStatus).toBe('UPLOAD_PENDING');
  const single = dataOf(
    await api('GET', `/api/v1/documents/${intent.documentId}`, {
      cookie: state.fleetCookie,
    }),
    'fleet document detail',
  );
  expect(single.id).toBe(intent.documentId);
  const outsider = await api(
    'GET',
    `/api/v1/documents?businessId=${state.fleetBusinessId}`,
    {
      cookie: state.vendorCookie,
    },
  );
  expect(outsider.status).toBe(403);
  const outsiderDetail = await api(
    'GET',
    `/api/v1/documents/${intent.documentId}`,
    {
      cookie: state.vendorCookie,
    },
  );
  expect([403, 404]).toContain(outsiderDetail.status);
  const premature = await api(
    'PATCH',
    `/api/v1/documents/${intent.documentId}/verification`,
    {
      cookie: state.fleetCookie,
      body: { status: 'VERIFIED' },
    },
  );
  expect(errorOf(premature)).toBe('DOCUMENT_NOT_REVIEWABLE');
  await seedDemoVehicleDocuments(vehicleId);
  const seeded = await pg.query(
    "select id from app.vehicle_documents where vehicle_id=$1 and status='DEMO_VERIFIED' limit 1",
    [vehicleId],
  );
  const repeatedReview = dataOf(
    await api('PATCH', `/api/v1/documents/${seeded.rows[0].id}/verification`, {
      cookie: state.fleetCookie,
      body: { status: 'VERIFIED' },
    }),
    'repeated simulated document verification',
  );
  expect(repeatedReview.verificationStatus).toBe('DEMO_VERIFIED');
  dataOf(
    await api('POST', `/api/v1/vehicles/${vehicleId}/demo-verification`, {
      cookie: state.fleetCookie,
    }),
    'complete document set',
  );
  dataOf(
    await api('POST', `/api/v1/vehicles/${vehicleId}/document-upload-intents`, {
      cookie: state.fleetCookie,
      body: {
        documentType: 'POLLUTION_UNDER_CONTROL',
        fileName: 'new-puc.png',
        mimeType: 'image/png',
        sizeBytes: 68,
        validUntil: new Date(Date.now() + 86_400_000)
          .toISOString()
          .slice(0, 10),
      },
    }),
    'pending PUC replacement',
  );
  const replacementBlocked = await api(
    'POST',
    `/api/v1/vehicles/${vehicleId}/demo-verification`,
    {
      cookie: state.fleetCookie,
    },
  );
  expect(errorOf(replacementBlocked)).toBe('VEHICLE_DOCUMENTS_REQUIRED');
}, 90_000);

it('a buyer can start an offer and the seller can counter it', async () => {
  const buyer = await signIn();
  const buyerBusiness = dataOf(
    await api('POST', '/api/v1/businesses', {
      cookie: buyer.cookie,
      body: {
        name: `Direct Buyer ${runId}`,
        kind: 'VENDOR',
        capabilities: ['BUYER'],
      },
    }),
    'direct buyer',
  );
  const lot = await pg.query(
    `insert into app.product_lots (public_ref,seller_business_id,title,unit_code,asking_price_minor,available_qty,minimum_order_qty,status,origin_location)
     values ($1,$2,'Direct trade lot','MT',250000,100,1,'PUBLISHED','{"city":"jaipur"}') returning id`,
    [`LOT-DIRECT-${runId}`, state.vendorBusinessId],
  );
  const offer = dataOf(
    await api('POST', '/api/v1/offers', {
      cookie: buyer.cookie,
      key: `buyer-offer-${runId}`,
      body: {
        lotId: lot.rows[0].id,
        buyerBusinessId: buyerBusiness.id,
        validUntil: new Date(Date.now() + 86_400_000).toISOString(),
        items: [
          { lotId: lot.rows[0].id, quantity: 10, unitPriceMinor: 240000 },
        ],
        message: 'Can you supply ten MT?',
      },
    }),
    'buyer offer',
  );
  expect(offer.status).toBe('OPEN');
  const listed = dataOf(
    await api('GET', `/api/v1/offers?businessId=${buyerBusiness.id}`, {
      cookie: buyer.cookie,
    }),
    'offer list alias',
  ) as unknown as Record<string, unknown>[];
  expect(listed.some((row) => row.id === offer.id)).toBe(true);
  const listedOffer = listed.find((row) => row.id === offer.id)!;
  expect(listedOffer).toMatchObject({
    buyer_business_name: `Direct Buyer ${runId}`,
    seller_business_name: `Race Vendor ${runId}`,
    lot_title: 'Direct trade lot',
    unit_code: 'MT',
  });
  expect((listedOffer.items as Record<string, unknown>[])[0]).toMatchObject({
    lot_title: 'Direct trade lot',
    unit_code: 'MT',
    quantity: '10.0000',
    unit_price_minor: '240000',
    line_total_minor: '2400000',
  });
  expect(listedOffer.agreedUnitPriceMinor).toBe('240000');
  expect(listedOffer.agreedQuantity).toBe('10.0000');
  expect(
    (listedOffer.termsSnapshot as Record<string, unknown>)?.totalMinor,
  ).toBe('2400000');
  expect(listedOffer.advanceDueMinor).toBe('480000');
  const firstMessage = dataOf(
    await api('POST', `/api/v1/offers/${offer.id}/messages`, {
      cookie: buyer.cookie,
      key: `buyer-message-${runId}`,
      body: { message: 'Can the truck collect on Monday?' },
    }),
    'buyer chat message',
  );
  const replayMessage = dataOf(
    await api('POST', `/api/v1/offers/${offer.id}/messages`, {
      cookie: buyer.cookie,
      key: `buyer-message-${runId}`,
      body: { message: 'Can the truck collect on Monday?' },
    }),
    'chat replay',
  );
  expect(replayMessage.id).toBe(firstMessage.id);
  const secondMessage = dataOf(
    await api('POST', `/api/v1/offers/${offer.id}/messages`, {
      cookie: state.vendorCookie,
      key: `seller-message-${runId}`,
      body: { message: 'Yes, Monday works.' },
    }),
    'seller chat message',
  );
  const messages = dataOf(
    await api('GET', `/api/v1/offers/${offer.id}/messages`, {
      cookie: state.vendorCookie,
    }),
    'offer chat',
  ) as unknown as Record<string, unknown>[];
  expect(messages.map((row) => row.id)).toEqual([
    firstMessage.id,
    secondMessage.id,
  ]);
  const privateMessage = await api(
    'GET',
    `/api/v1/offers/${offer.id}/messages`,
    { cookie: state.fleetCookie },
  );
  expect(privateMessage.status).toBe(404);
  const deniedMessage = await api(
    'POST',
    `/api/v1/offers/${offer.id}/messages`,
    {
      cookie: state.fleetCookie,
      key: `fleet-message-${runId}`,
      body: { message: 'Outsider' },
    },
  );
  expect(deniedMessage.status).toBe(404);
  const incoming = dataOf(
    await api(
      'GET',
      `/api/v1/offers/open?businessId=${state.vendorBusinessId}`,
      {
        cookie: state.vendorCookie,
      },
    ),
    'seller incoming offers',
  ) as unknown as Record<string, unknown>[];
  expect(incoming.some((row) => row.id === offer.id)).toBe(true);
  const detail = dataOf(
    await api('GET', `/api/v1/offers/${offer.id}`, {
      cookie: state.vendorCookie,
    }),
    'offer detail',
  );
  expect(
    (detail.versions as Record<string, unknown>[])[0]?.terms_snapshot,
  ).toMatchObject({ message: 'Can you supply ten MT?' });
  expect((detail.messages as Record<string, unknown>[]).length).toBe(2);
  const counter = dataOf(
    await api('POST', `/api/v1/offers/${offer.id}/respond`, {
      cookie: state.vendorCookie,
      key: `buyer-offer-counter-${runId}`,
      body: {
        responseType: 'COUNTEROFFER',
        items: [
          { lotId: lot.rows[0].id, quantity: 10, unitPriceMinor: 245000 },
        ],
      },
    }),
    'seller counter',
  );
  expect(counter.status).toBe('COUNTERED');
}, 90_000);

it('a multi-lot offer preserves countered terms and reserves every lot once', async () => {
  const buyer = await signIn();
  const buyerBusiness = dataOf(
    await api('POST', '/api/v1/businesses', {
      cookie: buyer.cookie,
      body: {
        name: `Multi-lot Buyer ${runId}`,
        kind: 'VENDOR',
        capabilities: ['BUYER'],
      },
    }),
    'multi-lot buyer',
  );
  const lots = await pg.query(
    `insert into app.product_lots (public_ref,seller_business_id,title,unit_code,asking_price_minor,available_qty,minimum_order_qty,status,origin_location)
     values ($1,$3,'Multi-lot A','KG',10000,100,1,'PUBLISHED','{"city":"jaipur"}'),
            ($2,$3,'Multi-lot B','KG',20000,100,1,'PUBLISHED','{"city":"jaipur"}') returning id`,
    [`LOT-MULTI-A-${runId}`, `LOT-MULTI-B-${runId}`, state.vendorBusinessId],
  );
  const [first, second] = lots.rows.map((row) => row.id as string);
  const created = dataOf(
    await api('POST', '/api/v1/offers', {
      cookie: state.vendorCookie,
      key: `multi-offer-${runId}`,
      body: {
        lotId: first,
        buyerBusinessId: buyerBusiness.id,
        validUntil: new Date(Date.now() + 86_400_000).toISOString(),
        items: [
          { lotId: first, quantity: 2, unitPriceMinor: 9000 },
          { lotId: second, quantity: 3, unitPriceMinor: 19000 },
        ],
      },
    }),
    'multi-lot offer',
  );
  expect(created.total_minor).toBe('75000');
  dataOf(
    await api('POST', `/api/v1/offers/${created.id}/publish`, {
      cookie: state.vendorCookie,
      key: `multi-publish-${runId}`,
    }),
    'multi-lot publish',
  );
  const counter = dataOf(
    await api('POST', `/api/v1/offers/${created.id}/respond`, {
      cookie: buyer.cookie,
      key: `multi-counter-${runId}`,
      body: {
        responseType: 'COUNTEROFFER',
        items: [
          { lotId: first, quantity: 2, unitPriceMinor: 8500 },
          { lotId: second, quantity: 3, unitPriceMinor: 18000 },
        ],
      },
    }),
    'multi-lot counter',
  );
  expect(counter.total_minor).toBe('71000');
  dataOf(
    await api('POST', `/api/v1/offers/${created.id}/respond`, {
      cookie: state.vendorCookie,
      key: `multi-accept-${runId}`,
      body: { responseType: 'ACCEPT' },
    }),
    'multi-lot accept',
  );
  const proforma = dataOf(
    await api('GET', `/api/v1/offers/${created.id}`, {
      cookie: state.vendorCookie,
    }),
    'multi-lot proforma',
  );
  expect(proforma.agreedUnitPriceMinor).toBeNull();
  expect(proforma.advanceDueMinor).toBe('14200');
  expect(proforma.items as Record<string, unknown>[]).toHaveLength(2);
  expect((proforma.termsSnapshot as Record<string, unknown>)?.totalMinor).toBe(
    '71000',
  );
  const order = dataOf(
    await api('POST', `/api/v1/offers/${created.id}/convert-to-order`, {
      cookie: buyer.cookie,
      key: `multi-convert-${runId}`,
      body: { destination: { city: 'Jaipur' } },
    }),
    'multi-lot conversion',
  );
  expect(order.goods_subtotal_minor).toBe('71000');
  const lines = await pg.query(
    'select lot_id,quantity,unit_price_minor from app.order_items where order_id=$1 order by lot_id',
    [order.id],
  );
  expect(lines.rows).toHaveLength(2);
  const balance = await pg.query(
    'select id,available_qty from app.product_lots where id=any($1::uuid[])',
    [[first, second]],
  );
  expect(balance.rows.map((row) => Number(row.available_qty)).sort()).toEqual([
    97, 98,
  ]);
}, 120_000);

it('requires an explicit acting business for dual-party offers and rejects same-business trade', async () => {
  const buyerBusiness = { id: state.buyerBusinessId };
  const body = {
    lotId: state.lotId,
    buyerBusinessId: buyerBusiness.id,
    validUntil: new Date(Date.now() + 86_400_000).toISOString(),
    items: [{ lotId: state.lotId, quantity: 800, unitPriceMinor: 27000 }],
  };
  const ambiguous = await api('POST', '/api/v1/offers', {
    cookie: state.vendorCookie,
    key: `dual-ambiguous-${runId}`,
    body,
  });
  expect(errorOf(ambiguous)).toBe('BUSINESS_ID_REQUIRED');
  const buyerOffer = dataOf(
    await api('POST', '/api/v1/offers', {
      cookie: state.vendorCookie,
      key: `dual-buyer-${runId}`,
      body: { ...body, proposedByBusinessId: buyerBusiness.id },
    }),
    'explicit buyer offer',
  );
  expect(buyerOffer).toMatchObject({
    proposed_by_business_id: buyerBusiness.id,
    status: 'OPEN',
  });
  const ambiguousResponse = await api(
    'POST',
    `/api/v1/offers/${buyerOffer.id}/respond`,
    {
      cookie: state.vendorCookie,
      key: `dual-response-ambiguous-${runId}`,
      body: { responseType: 'REJECT' },
    },
  );
  expect(errorOf(ambiguousResponse)).toBe('BUSINESS_ID_REQUIRED');
  const wrongResponse = await api(
    'POST',
    `/api/v1/offers/${buyerOffer.id}/respond`,
    {
      cookie: state.vendorCookie,
      key: `dual-response-wrong-${runId}`,
      body: { responseType: 'REJECT', businessId: buyerBusiness.id },
    },
  );
  expect(errorOf(wrongResponse)).toBe('WRONG_OFFER_ACTOR');
  const sellerResponse = dataOf(
    await api('POST', `/api/v1/offers/${buyerOffer.id}/respond`, {
      cookie: state.vendorCookie,
      key: `dual-response-seller-${runId}`,
      body: { responseType: 'REJECT', businessId: state.vendorBusinessId },
    }),
    'explicit seller response',
  );
  expect(sellerResponse.status).toBe('REJECTED');
  const selfCart = await api('PUT', `/api/v1/cart/items/${state.lotId}`, {
    cookie: state.vendorCookie,
    body: { buyerBusinessId: state.vendorBusinessId, quantity: 800 },
  });
  expect(errorOf(selfCart)).toBe('SELF_TRADE');
  const selfOrder = await api('POST', '/api/v1/orders', {
    cookie: state.vendorCookie,
    key: `self-order-${runId}`,
    body: {
      buyerBusinessId: state.vendorBusinessId,
      items: [{ lotId: state.lotId, quantity: 800 }],
      destination: { city: 'Jaipur' },
    },
  });
  expect(errorOf(selfOrder)).toBe('SELF_TRADE');
  const vendorUserId = dataOf(
    await api('GET', '/api/v1/me', { cookie: state.vendorCookie }),
    'dual-member profile',
  ).userId as string;
  const client = await pg.connect();
  try {
    await client.query('begin');
    const cart = await client.query(
      `insert into app.carts (buyer_business_id,auth_user_id) values ($1,$2)
       on conflict (buyer_business_id,auth_user_id) do update set updated_at=now() returning id`,
      [state.vendorBusinessId, vendorUserId],
    );
    await expect(
      client.query(
        'insert into app.cart_items (cart_id,lot_id,quantity) values ($1,$2,800)',
        [cart.rows[0].id, state.lotId],
      ),
    ).rejects.toMatchObject({ code: '23514' });
    await client.query('rollback');
    await client.query('begin');
    const order = await client.query(
      `insert into app.orders (public_ref,buyer_business_id,goods_subtotal_minor,total_minor,advance_due_minor)
       values ($1,$2,27000,27000,5400) returning id`,
      [`ORD-SELF-${runId}`, state.vendorBusinessId],
    );
    await expect(
      client.query(
        `insert into app.order_items
       (order_id,seller_business_id,lot_id,title_snapshot,unit_code,quantity,unit_price_minor,line_total_minor)
       values ($1,$2,$3,'Race lot','KG',1,27000,27000)`,
        [order.rows[0].id, state.vendorBusinessId, state.lotId],
      ),
    ).rejects.toMatchObject({ code: '23514' });
  } finally {
    await client.query('rollback');
    client.release();
  }
}, 120_000);

it('driver arrival is persisted before freight handover and replay does not create another event', async () => {
  const fleetUser = await pg.query(
    "select auth_user_id from app.business_memberships where business_id=$1 and role='OWNER' limit 1",
    [state.fleetBusinessId],
  );
  const trip = await pg.query(
    `insert into app.trips (public_ref,owner_business_id,planned_start_at,planned_end_at,status)
     values ($1,$2,now()-interval '1 hour',now()+interval '1 hour','ACKNOWLEDGED') returning id`,
    [`TRP-ARRIVAL-${runId}`, state.fleetBusinessId],
  );
  const tripId = trip.rows[0].id as string;
  await pg.query(
    `insert into app.driver_assignments
       (trip_id,driver_id,vehicle_id,status,acknowledgement_due_at,acknowledged_at,assigned_by)
     values ($1,$2,$3,'ACKNOWLEDGED',now()+interval '1 hour',now()-interval '10 minutes',$4)`,
    [tripId, state.driverId, state.vehicleId, fleetUser.rows[0].auth_user_id],
  );
  const body = {
    clientEventId: randomUUID(),
    capturedAt: new Date(Date.now() - 60_000).toISOString(),
    position: { latitude: 26.9124, longitude: 75.7873, accuracyM: 12 },
  };
  const path = `/api/v1/driver/trips/${tripId}/arrival`;
  const denied = await api('POST', path, { cookie: state.vendorCookie, body });
  expect(denied.status).toBe(403);
  const first = await api('POST', path, { cookie: state.driverCookie, body });
  expect(first.status, first.raw).toBe(201);
  const recorded = dataOf(first, 'first arrival');
  expect(recorded).toMatchObject({ tripId, replayed: false });
  const replay = await api('POST', path, { cookie: state.driverCookie, body });
  expect(replay.status, replay.raw).toBe(200);
  expect(dataOf(replay, 'arrival replay')).toMatchObject({
    id: recorded.id,
    replayed: true,
  });
  const conflict = await api('POST', path, {
    cookie: state.driverCookie,
    body: { ...body, position: { ...body.position, accuracyM: 13 } },
  });
  expect(errorOf(conflict)).toBe('ARRIVAL_EVENT_CONFLICT');
  const wrongStop = await api('POST', path, {
    cookie: state.driverCookie,
    body: { ...body, clientEventId: randomUUID(), consignmentId: randomUUID() },
  });
  expect(wrongStop.status).toBe(404);
  const evidence = await pg.query(
    "select count(*)::int as count from app.trip_events where trip_id=$1 and kind='DRIVER_ARRIVED'",
    [tripId],
  );
  expect(evidence.rows[0].count).toBe(1);
  const stateAfter = await pg.query(
    'select status from app.trips where id=$1',
    [tripId],
  );
  expect(stateAfter.rows[0].status).toBe('ACKNOWLEDGED');
  await pg.query("update app.trips set status='IN_PROGRESS' where id=$1", [
    tripId,
  ]);
  const lateReplay = await api('POST', path, {
    cookie: state.driverCookie,
    body,
  });
  expect(lateReplay.status, lateReplay.raw).toBe(200);
  expect(dataOf(lateReplay, 'late arrival replay').id).toBe(recorded.id);
  const oldCapturedAt = new Date(Date.now() - 25 * 3_600_000).toISOString();
  await pg.query(
    `update app.trip_events set details=jsonb_set(details,'{capturedAt}',to_jsonb($2::text))
     where id=$1`,
    [recorded.id, oldCapturedAt],
  );
  await pg.query(
    `update app.driver_assignments set acknowledged_at=now()-interval '26 hours'
     where trip_id=$1 and driver_id=$2`,
    [tripId, state.driverId],
  );
  const oldReplay = await api('POST', path, {
    cookie: state.driverCookie,
    body: { ...body, capturedAt: oldCapturedAt },
  });
  expect(oldReplay.status, oldReplay.raw).toBe(200);
  expect(dataOf(oldReplay, 'old arrival replay').id).toBe(recorded.id);
  const oldNew = await api('POST', path, {
    cookie: state.driverCookie,
    body: { ...body, clientEventId: randomUUID(), capturedAt: oldCapturedAt },
  });
  expect(errorOf(oldNew)).toBe('ARRIVAL_TIME_WINDOW');
  const lateNew = await api('POST', path, {
    cookie: state.driverCookie,
    body: { ...body, clientEventId: randomUUID() },
  });
  expect(errorOf(lateNew)).toBe('INVALID_TRIP_STATE');
}, 120_000);

it('pickup readiness distinguishes order, freight, cargo and code without exposing the code', async () => {
  const fleetUser = await pg.query(
    "select auth_user_id from app.business_memberships where business_id=$1 and role='OWNER' limit 1",
    [state.fleetBusinessId],
  );
  const order = await pg.query(
    `insert into app.orders (public_ref,buyer_business_id,goods_subtotal_minor,total_minor,advance_due_minor)
     values ($1,$2,27000,27000,5400) returning id`,
    [`ORD-READINESS-${runId}`, state.buyerBusinessId],
  );
  const cargo = await pg.query(
    `insert into app.consignments (public_ref,order_id,seller_business_id,status,is_cargo_ready)
     values ($1,$2,$3,'ASSIGNED',false) returning id`,
    [`CON-READINESS-${runId}`, order.rows[0].id, state.vendorBusinessId],
  );
  const consignmentId = cargo.rows[0].id as string;
  const invitationPath = `/api/v1/orders/${order.rows[0].id}/freight-quote-invitations`;
  expect(
    dataOf(
      await api('GET', invitationPath, { cookie: state.vendorCookie }),
      'buyer quote invitations',
    ),
  ).toEqual([]);
  expect(
    (await api('GET', invitationPath, { cookie: state.fleetCookie })).status,
  ).toBe(404);
  const trip = await pg.query(
    `insert into app.trips (public_ref,owner_business_id,planned_start_at,planned_end_at,status)
     values ($1,$2,now()-interval '1 hour',now()+interval '1 hour','ACKNOWLEDGED') returning id`,
    [`TRP-READINESS-${runId}`, state.fleetBusinessId],
  );
  const tripId = trip.rows[0].id as string;
  await pg.query(
    'insert into app.trip_consignments (trip_id,consignment_id) values ($1,$2)',
    [tripId, consignmentId],
  );
  await pg.query(
    `insert into app.driver_assignments
       (trip_id,driver_id,vehicle_id,status,acknowledgement_due_at,acknowledged_at,assigned_by)
     values ($1,$2,$3,'ACKNOWLEDGED',now()+interval '1 hour',now()-interval '10 minutes',$4)`,
    [tripId, state.driverId, state.vehicleId, fleetUser.rows[0].auth_user_id],
  );
  const path = `/api/v1/driver/trips/${tripId}/pickup-readiness`;
  const sellerPath = `/api/v1/consignments/${consignmentId}/pickup-code-readiness`;
  expect((await api('GET', path, { cookie: state.vendorCookie })).status).toBe(
    403,
  );
  expect(
    (await api('GET', sellerPath, { cookie: state.fleetCookie })).status,
  ).toBe(403);
  const placed = dataOf(
    await api('GET', path, { cookie: state.driverCookie }),
    'placed pickup readiness',
  );
  expect(
    (
      placed.consignments as Array<{ blockers: Array<{ code: string }> }>
    )[0]!.blockers.map((b) => b.code),
  ).toContain('ORDER_NOT_CONFIRMED');
  expect(
    (
      placed.consignments as Array<{ blockers: Array<{ code: string }> }>
    )[0]!.blockers.map((b) => b.code),
  ).not.toContain('FREIGHT_NOT_ACCEPTED');
  await pg.query("update app.orders set status='CONFIRMED' where id=$1", [
    order.rows[0].id,
  ]);
  await pg.query(
    'update app.consignments set is_cargo_ready=true,weight_kg=1000,package_count=10 where id=$1',
    [consignmentId],
  );
  const loadPath = `/api/v1/driver/trips/${tripId}/load-events`;
  const loadBody = {
    consignmentId,
    kind: 'LOAD',
    actualWeightKg: 1000,
    actualPackageCount: 10,
    evidenceId: randomUUID(),
  };
  const awaitingFreight = dataOf(
    await api('GET', path, { cookie: state.driverCookie }),
    'awaiting freight',
  );
  expect(
    (
      awaitingFreight.consignments as Array<{
        blockers: Array<{ code: string }>;
        canIssueCode: boolean;
      }>
    )[0]!.blockers.map((b) => b.code),
  ).toContain('FREIGHT_PRICE_REQUIRED');
  expect(
    (awaitingFreight.consignments as Array<{ canIssueCode: boolean }>)[0]!
      .canIssueCode,
  ).toBe(false);
  expect(
    dataOf(
      await api('GET', sellerPath, { cookie: state.vendorCookie }),
      'seller missing quote',
    ),
  ).toMatchObject({
    quoteState: 'AWAITING_FLEET',
    canIssueCode: false,
    blocker: { code: 'FREIGHT_PRICE_REQUIRED', responsibleRole: 'BUYER' },
  });
  expect(
    errorOf(
      await api('POST', `/api/v1/consignments/${consignmentId}/pickup-code`, {
        cookie: state.vendorCookie,
      }),
    ),
  ).toBe('FREIGHT_NOT_ACCEPTED');
  expect(
    errorOf(
      await api('POST', loadPath, {
        cookie: state.driverCookie,
        body: loadBody,
      }),
    ),
  ).toBe('FREIGHT_NOT_ACCEPTED');
  await pg.query(
    `insert into app.freight_estimates
       (consignment_id,amount_minor,source,carrier_business_id,quote_terms,expires_at,accepted_at)
     values ($1,50000,'CARRIER_QUOTE',$2,'Test carrier quote',now()+interval '1 day',now())`,
    [consignmentId, state.fleetBusinessId],
  );
  const secondCargo = await pg.query(
    `insert into app.consignments (public_ref,order_id,seller_business_id,status,is_cargo_ready)
     values ($1,$2,$3,'ASSIGNED',true) returning id`,
    [`CON-READINESS-SECOND-${runId}`, order.rows[0].id, state.vendorBusinessId],
  );
  const orderScope = dataOf(
    await api('GET', path, { cookie: state.driverCookie }),
    'order-wide freight',
  );
  expect(
    (orderScope.consignments as Array<{ freightAccepted: boolean }>)[0]!
      .freightAccepted,
  ).toBe(false);
  expect(
    (orderScope.consignments as Array<{ quoteState: string }>)[0]!.quoteState,
  ).toBe('AWAITING_FLEET');
  const pendingQuote = await pg.query(
    `insert into app.freight_estimates
       (consignment_id,amount_minor,source,carrier_business_id,quote_terms,expires_at)
     values ($1,50000,'CARRIER_QUOTE',$2,'Second carrier quote',now()+interval '1 day') returning id`,
    [secondCargo.rows[0].id, state.fleetBusinessId],
  );
  const awaitingBuyer = dataOf(
    await api('GET', path, { cookie: state.driverCookie }),
    'buyer acceptance',
  );
  expect(
    (
      awaitingBuyer.consignments as Array<{
        quoteState: string;
        blockers: Array<{ code: string }>;
      }>
    )[0]!,
  ).toMatchObject({ quoteState: 'AWAITING_BUYER' });
  expect(
    (
      awaitingBuyer.consignments as Array<{ blockers: Array<{ code: string }> }>
    )[0]!.blockers.map((b) => b.code),
  ).toContain('FREIGHT_NOT_ACCEPTED');
  expect(
    dataOf(
      await api('GET', sellerPath, { cookie: state.vendorCookie }),
      'seller awaiting buyer',
    ),
  ).toMatchObject({
    quoteState: 'AWAITING_BUYER',
    canIssueCode: false,
    blocker: { code: 'FREIGHT_NOT_ACCEPTED', responsibleRole: 'BUYER' },
  });
  await pg.query(
    'update app.freight_estimates set accepted_at=now() where id=$1',
    [pendingQuote.rows[0].id],
  );
  const accepted = dataOf(
    await api('GET', path, { cookie: state.driverCookie }),
    'accepted freight',
  );
  expect(
    (accepted.consignments as Array<{ canIssueCode: boolean }>)[0]!
      .canIssueCode,
  ).toBe(true);
  expect(
    dataOf(
      await api('GET', sellerPath, { cookie: state.vendorCookie }),
      'seller accepted quote',
    ),
  ).toMatchObject({
    quoteState: 'ACCEPTED',
    assignmentReady: true,
    canIssueCode: true,
    blocker: null,
  });
  const issued = dataOf(
    await api('POST', `/api/v1/consignments/${consignmentId}/pickup-code`, {
      cookie: state.vendorCookie,
    }),
    'seller pickup code',
  );
  const challenge = dataOf(
    await api('GET', path, { cookie: state.driverCookie }),
    'active pickup challenge',
  );
  expect(
    (
      challenge.consignments as Array<{
        challengeState: string;
        canVerifyCode: boolean;
      }>
    )[0],
  ).toMatchObject({ challengeState: 'ACTIVE', canVerifyCode: true });
  expect(JSON.stringify(challenge)).not.toContain('code_hash');
  expect(JSON.stringify(challenge)).not.toContain('pickupHash');
  expect(
    errorOf(
      await api('POST', loadPath, {
        cookie: state.driverCookie,
        body: loadBody,
      }),
    ),
  ).toBe('PICKUP_CODE_REQUIRED');
  dataOf(
    await api(
      'POST',
      `/api/v1/driver/trips/${tripId}/consignments/${consignmentId}/verify-pickup-otp`,
      { cookie: state.driverCookie, body: { otp: issued.code } },
    ),
    'driver pickup verification',
  );
  const verified = dataOf(
    await api('GET', path, { cookie: state.driverCookie }),
    'verified pickup',
  );
  expect(verified.canDepart).toBe(true);
  expect(
    (verified.consignments as Array<{ canLoad: boolean }>)[0]!.canLoad,
  ).toBe(true);
  expect(
    (verified.consignments as Array<{ challengeState: string }>)[0]!
      .challengeState,
  ).toBe('VERIFIED');
  await pg.query(
    "update app.freight_estimates set superseded_at=now() where consignment_id=$1 and source='CARRIER_QUOTE'",
    [consignmentId],
  );
  expect(
    errorOf(
      await api('POST', loadPath, {
        cookie: state.driverCookie,
        body: loadBody,
      }),
    ),
  ).toBe('FREIGHT_NOT_ACCEPTED');
  expect(
    errorOf(
      await api('POST', `/api/v1/driver/trips/${tripId}/start`, {
        cookie: state.driverCookie,
      }),
    ),
  ).toBe('FREIGHT_NOT_ACCEPTED');
}, 120_000);

it('shipment contacts snapshot business defaults and buyer override with audited updates', async () => {
  const pickup = await api(
    'PUT',
    `/api/v1/businesses/${state.vendorBusinessId}/operation-contacts/PICKUP`,
    {
      cookie: state.vendorCookie,
      body: { contactName: 'Seller Dispatch', contactPhone: '98765 43210' },
    },
  );
  expect(pickup.status, pickup.raw).toBe(200);
  const delivery = await api(
    'PUT',
    `/api/v1/businesses/${state.buyerBusinessId}/operation-contacts/DELIVERY`,
    {
      cookie: state.vendorCookie,
      body: { contactName: 'Buyer Receiver', contactPhone: '+919876543211' },
    },
  );
  expect(delivery.status, delivery.raw).toBe(200);
  expect(
    errorOf(
      await api(
        'PUT',
        `/api/v1/businesses/${state.vendorBusinessId}/operation-contacts/PICKUP`,
        {
          cookie: state.vendorCookie,
          body: { contactName: 'Bad Contact', contactPhone: 'not a phone' },
        },
      ),
    ),
  ).toBe('VALIDATION_ERROR');
  const lot = await pg.query(
    `insert into app.product_lots (public_ref,seller_business_id,title,unit_code,asking_price_minor,available_qty,minimum_order_qty,status,origin_location)
     values ($1,$2,'Contact lot','KG',10000,100,1,'PUBLISHED',$3) returning id`,
    [
      `LOT-CONTACT-${runId}`,
      state.vendorBusinessId,
      JSON.stringify({ city: 'Jaipur', contactPhone: '+911111111111' }),
    ],
  );
  const placed = dataOf(
    await api('POST', '/api/v1/orders', {
      cookie: state.vendorCookie,
      key: `contact-order-${runId}`,
      body: {
        buyerBusinessId: state.buyerBusinessId,
        items: [{ lotId: lot.rows[0].id, quantity: 2 }],
        destination: {
          city: 'Jodhpur',
          contactPhone: 'invalid location value',
        },
        deliveryContact: {
          contactName: 'Site Receiver',
          contactPhone: '+919876543212',
        },
      },
    }),
    'contact order',
  );
  const detail = dataOf(
    await api('GET', `/api/v1/orders/${placed.id}`, {
      cookie: state.vendorCookie,
    }),
    'contact order detail',
  );
  const cargo = (
    detail.consignments as Array<{
      id: string;
      origin: Record<string, unknown>;
      destination: Record<string, unknown>;
    }>
  )[0]!;
  expect(cargo.origin).toMatchObject({
    contactName: 'Seller Dispatch',
    contactPhone: '+919876543210',
    contactSource: 'BUSINESS_DEFAULT',
    contactPhoneVerification: 'UNVERIFIED',
  });
  expect(cargo.destination).toMatchObject({
    contactName: 'Site Receiver',
    contactPhone: '+919876543212',
    contactSource: 'BOOKING_OVERRIDE',
    contactPhoneVerification: 'UNVERIFIED',
  });
  const changed = await api(
    'PUT',
    `/api/v1/consignments/${cargo.id}/contacts/PICKUP`,
    {
      cookie: state.vendorCookie,
      body: {
        contactName: 'New Seller Dispatcher',
        contactPhone: '98765 43213',
      },
    },
  );
  expect(changed.status, changed.raw).toBe(200);
  expect(dataOf(changed, 'updated pickup contact').changed).toBe(true);
  const replay = dataOf(
    await api('PUT', `/api/v1/consignments/${cargo.id}/contacts/PICKUP`, {
      cookie: state.vendorCookie,
      body: {
        contactName: 'New Seller Dispatcher',
        contactPhone: '+919876543213',
      },
    }),
    'repeated contact update',
  );
  expect(replay.changed).toBe(false);
  expect(
    (
      await api('PUT', `/api/v1/consignments/${cargo.id}/contacts/PICKUP`, {
        cookie: state.fleetCookie,
        body: { contactName: 'Intruder', contactPhone: '+919876543214' },
      })
    ).status,
  ).toBe(404);
  const changes = await pg.query(
    'select count(*)::int as count from app.consignment_contact_changes where consignment_id=$1',
    [cargo.id],
  );
  expect(changes.rows[0].count).toBe(1);
  await api(
    'PUT',
    `/api/v1/businesses/${state.vendorBusinessId}/operation-contacts/PICKUP`,
    {
      cookie: state.vendorCookie,
      body: { contactName: 'Future Dispatcher', contactPhone: '+919876543215' },
    },
  );
  const after = dataOf(
    await api('GET', `/api/v1/orders/${placed.id}`, {
      cookie: state.vendorCookie,
    }),
    'unchanged historical contact',
  );
  expect(
    (after.consignments as Array<{ origin: Record<string, unknown> }>)[0]!
      .origin.contactName,
  ).toBe('New Seller Dispatcher');
}, 120_000);

it('driver location batches replay once and stay private to driver and fleet', async () => {
  const fleetUser = await pg.query(
    "select auth_user_id from app.business_memberships where business_id=$1 and role='OWNER' limit 1",
    [state.fleetBusinessId],
  );
  const trip = await pg.query(
    `insert into app.trips (public_ref,owner_business_id,planned_start_at,planned_end_at,status)
     values ($1,$2,now()-interval '1 hour',now()+interval '1 hour','IN_PROGRESS') returning id`,
    [`TRP-LOCATION-${runId}`, state.fleetBusinessId],
  );
  const tripId = trip.rows[0].id as string;
  await pg.query(
    `insert into app.driver_assignments
       (trip_id,driver_id,vehicle_id,status,acknowledgement_due_at,acknowledged_at,assigned_by)
     values ($1,$2,$3,'ACKNOWLEDGED',now()+interval '1 hour',now()-interval '10 minutes',$4)`,
    [tripId, state.driverId, state.vehicleId, fleetUser.rows[0].auth_user_id],
  );
  const event = {
    clientEventId: randomUUID(),
    latitude: 26.912412345,
    longitude: 75.787312345,
    accuracyM: 12.345,
    capturedAt: new Date(Date.now() - 60_000).toISOString(),
  };
  const body = { events: [event] };
  const first = dataOf(
    await api('POST', `/api/v1/driver/trips/${tripId}/location/batch`, {
      cookie: state.driverCookie,
      body,
    }),
    'first location batch',
  );
  expect(first).toMatchObject({
    acceptedCount: 1,
    insertedCount: 1,
    replayedCount: 0,
  });
  const replay = dataOf(
    await api('POST', `/api/v1/driver/trips/${tripId}/location/batch`, {
      cookie: state.driverCookie,
      body,
    }),
    'replayed location batch',
  );
  expect(replay).toMatchObject({
    acceptedCount: 1,
    insertedCount: 0,
    replayedCount: 1,
  });
  const mismatch = await api(
    'POST',
    `/api/v1/driver/trips/${tripId}/location/batch`,
    {
      cookie: state.driverCookie,
      body: { events: [{ ...event, latitude: 27 }] },
    },
  );
  expect(mismatch.status).toBe(409);
  const fleet = dataOf(
    await api('GET', `/api/v1/trips/${tripId}/location`, {
      cookie: state.fleetCookie,
    }),
    'fleet location',
  );
  expect((fleet.latest as Record<string, unknown>).driver_id).toBe(
    state.driverId,
  );
  const driver = dataOf(
    await api('GET', `/api/v1/driver/trips/${tripId}/location`, {
      cookie: state.driverCookie,
    }),
    'driver location',
  );
  expect(driver.stale).toBe(false);
  const oldCapturedAt = new Date(Date.now() - 25 * 3_600_000).toISOString();
  await pg.query(
    `update app.driver_location_pings
     set captured_at=$2,expires_at=$2::timestamptz+interval '168 hours'
     where client_event_id=$1`,
    [event.clientEventId, oldCapturedAt],
  );
  await pg.query(
    `update app.driver_assignments set acknowledged_at=now()-interval '26 hours'
     where trip_id=$1 and driver_id=$2`,
    [tripId, state.driverId],
  );
  const oldReplay = dataOf(
    await api('POST', `/api/v1/driver/trips/${tripId}/location/batch`, {
      cookie: state.driverCookie,
      body: { events: [{ ...event, capturedAt: oldCapturedAt }] },
    }),
    'old location replay',
  );
  expect(oldReplay).toMatchObject({ insertedCount: 0, replayedCount: 1 });
  const oldNew = await api(
    'POST',
    `/api/v1/driver/trips/${tripId}/location/batch`,
    {
      cookie: state.driverCookie,
      body: {
        events: [
          { ...event, clientEventId: randomUUID(), capturedAt: oldCapturedAt },
        ],
      },
    },
  );
  expect(errorOf(oldNew)).toBe('LOCATION_TIME_WINDOW');
  const vendor = await api('GET', `/api/v1/trips/${tripId}/location`, {
    cookie: state.vendorCookie,
  });
  expect(vendor.status).toBe(404);
  const submitted = await pg.query(
    `insert into app.trip_events (trip_id,actor_user_id,kind)
     values ($1,$2,'DELIVERY_SUBMITTED') returning created_at`,
    [tripId, fleetUser.rows[0].auth_user_id],
  );
  await pg.query(
    "update app.trips set status='DELIVERY_PENDING_CONFIRMATION' where id=$1",
    [tripId],
  );
  const submittedAt = new Date(submitted.rows[0].created_at).getTime();
  const offlineEvent = {
    ...event,
    clientEventId: randomUUID(),
    capturedAt: new Date(submittedAt - 1000).toISOString(),
  };
  const offline = dataOf(
    await api('POST', `/api/v1/driver/trips/${tripId}/location/batch`, {
      cookie: state.driverCookie,
      body: { events: [offlineEvent] },
    }),
    'offline pre-delivery location',
  );
  expect(offline.insertedCount).toBe(1);
  const retained = await pg.query(
    'select captured_at,received_at,expires_at from app.driver_location_pings where client_event_id=$1',
    [offlineEvent.clientEventId],
  );
  expect(
    new Date(retained.rows[0].expires_at).getTime() -
      new Date(retained.rows[0].captured_at).getTime(),
  ).toBe(7 * 24 * 60 * 60_000);
  const afterDelivery = await api(
    'POST',
    `/api/v1/driver/trips/${tripId}/location/batch`,
    {
      cookie: state.driverCookie,
      body: {
        events: [
          {
            ...event,
            clientEventId: randomUUID(),
            capturedAt: new Date(submittedAt + 1000).toISOString(),
          },
        ],
      },
    },
  );
  expect(errorOf(afterDelivery)).toBe('LOCATION_AFTER_DELIVERY');
}, 120_000);

it('stores seller-declared pack conversions and leaves missing values unknown', async () => {
  const created = dataOf(
    await api('POST', '/api/v1/lots', {
      cookie: state.vendorCookie,
      body: {
        sellerBusinessId: state.vendorBusinessId,
        title: `Packed lot ${runId}`,
        unitCode: 'KG',
        unitsPerPack: 25,
        askingPriceMinor: 10000,
        availableQty: 100,
        minimumOrderQty: 1,
      },
    }),
    'packed lot',
  );
  expect(created.units_per_pack).toBe('25.0000');
  const lotId = created.id as string;
  const cleared = dataOf(
    await api('PUT', `/api/v1/lots/${lotId}/pack-size`, {
      cookie: state.vendorCookie,
      body: { unitsPerPack: null },
    }),
    'cleared pack',
  );
  expect(cleared.units_per_pack).toBeNull();
  const updated = dataOf(
    await api('PUT', `/api/v1/lots/${lotId}/pack-size`, {
      cookie: state.vendorCookie,
      body: { unitsPerPack: 12.5 },
    }),
    'updated pack',
  );
  expect(updated.units_per_pack).toBe('12.5000');
  expect(
    (
      await api('PUT', `/api/v1/lots/${lotId}/pack-size`, {
        cookie: state.vendorCookie,
        body: { unitsPerPack: 0 },
      })
    ).status,
  ).toBe(400);
  expect(
    (
      await api('PUT', `/api/v1/lots/${lotId}/pack-size`, {
        cookie: state.fleetCookie,
        body: { unitsPerPack: 10 },
      })
    ).status,
  ).toBe(404);
  const legacy = dataOf(
    await api('GET', `/api/v1/lots/${state.lotId}`, {
      cookie: state.vendorCookie,
    }),
    'legacy lot',
  );
  expect(legacy.units_per_pack).toBeNull();
}, 120_000);

it('reorders mixed sellers atomically and rejects changed terms without partial cart writes', async () => {
  const vendorUserId = dataOf(
    await api('GET', '/api/v1/me', {
      cookie: state.vendorCookie,
    }),
    'reorder vendor profile',
  ).userId as string;
  const secondSeller = await pg.query(
    `insert into app.businesses (public_ref,name,kind,created_by)
     values ($1,$2,'VENDOR',$3) returning id`,
    [`BIZ-REORDER-${runId}`, `Reorder seller ${runId}`, vendorUserId],
  );
  await pg.query(
    "insert into app.business_capabilities (business_id,capability) values ($1,'SELLER')",
    [secondSeller.rows[0].id],
  );
  await pg.query(
    "insert into app.business_memberships (business_id,auth_user_id,role) values ($1,$2,'OWNER')",
    [secondSeller.rows[0].id, vendorUserId],
  );
  const first = await pg.query(
    `insert into app.product_lots (public_ref,seller_business_id,title,unit_code,units_per_pack,asking_price_minor,available_qty,minimum_order_qty,status,origin_location)
     values ($1,$2,'Reorder first','KG',25,10000,100,1,'PUBLISHED','{"city":"jaipur"}') returning id`,
    [`LOT-REORDER-A-${runId}`, state.vendorBusinessId],
  );
  const second = await pg.query(
    `insert into app.product_lots (public_ref,seller_business_id,title,unit_code,units_per_pack,asking_price_minor,available_qty,minimum_order_qty,status,origin_location)
     values ($1,$2,'Reorder second','KG',10,20000,100,1,'PUBLISHED','{"city":"jaipur"}') returning id`,
    [`LOT-REORDER-B-${runId}`, secondSeller.rows[0].id],
  );
  const firstId = first.rows[0].id as string;
  const secondId = second.rows[0].id as string;
  const order = dataOf(
    await api('POST', '/api/v1/orders', {
      cookie: state.vendorCookie,
      key: `reorder-source-${runId}`,
      body: {
        buyerBusinessId: state.buyerBusinessId,
        items: [
          { lotId: firstId, quantity: 2 },
          { lotId: secondId, quantity: 3 },
        ],
        destination: { city: 'Jodhpur' },
      },
    }),
    'reorder source order',
  );
  const packed = await pg.query(
    'select lot_id,units_per_pack_snapshot from app.order_items where order_id=$1 order by lot_id',
    [order.id],
  );
  expect(
    new Map(
      packed.rows.map((row) => [row.lot_id, row.units_per_pack_snapshot]),
    ),
  ).toEqual(
    new Map([
      [firstId, '25.0000'],
      [secondId, '10.0000'],
    ]),
  );
  const route = `/api/v1/cart/reorder/${order.id}`;
  const input = { buyerBusinessId: state.buyerBusinessId };
  const success = await api('POST', route, {
    cookie: state.vendorCookie,
    body: input,
  });
  expect(success.status).toBe(200);
  const cart = dataOf(
    await api('GET', `/api/v1/cart?businessId=${state.buyerBusinessId}`, {
      cookie: state.vendorCookie,
    }),
    'reorder cart',
  );
  expect(
    (cart.items as Array<{ lot_id: string }>).map((item) => item.lot_id).sort(),
  ).toEqual([firstId, secondId].sort());
  await api(
    'DELETE',
    `/api/v1/cart/items/${firstId}?businessId=${state.buyerBusinessId}`,
    { cookie: state.vendorCookie },
  );
  await api(
    'DELETE',
    `/api/v1/cart/items/${secondId}?businessId=${state.buyerBusinessId}`,
    { cookie: state.vendorCookie },
  );
  await pg.query(
    'update app.product_lots set asking_price_minor=25000 where id=$1',
    [secondId],
  );
  const changed = await api('POST', route, {
    cookie: state.vendorCookie,
    body: input,
  });
  expect(errorOf(changed)).toBe('REORDER_CHANGED');
  const after = dataOf(
    await api('GET', `/api/v1/cart?businessId=${state.buyerBusinessId}`, {
      cookie: state.vendorCookie,
    }),
    'cart after changed reorder',
  );
  expect(after.items).toEqual([]);
  await pg.query(
    'update app.product_lots set asking_price_minor=20000,units_per_pack=12 where id=$1',
    [secondId],
  );
  expect(
    errorOf(
      await api('POST', route, { cookie: state.vendorCookie, body: input }),
    ),
  ).toBe('REORDER_CHANGED');
  await pg.query(
    'update app.product_lots set units_per_pack=10,available_qty=1 where id=$1',
    [secondId],
  );
  expect(
    errorOf(
      await api('POST', route, { cookie: state.vendorCookie, body: input }),
    ),
  ).toBe('REORDER_CHANGED');
  await pg.query(
    "update app.product_lots set available_qty=100,status='ARCHIVED' where id=$1",
    [secondId],
  );
  expect(
    errorOf(
      await api('POST', route, { cookie: state.vendorCookie, body: input }),
    ),
  ).toBe('REORDER_CHANGED');
  const afterUnavailable = dataOf(
    await api('GET', `/api/v1/cart?businessId=${state.buyerBusinessId}`, {
      cookie: state.vendorCookie,
    }),
    'cart after unavailable reorder',
  );
  expect(afterUnavailable.items).toEqual([]);
  const otherBuyer = await api('POST', route, {
    cookie: state.vendorCookie,
    body: { buyerBusinessId: state.vendorBusinessId },
  });
  expect(otherBuyer.status).toBe(404);
}, 120_000);

it('a buyer can pay before a quote, then accept freight into the remaining balance', async () => {
  const lot = await pg.query(
    `insert into app.product_lots (public_ref,seller_business_id,title,unit_code,asking_price_minor,available_qty,minimum_order_qty,status,origin_location)
     values ($1,$2,'Immediate advance lot','KG',10000,100,1,'PUBLISHED','{"city":"jaipur"}') returning id`,
    [`LOT-ADVANCE-${runId}`, state.vendorBusinessId],
  );
  const order = dataOf(
    await api('POST', '/api/v1/orders', {
      cookie: state.vendorCookie,
      key: `immediate-order-${runId}`,
      body: {
        buyerBusinessId: state.buyerBusinessId,
        items: [{ lotId: lot.rows[0].id, quantity: 2 }],
        destination: { city: 'Jodhpur' },
      },
    }),
    'immediate advance order',
  );
  const detail = dataOf(
    await api('GET', `/api/v1/orders/${order.id}`, {
      cookie: state.vendorCookie,
    }),
    'immediate advance order detail',
  );
  const consignmentId = (detail.consignments as Array<{ id: string }>)[0]!.id;
  const readiness = dataOf(
    await api('GET', `/api/v1/orders/${order.id}/payment-readiness`, {
      cookie: state.vendorCookie,
    }),
    'immediate advance readiness',
  );
  expect(readiness.canPayAdvance).toBe(true);
  expect(readiness.missingFreightConsignmentIds).toContain(consignmentId);
  expect(readiness.advanceDueMinor).toBe('4000');
  expect(readiness.freightByConsignment).toEqual([
    {
      consignmentId,
      state: 'UNKNOWN',
      estimateId: null,
      amountMinor: null,
    },
  ]);
  const paid = dataOf(
    await api('POST', `/api/v1/orders/${order.id}/payments/demo`, {
      cookie: state.vendorCookie,
      key: `immediate-advance-${runId}`,
      body: { purpose: 'ADVANCE', method: 'UPI_SIMULATED' },
    }),
    'immediate demo advance',
  );
  expect(paid.amount_minor).toBe('4000');
  expect(paid.dispatchStatus).toBe('OPEN_POOL');
  expect(
    (paid.transportRequests as Array<{ owner_business_id: string | null }>)[0]
      ?.owner_business_id,
  ).toBeNull();
  const requestId = (paid.transportRequests as Array<{ id: string }>)[0]!.id;
  const planningWindow = {
    requestId,
    fleetBusinessId: state.fleetBusinessId,
    plannedStartAt: new Date(Date.now() + 60_000).toISOString(),
    plannedEndAt: new Date(Date.now() + 3_600_000).toISOString(),
  };
  const earlyPlan = await api('POST', '/api/v1/trips', {
    cookie: state.fleetCookie,
    key: `early-plan-${runId}`,
    body: planningWindow,
  });
  expect(earlyPlan.status, earlyPlan.raw).toBe(201);
  const tripId = dataOf(earlyPlan, 'early trip').id as string;
  const earlyLinks = await pg.query(
    'select count(*)::int as count from app.trip_consignments where consignment_id=$1',
    [consignmentId],
  );
  expect(earlyLinks.rows[0].count).toBe(1);
  expect(
    errorOf(
      await api('POST', `/api/v1/consignments/${consignmentId}/pickup-code`, {
        cookie: state.vendorCookie,
      }),
    ),
  ).toBe('FREIGHT_NOT_ACCEPTED');
  const invited = dataOf(
    await api('POST', `/api/v1/orders/${order.id}/freight-quote-invitations`, {
      cookie: state.vendorCookie,
      key: `immediate-invite-${runId}`,
      body: { fleetBusinessId: state.fleetBusinessId },
    }),
    'carrier invitation after advance',
  ) as unknown as Array<{ id: string }>;
  const quote = dataOf(
    await api(
      'POST',
      `/api/v1/freight-quote-invitations/${invited[0]!.id}/quotes`,
      {
        cookie: state.fleetCookie,
        key: `immediate-quote-${runId}`,
        body: {
          amountMinor: '50000',
          terms: 'Pickup and delivery included',
          expiresAt: new Date(Date.now() + 86400000).toISOString(),
        },
      },
    ),
    'carrier quote after advance',
  );
  const quotedReadiness = dataOf(
    await api('GET', `/api/v1/orders/${order.id}/payment-readiness`, {
      cookie: state.vendorCookie,
    }),
    'quoted readiness',
  );
  expect(quotedReadiness.freightByConsignment).toEqual([
    {
      consignmentId,
      state: 'ESTIMATED',
      estimateId: quote.id,
      amountMinor: '50000',
    },
  ]);
  const accepted = dataOf(
    await api('POST', `/api/v1/orders/${order.id}/accept-freight`, {
      cookie: state.vendorCookie,
      key: `immediate-accept-${runId}`,
      body: { estimateIds: [quote.id] },
    }),
    'carrier acceptance after advance',
  );
  expect(accepted.freight_total_minor).toBe('50000');
  expect(accepted.total_minor).toBe('70000');
  expect(accepted.advance_due_minor).toBe('4000');
  const acceptedReadiness = dataOf(
    await api('GET', `/api/v1/orders/${order.id}/payment-readiness`, {
      cookie: state.vendorCookie,
    }),
    'accepted readiness',
  );
  expect(acceptedReadiness.freightByConsignment).toEqual([
    {
      consignmentId,
      state: 'ACCEPTED',
      estimateId: quote.id,
      amountMinor: '50000',
    },
  ]);
  expect(
    errorOf(
      await api('POST', `/api/v1/consignments/${consignmentId}/pickup-code`, {
        cookie: state.vendorCookie,
      }),
    ),
  ).toBe('CARGO_NOT_READY');
  const revised = dataOf(
    await api(
      'POST',
      `/api/v1/freight-quote-invitations/${invited[0]!.id}/quotes`,
      {
        cookie: state.fleetCookie,
        key: `immediate-revise-${runId}`,
        body: {
          amountMinor: '60000',
          terms: 'Revised pickup and delivery',
          reason: 'Additional handling is required',
          expiresAt: new Date(Date.now() + 86400000).toISOString(),
        },
      },
    ),
    'revision after planning',
  );
  expect(
    errorOf(
      await api('POST', `/api/v1/consignments/${consignmentId}/pickup-code`, {
        cookie: state.vendorCookie,
      }),
    ),
  ).toBe('FREIGHT_NOT_ACCEPTED');
  const reaccepted = dataOf(
    await api('POST', `/api/v1/orders/${order.id}/accept-freight`, {
      cookie: state.vendorCookie,
      key: `immediate-reaccept-${runId}`,
      body: { estimateIds: [revised.id] },
    }),
    'reaccepted quote after planning',
  );
  expect(reaccepted.freight_total_minor).toBe('60000');
  expect(reaccepted.total_minor).toBe('80000');
  const secondLot = await pg.query(
    `insert into app.product_lots (public_ref,seller_business_id,title,unit_code,asking_price_minor,available_qty,minimum_order_qty,status,origin_location)
     values ($1,$2,'Attachment freight lot','KG',10000,100,1,'PUBLISHED','{"city":"jaipur"}') returning id`,
    [`LOT-ATTACH-${runId}`, state.vendorBusinessId],
  );
  const secondOrder = dataOf(
    await api('POST', '/api/v1/orders', {
      cookie: state.vendorCookie,
      key: `attachment-order-${runId}`,
      body: {
        buyerBusinessId: state.buyerBusinessId,
        items: [{ lotId: secondLot.rows[0].id, quantity: 2 }],
        destination: { city: 'Jodhpur' },
      },
    }),
    'attachment order',
  );
  const secondPaid = dataOf(
    await api('POST', `/api/v1/orders/${secondOrder.id}/payments/demo`, {
      cookie: state.vendorCookie,
      key: `attachment-advance-${runId}`,
      body: { purpose: 'ADVANCE', method: 'UPI_SIMULATED' },
    }),
    'attachment advance',
  );
  const secondRequestId = (
    secondPaid.transportRequests as Array<{ id: string }>
  )[0]!.id;
  const attachment = { requestId: secondRequestId };
  const earlyAttach = await api(
    'POST',
    `/api/v1/trips/${tripId}/consignments`,
    {
      cookie: state.fleetCookie,
      body: attachment,
    },
  );
  expect(earlyAttach.status, earlyAttach.raw).toBe(201);
  const secondDetail = dataOf(
    await api('GET', `/api/v1/orders/${secondOrder.id}`, {
      cookie: state.vendorCookie,
    }),
    'attachment order detail',
  );
  const secondConsignmentId = (
    secondDetail.consignments as Array<{ id: string }>
  )[0]!.id;
  const earlyAttachmentLinks = await pg.query(
    'select count(*)::int as count from app.trip_consignments where consignment_id=$1',
    [secondConsignmentId],
  );
  expect(earlyAttachmentLinks.rows[0].count).toBe(1);
  const secondInvited = dataOf(
    await api(
      'POST',
      `/api/v1/orders/${secondOrder.id}/freight-quote-invitations`,
      {
        cookie: state.vendorCookie,
        key: `attachment-invite-${runId}`,
        body: { fleetBusinessId: state.fleetBusinessId },
      },
    ),
    'attachment quote invitation',
  ) as unknown as Array<{ id: string }>;
  const secondQuote = dataOf(
    await api(
      'POST',
      `/api/v1/freight-quote-invitations/${secondInvited[0]!.id}/quotes`,
      {
        cookie: state.fleetCookie,
        key: `attachment-quote-${runId}`,
        body: {
          amountMinor: '50000',
          terms: 'Pickup and delivery included',
          expiresAt: new Date(Date.now() + 86400000).toISOString(),
        },
      },
    ),
    'attachment carrier quote',
  );
  dataOf(
    await api('POST', `/api/v1/orders/${secondOrder.id}/accept-freight`, {
      cookie: state.vendorCookie,
      key: `attachment-accept-${runId}`,
      body: { estimateIds: [secondQuote.id] },
    }),
    'attachment freight acceptance',
  );
  const acceptedAttachmentLinks = await pg.query(
    'select count(*)::int as count from app.trip_consignments where trip_id=$1 and consignment_id=$2',
    [tripId, secondConsignmentId],
  );
  expect(acceptedAttachmentLinks.rows[0].count).toBe(1);
  await pg.query("update app.orders set status='DELIVERED' where id=$1", [
    order.id,
  ]);
  const balance = dataOf(
    await api('POST', `/api/v1/orders/${order.id}/payments/demo`, {
      cookie: state.vendorCookie,
      key: `immediate-balance-${runId}`,
      body: { purpose: 'BALANCE', method: 'UPI_SIMULATED' },
    }),
    'balance after accepted freight',
  );
  expect(balance.amount_minor).toBe('76000');
}, 120_000);

it('a revised carrier quote needs buyer approval but does not block the goods advance', async () => {
  const lot = await pg.query(
    `insert into app.product_lots (public_ref,seller_business_id,title,unit_code,asking_price_minor,available_qty,minimum_order_qty,status,origin_location)
     values ($1,$2,'Quote revision lot','KG',10000,100,1,'PUBLISHED','{"city":"jaipur"}') returning id`,
    [`LOT-QUOTE-${runId}`, state.vendorBusinessId],
  );
  const order = dataOf(
    await api('POST', '/api/v1/orders', {
      cookie: state.vendorCookie,
      key: `quote-order-${runId}`,
      body: {
        buyerBusinessId: state.buyerBusinessId,
        items: [{ lotId: lot.rows[0].id, quantity: 2 }],
        destination: { city: 'Jodhpur' },
      },
    }),
    'quote order',
  );
  const detail = dataOf(
    await api('GET', `/api/v1/orders/${order.id}`, {
      cookie: state.vendorCookie,
    }),
    'quote order detail',
  );
  const consignmentId = (detail.consignments as Record<string, unknown>[])[0]!
    .id as string;
  const demoEstimate = dataOf(
    await api('POST', '/api/v1/freight-estimates/demo', {
      cookie: state.vendorCookie,
      body: {
        consignmentId,
        rateCardId: state.rateCardId,
        distanceM: 100000,
        tollsMinor: 0,
      },
    }),
    'illustrative freight estimate',
  );
  const demoAcceptance = await api(
    'POST',
    `/api/v1/orders/${order.id}/accept-freight`,
    {
      cookie: state.vendorCookie,
      key: `reject-demo-${runId}`,
      body: { estimateIds: [demoEstimate.id] },
    },
  );
  expect(errorOf(demoAcceptance)).toBe('CARRIER_QUOTE_REQUIRED');
  const [estimateId] = await acceptCarrierQuotes(
    order.id as string,
    state.vendorCookie,
  );
  const invitations = dataOf(
    await api(
      'GET',
      `/api/v1/freight-quote-invitations?fleetBusinessId=${state.fleetBusinessId}`,
      { cookie: state.fleetCookie },
    ),
    'fleet invitations',
  ) as unknown as Array<{ id: string; consignment_id: string }>;
  const invitation = invitations.find(
    (row) => row.consignment_id === consignmentId,
  )!;
  const revision = dataOf(
    await api(
      'POST',
      `/api/v1/freight-quote-invitations/${invitation.id}/quotes`,
      {
        cookie: state.fleetCookie,
        key: `quote-revise-${runId}`,
        body: {
          amountMinor: '60000',
          terms: 'Carrier pickup delivery and tolls included',
          expiresAt: new Date(Date.now() + 86400000).toISOString(),
          reason: 'Tolls were added to this corridor',
        },
      },
    ),
    'carrier freight revision',
  );
  expect(revision.buyerAcceptanceRequired).toBe(true);
  const blocked = await api(
    'POST',
    `/api/v1/orders/${order.id}/payments/demo`,
    {
      cookie: state.vendorCookie,
      key: `quote-blocked-pay-${runId}`,
      body: { purpose: 'ADVANCE', method: 'UPI_SIMULATED' },
    },
  );
  expect(blocked.status).toBe(201);
  expect((blocked.body.data as Record<string, unknown>).amount_minor).toBe(
    '4000',
  );
  const quotes = dataOf(
    await api('GET', `/api/v1/orders/${order.id}/freight-estimates`, {
      cookie: state.vendorCookie,
    }),
    'freight quote history',
  ) as unknown as Record<string, unknown>[];
  expect(quotes).toHaveLength(3);
  expect(
    quotes.find((quote) => quote.id === estimateId)?.superseded_at,
  ).toBeTruthy();
  const reaccepted = await api(
    'POST',
    `/api/v1/orders/${order.id}/accept-freight`,
    {
      cookie: state.vendorCookie,
      key: `quote-reaccept-${runId}`,
      body: { estimateIds: [revision.id] },
    },
  );
  expect(reaccepted.status).toBe(200);
  const lateDemoQuote = await api('POST', '/api/v1/freight-estimates/demo', {
    cookie: state.vendorCookie,
    body: {
      consignmentId,
      rateCardId: state.rateCardId,
      distanceM: 125000,
      tollsMinor: 0,
    },
  });
  expect(errorOf(lateDemoQuote)).toBe('INVALID_ORDER_STATE');
  const lateRoadQuote = await api(
    'POST',
    '/api/v1/freight-estimates/road-route',
    {
      cookie: state.vendorCookie,
      key: `quote-late-road-${runId}`,
      body: { consignmentId, rateCardId: state.rateCardId },
    },
  );
  expect(errorOf(lateRoadQuote)).toBe('INVALID_ORDER_STATE');
}, 120_000);

it('a breakdown exception blocks delivery until a replacement truck is acknowledged', async () => {
  const fleetUser = await pg.query(
    "select auth_user_id from app.business_memberships where business_id=$1 and role='OWNER' limit 1",
    [state.fleetBusinessId],
  );
  const trip = await pg.query(
    `insert into app.trips (public_ref,owner_business_id,planned_start_at,planned_end_at,status)
     values ($1,$2,now()-interval '1 hour',now()+interval '1 hour','IN_PROGRESS') returning id`,
    [`TRP-EXCEPTION-${runId}`, state.fleetBusinessId],
  );
  const tripId = trip.rows[0].id as string;
  const assignment = await pg.query(
    `insert into app.driver_assignments
       (trip_id,driver_id,vehicle_id,status,acknowledgement_due_at,acknowledged_at,assigned_by)
     values ($1,$2,$3,'ACKNOWLEDGED',now()+interval '1 hour',now()-interval '10 minutes',$4) returning id`,
    [tripId, state.driverId, state.vehicleId, fleetUser.rows[0].auth_user_id],
  );
  const reported = dataOf(
    await api('POST', `/api/v1/driver/trips/${tripId}/exceptions`, {
      cookie: state.driverCookie,
      key: `report-breakdown-${runId}`,
      body: {
        kind: 'BREAKDOWN',
        description: 'The vehicle engine stopped during the trip',
      },
    }),
    'reported breakdown',
  );
  expect(reported.status).toBe('OPEN');
  const blockedDelivery = await api(
    'POST',
    `/api/v1/driver/trips/${tripId}/deliver`,
    {
      cookie: state.driverCookie,
      body: { evidenceId: randomUUID() },
    },
  );
  expect(errorOf(blockedDelivery)).toBe('TRIP_EXCEPTION_OPEN');
  const resolvePath = `/api/v1/trips/${tripId}/exceptions/${reported.id}/resolve`;
  const premature = await api('POST', resolvePath, {
    cookie: state.fleetCookie,
    body: { note: 'Replacement truck has not arrived yet' },
  });
  expect(errorOf(premature)).toBe('REPLACEMENT_REQUIRED');
  const vehicle = await pg.query(
    `insert into app.vehicles
       (public_ref,owner_business_id,registration_number,body_type,payload_kg,volume_m3,package_capacity)
     values ($1,$2,$3,'Open flatbed',9000,40,100) returning id`,
    [
      `VEH-EXCEPTION-${runId}`,
      state.fleetBusinessId,
      `RJ14EX${randomInt(1000, 9999)}`,
    ],
  );
  await pg.query(
    "update app.driver_assignments set status='REPLACED' where id=$1",
    [assignment.rows[0].id],
  );
  await pg.query(
    `insert into app.driver_assignments
       (trip_id,driver_id,vehicle_id,status,acknowledgement_due_at,acknowledged_at,assigned_by)
     values ($1,$2,$3,'ACKNOWLEDGED',now()+interval '1 hour',now(),$4)`,
    [
      tripId,
      state.driverId,
      vehicle.rows[0].id,
      fleetUser.rows[0].auth_user_id,
    ],
  );
  const resolved = dataOf(
    await api('POST', resolvePath, {
      cookie: state.fleetCookie,
      body: {
        note: 'A replacement truck was acknowledged and cargo transferred',
      },
    }),
    'resolved breakdown',
  );
  expect(resolved.status).toBe('RESOLVED');
  const fleetView = dataOf(
    await api('GET', `/api/v1/trips/${tripId}/exceptions`, {
      cookie: state.fleetCookie,
    }),
    'fleet exception view',
  ) as unknown as Record<string, unknown>[];
  expect(fleetView[0]?.id).toBe(reported.id);
}, 120_000);

it('mid-trip truck replacement requires affected business reapproval', async () => {
  const replacementPhone = `+919${String(randomInt(100000000, 999999999))}`;
  const newDriver = dataOf(
    await api('POST', '/api/v1/drivers', {
      cookie: state.fleetCookie,
      body: {
        ownerBusinessId: state.fleetBusinessId,
        fullName: 'Replacement Driver',
        phoneNumber: replacementPhone,
      },
    }),
    'replacement driver',
  );
  dataOf(
    await api('POST', `/api/v1/drivers/${newDriver.id}/demo-kyc`, {
      cookie: state.fleetCookie,
    }),
    'replacement driver KYC',
  );
  const newCode = dataOf(
    await api('POST', `/api/v1/drivers/${newDriver.id}/activation-code`, {
      cookie: state.fleetCookie,
    }),
    'replacement driver code',
  ).code as string;
  const challenge = await api('POST', '/api/v1/driver/activation-challenge', {
    body: { phoneNumber: replacementPhone, code: newCode },
  });
  expect(challenge.status, challenge.raw).toBe(200);
  const replacementDriver = await otpSession(replacementPhone);
  dataOf(
    await api('POST', '/api/v1/driver/activate', {
      cookie: replacementDriver.cookie,
      body: { code: newCode },
    }),
    'replacement driver activation',
  );
  dataOf(
    await api('PUT', '/api/v1/driver/duty-status', {
      cookie: replacementDriver.cookie,
      body: { dutyStatus: 'on_duty' },
    }),
    'replacement driver duty',
  );
  const fleetUser = await pg.query(
    "select auth_user_id from app.business_memberships where business_id=$1 and role='OWNER' limit 1",
    [state.fleetBusinessId],
  );
  const order = await pg.query(
    `insert into app.orders (public_ref,buyer_business_id,goods_subtotal_minor,total_minor,advance_due_minor,status)
     values ($1,$2,27000,27000,5400,'IN_TRANSIT') returning id`,
    [`ORD-CHANGE-${runId}`, state.vendorBusinessId],
  );
  const consignment = await pg.query(
    `insert into app.consignments (public_ref,order_id,seller_business_id,status,weight_kg,volume_m3,package_equivalent,package_count)
     values ($1,$2,$3,'IN_TRANSIT',1000,5,5,10) returning id`,
    [`CON-CHANGE-${runId}`, order.rows[0].id, state.vendorBusinessId],
  );
  const trip = await pg.query(
    `insert into app.trips (public_ref,owner_business_id,planned_start_at,planned_end_at,status)
     values ($1,$2,now()-interval '1 hour',now()+interval '1 hour','IN_PROGRESS') returning id`,
    [`TRP-CHANGE-${runId}`, state.fleetBusinessId],
  );
  const tripId = trip.rows[0].id as string;
  await pg.query(
    'insert into app.trip_consignments (trip_id,consignment_id) values ($1,$2)',
    [tripId, consignment.rows[0].id],
  );
  const current = await pg.query(
    `insert into app.driver_assignments
       (trip_id,driver_id,vehicle_id,status,acknowledgement_due_at,acknowledged_at,assigned_by)
     values ($1,$2,$3,'ACKNOWLEDGED',now()+interval '1 hour',now()-interval '10 minutes',$4) returning id`,
    [tripId, state.driverId, state.vehicleId, fleetUser.rows[0].auth_user_id],
  );
  const vehicle = dataOf(
    await api('POST', '/api/v1/vehicles', {
      cookie: state.fleetCookie,
      body: {
        ownerBusinessId: state.fleetBusinessId,
        registrationNumber: `RJ14CH${randomInt(1000, 9999)}`,
        bodyType: 'Open flatbed',
        maxCargoLengthM: 6.25,
        payloadKg: 9000,
        volumeM3: 40,
        packageCapacity: 100,
      },
    }),
    'replacement vehicle',
  );
  await seedDemoVehicleDocuments(vehicle.id as string);
  dataOf(
    await api('POST', `/api/v1/vehicles/${vehicle.id}/demo-verification`, {
      cookie: state.fleetCookie,
    }),
    'replacement demo verification',
  );
  const changed = dataOf(
    await api('POST', `/api/v1/trips/${tripId}/reassign`, {
      cookie: state.fleetCookie,
      key: `change-reassign-${runId}`,
      body: {
        currentAssignmentId: current.rows[0].id,
        driverId: newDriver.id,
        vehicleId: vehicle.id,
        reason: 'Mid-trip truck breakdown replacement',
      },
    }),
    'mid-trip replacement',
  );
  const replacement = changed.assignment as Record<string, unknown>;
  expect(
    (
      await api('GET', `/api/v1/trips/${tripId}`, {
        cookie: state.driverCookie,
      })
    ).status,
  ).toBe(404);
  const approvals = dataOf(
    await api('GET', `/api/v1/trips/${tripId}/change-approvals`, {
      cookie: state.vendorCookie,
    }),
    'affected party approvals',
  ) as unknown as Record<string, unknown>[];
  expect(approvals).toHaveLength(1);
  expect(approvals[0]?.status).toBe('PENDING');
  const path = `/api/v1/trips/${tripId}/change-approvals/${approvals[0]?.id}/approve`;
  const early = await api('POST', path, { cookie: state.vendorCookie });
  expect(errorOf(early)).toBe('ASSIGNMENT_NOT_ACKNOWLEDGED');
  dataOf(
    await api(
      'POST',
      `/api/v1/driver/assignments/${replacement.id}/acknowledge`,
      {
        cookie: replacementDriver.cookie,
      },
    ),
    'replacement acknowledgement',
  );
  const blocked = await api('POST', `/api/v1/driver/trips/${tripId}/deliver`, {
    cookie: replacementDriver.cookie,
    body: { evidenceId: randomUUID() },
  });
  expect(errorOf(blocked)).toBe('TRIP_CHANGE_APPROVAL_REQUIRED');
  const rejected = dataOf(
    await api('POST', path.replace('/approve', '/reject'), {
      cookie: state.vendorCookie,
      key: `change-reject-${runId}`,
      body: {
        reason: 'Replacement truck is unsuitable for the agreed handover',
      },
    }),
    'business rejection',
  );
  expect(rejected.status).toBe('REJECTED');
  const stillBlocked = await api(
    'POST',
    `/api/v1/driver/trips/${tripId}/deliver`,
    {
      cookie: replacementDriver.cookie,
      body: { evidenceId: randomUUID() },
    },
  );
  expect(errorOf(stillBlocked)).toBe('TRIP_CHANGE_APPROVAL_REQUIRED');
  const nextVehicle = dataOf(
    await api('POST', '/api/v1/vehicles', {
      cookie: state.fleetCookie,
      body: {
        ownerBusinessId: state.fleetBusinessId,
        registrationNumber: `RJ14CR${randomInt(1000, 9999)}`,
        bodyType: 'Open flatbed',
        maxCargoLengthM: 6.25,
        payloadKg: 9000,
        volumeM3: 40,
        packageCapacity: 100,
      },
    }),
    'second replacement vehicle',
  );
  await seedDemoVehicleDocuments(nextVehicle.id as string);
  dataOf(
    await api('POST', `/api/v1/vehicles/${nextVehicle.id}/demo-verification`, {
      cookie: state.fleetCookie,
    }),
    'second replacement verification',
  );
  const changedAgain = dataOf(
    await api('POST', `/api/v1/trips/${tripId}/reassign`, {
      cookie: state.fleetCookie,
      key: `change-reassign-again-${runId}`,
      body: {
        currentAssignmentId: replacement.id,
        driverId: newDriver.id,
        vehicleId: nextVehicle.id,
        reason: 'Alternative truck after buyer rejection',
      },
    }),
    'second mid-trip replacement',
  );
  const nextAssignment = changedAgain.assignment as Record<string, unknown>;
  dataOf(
    await api(
      'POST',
      `/api/v1/driver/assignments/${nextAssignment.id}/acknowledge`,
      {
        cookie: replacementDriver.cookie,
      },
    ),
    'second replacement acknowledgement',
  );
  const history = dataOf(
    await api('GET', `/api/v1/trips/${tripId}/change-approvals`, {
      cookie: state.vendorCookie,
    }),
    'approval history',
  ) as unknown as Record<string, unknown>[];
  const currentApproval = history.find(
    (item) => item.assignment_id === nextAssignment.id,
  );
  expect(currentApproval?.status).toBe('PENDING');
  const currentPath = `/api/v1/trips/${tripId}/change-approvals/${currentApproval?.id}/approve`;
  const approved = dataOf(
    await api('POST', currentPath, {
      cookie: state.vendorCookie,
      key: `change-approve-${runId}`,
    }),
    'business reapproval',
  );
  expect(approved.status).toBe('APPROVED');
  const replay = dataOf(
    await api('POST', currentPath, {
      cookie: state.vendorCookie,
      key: `change-approve-${runId}`,
    }),
    'replayed approval',
  );
  expect(replay.id).toBe(approved.id);
  const unblocked = await api(
    'POST',
    `/api/v1/driver/trips/${tripId}/deliver`,
    {
      cookie: replacementDriver.cookie,
      body: { evidenceId: randomUUID() },
    },
  );
  expect(errorOf(unblocked)).toBe('EVIDENCE_REQUIRED');
}, 120_000);

it('item-level loading variance is recorded and visible to the fleet and order party', async () => {
  const lot = await pg.query(
    `insert into app.product_lots (public_ref,seller_business_id,title,unit_code,asking_price_minor,available_qty,minimum_order_qty,status,origin_location)
     values ($1,$3,'Item variance A','KG',10000,100,1,'PUBLISHED','{"city":"jaipur"}'),
            ($2,$3,'Item variance B','KG',10000,100,1,'PUBLISHED','{"city":"jaipur"}') returning id`,
    [`LOT-ITEM-A-${runId}`, `LOT-ITEM-B-${runId}`, state.vendorBusinessId],
  );
  const order = await pg.query(
    `insert into app.orders (public_ref,buyer_business_id,goods_subtotal_minor,total_minor,advance_due_minor,status)
     values ($1,$2,60000,60000,12000,'CONFIRMED') returning id`,
    [`ORD-ITEM-${runId}`, state.buyerBusinessId],
  );
  const lines = await pg.query(
    `insert into app.order_items
       (order_id,seller_business_id,lot_id,title_snapshot,unit_code,quantity,unit_price_minor,line_total_minor)
     values ($1,$2,$3,'Item variance A','KG',2,10000,20000),
            ($1,$2,$4,'Item variance B','KG',4,10000,40000) returning id,quantity`,
    [order.rows[0].id, state.vendorBusinessId, lot.rows[0].id, lot.rows[1].id],
  );
  const consignment = await pg.query(
    `insert into app.consignments
       (public_ref,order_id,seller_business_id,status,is_cargo_ready,weight_kg,volume_m3,package_equivalent,package_count)
     values ($1,$2,$3,'ASSIGNED',true,1000,5,5,6) returning id`,
    [`CON-ITEM-${runId}`, order.rows[0].id, state.vendorBusinessId],
  );
  const trip = await pg.query(
    `insert into app.trips (public_ref,owner_business_id,planned_start_at,planned_end_at,status)
     values ($1,$2,now()-interval '1 hour',now()+interval '1 hour','ACKNOWLEDGED') returning id`,
    [`TRP-ITEM-${runId}`, state.fleetBusinessId],
  );
  const tripId = trip.rows[0].id as string;
  await pg.query(
    'insert into app.trip_consignments (trip_id,consignment_id) values ($1,$2)',
    [tripId, consignment.rows[0].id],
  );
  const fleetUser = await pg.query(
    "select auth_user_id from app.business_memberships where business_id=$1 and role='OWNER' limit 1",
    [state.fleetBusinessId],
  );
  await pg.query(
    `insert into app.driver_assignments
       (trip_id,driver_id,vehicle_id,status,acknowledgement_due_at,acknowledged_at,assigned_by)
     values ($1,$2,$3,'ACKNOWLEDGED',now()+interval '1 hour',now()-interval '10 minutes',$4)`,
    [tripId, state.driverId, state.vehicleId, fleetUser.rows[0].auth_user_id],
  );
  await pg.query(
    `insert into app.freight_estimates
       (consignment_id,amount_minor,source,carrier_business_id,quote_terms,expires_at,accepted_at)
     values ($1,50000,'CARRIER_QUOTE',$2,'Test item quote',now()+interval '1 day',now())`,
    [consignment.rows[0].id, state.fleetBusinessId],
  );
  const pickup = dataOf(
    await api(
      'POST',
      `/api/v1/consignments/${consignment.rows[0].id}/pickup-code`,
      {
        cookie: state.vendorCookie,
      },
    ),
    'item pickup code',
  );
  dataOf(
    await api(
      'POST',
      `/api/v1/driver/trips/${tripId}/consignments/${consignment.rows[0].id}/verify-pickup-otp`,
      {
        cookie: state.driverCookie,
        body: { otp: pickup.code },
      },
    ),
    'item pickup verification',
  );
  await pg.query("update app.trips set status='IN_PROGRESS' where id=$1", [
    tripId,
  ]);
  await pg.query(
    "update app.consignments set status='IN_TRANSIT' where id=$1",
    [consignment.rows[0].id],
  );
  await pg.query("update app.orders set status='IN_TRANSIT' where id=$1", [
    order.rows[0].id,
  ]);
  const asset = await pg.query(
    `insert into app.media_assets (trip_id,driver_id,storage_path,mime_type,max_bytes,status,verified_at)
     values ($1,$2,$3,'image/jpeg',1024,'READY',now()) returning id`,
    [tripId, state.driverId, `test/item-variance-${runId}.jpg`],
  );
  const evidence = await pg.query(
    `insert into app.evidence_records (trip_id,driver_id,kind,storage_path,media_asset_id)
     values ($1,$2,'LOADING',$3,$4) returning id`,
    [
      tripId,
      state.driverId,
      `test/item-variance-${runId}.jpg`,
      asset.rows[0].id,
    ],
  );
  const recorded = dataOf(
    await api('POST', `/api/v1/driver/trips/${tripId}/load-events`, {
      cookie: state.driverCookie,
      key: `item-load-${runId}`,
      body: {
        consignmentId: consignment.rows[0].id,
        kind: 'LOAD',
        actualWeightKg: 1000,
        actualPackageCount: 6,
        evidenceId: evidence.rows[0].id,
        items: lines.rows.map((line, index) => ({
          orderItemId: line.id,
          actualQuantity: index === 0 ? Number(line.quantity) : 0,
        })),
      },
    }),
    'item-level loading',
  );
  expect(recorded.status).toBe('REVIEW_REQUIRED');
  const fleet = dataOf(
    await api('GET', `/api/v1/trips/${tripId}/load-events`, {
      cookie: state.fleetCookie,
    }),
    'fleet load events',
  ) as unknown as Record<string, unknown>[];
  expect((fleet[0]?.items as unknown[]).length).toBe(2);
  const party = dataOf(
    await api(
      'GET',
      `/api/v1/consignments/${consignment.rows[0].id}/load-events`,
      {
        cookie: state.vendorCookie,
      },
    ),
    'order party load events',
  ) as unknown as Record<string, unknown>[];
  expect((party[0]?.items as unknown[]).length).toBe(2);
  const unloadAsset = await pg.query(
    `insert into app.media_assets (trip_id,driver_id,storage_path,mime_type,max_bytes,status,verified_at)
     values ($1,$2,$3,'image/jpeg',1024,'READY',now()) returning id`,
    [tripId, state.driverId, `test/item-unload-${runId}.jpg`],
  );
  const unloadEvidence = await pg.query(
    `insert into app.evidence_records (trip_id,driver_id,kind,storage_path,media_asset_id)
     values ($1,$2,'UNLOADING',$3,$4) returning id`,
    [
      tripId,
      state.driverId,
      `test/item-unload-${runId}.jpg`,
      unloadAsset.rows[0].id,
    ],
  );
  const unloadBody = {
    consignmentId: consignment.rows[0].id,
    kind: 'UNLOAD',
    actualWeightKg: 1000,
    actualPackageCount: 6,
    evidenceId: unloadEvidence.rows[0].id,
    items: lines.rows.map((line, index) => ({
      orderItemId: line.id,
      actualQuantity: index === 0 ? Number(line.quantity) : 0,
    })),
  };
  const unloaded = dataOf(
    await api('POST', `/api/v1/driver/trips/${tripId}/load-events`, {
      cookie: state.driverCookie,
      body: unloadBody,
    }),
    'unload actual loaded quantities without resolving the pickup report',
  );
  expect(unloaded.status).toBe('RECORDED');
  expect(
    (
      await pg.query('select status from app.load_events where id=$1', [
        recorded.id,
      ])
    ).rows[0].status,
  ).toBe('REVIEW_REQUIRED');
  const unloadLines = await pg.query(
    'select planned_quantity,actual_quantity from app.load_event_items where load_event_id=$1 order by order_item_id',
    [unloaded.id],
  );
  expect(
    unloadLines.rows.every(
      (line) => Number(line.planned_quantity) === Number(line.actual_quantity),
    ),
  ).toBe(true);
}, 120_000);

it('driver records dock loading before departure but cannot unload until the trip starts', async () => {
  const order = await pg.query(
    `insert into app.orders (public_ref,buyer_business_id,goods_subtotal_minor,total_minor,advance_due_minor,status)
     values ($1,$2,10000,10000,2000,'CONFIRMED') returning id`,
    [`ORD-DOCK-${runId}`, state.buyerBusinessId],
  );
  await pg.query(
    `insert into app.order_items
       (order_id,seller_business_id,lot_id,title_snapshot,unit_code,quantity,unit_price_minor,line_total_minor)
     values ($1,$2,$3,'Dock loading lot','KG',1,10000,10000)`,
    [order.rows[0].id, state.vendorBusinessId, state.lotId],
  );
  const consignment = await pg.query(
    `insert into app.consignments
       (public_ref,order_id,seller_business_id,status,is_cargo_ready,weight_kg,volume_m3,package_equivalent,package_count)
     values ($1,$2,$3,'ASSIGNED',true,1000,5,5,1) returning id`,
    [`CON-DOCK-${runId}`, order.rows[0].id, state.vendorBusinessId],
  );
  const trip = await pg.query(
    `insert into app.trips (public_ref,owner_business_id,planned_start_at,planned_end_at,status)
     values ($1,$2,now(),now()+interval '1 day','ACKNOWLEDGED') returning id`,
    [`TRP-DOCK-${runId}`, state.fleetBusinessId],
  );
  const tripId = trip.rows[0].id as string;
  await pg.query(
    'insert into app.trip_consignments (trip_id,consignment_id) values ($1,$2)',
    [tripId, consignment.rows[0].id],
  );
  const fleetUser = await pg.query(
    "select auth_user_id from app.business_memberships where business_id=$1 and role='OWNER' limit 1",
    [state.fleetBusinessId],
  );
  await pg.query(
    `insert into app.driver_assignments
       (trip_id,driver_id,vehicle_id,status,acknowledgement_due_at,acknowledged_at,assigned_by)
     values ($1,$2,$3,'ACKNOWLEDGED',now()+interval '1 hour',now(),$4)`,
    [tripId, state.driverId, state.vehicleId, fleetUser.rows[0].auth_user_id],
  );
  await pg.query(
    `insert into app.freight_estimates
       (consignment_id,amount_minor,source,carrier_business_id,quote_terms,expires_at,accepted_at)
     values ($1,50000,'CARRIER_QUOTE',$2,'Test dock quote',now()+interval '1 day',now())`,
    [consignment.rows[0].id, state.fleetBusinessId],
  );
  const pickup = dataOf(
    await api(
      'POST',
      `/api/v1/consignments/${consignment.rows[0].id}/pickup-code`,
      {
        cookie: state.vendorCookie,
      },
    ),
    'dock pickup code',
  );
  dataOf(
    await api(
      'POST',
      `/api/v1/driver/trips/${tripId}/consignments/${consignment.rows[0].id}/verify-pickup-otp`,
      {
        cookie: state.driverCookie,
        body: { otp: pickup.code },
      },
    ),
    'dock pickup verification',
  );
  const intent = await api(
    'POST',
    `/api/v1/driver/trips/${tripId}/media-upload-intents`,
    {
      cookie: state.driverCookie,
      body: { mimeType: 'image/jpeg', sizeBytes: 1024 },
    },
  );
  expect(intent.status, intent.raw).toBe(201);
  const asset = await pg.query(
    `insert into app.media_assets (trip_id,driver_id,storage_path,mime_type,max_bytes,status,verified_at)
     values ($1,$2,$3,'image/jpeg',1024,'READY',now()) returning id`,
    [tripId, state.driverId, `test/dock-loading-${runId}.jpg`],
  );
  const loading = dataOf(
    await api('POST', `/api/v1/driver/trips/${tripId}/evidence`, {
      cookie: state.driverCookie,
      body: { kind: 'LOADING', mediaAssetId: asset.rows[0].id },
    }),
    'predeparture loading evidence',
  );
  expect(
    errorOf(
      await api('POST', `/api/v1/driver/trips/${tripId}/evidence`, {
        cookie: state.driverCookie,
        body: { kind: 'UNLOADING', mediaAssetId: asset.rows[0].id },
      }),
    ),
  ).toBe('TRIP_ACCESS_DENIED');
  const loadBody = {
    consignmentId: consignment.rows[0].id,
    kind: 'LOAD',
    actualWeightKg: 1000,
    actualPackageCount: 1,
    evidenceId: loading.id,
  };
  const loaded = dataOf(
    await api('POST', `/api/v1/driver/trips/${tripId}/load-events`, {
      cookie: state.driverCookie,
      body: loadBody,
    }),
    'predeparture load event',
  );
  expect(loaded.status).toBe('RECORDED');
  expect(
    errorOf(
      await api('POST', `/api/v1/driver/trips/${tripId}/load-events`, {
        cookie: state.driverCookie,
        body: { ...loadBody, kind: 'UNLOAD' },
      }),
    ),
  ).toBe('TRIP_ACCESS_DENIED');
  await pg.query("update app.trips set status='IN_PROGRESS' where id=$1", [
    tripId,
  ]);
  await pg.query(
    "update app.consignments set status='IN_TRANSIT' where id=$1",
    [consignment.rows[0].id],
  );
  const unloadAsset = await pg.query(
    `insert into app.media_assets (trip_id,driver_id,storage_path,mime_type,max_bytes,status,verified_at)
     values ($1,$2,$3,'image/jpeg',1024,'READY',now()) returning id`,
    [tripId, state.driverId, `test/dock-unloading-${runId}.jpg`],
  );
  const unloading = dataOf(
    await api('POST', `/api/v1/driver/trips/${tripId}/evidence`, {
      cookie: state.driverCookie,
      body: { kind: 'UNLOADING', mediaAssetId: unloadAsset.rows[0].id },
    }),
    'in-progress unloading evidence',
  );
  const unloaded = dataOf(
    await api('POST', `/api/v1/driver/trips/${tripId}/load-events`, {
      cookie: state.driverCookie,
      body: { ...loadBody, kind: 'UNLOAD', evidenceId: unloading.id },
    }),
    'in-progress unload event',
  );
  expect(unloaded.status).toBe('RECORDED');
}, 120_000);

it('an order cancellation restores all seller stock atomically', async () => {
  const buyer = await signIn();
  const buyerBusiness = dataOf(
    await api('POST', '/api/v1/businesses', {
      cookie: buyer.cookie,
      body: {
        name: `Cancel Buyer ${runId}`,
        kind: 'VENDOR',
        capabilities: ['BUYER'],
      },
    }),
    'cancel buyer',
  );
  const seller = await signIn();
  const sellerBusiness = dataOf(
    await api('POST', '/api/v1/businesses', {
      cookie: seller.cookie,
      body: {
        name: `Cancel Seller ${runId}`,
        kind: 'VENDOR',
        capabilities: ['SELLER'],
      },
    }),
    'cancel seller',
  );
  const lots = await pg.query(
    `insert into app.product_lots (public_ref,seller_business_id,title,unit_code,asking_price_minor,available_qty,minimum_order_qty,status,origin_location)
     values ($1,$2,'First cancel lot','KG',10000,100,1,'PUBLISHED','{"city":"jaipur"}'),
            ($3,$4,'Second cancel lot','KG',12000,100,1,'PUBLISHED','{"city":"jaipur"}') returning id,available_qty`,
    [
      `LOT-CANCEL-A-${runId}`,
      state.vendorBusinessId,
      `LOT-CANCEL-B-${runId}`,
      sellerBusiness.id,
    ],
  );
  const order = dataOf(
    await api('POST', '/api/v1/orders', {
      cookie: buyer.cookie,
      key: `cancel-order-create-${runId}`,
      body: {
        buyerBusinessId: buyerBusiness.id,
        items: lots.rows.map((row) => ({ lotId: row.id, quantity: 10 })),
        destination: { city: 'Jodhpur' },
      },
    }),
    'order to cancel',
  );
  await acceptCarrierQuotes(order.id as string, buyer.cookie);
  const payment = dataOf(
    await api('POST', `/api/v1/orders/${order.id}/payments/demo`, {
      cookie: buyer.cookie,
      key: `cancel-order-payment-${runId}`,
      body: { purpose: 'ADVANCE', method: 'UPI_SIMULATED' },
    }),
    'carrier freight and demo advance',
  );
  expect(payment.status).toBe('SUCCEEDED_DEMO');
  const estimates = await pg.query(
    `select count(*)::int as count from app.freight_estimates f join app.consignments c on c.id=f.consignment_id
     where c.order_id=$1 and f.accepted_at is not null`,
    [order.id],
  );
  expect(estimates.rows[0].count).toBe(2);
  const cancelled = dataOf(
    await api('POST', `/api/v1/orders/${order.id}/cancel`, {
      cookie: buyer.cookie,
      key: `cancel-order-${runId}`,
      body: { reason: 'Buyer changed requirements' },
    }),
    'order cancel',
  );
  expect((cancelled.cancelledConsignmentIds as string[]).length).toBe(2);
  expect((cancelled.order as Record<string, unknown>).status).toBe('CANCELLED');
  expect((cancelled.order as Record<string, unknown>).advance_due_minor).toBe(
    '0',
  );
  const restored = await pg.query(
    'select available_qty from app.product_lots where id=any($1::uuid[])',
    [lots.rows.map((row) => row.id)],
  );
  expect(restored.rows.every((row) => Number(row.available_qty) === 100)).toBe(
    true,
  );
  const ledger = await pg.query(
    "select count(*)::int as count from app.stock_ledger where order_id=$1 and event_kind='CONSIGNMENT_CANCELLED'",
    [order.id],
  );
  expect(ledger.rows[0].count).toBe(2);
  const refunds = await pg.query(
    "select count(*)::int as count from app.order_payment_adjustments where order_id=$1 and adjustment_type='SIMULATED_REFUND'",
    [order.id],
  );
  expect(refunds.rows[0].count).toBeGreaterThan(0);
}, 120_000);

it('unit, subscription, and notification read contracts are available', async () => {
  const units = dataOf(
    await api('GET', '/api/v1/reference/units', { cookie: state.vendorCookie }),
    'units',
  ) as unknown as Record<string, unknown>[];
  expect(Number(units.find((row) => row.code === 'MT')?.to_base_factor)).toBe(
    1000,
  );
  expect(
    Number(units.find((row) => row.code === 'QUINTAL')?.to_base_factor),
  ).toBe(100);
  const subscription = dataOf(
    await api(
      'GET',
      `/api/v1/subscriptions/current?businessId=${state.vendorBusinessId}`,
      {
        cookie: state.vendorCookie,
      },
    ),
    'current subscription',
  );
  expect(typeof subscription.hasActiveSubscription).toBe('boolean');
  expect(subscription.priceChangeQuota).toMatchObject({ limit: 2 });
  const user = await pg.query(
    'select auth_user_id from app.business_memberships where business_id=$1 limit 1',
    [state.vendorBusinessId],
  );
  const notification = await pg.query(
    "insert into app.notifications (auth_user_id,kind,payload) values ($1,'TEST',$2) returning id",
    [
      user.rows[0].auth_user_id,
      JSON.stringify({
        title: 'Test',
        message: 'Read me',
        actionUrl: '/orders',
      }),
    ],
  );
  const read = dataOf(
    await api('POST', `/api/v1/notifications/${notification.rows[0].id}/read`, {
      cookie: state.vendorCookie,
    }),
    'notification read',
  );
  expect(read.read_at).toBeTruthy();
  const all = dataOf(
    await api('POST', '/api/v1/notifications/read-all', {
      cookie: state.vendorCookie,
    }),
    'read all',
  );
  expect(typeof all.updatedCount).toBe('number');
}, 60_000);

it('active fleets without corridors can discover a pending pool request and only one can claim it', async () => {
  const secondFleet = await signIn();
  const secondBusiness = dataOf(
    await api('POST', '/api/v1/businesses', {
      cookie: secondFleet.cookie,
      body: {
        name: `Second Fleet ${runId}`,
        kind: 'FLEET_OWNER',
        capabilities: ['FLEET_OPERATOR'],
      },
    }),
    'second fleet',
  );
  dataOf(
    await api('POST', '/api/v1/subscriptions/demo', {
      cookie: secondFleet.cookie,
      key: `${runId}-second-fleet-subscription`,
      body: { businessId: secondBusiness.id, method: 'UPI_SIMULATED' },
    }),
    'second fleet subscription',
  );
  const secondFleetCorridors = dataOf(
    await api(
      'GET',
      `/api/v1/fleet/corridors?businessId=${secondBusiness.id}`,
      {
        cookie: secondFleet.cookie,
      },
    ),
    'second fleet corridors',
  ) as unknown as unknown[];
  expect(secondFleetCorridors).toHaveLength(0);
  const lot = await pg.query(
    `insert into app.product_lots (public_ref,seller_business_id,title,unit_code,asking_price_minor,available_qty,minimum_order_qty,status,origin_location)
     values ($1,$2,'Open pool lot','KG',10000,100,1,'PUBLISHED','{"city":"jaipur"}') returning id`,
    [`LOT-POOL-${runId}`, state.vendorBusinessId],
  );
  const order = dataOf(
    await api('POST', '/api/v1/orders', {
      cookie: state.vendorCookie,
      key: `${runId}-pool-order`,
      body: {
        buyerBusinessId: state.buyerBusinessId,
        items: [{ lotId: lot.rows[0].id, quantity: 10 }],
        destination: { city: 'Jodhpur' },
      },
    }),
    'pool order',
  );
  const detail = dataOf(
    await api('GET', `/api/v1/orders/${order.id}`, {
      cookie: state.vendorCookie,
    }),
    'pool order detail',
  );
  const consignmentId = (detail.consignments as Record<string, unknown>[])[0]!
    .id as string;
  await acceptCarrierQuotes(order.id as string, state.vendorCookie);
  const payment = dataOf(
    await api('POST', `/api/v1/orders/${order.id}/payments/demo`, {
      cookie: state.vendorCookie,
      key: `${runId}-pool-advance`,
      body: { purpose: 'ADVANCE', method: 'UPI_SIMULATED' },
    }),
    'pool advance',
  );
  expect(payment.dispatchStatus).toBe('OPEN_POOL');
  const requestId = (payment.transportRequests as Record<string, unknown>[])[0]!
    .id as string;
  const visibleBeforeReadiness = await api(
    'GET',
    `/api/v1/transport-requests/${requestId}`,
    {
      cookie: secondFleet.cookie,
    },
  );
  expect(visibleBeforeReadiness.status).toBe(200);
  for (const fleet of [
    { cookie: state.fleetCookie, id: state.fleetBusinessId },
    { cookie: secondFleet.cookie, id: secondBusiness.id as string },
  ]) {
    const listed = dataOf(
      await api('GET', `/api/v1/transport-requests?businessId=${fleet.id}`, {
        cookie: fleet.cookie,
      }),
      'pool listing',
    ) as unknown as Record<string, unknown>[];
    expect(listed.some((row) => row.id === requestId)).toBe(true);
    const request = dataOf(
      await api('GET', `/api/v1/transport-requests/${requestId}`, {
        cookie: fleet.cookie,
      }),
      'pool detail',
    );
    expect(request.order_ref).toBe(order.public_ref);
    expect(request.buyer_business_id).toBe(state.buyerBusinessId);
  }
  const window = {
    plannedStartAt: new Date(Date.now() + 60_000).toISOString(),
    plannedEndAt: new Date(Date.now() + 3_600_000).toISOString(),
  };
  const attempts = await Promise.all([
    api('POST', '/api/v1/trips', {
      cookie: state.fleetCookie,
      key: `${runId}-pool-claim-a`,
      body: { requestId, fleetBusinessId: state.fleetBusinessId, ...window },
    }),
    api('POST', '/api/v1/trips', {
      cookie: secondFleet.cookie,
      key: `${runId}-pool-claim-b`,
      body: { requestId, fleetBusinessId: secondBusiness.id, ...window },
    }),
  ]);
  expect(
    attempts.filter((attempt) => attempt.status === 201).length,
    attempts.map((attempt) => attempt.raw).join('\n'),
  ).toBe(1);
  expect(
    attempts.filter((attempt) => [404, 409].includes(attempt.status)).length,
  ).toBe(1);
  const claimed = await pg.query(
    `select r.owner_business_id,r.status,count(tc.trip_id)::int as trip_count
     from app.transport_requests r left join app.trip_consignments tc on tc.consignment_id=r.consignment_id
     where r.id=$1 group by r.id`,
    [requestId],
  );
  expect(claimed.rows[0].status).toBe('ASSIGNED');
  expect(claimed.rows[0].trip_count).toBe(1);
  const ready = dataOf(
    await api('POST', `/api/v1/consignments/${consignmentId}/ready`, {
      cookie: state.vendorCookie,
      body: {
        origin: { city: 'Jaipur' },
        weightKg: 1000,
        volumeM3: 5,
        packageEquivalent: 10,
        packageCount: 10,
      },
    }),
    'pool consignment ready after claim',
  );
  expect(ready).toMatchObject({ status: 'ASSIGNED', is_cargo_ready: true });
  const winner =
    attempts[0]!.status === 201
      ? { cookie: state.fleetCookie, id: state.fleetBusinessId }
      : { cookie: secondFleet.cookie, id: secondBusiness.id as string };
  expect(claimed.rows[0].owner_business_id).toBe(winner.id);
  expect(
    (
      await api('GET', `/api/v1/transport-requests/${requestId}`, {
        cookie: winner.cookie,
      })
    ).status,
  ).toBe(200);
}, 120_000);

it('fleet can accept and plan a targeted request before seller cargo readiness', async () => {
  const order = dataOf(
    await api('POST', '/api/v1/orders', {
      cookie: state.vendorCookie,
      key: `${runId}-pre-ready-order`,
      body: {
        buyerBusinessId: state.buyerBusinessId,
        items: [{ lotId: state.lotId, quantity: 800 }],
        destination: { city: 'Jodhpur' },
      },
    }),
    'pre-ready order',
  );
  const detail = dataOf(
    await api('GET', `/api/v1/orders/${order.id}`, {
      cookie: state.vendorCookie,
    }),
    'pre-ready detail',
  );
  const consignmentId = (detail.consignments as Record<string, unknown>[])[0]!
    .id as string;
  await acceptCarrierQuotes(order.id as string, state.vendorCookie);
  const payment = dataOf(
    await api('POST', `/api/v1/orders/${order.id}/payments/demo`, {
      cookie: state.vendorCookie,
      key: `${runId}-pre-ready-advance`,
      body: {
        purpose: 'ADVANCE',
        method: 'UPI_SIMULATED',
        fleetBusinessId: state.fleetBusinessId,
      },
    }),
    'pre-ready advance',
  );
  const requestId = (payment.transportRequests as Record<string, unknown>[])[0]!
    .id as string;
  const first = dataOf(
    await api('POST', `/api/v1/transport-requests/${requestId}/accept`, {
      cookie: state.fleetCookie,
      body: {},
    }),
    'targeted acceptance',
  );
  expect(first).toMatchObject({
    status: 'ACCEPTED',
    consignmentStatus: 'PENDING',
    planningState: 'READY_TO_PLAN',
    cargoReady: false,
    owner_business_id: state.fleetBusinessId,
  });
  const repeat = await api(
    'POST',
    `/api/v1/transport-requests/${requestId}/accept`,
    {
      cookie: state.fleetCookie,
      body: {},
    },
  );
  expect(repeat.status).toBe(200);
  const window = {
    plannedStartAt: new Date(Date.now() + 60_000).toISOString(),
    plannedEndAt: new Date(Date.now() + 3_600_000).toISOString(),
  };
  const trip = dataOf(
    await api('POST', '/api/v1/trips', {
      cookie: state.fleetCookie,
      key: `${runId}-pre-ready-early`,
      body: { requestId, fleetBusinessId: state.fleetBusinessId, ...window },
    }),
    'advance planned trip',
  );
  expect(trip.status).toBe('PLANNED');
  const ready = dataOf(
    await api('POST', `/api/v1/consignments/${consignmentId}/ready`, {
      cookie: state.vendorCookie,
      body: {
        origin: { city: 'Jaipur' },
        weightKg: 1000,
        volumeM3: 5,
        packageEquivalent: 10,
        packageCount: 10,
      },
    }),
    'seller readiness after planning',
  );
  expect(ready).toMatchObject({ status: 'ASSIGNED', is_cargo_ready: true });
  const accepted = await pg.query(
    `select status,owner_business_id,accepted_at,accepted_by_auth_user_id
     from app.transport_requests where id=$1`,
    [requestId],
  );
  expect(accepted.rows[0]).toMatchObject({
    status: 'ASSIGNED',
    owner_business_id: state.fleetBusinessId,
  });
  expect(accepted.rows[0].accepted_at).toBeTruthy();
  expect(accepted.rows[0].accepted_by_auth_user_id).toBeTruthy();
}, 120_000);

it('only one matching fleet can accept a pooled request before trip planning', async () => {
  const other = await signIn();
  const otherBusiness = dataOf(
    await api('POST', '/api/v1/businesses', {
      cookie: other.cookie,
      body: {
        name: `Pool Accept Fleet ${runId}`,
        kind: 'FLEET_OWNER',
        capabilities: ['FLEET_OPERATOR'],
      },
    }),
    'second pool fleet',
  );
  dataOf(
    await api('POST', '/api/v1/subscriptions/demo', {
      cookie: other.cookie,
      key: `${runId}-pool-accept-subscription`,
      body: { businessId: otherBusiness.id, method: 'UPI_SIMULATED' },
    }),
    'second pool subscription',
  );
  for (const fleet of [
    { cookie: state.fleetCookie, id: state.fleetBusinessId },
    { cookie: other.cookie, id: otherBusiness.id as string },
  ]) {
    dataOf(
      await api('POST', '/api/v1/fleet/corridors', {
        cookie: fleet.cookie,
        body: {
          fleetBusinessId: fleet.id,
          originCity: 'Jaipur',
          destinationCity: 'Jodhpur',
        },
      }),
      'pool accept corridor',
    );
  }
  const order = dataOf(
    await api('POST', '/api/v1/orders', {
      cookie: state.vendorCookie,
      key: `${runId}-pool-accept-order`,
      body: {
        buyerBusinessId: state.buyerBusinessId,
        items: [{ lotId: state.lotId, quantity: 800 }],
        destination: { city: 'Jodhpur' },
      },
    }),
    'pool accept order',
  );
  const detail = dataOf(
    await api('GET', `/api/v1/orders/${order.id}`, {
      cookie: state.vendorCookie,
    }),
    'pool accept detail',
  );
  const consignmentId = (detail.consignments as Record<string, unknown>[])[0]!
    .id as string;
  await acceptCarrierQuotes(order.id as string, state.vendorCookie);
  const payment = dataOf(
    await api('POST', `/api/v1/orders/${order.id}/payments/demo`, {
      cookie: state.vendorCookie,
      key: `${runId}-pool-accept-advance`,
      body: { purpose: 'ADVANCE', method: 'UPI_SIMULATED' },
    }),
    'pool accept advance',
  );
  const requestId = (payment.transportRequests as Record<string, unknown>[])[0]!
    .id as string;
  dataOf(
    await api('POST', `/api/v1/consignments/${consignmentId}/ready`, {
      cookie: state.vendorCookie,
      body: {
        origin: { city: 'Jaipur' },
        weightKg: 1000,
        volumeM3: 5,
        packageEquivalent: 10,
        packageCount: 10,
      },
    }),
    'pool accept seller readiness',
  );
  const attempts = await Promise.all([
    api('POST', `/api/v1/transport-requests/${requestId}/accept`, {
      cookie: state.fleetCookie,
      body: { fleetBusinessId: state.fleetBusinessId },
    }),
    api('POST', `/api/v1/transport-requests/${requestId}/accept`, {
      cookie: other.cookie,
      body: { fleetBusinessId: otherBusiness.id },
    }),
  ]);
  expect(
    attempts.filter((attempt) => attempt.status === 201).length,
    attempts.map((attempt) => attempt.raw).join('\n'),
  ).toBe(1);
  expect(
    attempts.filter((attempt) => [404, 409].includes(attempt.status)).length,
  ).toBe(1);
  const winner =
    attempts[0]!.status === 201
      ? { cookie: state.fleetCookie, id: state.fleetBusinessId }
      : { cookie: other.cookie, id: otherBusiness.id as string };
  const accepted = await pg.query(
    `select status,owner_business_id,accepted_at from app.transport_requests where id=$1`,
    [requestId],
  );
  expect(accepted.rows[0]).toMatchObject({
    status: 'ACCEPTED',
    owner_business_id: winner.id,
  });
  expect(accepted.rows[0].accepted_at).toBeTruthy();
  const trip = dataOf(
    await api('POST', '/api/v1/trips', {
      cookie: winner.cookie,
      key: `${runId}-pool-accept-trip`,
      body: {
        requestId,
        fleetBusinessId: winner.id,
        plannedStartAt: new Date(Date.now() + 60_000).toISOString(),
        plannedEndAt: new Date(Date.now() + 3_600_000).toISOString(),
      },
    }),
    'winner planned trip',
  );
  expect(trip.status).toBe('PLANNED');
}, 120_000);

afterAll(async () => {
  if (server) {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  }
  await pg.end().catch(() => undefined);
});
