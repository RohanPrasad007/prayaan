/**
 * End-to-end journey smoke test against the live database, API and worker.
 *
 * Run: npm run smoke (or npm run --workspace=@vt/api smoke)
 *
 * Prerequisites: running API on config.PORT, running worker, dev database,
 * SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY for the media leg, an existing independent Admin session via --admin-cookie-file,
 * and the storage bucket created once via `npm run --workspace=@vt/api create-storage-bucket`.
 *
 * OTP_MODE=console is not required here: the script reads the OTP from the
 * better_auth.verification row (local/dev convenience only — never enabled outside test).
 *
 * Three actors: vendor business (BUYER+SELLER), fleet-owner business, driver.
 */
import { randomInt, randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { Pool } from 'pg';
import { config } from './config.js';

const BASE = `http://localhost:${config.PORT}`;
// Real, nonempty 1x1 PNG. Zero-byte uploads can be accepted before object
// metadata becomes visible and are invalid evidence in any case.
const evidenceImage = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=',
  'base64',
);
let step = 0;

function check(ok: boolean, message: string): void {
  if (!ok) throw new Error(`ASSERTION FAILED: ${message}`);
}

async function runStep(
  name: string,
  fn: () => Promise<string>,
): Promise<string> {
  step += 1;
  try {
    const detail = await fn();
    console.info(
      `  [${String(step).padStart(2, '0')}] OK   ${name}${detail ? ` — ${detail}` : ''}`,
    );
    return detail ?? '';
  } catch (error) {
    console.info(
      `  [${String(step).padStart(2, '0')}] FAIL ${name}: ${error instanceof Error ? error.message : String(error)}`,
    );
    throw error;
  }
}

type Row = Record<string, unknown>;
const row = (value: unknown): Row => {
  check(value !== null && typeof value === 'object', 'expected object payload');
  return value as Row;
};

interface Session {
  phone: string;
  cookie: string;
  userId?: string;
}

const pg = new Pool({
  connectionString: config.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
  max: 1,
  idleTimeoutMillis: 15_000,
});
pg.on('error', (error) =>
  console.error('Smoke database connection lost:', error.message),
);

async function api(request: {
  method: string;
  path: string;
  body?: unknown;
  cookie?: string;
  headers?: Record<string, string>;
}) {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...request.headers,
  };
  if (request.cookie) headers.Cookie = request.cookie;
  const replaySafe =
    request.method === 'GET' ||
    request.method === 'HEAD' ||
    Boolean(headers['Idempotency-Key']);
  for (let attempt = 0; ; attempt += 1) {
    try {
      const response = await fetch(`${BASE}${request.path}`, {
        method: request.method,
        headers,
        body:
          request.body === undefined ? undefined : JSON.stringify(request.body),
      });
      const text = await response.text();
      let parsed: unknown = null;
      try {
        parsed = text ? JSON.parse(text) : null;
      } catch {
        parsed = text;
      }
      if (replaySafe && response.status >= 500 && attempt < 2) {
        await new Promise((resolve) =>
          setTimeout(resolve, 500 * (attempt + 1)),
        );
        continue;
      }
      return {
        status: response.status,
        setCookies: response.headers.getSetCookie() ?? [],
        body: parsed as unknown,
        raw: text,
      };
    } catch (error) {
      if (!replaySafe || attempt >= 2) throw error;
      await new Promise((resolve) => setTimeout(resolve, 500 * (attempt + 1)));
    }
  }
}
function data(body: unknown, status: number, label: string): Row {
  check(
    status < 400,
    `${label} failed with HTTP ${status}: ${JSON.stringify(body).slice(0, 300)}`,
  );
  const envelope = body as { data?: unknown };
  check(
    envelope && envelope.data !== undefined && envelope.data !== null,
    `${label} returned no data envelope`,
  );
  return row(envelope.data);
}
function field(source: Row, name: string, label: string): string {
  const value = source[name];
  check(
    typeof value === 'string' && value.length > 0,
    `${label}.${name} missing`,
  );
  return value as string;
}

let adminCookie = '';
async function adminReviewDocument(
  kind: 'DRIVER_ASSET' | 'VEHICLE_DOCUMENT',
  id: string,
) {
  const reviewed = await api({
    method: 'POST',
    path: `/api/v1/platform/document-reviews/${kind}/${id}`,
    cookie: adminCookie,
    headers: { 'Idempotency-Key': randomUUID() },
    body: {
      decision: 'MANUALLY_REVIEWED',
      checksPerformed: ['Controlled synthetic fixture image inspected'],
      reason:
        'Automated controlled-fixture acceptance only; no authenticity claim',
      expiresOn: isoInHours(24 * 7).slice(0, 10),
    },
  });
  check(
    data(reviewed.body, reviewed.status, 'Admin document review').decision ===
      'MANUALLY_REVIEWED',
    'Admin review failed',
  );
}
async function adminApproveEntity(kind: 'DRIVER' | 'VEHICLE', id: string) {
  const detail = await api({
    method: 'GET',
    path: `/api/v1/platform/verifications/${kind}/${id}`,
    cookie: adminCookie,
  });
  const current = data(
    detail.body,
    detail.status,
    'Admin verification details',
  );
  check(
    current.canApprove === true,
    'Current independent document reviews required',
  );
  const saved = await api({
    method: 'POST',
    path: `/api/v1/platform/verifications/${kind}/${id}`,
    cookie: adminCookie,
    headers: { 'Idempotency-Key': randomUUID() },
    body: {
      decision: 'APPROVE',
      expectedRevision: current.revision,
      reason:
        'Controlled synthetic fixture accepted after Admin evidence review',
    },
  });
  check(
    data(saved.body, saved.status, 'Admin entity approval').status ===
      (kind === 'DRIVER' ? 'APPROVED' : 'VERIFIED'),
    'Admin approval failed',
  );
}

async function uploadVehicleDocuments(
  vehicleId: string,
  cookie: string,
  runId: string,
): Promise<void> {
  for (const kind of [
    'REGISTRATION_CERTIFICATE',
    'FITNESS_CERTIFICATE',
    'INSURANCE_POLICY',
    'POLLUTION_UNDER_CONTROL',
  ] as const) {
    const intent = await api({
      method: 'POST',
      path: `/api/v1/vehicles/${vehicleId}/document-upload-intents`,
      cookie,
      body: {
        documentType: kind,
        fileName: `${kind}.png`,
        mimeType: 'image/png',
        sizeBytes: evidenceImage.length,
        documentNumber: `${kind}-${runId}`,
        ...(kind === 'REGISTRATION_CERTIFICATE'
          ? {}
          : { validUntil: isoInHours(24 * 365).slice(0, 10) }),
      },
    });
    const ticket = data(intent.body, intent.status, `${kind} upload intent`);
    const upload = await fetch(String(ticket.signedUploadUrl), {
      method: 'PUT',
      headers: { 'Content-Type': 'image/png' },
      body: evidenceImage,
    });
    check(upload.ok, `${kind} storage upload ${upload.status}`);
    const documentId = field(ticket, 'documentId', `${kind} document`);
    const complete = await api({
      method: 'POST',
      path: `/api/v1/documents/${documentId}/complete`,
      cookie,
    });
    check(
      data(complete.body, complete.status, `${kind} complete`).status ===
        'PENDING_REVIEW',
      `${kind} was not ready for review`,
    );
    await adminReviewDocument('VEHICLE_DOCUMENT', documentId);
  }
}

const lineTotalMinor = (unitPriceMinor: bigint, quantity: number): bigint =>
  (unitPriceMinor * BigInt(Math.round(quantity * 10_000)) + 5_000n) / 10_000n;
const advanceMinor = (totalMinor: bigint): bigint => (totalMinor + 2n) / 5n;
const orderAdvanceMinor = (
  goodsMinor: bigint,
  freightMinor: bigint,
  chargesMinor: bigint = 0n,
): bigint => advanceMinor(goodsMinor) + freightMinor + chargesMinor;
const freightCostMinor = (
  distanceM: number,
  rateMinorPerKm: bigint,
  multiplierBp: number,
  tollsMinor: bigint,
): bigint =>
  (BigInt(distanceM) * rateMinorPerKm * BigInt(multiplierBp) + 5_000_000n) /
    10_000_000n +
  tollsMinor;

interface VendorState {
  phone: string;
  businessId: string;
  userId: string;
  subscriptionId: string;
  lotId: string;
  idempotencyKey: string;
  orderId: string;
  consignmentId: string;
  estimateId: string;
  freightTotal: bigint;
  total: bigint;
  orderId2: string;
  consignmentId2: string;
  paidMinor2: string;
}

const isoInHours = (hours: number): string =>
  new Date(Date.now() + hours * 3_600_000).toISOString().replace('Z', '+00:00');

async function main(): Promise<void> {
  const index = process.argv.indexOf('--admin-cookie-file');
  if (index < 0 || !process.argv[index + 1])
    throw new Error(
      `This journey requires an existing independent ${config.APP_NAME} Admin session. Supply --admin-cookie-file <private local cookie-header file>. No self-approval fallback exists.`,
    );
  adminCookie = readFileSync(process.argv[index + 1]!, 'utf8').trim();
  check(
    adminCookie.length > 0 && !/[\r\n]/.test(adminCookie),
    'Invalid Admin cookie header',
  );
  const staff = await api({
    method: 'GET',
    path: '/api/v1/platform/me',
    cookie: adminCookie,
  });
  check(
    ['ADMIN', 'SUPER_ADMIN'].includes(
      String(data(staff.body, staff.status, 'Admin preflight').role),
    ),
    'Independent Admin session required before creating fixtures',
  );
  // Unique Idempotency-Key prefix so replayed keys never collide across runs
  const runId = `${Date.now().toString(36)}-${Math.floor(Math.random() * 1e6).toString(36)}`;
  console.info(`E2E smoke against ${BASE}`);

  // ---------- Vendor (buyer + seller) ----------
  const vendor = {} as VendorState;
  await runStep('vendor provisioned phone', async () => {
    vendor.phone = `+919${String(randomInt(100000000, 999999999))}`.replace(
      '919919',
      '919900',
    );
    await pg.query(
      `insert into app.onboarding_phones (phone_e164,purpose,expires_at) values ($1,'BUSINESS',now()+interval '7 days')
       on conflict (phone_e164) do update set purpose='BUSINESS',expires_at=excluded.expires_at`,
      [vendor.phone],
    );
    return vendor.phone;
  });
  const vendorSession = {} as Session;
  await runStep('vendor OTP session', async () => {
    const sent = await api({
      method: 'POST',
      path: '/api/auth/phone-number/send-otp',
      body: { phoneNumber: vendor.phone },
    });
    check(sent.status === 200, `send-otp ${JSON.stringify(sent.body)}`);
    const stored = await pg.query(
      `select left(value,6) as code from better_auth.verification where identifier=$1 order by "createdAt" desc limit 1`,
      [vendor.phone],
    );
    const otp = stored.rows[0]?.code;
    check(
      typeof otp === 'string' && /^\d{6}$/.test(otp),
      'OTP unreadable from verification table',
    );
    const verified = await api({
      method: 'POST',
      path: '/api/auth/phone-number/verify',
      body: { phoneNumber: vendor.phone, code: otp },
    });
    check(verified.status === 200, `verify ${JSON.stringify(verified.body)}`);
    vendorSession.cookie = verified.setCookies
      .map((line) => line.split(';')[0])
      .join('; ');
    check(
      vendorSession.cookie.includes('better-auth.session_token'),
      'session cookie missing',
    );
    return 'cookie acquired';
  });
  await runStep('vendor business created', async () => {
    const result = await api({
      method: 'POST',
      path: '/api/v1/businesses',
      cookie: vendorSession.cookie,
      body: {
        name: `Smoke Vendor ${Date.now()}`,
        kind: 'VENDOR',
        capabilities: ['BUYER', 'SELLER'],
      },
    });
    vendor.businessId = field(
      data(result.body, result.status, 'businesses'),
      'id',
      'business',
    );
    const me = await api({
      method: 'GET',
      path: '/api/v1/me',
      cookie: vendorSession.cookie,
    });
    const meData = data(me.body, me.status, 'me');
    vendor.userId = field(meData, 'userId', 'me');
    const capabilities = ((meData.businesses as Row[]) ?? []).map((business) =>
      (business.capabilities as string[]).join(','),
    );
    check(
      capabilities.some(
        (value) => value.includes('BUYER') && value.includes('SELLER'),
      ),
      'vendor capabilities missing',
    );
    return `business ${vendor.businessId}`;
  });
  await runStep('vendor demo subscription activated', async () => {
    // Entitlement gate first: publishing before any subscription must fail
    const draft = await api({
      method: 'POST',
      path: '/api/v1/lots',
      cookie: vendorSession.cookie,
      body: {
        sellerBusinessId: vendor.businessId,
        title: 'Draft lot (entitlement gate)',
        originLocation: { locationName: 'Jaipur warehouse', city: 'Jaipur' },
        unitCode: 'KG',
        askingPriceMinor: 24000,
        availableQty: 500,
        minimumOrderQty: 100,
      },
    });
    const draftLotId = field(
      data(draft.body, draft.status, 'draft lot'),
      'id',
      'draft lot',
    );
    const gated = await api({
      method: 'POST',
      path: `/api/v1/lots/${draftLotId}/publish`,
      cookie: vendorSession.cookie,
    });
    check(
      gated.status === 409,
      `publish without subscription should 409, got ${gated.status}`,
    );
    const result = await api({
      method: 'POST',
      path: '/api/v1/subscriptions/demo',
      cookie: vendorSession.cookie,
      headers: { 'Idempotency-Key': `${runId}-sub-initial` },
      body: { businessId: vendor.businessId, method: 'UPI_SIMULATED' },
    });
    const body = data(result.body, result.status, 'subscription');
    check(body_notice(result.body), 'demo banner missing on subscription');
    vendor.subscriptionId = field(row(body.subscription), 'id', 'subscription');
    return 'gate enforced, ACTIVE_DEMO for 30 days';
  });
  await runStep(
    'listing created + subscribe-gated publish + price limit',
    async () => {
      const lotRequest = {
        method: 'POST',
        path: '/api/v1/lots',
        cookie: vendorSession.cookie,
        body: {
          sellerBusinessId: vendor.businessId,
          title: 'Pesticide-free paddy sacks',
          originLocation: { locationName: 'Jaipur warehouse', city: 'Jaipur' },
          unitCode: 'KG',
          askingPriceMinor: 25000,
          availableQty: 5000,
          minimumOrderQty: 800,
        },
      } as const;
      // Subscription is already active from the previous step — a second one must conflict
      const duplicateSubscription = await api({
        method: 'POST',
        path: '/api/v1/subscriptions/demo',
        cookie: vendorSession.cookie,
        headers: { 'Idempotency-Key': `${runId}-sub-duplicate` },
        body: { businessId: vendor.businessId, method: 'UPI_SIMULATED' },
      });
      check(
        duplicateSubscription.status === 409,
        `second subscription should conflict, got ${duplicateSubscription.status}`,
      );
      const created = await api(lotRequest);
      vendor.lotId = field(
        data(created.body, created.status, 'lot'),
        'id',
        'lot',
      );
      const published = await api({
        method: 'POST',
        path: `/api/v1/lots/${vendor.lotId}/publish`,
        cookie: vendorSession.cookie,
      });
      const pub = data(published.body, published.status, 'publish');
      check(String(pub.status) === 'PUBLISHED', 'listing not published');
      for (const [index, nextPrice] of [26000, 27000, 28000].entries()) {
        const change = await api({
          method: 'POST',
          path: `/api/v1/lots/${vendor.lotId}/price`,
          cookie: vendorSession.cookie,
          body: { askingPriceMinor: nextPrice },
        });
        if (index < 2)
          check(
            change.status < 400,
            `price change ${index + 1} rejected: ${change.raw.slice(0, 200)}`,
          );
        else
          check(
            change.status === 429,
            `third price change should 429, got ${change.status}`,
          );
      }
      return 'published, 2-change limit enforced';
    },
  );
  await runStep('purchase order + idempotent replay', async () => {
    vendor.idempotencyKey = `smoke-${Date.now()}-order`;
    const body = {
      buyerBusinessId: vendor.businessId,
      items: [{ lotId: vendor.lotId, quantity: 800 }],
      destination: { city: 'Jodhpur', state: 'RJ' },
    };
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'Idempotency-Key': vendor.idempotencyKey,
      Cookie: vendorSession.cookie,
    };
    const firstResponse = await fetch(`${BASE}/api/v1/orders`, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
    });
    const firstText = await firstResponse.text();
    check(
      firstResponse.status < 400,
      `order creation failed: ${firstText.slice(0, 300)}`,
    );
    const created = row(
      (JSON.parse(firstText) as { data: unknown }).data as Row,
    );
    vendor.orderId = field(created, 'id', 'order');
    const goods = BigInt(String(created.goods_subtotal_minor));
    const expectedGoods = lineTotalMinor(27000n, 800);
    check(
      goods === expectedGoods,
      `goods subtotal ${goods} != ${expectedGoods}`,
    );
    check(
      BigInt(String(created.advance_due_minor)) === advanceMinor(goods),
      'advance mismatch before freight',
    );
    const replay = await fetch(`${BASE}/api/v1/orders`, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
    });
    const replayData = row(
      ((await replay.json()) as { data: unknown }).data as Row,
    );
    check(
      field(replayData, 'id', 'replay order') === vendor.orderId,
      'idempotent replay produced a second order',
    );
    return `order ${vendor.orderId}`;
  });
  await runStep('consignment declared ready', async () => {
    const detail = await api({
      method: 'GET',
      path: `/api/v1/orders/${vendor.orderId}`,
      cookie: vendorSession.cookie,
    });
    const order = data(detail.body, detail.status, 'order detail');
    const consignments = (order.consignments as Row[]) ?? [];
    check(consignments.length > 0, 'no consignments');
    vendor.consignmentId = field(consignments[0]!, 'id', 'consignment');
    const ready = await api({
      method: 'POST',
      path: `/api/v1/consignments/${vendor.consignmentId}/ready`,
      cookie: vendorSession.cookie,
      body: {
        origin: { city: 'Jaipur' },
        weightKg: 5000,
        volumeM3: 30,
        packageEquivalent: 40,
        packageCount: 40,
      },
    });
    const readyData = data(ready.body, ready.status, 'consignment ready');
    check(
      String(readyData.status) === 'READY',
      `consignment status ${readyData.status}`,
    );
    return vendor.consignmentId;
  });

  // ---------- Fleet owner ----------
  const fleet = {} as Record<string, string>;
  const fleetSession = {} as Session;
  const acceptCarrierQuote = async (
    orderId: string,
    buyerCookie: string,
    consignmentId: string,
    amountMinor: string,
    suffix: string,
  ) => {
    const invitations = await api({
      method: 'POST',
      path: `/api/v1/orders/${orderId}/freight-quote-invitations`,
      cookie: buyerCookie,
      headers: { 'Idempotency-Key': `${runId}-invite-${suffix}` },
      body: { fleetBusinessId: fleet.businessId },
    });
    const invitation = (
      data(
        invitations.body,
        invitations.status,
        'carrier invitation',
      ) as unknown as Row[]
    ).find((item) => item.consignment_id === consignmentId);
    if (!invitation) throw new Error('Carrier invitation was not created');
    const submitted = await api({
      method: 'POST',
      path: `/api/v1/freight-quote-invitations/${invitation.id}/quotes`,
      cookie: fleetSession.cookie,
      headers: { 'Idempotency-Key': `${runId}-carrier-quote-${suffix}` },
      body: {
        amountMinor,
        terms: 'Carrier pickup and delivery included',
        expiresAt: new Date(Date.now() + 86400000).toISOString(),
      },
    });
    const quote = data(submitted.body, submitted.status, 'carrier quote');
    const accepted = await api({
      method: 'POST',
      path: `/api/v1/orders/${orderId}/accept-freight`,
      cookie: buyerCookie,
      headers: { 'Idempotency-Key': `${runId}-accept-freight-${suffix}` },
      body: { estimateIds: [quote.id] },
    });
    return { quote, accepted };
  };
  await runStep('fleet business + vehicle + driver', async () => {
    fleet.phone = `+919${String(randomInt(100000000, 999999999))}`.replace(
      '919919',
      '919901',
    );
    await pg.query(
      `insert into app.onboarding_phones (phone_e164,purpose,expires_at) values ($1,'BUSINESS',now()+interval '7 days')
       on conflict (phone_e164) do update set purpose='BUSINESS',expires_at=excluded.expires_at`,
      [fleet.phone],
    );
    const sent = await api({
      method: 'POST',
      path: '/api/auth/phone-number/send-otp',
      body: { phoneNumber: fleet.phone },
    });
    check(sent.status === 200, `fleet send-otp ${JSON.stringify(sent.body)}`);
    const stored = await pg.query(
      `select left(value,6) as code from better_auth.verification where identifier=$1 order by "createdAt" desc limit 1`,
      [fleet.phone],
    );
    const verified = await api({
      method: 'POST',
      path: '/api/auth/phone-number/verify',
      body: { phoneNumber: fleet.phone, code: stored.rows[0]?.code },
    });
    check(
      verified.status === 200,
      `fleet verify ${JSON.stringify(verified.body)}`,
    );
    fleetSession.cookie = verified.setCookies
      .map((line) => line.split(';')[0])
      .join('; ');
    const business = await api({
      method: 'POST',
      path: '/api/v1/businesses',
      cookie: fleetSession.cookie,
      body: {
        name: `Smoke Fleet ${Date.now()}`,
        kind: 'FLEET_OWNER',
        capabilities: ['FLEET_OPERATOR'],
      },
    });
    fleet.businessId = field(
      data(business.body, business.status, 'fleet business'),
      'id',
      'fleet business',
    );
    const corridor = await api({
      method: 'POST',
      path: '/api/v1/fleet/corridors',
      cookie: fleetSession.cookie,
      body: {
        fleetBusinessId: fleet.businessId,
        originCity: 'Jaipur',
        destinationCity: 'Jodhpur',
      },
    });
    check(
      data(corridor.body, corridor.status, 'fleet corridor').origin_city ===
        'jaipur',
      'fleet corridor was not registered',
    );
    const vehicle = await api({
      method: 'POST',
      path: '/api/v1/vehicles',
      cookie: fleetSession.cookie,
      body: {
        ownerBusinessId: fleet.businessId,
        registrationNumber: `RJ14SM${randomInt(1000, 9999)}`,
        bodyType: 'Open flatbed',
        maxCargoLengthM: 6.25,
        payloadKg: 9000,
        volumeM3: 40,
        packageCapacity: 100,
      },
    });
    fleet.vehicleId = field(
      data(vehicle.body, vehicle.status, 'vehicle'),
      'id',
      'vehicle',
    );
    fleet.vehicleNumber = field(
      data(vehicle.body, vehicle.status, 'vehicle'),
      'registration_number',
      'vehicle',
    );
    fleet.driverPhone =
      `+919${String(randomInt(100000000, 999999999))}`.replace(
        '919919',
        '919902',
      );
    const driver = await api({
      method: 'POST',
      path: '/api/v1/drivers',
      cookie: fleetSession.cookie,
      body: {
        ownerBusinessId: fleet.businessId,
        fullName: 'Smoked Driver',
        phoneNumber: fleet.driverPhone,
      },
    });
    const driverRow = data(driver.body, driver.status, 'driver');
    fleet.driverId = field(driverRow, 'id', 'driver');
    return `vehicle ${fleet.vehicleId}, driver ${fleet.driverId}`;
  });
  await runStep(
    'fleet vehicle documents uploaded and Admin reviewed',
    async () => {
      await uploadVehicleDocuments(
        fleet.vehicleId!,
        fleetSession.cookie,
        runId,
      );
      const listed = await api({
        method: 'GET',
        path: `/api/v1/documents?businessId=${fleet.businessId}&vehicleId=${fleet.vehicleId}`,
        cookie: fleetSession.cookie,
      });
      check(
        ((row(listed.body).data as Row[]) ?? []).length === 4,
        'fleet document list is incomplete',
      );
      const retired = await api({
        method: 'POST',
        path: `/api/v1/vehicles/${fleet.vehicleId}/demo-verification`,
        cookie: fleetSession.cookie,
      });
      check(
        retired.status === 410,
        'Fleet self-verification must remain retired',
      );
      await adminApproveEntity('VEHICLE', fleet.vehicleId!);
      return 'Four controlled document reviews and independent Admin vehicle approval recorded';
    },
  );
  await runStep('demo rate card', async () => {
    const card = await api({
      method: 'POST',
      path: '/api/v1/rate-cards/demo',
      cookie: fleetSession.cookie,
      body: {
        ownerBusinessId: fleet.businessId,
        rateMinorPerKm: 500,
        bodyMultiplierBp: 10000,
      },
    });
    fleet.rateCardId = field(
      data(card.body, card.status, 'rate card'),
      'id',
      'rate card',
    );
    return fleet.rateCardId;
  });
  await runStep('freight estimate + acceptance', async () => {
    const estimate = await api({
      method: 'POST',
      path: '/api/v1/freight-estimates/demo',
      cookie: vendorSession.cookie,
      body: {
        consignmentId: vendor.consignmentId,
        rateCardId: fleet.rateCardId,
        distanceM: 300000,
        tollsMinor: 5000,
      },
    });
    const estimateRow = data(estimate.body, estimate.status, 'estimate');
    check(estimateRow.notice !== undefined, 'demo notice missing');
    const expectedFreight = freightCostMinor(300000, 500n, 10000, 5000n);
    check(
      BigInt(String(estimateRow.amount_minor)) === expectedFreight,
      `estimate ${estimateRow.amount_minor} != ${expectedFreight}`,
    );
    const rejectedDemo = await api({
      method: 'POST',
      path: `/api/v1/orders/${vendor.orderId}/accept-freight`,
      cookie: vendorSession.cookie,
      headers: { 'Idempotency-Key': `${runId}-reject-demo-quote` },
      body: { estimateIds: [estimateRow.id] },
    });
    check(rejectedDemo.status === 409, 'illustrative quote was accepted');
    const { quote, accepted: accept } = await acceptCarrierQuote(
      vendor.orderId,
      vendorSession.cookie,
      vendor.consignmentId,
      expectedFreight.toString(),
      '1',
    );
    vendor.estimateId = field(quote, 'id', 'carrier quote');
    const accepted = data(accept.body, accept.status, 'accept-freight');
    // Same key + same body must replay the stored response, not re-execute
    const replay = await api({
      method: 'POST',
      path: `/api/v1/orders/${vendor.orderId}/accept-freight`,
      cookie: vendorSession.cookie,
      headers: { 'Idempotency-Key': `${runId}-accept-freight-1` },
      body: { estimateIds: [vendor.estimateId] },
    });
    check(
      replay.status === accept.status &&
        String((row(replay.body).data as Row).freight_total_minor) ===
          String(accepted.freight_total_minor),
      `idempotent replay of accept-freight failed: ${replay.raw.slice(0, 200)}`,
    );
    vendor.freightTotal = BigInt(String(accepted.freight_total_minor));
    check(
      vendor.freightTotal === expectedFreight,
      `freight_total ${accepted.freight_total_minor} != ${expectedFreight}`,
    );
    vendor.total = BigInt(String(accepted.total_minor));
    return `freight ${vendor.freightTotal}`;
  });
  await runStep('demo advance payment', async () => {
    const pay = await api({
      method: 'POST',
      path: `/api/v1/orders/${vendor.orderId}/payments/demo`,
      cookie: vendorSession.cookie,
      headers: { 'Idempotency-Key': `${runId}-advance-1` },
      body: {
        purpose: 'ADVANCE',
        method: 'UPI_SIMULATED',
        fleetBusinessId: fleet.businessId,
      },
    });
    const paid = data(pay.body, pay.status, 'advance payment');
    check(
      String(paid.status) === 'SUCCEEDED_DEMO',
      `payment status ${paid.status}`,
    );
    check(body_notice(pay.body), 'demo banner missing on payment');
    check(
      BigInt(String(paid.amount_minor)) ===
        orderAdvanceMinor(
          vendor.total - vendor.freightTotal,
          vendor.freightTotal,
        ),
      `advance ${paid.amount_minor} != ${orderAdvanceMinor(vendor.total - vendor.freightTotal, vendor.freightTotal)}`,
    );
    const generated = (paid.transportRequests as Row[]) ?? [];
    check(
      generated.length === 1 &&
        generated[0]?.consignment_id === vendor.consignmentId,
      'advance did not create the selected fleet transport request',
    );
    fleet.requestId = field(generated[0]!, 'id', 'generated transport request');
    const order = await api({
      method: 'GET',
      path: `/api/v1/orders/${vendor.orderId}`,
      cookie: vendorSession.cookie,
    });
    const detail = data(order.body, order.status, 'paid order detail');
    const consignment = ((detail.consignments as Row[]) ?? [])[0];
    check(
      BigInt(String(consignment?.goods_subtotal_minor)) > 0n &&
        BigInt(String(consignment?.total_minor)) > 0n &&
        ((consignment?.items as Row[]) ?? []).length === 1,
      'consignment invoice lacks prices or nested items',
    );
    check(
      String(row(detail.advancePaymentRecord).id) === String(paid.id),
      'order detail lacks the demo advance record',
    );
    check(
      (detail.paymentRecords as Row[]).length === 1,
      'order detail lacks advance payment history',
    );
    const journey = (detail.journey as Row[]) ?? [];
    check(
      journey.length === 1 &&
        row(journey[0]?.transportRequest).id === fleet.requestId,
      'order detail cannot discover its transport request',
    );
    const again = await api({
      method: 'POST',
      path: `/api/v1/orders/${vendor.orderId}/payments/demo`,
      cookie: vendorSession.cookie,
      headers: { 'Idempotency-Key': `${runId}-advance-duplicate` },
      body: { purpose: 'ADVANCE', method: 'NEFT_SIMULATED' },
    });
    check(
      again.status === 409,
      `duplicate advance should 409, got ${again.status}`,
    );
    return `advance ${paid.amount_minor}`;
  });
  await runStep('transport request', async () => {
    const request = await api({
      method: 'POST',
      path: '/api/v1/transport-requests',
      cookie: vendorSession.cookie,
      body: {
        consignmentId: vendor.consignmentId,
        fleetBusinessId: fleet.businessId,
      },
    });
    const returnedId = field(
      data(request.body, request.status, 'transport request'),
      'id',
      'transport request',
    );
    check(
      returnedId === fleet.requestId && request.status === 200,
      'repeat transport request did not return the existing fleet request',
    );
    const detail = await api({
      method: 'GET',
      path: `/api/v1/transport-requests/${fleet.requestId}`,
      cookie: fleetSession.cookie,
    });
    const requestDetail = data(
      detail.body,
      detail.status,
      'fleet transport request detail',
    );
    check(
      String(requestDetail.order_ref).startsWith('ORD-') &&
        requestDetail.buyer_business_id === vendor.businessId,
      'fleet request detail lost its order reference under RLS',
    );
    const inbox = await api({
      method: 'GET',
      path: `/api/v1/transport-requests?businessId=${fleet.businessId}`,
      cookie: fleetSession.cookie,
    });
    const inboxRows = (row(inbox.body).data as Row[]) ?? [];
    check(
      inboxRows.some((entry) => entry.id === fleet.requestId),
      'fleet cannot see the transport request',
    );
    return returnedId;
  });

  await runStep('fleet subscription gates new trips', async () => {
    const tripBody = {
      requestId: fleet.requestId,
      plannedStartAt: isoInHours(2),
      plannedEndAt: isoInHours(8),
    };
    const blocked = await api({
      method: 'POST',
      path: '/api/v1/trips',
      cookie: fleetSession.cookie,
      headers: { 'Idempotency-Key': `${runId}-fleet-gate` },
      body: tripBody,
    });
    check(
      blocked.status === 409,
      `trip without fleet subscription should 409, got ${blocked.status}`,
    );
    const bought = await api({
      method: 'POST',
      path: '/api/v1/subscriptions/demo',
      cookie: fleetSession.cookie,
      headers: { 'Idempotency-Key': `${runId}-fleet-sub` },
      body: { businessId: fleet.businessId, method: 'UPI_SIMULATED' },
    });
    data(bought.body, bought.status, 'fleet subscription');
    const current = await api({
      method: 'GET',
      path: `/api/v1/subscriptions/current?businessId=${fleet.businessId}`,
      cookie: fleetSession.cookie,
    });
    check(
      row(data(current.body, current.status, 'fleet current subscription'))
        .hasActiveSubscription === true,
      'fleet subscription did not become active',
    );
    return 'fleet trip gate enforced, subscription active';
  });

  await runStep('trip planned with route legs + paise allocation', async () => {
    const trip = await api({
      method: 'POST',
      path: '/api/v1/trips',
      cookie: fleetSession.cookie,
      headers: { 'Idempotency-Key': `${runId}-trip-1` },
      body: {
        requestId: fleet.requestId,
        plannedStartAt: isoInHours(2),
        plannedEndAt: isoInHours(8),
      },
    });
    fleet.tripId = field(data(trip.body, trip.status, 'trip'), 'id', 'trip');
    const route = await api({
      method: 'POST',
      path: `/api/v1/trips/${fleet.tripId}/route/demo`,
      cookie: fleetSession.cookie,
      body: {
        vehicleId: fleet.vehicleId,
        rateCardId: fleet.rateCardId,
        stops: [
          { kind: 'PICKUP', address: { city: 'Jaipur' } },
          { kind: 'DROP', address: { city: 'Jodhpur' } },
        ],
        legs: [
          {
            distanceM: 300000,
            tollsMinor: 5000,
            consignmentIds: [vendor.consignmentId],
          },
        ],
      },
    });
    check(
      data(route.body, route.status, 'route').source === 'DEMO',
      'route source not marked demo',
    );
    const tripDetail = await api({
      method: 'GET',
      path: `/api/v1/trips/${fleet.tripId}`,
      cookie: fleetSession.cookie,
    });
    const tripRow = data(tripDetail.body, tripDetail.status, 'trip detail');
    const legs = (tripRow.legs as Row[]) ?? [];
    check(legs.length === 1, `expected 1 leg, got ${legs.length}`);
    const allocation = ((legs[0]!.allocations as Row[]) ?? [])[0];
    check(allocation !== undefined, 'leg allocation missing');
    const expectedCost = freightCostMinor(300000, 500n, 10000, 5000n);
    check(
      allocation !== undefined &&
        BigInt(String(allocation.allocatedMinor)) === expectedCost,
      'allocation must equal leg cost for single consignment',
    );
    return fleet.tripId;
  });
  // ---------- Driver ----------
  let demoEwayReference = '';
  await runStep(
    'demo e-way record and audited fleet vehicle update',
    async () => {
      const created = await api({
        method: 'POST',
        path: `/api/v1/consignments/${vendor.consignmentId}/eway-bill/demo`,
        cookie: vendorSession.cookie,
        headers: { 'Idempotency-Key': `${runId}-demo-eway` },
        body: {
          tripId: fleet.tripId,
          originPincode: '422001',
          destinationPincode: '411028',
          hsnCode: '070310',
          vehicleNumber: fleet.vehicleNumber,
        },
      });
      const bill = data(created.body, created.status, 'demo e-way create');
      demoEwayReference = field(bill, 'demoReference', 'demo e-way reference');
      check(
        bill.official === false &&
          bill.ewayBillNumber === null &&
          bill.qrCodeUrl === null,
        'demo record looks like an official document',
      );
      const updated = await api({
        method: 'POST',
        path: `/api/v1/trips/${fleet.tripId}/eway-bill/update-vehicle`,
        cookie: fleetSession.cookie,
        headers: { 'Idempotency-Key': `${runId}-demo-eway-vehicle` },
        body: {
          demoReference: demoEwayReference,
          vehicleNumber: fleet.vehicleNumber,
          reasonCode: 'TRANSSHIPMENT',
          reasonRemark: 'Demo fleet dispatch update',
        },
      });
      check(
        data(updated.body, updated.status, 'demo vehicle update').simulated ===
          true,
        'demo vehicle update failed',
      );
      const fetched = await api({
        method: 'GET',
        path: `/api/v1/consignments/${vendor.consignmentId}/eway-bill`,
        cookie: vendorSession.cookie,
      });
      check(
        data(fetched.body, fetched.status, 'demo e-way read').demoReference ===
          demoEwayReference,
        'demo record not readable by buyer',
      );
      return demoEwayReference;
    },
  );
  const driverSession = {} as Session;
  await runStep('driver activation code + challenge', async () => {
    const issue = await api({
      method: 'POST',
      path: `/api/v1/drivers/${fleet.driverId}/activation-code`,
      cookie: fleetSession.cookie,
    });
    const issued = data(issue.body, issue.status, 'activation code');
    const raw = field(issued, 'code', 'activation code');
    check(/^[A-F0-9]{32}$/.test(raw), 'activation code format');
    fleet.activationCode = raw;
    const challenge = await api({
      method: 'POST',
      path: '/api/v1/driver/activation-challenge',
      body: { phoneNumber: fleet.driverPhone, code: raw },
    });
    check(
      challenge.status === 200,
      `activation challenge ${JSON.stringify(challenge.body)}`,
    );
    const wrong = await api({
      method: 'POST',
      path: '/api/v1/driver/activation-challenge',
      body: { phoneNumber: fleet.driverPhone, code: ''.padEnd(32, 'A') },
    });
    check(wrong.status > 400, 'wrong activation code accepted');
    return 'challenge ok, wrong code rejected';
  });
  await runStep('driver OTP verify + session bind', async () => {
    const sent = await api({
      method: 'POST',
      path: '/api/auth/phone-number/send-otp',
      body: { phoneNumber: fleet.driverPhone },
    });
    check(sent.status === 200, `driver send-otp ${JSON.stringify(sent.body)}`);
    const stored = await pg.query(
      `select left(value,6) as code from better_auth.verification where identifier=$1 order by "createdAt" desc limit 1`,
      [fleet.driverPhone],
    );
    const verified = await api({
      method: 'POST',
      path: '/api/auth/phone-number/verify',
      body: { phoneNumber: fleet.driverPhone, code: stored.rows[0]?.code },
    });
    check(
      verified.status === 200,
      `driver verify ${JSON.stringify(verified.body)}`,
    );
    driverSession.cookie = verified.setCookies
      .map((line) => line.split(';')[0])
      .join('; ');
    const bind = await api({
      method: 'POST',
      path: '/api/v1/driver/activate',
      cookie: driverSession.cookie,
      body: { code: fleet.activationCode },
    });
    const bound = data(bind.body, bind.status, 'driver activate');
    check(String(bound.status) === 'ACTIVE', `driver status ${bound.status}`);
    check(
      field(bound, 'id', 'driver identity') === fleet.driverId,
      'activated another driver',
    );
    const session = await api({
      method: 'POST',
      path: '/api/v1/driver/session',
      cookie: driverSession.cookie,
    });
    const sessionData = data(session.body, session.status, 'driver session');
    check(
      field(sessionData, 'driverId', 'driver session') === fleet.driverId,
      'driver session bound to wrong driver',
    );
    return 'driver bound to pre-created record';
  });
  await runStep(
    'driver KYC upload, submit, and simulated self-approval',
    async () => {
      const assetIds: string[] = [];
      for (const documentType of ['AADHAAR_FRONT', 'DRIVING_LICENSE']) {
        const intent = await api({
          method: 'POST',
          path: '/api/v1/driver/kyc-upload-intents',
          cookie: driverSession.cookie,
          body: {
            documentType,
            mimeType: 'image/png',
            sizeBytes: evidenceImage.length,
          },
        });
        const intentData = data(
          intent.body,
          intent.status,
          'KYC upload intent',
        );
        const assetId = field(intentData, 'assetId', 'KYC asset');
        const upload = await fetch(
          field(intentData, 'signedUrl', 'KYC signed URL'),
          {
            method: 'PUT',
            headers: { 'Content-Type': 'image/png' },
            body: evidenceImage,
          },
        );
        check(upload.status < 300, `KYC upload failed HTTP ${upload.status}`);
        const completed = await api({
          method: 'POST',
          path: `/api/v1/driver/kyc-documents/${assetId}/complete`,
          cookie: driverSession.cookie,
        });
        check(
          data(completed.body, completed.status, 'KYC upload complete')
            .status === 'READY',
          'KYC asset is not ready',
        );
        assetIds.push(assetId);
      }
      const premature = await api({
        method: 'POST',
        path: '/api/v1/driver/demo-kyc-approve',
        cookie: driverSession.cookie,
      });
      check(
        premature.status === 410 &&
          row(row(premature.body).error).code === 'ADMIN_VERIFICATION_REQUIRED',
        'driver could self-approve before KYC submission',
      );
      const submitted = await api({
        method: 'POST',
        path: '/api/v1/driver/submit-kyc',
        cookie: driverSession.cookie,
        body: { documentAssetIds: assetIds, consentVersion: 'v1.0' },
      });
      check(
        data(submitted.body, submitted.status, 'KYC submission').kycStatus ===
          'SUBMITTED',
        'driver KYC was not submitted',
      );
      const review = await api({
        method: 'GET',
        path: `/api/v1/drivers/${fleet.driverId}/kyc-documents`,
        cookie: fleetSession.cookie,
      });
      const documents = data(
        review.body,
        review.status,
        'KYC owner review',
      ).documents;
      check(
        Array.isArray(documents) && documents.length === 2,
        'owner cannot review submitted images',
      );
      const outsider = await api({
        method: 'GET',
        path: `/api/v1/drivers/${fleet.driverId}/kyc-documents`,
        cookie: vendorSession.cookie,
      });
      check(
        outsider.status >= 400,
        'unrelated buyer viewed private KYC images',
      );
      const outsiderApproval = await api({
        method: 'POST',
        path: '/api/v1/driver/demo-kyc-approve',
        cookie: vendorSession.cookie,
      });
      check(
        outsiderApproval.status >= 400,
        'unbound user self-approved driver KYC',
      );
      const selfApproval = await api({
        method: 'POST',
        path: '/api/v1/driver/demo-kyc-approve',
        cookie: driverSession.cookie,
      });
      check(
        selfApproval.status === 410,
        'Driver self-approval must remain retired',
      );
      const ownerAttempt = await api({
        method: 'POST',
        path: `/api/v1/drivers/${fleet.driverId}/demo-kyc`,
        cookie: fleetSession.cookie,
      });
      check(
        ownerAttempt.status === 410,
        'Fleet Driver self-approval must remain retired',
      );
      for (const id of assetIds) await adminReviewDocument('DRIVER_ASSET', id);
      await adminApproveEntity('DRIVER', fleet.driverId!);
      return 'Synthetic assets submitted, individually reviewed and explicitly approved by independent Admin';
    },
  );
  await runStep(
    'standing truck and duty are separate from account state',
    async () => {
      const standing = await api({
        method: 'PATCH',
        path: `/api/v1/drivers/${fleet.driverId}/standing-vehicle`,
        cookie: fleetSession.cookie,
        body: { vehicleId: fleet.vehicleId },
      });
      check(
        String(
          data(standing.body, standing.status, 'standing vehicle')
            .assigned_vehicle_id,
        ) === fleet.vehicleId,
        'standing vehicle was not saved',
      );
      const before = await api({
        method: 'GET',
        path: '/api/v1/driver/dashboard',
        cookie: driverSession.cookie,
      });
      const dashboard = data(before.body, before.status, 'driver dashboard');
      check(
        String(row(dashboard.driver).status) === 'ACTIVE',
        'account was not active',
      );
      check(
        String(row(dashboard.driver).dutyStatus) === 'off_duty',
        'new driver should begin off duty',
      );
      check(
        String(row(dashboard.displayVehicle).id) === fleet.vehicleId,
        'standing truck not visible before trip',
      );
      check(
        String(row(dashboard.displayVehicle).source) === 'STANDING_ASSIGNMENT',
        'wrong truck source before trip',
      );
      const onDuty = await api({
        method: 'PUT',
        path: '/api/v1/driver/duty-status',
        cookie: driverSession.cookie,
        body: { dutyStatus: 'on_duty' },
      });
      check(
        String(data(onDuty.body, onDuty.status, 'on duty').duty_status) ===
          'on_duty',
        'driver did not go on duty',
      );
      return 'account ACTIVE, duty on_duty, standing truck visible';
    },
  );
  await runStep('driver assignment created', async () => {
    const assignment = await api({
      method: 'POST',
      path: `/api/v1/trips/${fleet.tripId}/assign`,
      cookie: fleetSession.cookie,
      headers: { 'Idempotency-Key': `${runId}-assign-1` },
      body: { driverId: fleet.driverId, vehicleId: fleet.vehicleId },
    });
    fleet.assignmentId = field(
      data(assignment.body, assignment.status, 'assignment'),
      'id',
      'assignment',
    );
    return fleet.assignmentId;
  });
  await runStep('assignment acknowledgement', async () => {
    const list = await api({
      method: 'GET',
      path: '/api/v1/driver/assignments',
      cookie: driverSession.cookie,
    });
    const rows = (row(list.body).data as Row[]) ?? [];
    const mine = rows.find((entry) => entry.id === fleet.assignmentId);
    check(mine !== undefined, 'assignment missing from driver list');
    const ack = await api({
      method: 'POST',
      path: `/api/v1/driver/assignments/${fleet.assignmentId}/acknowledge`,
      cookie: driverSession.cookie,
    });
    const ackRow = data(ack.body, ack.status, 'acknowledge');
    check(
      String(ackRow.status) === 'ACKNOWLEDGED',
      `assignment status ${ackRow.status}`,
    );
    const trips = await api({
      method: 'GET',
      path: '/api/v1/driver/trips',
      cookie: driverSession.cookie,
    });
    check(
      ((row(trips.body).data as Row[]) ?? []).some(
        (entry) => entry.id === fleet.tripId,
      ),
      'assigned trip missing from driver view',
    );
    return 'acknowledged + visible';
  });
  await runStep('driver sees only simulated transport document', async () => {
    const list = await api({
      method: 'GET',
      path: `/api/v1/driver/trips/${fleet.tripId}/eway-bills`,
      cookie: driverSession.cookie,
    });
    const bills = row(list.body).data as Row[];
    check(
      list.status === 200 && Array.isArray(bills) && bills.length === 1,
      `driver demo e-way list failed: ${JSON.stringify(list.body).slice(0, 200)}`,
    );
    check(
      bills[0]?.demoReference === demoEwayReference &&
        bills[0]?.official === false,
      'driver record was not clearly simulated',
    );
    const replacement = await api({
      method: 'POST',
      path: '/api/v1/vehicles',
      cookie: fleetSession.cookie,
      body: {
        ownerBusinessId: fleet.businessId,
        registrationNumber: `RJ14RP${randomInt(1000, 9999)}`,
        bodyType: 'Open flatbed',
        maxCargoLengthM: 6.25,
        payloadKg: 9000,
        volumeM3: 40,
        packageCapacity: 100,
      },
    });
    const replacementNumber = field(
      data(replacement.body, replacement.status, 'replacement vehicle'),
      'registration_number',
      'replacement vehicle',
    );
    const updated = await api({
      method: 'POST',
      path: `/api/v1/trips/${fleet.tripId}/eway-bill/update-vehicle`,
      cookie: driverSession.cookie,
      headers: { 'Idempotency-Key': `${runId}-demo-eway-driver-vehicle` },
      body: {
        demoReference: demoEwayReference,
        vehicleNumber: replacementNumber,
        reasonCode: 'BREAKDOWN',
        reasonRemark: 'Demo roadside replacement',
      },
    });
    check(
      data(updated.body, updated.status, 'driver vehicle update')
        .updatedVehicleNumber === replacementNumber,
      'driver could not update demo vehicle from fleet roster',
    );
    return demoEwayReference;
  });
  await runStep('trip started', async () => {
    const challenge = await api({
      method: 'POST',
      path: `/api/v1/consignments/${vendor.consignmentId}/pickup-code`,
      cookie: vendorSession.cookie,
    });
    const pickup = data(challenge.body, challenge.status, 'seller pickup code');
    check(/^\d{6}$/.test(String(pickup.code)), 'pickup code not six digits');
    const verified = await api({
      method: 'POST',
      path: `/api/v1/driver/trips/${fleet.tripId}/consignments/${vendor.consignmentId}/verify-pickup-otp`,
      cookie: driverSession.cookie,
      body: { otp: pickup.code },
    });
    check(
      data(verified.body, verified.status, 'pickup verification')
        .codeVerified === true,
      'driver pickup code not verified',
    );
    const start = await api({
      method: 'POST',
      path: `/api/v1/driver/trips/${fleet.tripId}/start`,
      cookie: driverSession.cookie,
    });
    const started = data(start.body, start.status, 'trip start');
    check(
      String(started.status) === 'IN_PROGRESS',
      `trip status ${started.status}`,
    );
    const order = await api({
      method: 'GET',
      path: `/api/v1/orders/${vendor.orderId}`,
      cookie: vendorSession.cookie,
    });
    check(
      String(data(order.body, order.status, 'order').status) === 'IN_TRANSIT',
      'order did not move to IN_TRANSIT',
    );
    const dashboard = await api({
      method: 'GET',
      path: '/api/v1/driver/dashboard',
      cookie: driverSession.cookie,
    });
    const active = data(
      dashboard.body,
      dashboard.status,
      'active driver dashboard',
    );
    check(
      String(row(active.driver).dutyStatus) === 'on_trip',
      'driver duty did not enter on_trip',
    );
    check(
      String(row(active.displayVehicle).source) === 'TRIP_ASSIGNMENT',
      'trip vehicle should take precedence',
    );
    return 'order IN_TRANSIT';
  });
  await runStep('buyer sees approximate active-trip tracking', async () => {
    const ping = await api({
      method: 'POST',
      path: `/api/v1/driver/trips/${fleet.tripId}/location/batch`,
      cookie: driverSession.cookie,
      body: {
        events: [
          {
            clientEventId: randomUUID(),
            latitude: 26.91234,
            longitude: 75.78765,
            accuracyM: 12,
            capturedAt: new Date().toISOString(),
          },
        ],
      },
    });
    check(
      data(ping.body, ping.status, 'driver location batch').insertedCount === 1,
      'driver location was not saved',
    );
    const tracking = await api({
      method: 'GET',
      path: `/api/v1/orders/${vendor.orderId}/tracking`,
      cookie: vendorSession.cookie,
    });
    const result = data(tracking.body, tracking.status, 'buyer order tracking');
    const tracked = ((result.consignments as Row[]) ?? [])[0];
    check(
      tracked !== undefined &&
        tracked.tripId === fleet.tripId &&
        row(tracked.location).precision === 'APPROXIMATE' &&
        Number(row(tracked.location).latitude) === 26.91,
      'buyer tracking did not return a scoped approximate position',
    );
    const fleetDenied = await api({
      method: 'GET',
      path: `/api/v1/orders/${vendor.orderId}/tracking`,
      cookie: fleetSession.cookie,
    });
    check(
      fleetDenied.status === 403 || fleetDenied.status === 404,
      'fleet account gained buyer order tracking access',
    );
    return 'approximate location visible to buyer only';
  });
  await runStep('media upload intent → object → verified', async () => {
    const intent = await api({
      method: 'POST',
      path: `/api/v1/driver/trips/${fleet.tripId}/media-upload-intents`,
      cookie: driverSession.cookie,
      body: { mimeType: 'image/png', sizeBytes: 128 },
    });
    const intentData = data(intent.body, intent.status, 'upload intent');
    const mediaAssetId = field(intentData, 'mediaAssetId', 'intent');
    const upload = await fetch(`${intentData.signedUrl}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'image/png' },
      body: evidenceImage,
    });
    check(upload.status < 300, `storage upload failed HTTP ${upload.status}`);
    const complete = await api({
      method: 'POST',
      path: `/api/v1/driver/media/${mediaAssetId}/complete`,
      cookie: driverSession.cookie,
    });
    const completed = data(complete.body, complete.status, 'media complete');
    check(
      String(completed.status) === 'READY',
      `media status ${completed.status}`,
    );
    fleet.firstMediaId = mediaAssetId;
    return mediaAssetId;
  });
  await runStep('loading variance reviewed by fleet owner', async () => {
    const evidence = await api({
      method: 'POST',
      path: `/api/v1/driver/trips/${fleet.tripId}/evidence`,
      cookie: driverSession.cookie,
      body: { kind: 'LOADING', mediaAssetId: fleet.firstMediaId, metadata: {} },
    });
    fleet.loadEvidenceId = field(
      data(evidence.body, evidence.status, 'loading evidence'),
      'id',
      'evidence',
    );
    const event = await api({
      method: 'POST',
      path: `/api/v1/driver/trips/${fleet.tripId}/load-events`,
      cookie: driverSession.cookie,
      body: {
        consignmentId: vendor.consignmentId,
        kind: 'LOAD',
        actualWeightKg: 4900,
        actualPackageCount: 40,
        evidenceId: fleet.loadEvidenceId,
      },
    });
    const eventRow = data(event.body, event.status, 'load event');
    check(
      String(eventRow.status) === 'REVIEW_REQUIRED',
      `load event status ${eventRow.status}`,
    );
    const resolved = await api({
      method: 'POST',
      path: `/api/v1/trips/${fleet.tripId}/load-events/${field(eventRow, 'id', 'load event')}/resolve`,
      cookie: fleetSession.cookie,
      body: {
        note: 'Verified pickup scale record and accepted the lower actual weight.',
      },
    });
    const resolution = data(
      resolved.body,
      resolved.status,
      'load variance resolution',
    );
    check(
      String(resolution.status) === 'RESOLVED',
      'load variance was not resolved',
    );
    return 'RESOLVED';
  });
  await runStep('unload quantities recorded exactly', async () => {
    const intent = await api({
      method: 'POST',
      path: `/api/v1/driver/trips/${fleet.tripId}/media-upload-intents`,
      cookie: driverSession.cookie,
      body: { mimeType: 'image/png', sizeBytes: 128 },
    });
    const intentData = data(intent.body, intent.status, 'second upload intent');
    const mediaAssetId = field(intentData, 'mediaAssetId', 'second intent');
    const upload = await fetch(`${intentData.signedUrl}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'image/png' },
      body: evidenceImage,
    });
    check(
      upload.status < 300,
      `second storage upload failed HTTP ${upload.status}`,
    );
    const complete = await api({
      method: 'POST',
      path: `/api/v1/driver/media/${mediaAssetId}/complete`,
      cookie: driverSession.cookie,
    });
    check(
      data(complete.body, complete.status, 'second media complete').status !==
        undefined,
      'media completion failed',
    );
    const evidence = await api({
      method: 'POST',
      path: `/api/v1/driver/trips/${fleet.tripId}/evidence`,
      cookie: driverSession.cookie,
      body: { kind: 'UNLOADING', mediaAssetId, metadata: {} },
    });
    const unloadEvent = await api({
      method: 'POST',
      path: `/api/v1/driver/trips/${fleet.tripId}/load-events`,
      cookie: driverSession.cookie,
      body: {
        consignmentId: vendor.consignmentId,
        kind: 'UNLOAD',
        actualWeightKg: 4900,
        actualPackageCount: 40,
        evidenceId: field(
          data(evidence.body, evidence.status, 'evidence'),
          'id',
          'evidence',
        ),
      },
    });
    check(
      String(
        data(unloadEvent.body, unloadEvent.status, 'unload event').status,
      ) === 'RECORDED',
      'unload event rejected',
    );
    return 'RECORDED';
  });
  await runStep('delivery submitted + buyer confirmed', async () => {
    const intent = await api({
      method: 'POST',
      path: `/api/v1/driver/trips/${fleet.tripId}/media-upload-intents`,
      cookie: driverSession.cookie,
      body: { mimeType: 'image/png', sizeBytes: 128 },
    });
    const intentData = data(intent.body, intent.status, 'third upload intent');
    const mediaAssetId = field(intentData, 'mediaAssetId', 'third intent');
    const upload = await fetch(`${intentData.signedUrl}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'image/png' },
      body: evidenceImage,
    });
    check(
      upload.status < 300,
      `third storage upload failed HTTP ${upload.status}`,
    );
    await api({
      method: 'POST',
      path: `/api/v1/driver/media/${mediaAssetId}/complete`,
      cookie: driverSession.cookie,
    }).then((complete) =>
      data(complete.body, complete.status, 'third media complete'),
    );
    const evidence = await api({
      method: 'POST',
      path: `/api/v1/driver/trips/${fleet.tripId}/evidence`,
      cookie: driverSession.cookie,
      body: { kind: 'DELIVERY', mediaAssetId, metadata: {} },
    });
    const evidenceId = field(
      data(evidence.body, evidence.status, 'delivery evidence'),
      'id',
      'delivery evidence',
    );
    const deliver = await api({
      method: 'POST',
      path: `/api/v1/driver/trips/${fleet.tripId}/deliver`,
      cookie: driverSession.cookie,
      body: { evidenceId },
    });
    check(
      String(data(deliver.body, deliver.status, 'deliver').status) ===
        'DELIVERY_PENDING_CONFIRMATION',
      `trip status ${JSON.stringify(deliver.body).slice(0, 200)}`,
    );
    const issued = await api({
      method: 'POST',
      path: `/api/v1/trips/${fleet.tripId}/delivery-code`,
      cookie: vendorSession.cookie,
    });
    const code = field(
      data(issued.body, issued.status, 'delivery code'),
      'code',
      'delivery code',
    );
    check(/^\d{6}$/.test(code), 'delivery code format invalid');
    const earlyConfirm = await api({
      method: 'POST',
      path: `/api/v1/trips/${fleet.tripId}/confirm-delivery`,
      cookie: vendorSession.cookie,
    });
    check(
      earlyConfirm.status === 409,
      'buyer confirmation bypassed active handoff challenge',
    );
    const wrongCode = code === '000000' ? '000001' : '000000';
    const wrong = await api({
      method: 'POST',
      path: `/api/v1/driver/trips/${fleet.tripId}/verify-delivery-otp`,
      cookie: driverSession.cookie,
      body: { otp: wrongCode, evidenceId },
    });
    check(
      wrong.status === 403,
      `invalid delivery code was accepted: ${JSON.stringify(wrong.body)}`,
    );
    const verified = await api({
      method: 'POST',
      path: `/api/v1/driver/trips/${fleet.tripId}/verify-delivery-otp`,
      cookie: driverSession.cookie,
      body: { otp: code, evidenceId },
    });
    check(
      data(verified.body, verified.status, 'delivery code verification')
        .codeVerified === true,
      'delivery code was not consumed',
    );
    const replay = await api({
      method: 'POST',
      path: `/api/v1/driver/trips/${fleet.tripId}/verify-delivery-otp`,
      cookie: driverSession.cookie,
      body: { otp: code, evidenceId },
    });
    check(replay.status === 403, 'delivery code replay was accepted');
    const confirm = await api({
      method: 'POST',
      path: `/api/v1/trips/${fleet.tripId}/confirm-delivery`,
      cookie: vendorSession.cookie,
    });
    check(
      String(data(confirm.body, confirm.status, 'confirm delivery').status) ===
        'DELIVERED',
      `trip status after confirm ${JSON.stringify(confirm.body).slice(0, 200)}`,
    );
    const dashboard = await api({
      method: 'GET',
      path: '/api/v1/driver/dashboard',
      cookie: driverSession.cookie,
    });
    check(
      String(
        row(
          data(dashboard.body, dashboard.status, 'post-delivery dashboard')
            .driver,
        ).dutyStatus,
      ) === 'on_duty',
      'driver did not return to on_duty after delivery',
    );
    return 'trip DELIVERED';
  });
  await runStep('order + driver history reflect delivery', async () => {
    const order = await api({
      method: 'GET',
      path: `/api/v1/orders/${vendor.orderId}`,
      cookie: vendorSession.cookie,
    });
    const finalOrder = data(order.body, order.status, 'final order');
    check(String(finalOrder.status) === 'DELIVERED', 'order is not DELIVERED');
    const journey = (finalOrder.journey as Row[]) ?? [];
    check(
      journey.length === 1 && row(journey[0]?.trip).id === fleet.tripId,
      'order detail cannot discover the delivered trip',
    );
    check(
      ((row(journey[0]?.trip).milestones as Row[]) ?? []).some(
        (event) => event.kind === 'DELIVERY_CONFIRMED',
      ),
      'order detail lacks delivery milestone',
    );
    const trip = await api({
      method: 'GET',
      path: `/api/v1/trips/${fleet.tripId}`,
      cookie: fleetSession.cookie,
    });
    const tripRow = data(trip.body, trip.status, 'final trip');
    const assignments = (tripRow.assignments as Row[]) ?? [];
    const completed = assignments.find(
      (entry) => entry.id === fleet.assignmentId,
    );
    check(
      completed !== undefined && String(completed.status) === 'COMPLETED',
      'assignment not COMPLETED',
    );
    return 'DELIVERED';
  });
  await runStep('balance payment is visible after refresh', async () => {
    const paymentResponse = await api({
      method: 'POST',
      path: `/api/v1/orders/${vendor.orderId}/payments/demo`,
      cookie: vendorSession.cookie,
      headers: { 'Idempotency-Key': `${runId}-balance-1` },
      body: { purpose: 'BALANCE', method: 'UPI_SIMULATED' },
    });
    const paid = data(
      paymentResponse.body,
      paymentResponse.status,
      'balance payment',
    );
    const detailResponse = await api({
      method: 'GET',
      path: `/api/v1/orders/${vendor.orderId}`,
      cookie: vendorSession.cookie,
    });
    const detail = data(
      detailResponse.body,
      detailResponse.status,
      'balance payment order detail',
    );
    check(
      row(detail.balancePaymentRecord).id === paid.id &&
        (detail.paymentRecords as Row[]).length === 2,
      'order detail lacks balance payment history',
    );
    check(
      BigInt(String(paid.amount_minor)) ===
        vendor.total -
          orderAdvanceMinor(
            vendor.total - vendor.freightTotal,
            vendor.freightTotal,
          ),
      'balance amount is not the remaining 80% of goods',
    );
    return `balance ${paid.amount_minor}`;
  });
  await runStep('outbox worker delivered notifications', async () => {
    for (let attempt = 0; attempt < 8; attempt += 1) {
      await new Promise((resolve) => setTimeout(resolve, 1500));
      const notes = await api({
        method: 'GET',
        path: '/api/v1/notifications',
        cookie: vendorSession.cookie,
      });
      const rows = (row(notes.body).data as Row[]) ?? [];
      if (rows.some((entry) => entry.kind === 'TRIP_DELIVERED')) {
        const fleetNotes = await api({
          method: 'GET',
          path: '/api/v1/notifications',
          cookie: fleetSession.cookie,
        });
        const fleetRows = (row(fleetNotes.body).data as Row[]) ?? [];
        check(
          fleetRows.some(
            (entry) =>
              entry.kind === 'TRANSPORT_REQUEST_CREATED' &&
              row(entry.payload).aggregateId === fleet.requestId,
          ),
          'fleet did not receive the transport request notification',
        );
        check(
          fleetRows.some(
            (entry) =>
              entry.kind === 'DRIVER_KYC_DEMO_APPROVED' &&
              row(entry.payload).aggregateId === fleet.driverId,
          ),
          'fleet did not receive the driver self-approval audit notification',
        );
        const pending = await pg.query(
          `select count(*)::int as n from app.outbox_events where aggregate_id in ($1::uuid,$2::uuid) and processed_at is null`,
          [vendor.orderId, fleet.tripId],
        );
        check(
          Number(pending.rows[0]?.n) === 0,
          'unprocessed outbox rows remain',
        );
        return `${rows.length} notifications, outbox drained`;
      }
    }
    check(false, 'TRIP_DELIVERED notification never arrived within 12s');
    return '';
  });

  await runStep(
    'notification SSE replays inbox with a reconnect cursor',
    async () => {
      const cursor = Buffer.from(
        JSON.stringify([
          '1970-01-01T00:00:00.000Z',
          '00000000-0000-0000-0000-000000000000',
        ]),
      ).toString('base64url');
      const controller = new AbortController();
      const stream = await fetch(
        `${BASE}/api/v1/notifications/stream?cursor=${cursor}`,
        {
          headers: {
            Cookie: vendorSession.cookie,
            Accept: 'text/event-stream',
          },
          signal: controller.signal,
        },
      );
      check(
        stream.ok &&
          stream.headers.get('content-type')?.includes('text/event-stream') ===
            true,
        'notification stream did not open',
      );
      const reader = stream.body?.getReader();
      check(reader !== undefined, 'notification stream has no body');
      let received = '';
      const decoder = new TextDecoder();
      try {
        for (
          let attempt = 0;
          attempt < 4 && !received.includes('event: notification');
          attempt += 1
        ) {
          const chunk = await Promise.race([
            reader!.read(),
            new Promise<never>((_, reject) =>
              setTimeout(
                () => reject(new Error('SSE notification timeout')),
                8_000,
              ),
            ),
          ]);
          if (chunk.done) break;
          received += decoder.decode(chunk.value);
        }
        check(
          received.includes('event: ready') &&
            received.includes('event: notification') &&
            received.includes('id: '),
          'SSE did not replay a notification with a cursor',
        );
      } finally {
        controller.abort();
        await reader?.cancel().catch(() => undefined);
      }
      return 'ready and notification events with replay cursor';
    },
  );

  // ---------- Pre-loading cancellation (plan §7.7 / §8.5) ----------
  await runStep('second order + advance paid', async () => {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'Idempotency-Key': `smoke-cancel-${Date.now()}`,
      Cookie: vendorSession.cookie,
    };
    const response = await fetch(`${BASE}/api/v1/orders`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        buyerBusinessId: vendor.businessId,
        items: [{ lotId: vendor.lotId, quantity: 800 }],
        destination: { city: 'Jodhpur', state: 'RJ' },
      }),
    });
    const text = await response.text();
    check(response.status < 400, `second order failed: ${text.slice(0, 300)}`);
    const created = row((JSON.parse(text) as { data: unknown }).data as Row);
    vendor.orderId2 = field(created, 'id', 'second order');
    const detail = await api({
      method: 'GET',
      path: `/api/v1/orders/${vendor.orderId2}`,
      cookie: vendorSession.cookie,
    });
    const consignments =
      (data(detail.body, detail.status, 'second order detail')
        .consignments as Row[]) ?? [];
    check(consignments.length === 1, 'expected 1 second-order consignment');
    vendor.consignmentId2 = field(consignments[0]!, 'id', 'second consignment');
    const { accepted: accept } = await acceptCarrierQuote(
      vendor.orderId2,
      vendorSession.cookie,
      vendor.consignmentId2,
      '155000',
      '2',
    );
    data(accept.body, accept.status, 'second accept-freight');
    const pay = await api({
      method: 'POST',
      path: `/api/v1/orders/${vendor.orderId2}/payments/demo`,
      cookie: vendorSession.cookie,
      headers: { 'Idempotency-Key': `${runId}-advance-2` },
      body: { purpose: 'ADVANCE', method: 'UPI_SIMULATED' },
    });
    const paid = data(pay.body, pay.status, 'second advance');
    vendor.paidMinor2 = String(paid.amount_minor);
    const expectedAdvance2 = orderAdvanceMinor(
      lineTotalMinor(27000n, 800),
      freightCostMinor(300000, 500n, 10000, 5000n),
    );
    check(
      BigInt(vendor.paidMinor2) === expectedAdvance2,
      `advance ${vendor.paidMinor2} != ${expectedAdvance2}`,
    );
    return `paid ${vendor.paidMinor2}`;
  });
  await runStep(
    'pre-loading cancellation + advance recalculation',
    async () => {
      const cancel = await api({
        method: 'POST',
        path: `/api/v1/consignments/${vendor.consignmentId2}/cancel`,
        cookie: vendorSession.cookie,
        headers: { 'Idempotency-Key': `${runId}-cancel-2` },
        body: { reason: 'smoke pre-loading cancellation' },
      });
      const result = data(cancel.body, cancel.status, 'cancellation');
      const orderRow = row(result.order);
      check(
        String(orderRow.status) === 'CANCELLED',
        `order status ${String(orderRow.status)}`,
      );
      check(
        BigInt(String(orderRow.goods_subtotal_minor)) === 0n,
        'goods subtotal not zeroed',
      );
      check(
        BigInt(String(orderRow.freight_total_minor)) === 0n,
        'freight total not zeroed',
      );
      check(
        BigInt(String(orderRow.total_minor)) === 0n,
        'order total not zeroed',
      );
      check(
        BigInt(String(orderRow.advance_due_minor)) === 0n,
        'advance not zeroed',
      );
      const adjustments = (result.adjustments as Row[]) ?? [];
      check(
        adjustments.some(
          (entry) =>
            String(entry.adjustment_type) === 'REVISED_ADVANCE_DUE' &&
            BigInt(String(entry.amount_minor)) === 0n,
        ),
        'REVISED_ADVANCE_DUE adjustment missing',
      );
      check(
        adjustments.some(
          (entry) =>
            String(entry.adjustment_type) === 'SIMULATED_REFUND' &&
            BigInt(String(entry.amount_minor)) === BigInt(vendor.paidMinor2),
        ),
        `SIMULATED_REFUND should equal paid advance ${vendor.paidMinor2}`,
      );
      check(
        body_notice(cancel.body),
        'demo banner missing on cancellation refund',
      );
      const detail = await api({
        method: 'GET',
        path: `/api/v1/orders/${vendor.orderId2}`,
        cookie: vendorSession.cookie,
      });
      const consignments =
        (data(detail.body, detail.status, 'cancelled order detail')
          .consignments as Row[]) ?? [];
      check(
        String(consignments[0]?.status) === 'CANCELLED',
        'consignment not CANCELLED',
      );
      const stock = await pg.query(
        'select available_qty::text as qty from app.product_lots where id=$1',
        [vendor.lotId],
      );
      check(
        Number(stock.rows[0]?.qty) === 4200,
        `lot stock ${stock.rows[0]?.qty} != 4200 after restock`,
      );
      const again = await api({
        method: 'POST',
        path: `/api/v1/consignments/${vendor.consignmentId2}/cancel`,
        cookie: vendorSession.cookie,
        headers: { 'Idempotency-Key': `${runId}-cancel-again` },
        body: { reason: 'smoke pre-loading cancellation' },
      });
      check(
        again.status === 409,
        `re-cancellation should 409, got ${again.status}`,
      );
      return 'order CANCELLED, advance refunded in demo';
    },
  );

  // ---------- Reassignment (plan §7.6) ----------
  const extra = {} as Record<string, string>;
  await runStep('third order → trip + assignment + ack', async () => {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'Idempotency-Key': `smoke-reassign-${Date.now()}`,
      Cookie: vendorSession.cookie,
    };
    const response = await fetch(`${BASE}/api/v1/orders`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        buyerBusinessId: vendor.businessId,
        items: [{ lotId: vendor.lotId, quantity: 800 }],
        destination: { city: 'Jodhpur', state: 'RJ' },
      }),
    });
    const text = await response.text();
    check(response.status < 400, `third order failed: ${text.slice(0, 300)}`);
    extra.orderId3 = field(
      row((JSON.parse(text) as { data: unknown }).data as Row),
      'id',
      'third order',
    );
    const detail = await api({
      method: 'GET',
      path: `/api/v1/orders/${extra.orderId3}`,
      cookie: vendorSession.cookie,
    });
    const consignments =
      (data(detail.body, detail.status, 'third order detail')
        .consignments as Row[]) ?? [];
    check(consignments.length === 1, 'expected 1 third-order consignment');
    extra.consignmentId3 = field(consignments[0]!, 'id', 'third consignment');
    const { accepted: accept } = await acceptCarrierQuote(
      extra.orderId3,
      vendorSession.cookie,
      extra.consignmentId3,
      '155000',
      '3',
    );
    data(accept.body, accept.status, 'third accept-freight');
    const pay = await api({
      method: 'POST',
      path: `/api/v1/orders/${extra.orderId3}/payments/demo`,
      cookie: vendorSession.cookie,
      headers: { 'Idempotency-Key': `${runId}-advance-3` },
      body: { purpose: 'ADVANCE', method: 'UPI_SIMULATED' },
    });
    const paid = data(pay.body, pay.status, 'third advance');
    const pooledRequest = ((paid.transportRequests as Row[]) ?? [])[0];
    check(
      paid.dispatchStatus === 'OPEN_POOL' &&
        pooledRequest?.owner_business_id === null &&
        pooledRequest?.status === 'OPEN',
      'advance did not open an unassigned transport request',
    );
    const requestId = field(pooledRequest!, 'id', 'pooled transport request');
    let notified = false;
    for (let attempt = 0; attempt < 8; attempt += 1) {
      await new Promise((resolve) => setTimeout(resolve, 1500));
      const inbox = await api({
        method: 'GET',
        path: '/api/v1/notifications',
        cookie: fleetSession.cookie,
      });
      notified = (
        (data(
          inbox.body,
          inbox.status,
          'open pool notifications',
        ) as unknown as Row[]) ?? []
      ).some(
        (entry) =>
          entry.kind === 'TRANSPORT_REQUEST_AVAILABLE' &&
          row(entry.payload).aggregateId === requestId,
      );
      if (notified) break;
    }
    check(
      notified,
      'matching fleet did not receive an open pool notification before seller readiness',
    );
    const poolList = await api({
      method: 'GET',
      path: `/api/v1/transport-requests?businessId=${fleet.businessId}`,
      cookie: fleetSession.cookie,
    });
    check(
      (
        (data(
          poolList.body,
          poolList.status,
          'fleet open pool',
        ) as unknown as Row[]) ?? []
      ).some(
        (entry) => entry.id === requestId && entry.owner_business_id === null,
      ),
      'matching fleet cannot discover the open pool request',
    );
    const poolDetail = await api({
      method: 'GET',
      path: `/api/v1/transport-requests/${requestId}`,
      cookie: fleetSession.cookie,
    });
    check(
      String(
        data(poolDetail.body, poolDetail.status, 'open pool detail').order_ref,
      ).startsWith('ORD-'),
      'fleet cannot open a pooled request detail',
    );
    const trip = await api({
      method: 'POST',
      path: '/api/v1/trips',
      cookie: fleetSession.cookie,
      headers: { 'Idempotency-Key': `${runId}-trip-3` },
      body: {
        requestId,
        fleetBusinessId: fleet.businessId,
        plannedStartAt: isoInHours(48),
        plannedEndAt: isoInHours(60),
      },
    });
    extra.tripId3 = field(
      data(trip.body, trip.status, 'third trip'),
      'id',
      'third trip',
    );
    const pending = await api({
      method: 'GET',
      path: `/api/v1/trips/${extra.tripId3}`,
      cookie: fleetSession.cookie,
    });
    check(
      (
        data(pending.body, pending.status, 'advance trip').consignments as Row[]
      )[0]?.is_cargo_ready === false,
      'trip planning unexpectedly marked cargo ready',
    );
    const route = await api({
      method: 'POST',
      path: `/api/v1/trips/${extra.tripId3}/route/demo`,
      cookie: fleetSession.cookie,
      body: {
        vehicleId: fleet.vehicleId,
        rateCardId: fleet.rateCardId,
        stops: [
          { kind: 'PICKUP', address: { city: 'Jaipur' } },
          { kind: 'DROP', address: { city: 'Jodhpur' } },
        ],
        legs: [
          {
            distanceM: 300000,
            tollsMinor: 5000,
            consignmentIds: [extra.consignmentId3],
          },
        ],
        provisionalCargo: [
          {
            consignmentId: extra.consignmentId3,
            weightKg: 5000,
            volumeM3: 30,
            packageEquivalent: 40,
            packageCount: 40,
          },
        ],
      },
    });
    data(route.body, route.status, 'third route');
    const assignment = await api({
      method: 'POST',
      path: `/api/v1/trips/${extra.tripId3}/assign`,
      cookie: fleetSession.cookie,
      headers: { 'Idempotency-Key': `${runId}-assign-3` },
      body: { driverId: fleet.driverId, vehicleId: fleet.vehicleId },
    });
    extra.assignmentId3 = field(
      data(assignment.body, assignment.status, 'third assignment'),
      'id',
      'third assignment',
    );
    const ready = await api({
      method: 'POST',
      path: `/api/v1/consignments/${extra.consignmentId3}/ready`,
      cookie: vendorSession.cookie,
      body: {
        origin: { city: 'Jaipur' },
        weightKg: 5000,
        volumeM3: 30,
        packageEquivalent: 40,
        packageCount: 40,
      },
    });
    const confirmedCargo = data(
      ready.body,
      ready.status,
      'assigned consignment ready',
    );
    check(
      confirmedCargo.status === 'ASSIGNED' &&
        confirmedCargo.is_cargo_ready === true,
      'seller readiness did not preserve trip assignment',
    );
    const list = await api({
      method: 'GET',
      path: '/api/v1/driver/assignments',
      cookie: driverSession.cookie,
    });
    const mine = ((row(list.body).data as Row[]) ?? []).find(
      (entry) => entry.id === extra.assignmentId3,
    );
    check(mine !== undefined, 'third assignment missing from driver list');
    const ack = await api({
      method: 'POST',
      path: `/api/v1/driver/assignments/${extra.assignmentId3}/acknowledge`,
      cookie: driverSession.cookie,
    });
    check(
      String(data(ack.body, ack.status, 'third ack').status) === 'ACKNOWLEDGED',
      'third assignment not acknowledged',
    );
    return `trip ${extra.tripId3} acknowledged`;
  });
  await runStep('vehicle reassignment preserves history', async () => {
    const vehicle = await api({
      method: 'POST',
      path: '/api/v1/vehicles',
      cookie: fleetSession.cookie,
      body: {
        ownerBusinessId: fleet.businessId,
        registrationNumber: `RJ14SM${randomInt(1000, 9999)}`,
        bodyType: 'Open flatbed',
        maxCargoLengthM: 6.25,
        payloadKg: 9000,
        volumeM3: 40,
        packageCapacity: 100,
      },
    });
    extra.vehicleId2 = field(
      data(vehicle.body, vehicle.status, 'replacement vehicle'),
      'id',
      'replacement vehicle',
    );
    await uploadVehicleDocuments(extra.vehicleId2!, fleetSession.cookie, runId);
    await adminApproveEntity('VEHICLE', extra.vehicleId2!);
    // Reassigning to the identical driver+vehicle must be rejected
    const noop = await api({
      method: 'POST',
      path: `/api/v1/trips/${extra.tripId3}/reassign`,
      cookie: fleetSession.cookie,
      headers: { 'Idempotency-Key': `${runId}-reassign-noop` },
      body: {
        currentAssignmentId: extra.assignmentId3,
        driverId: fleet.driverId,
        vehicleId: fleet.vehicleId,
        reason: 'no-op attempt',
      },
    });
    check(
      noop.status === 400,
      `no-change reassign should 400, got ${noop.status}`,
    );
    const reassign = await api({
      method: 'POST',
      path: `/api/v1/trips/${extra.tripId3}/reassign`,
      cookie: fleetSession.cookie,
      headers: { 'Idempotency-Key': `${runId}-reassign-real` },
      body: {
        currentAssignmentId: extra.assignmentId3,
        driverId: fleet.driverId,
        vehicleId: extra.vehicleId2,
        reason: 'flat tyre swap',
      },
    });
    const replaced = data(reassign.body, reassign.status, 'reassignment');
    const newAssignment = row(replaced.assignment);
    check(
      String(newAssignment.status) === 'PENDING_ACK',
      `replacement status ${String(newAssignment.status)}`,
    );
    check(
      String(newAssignment.vehicle_id) === extra.vehicleId2,
      'replacement did not take the new vehicle',
    );
    check(
      String(replaced.replacedAssignmentId) === extra.assignmentId3,
      'replaced assignment id mismatch',
    );
    const detail = await api({
      method: 'GET',
      path: `/api/v1/trips/${extra.tripId3}`,
      cookie: fleetSession.cookie,
    });
    const tripRow = data(detail.body, detail.status, 'trip after reassign');
    check(
      String(tripRow.status) === 'AWAITING_ACK',
      `trip status ${String(tripRow.status)} after reassign`,
    );
    check(
      String(tripRow.planned_vehicle_id) === extra.vehicleId2,
      'trip still points to replaced vehicle',
    );
    const dashboard = await api({
      method: 'GET',
      path: '/api/v1/driver/dashboard',
      cookie: driverSession.cookie,
    });
    const driverView = data(
      dashboard.body,
      dashboard.status,
      'reassigned driver dashboard',
    );
    check(
      String(row(driverView.standingVehicle).id) === fleet.vehicleId,
      'standing truck changed with trip',
    );
    check(
      String(row(driverView.displayVehicle).id) === extra.vehicleId2,
      'replacement trip vehicle not shown',
    );
    const history = (tripRow.assignments as Row[]) ?? [];
    const oldVersion = history.find(
      (entry) => entry.id === extra.assignmentId3,
    );
    const newVersion = history.find(
      (entry) => entry.id === String(newAssignment.id),
    );
    check(
      oldVersion !== undefined && String(oldVersion.status) === 'REPLACED',
      'replaced assignment history not preserved',
    );
    check(newVersion !== undefined, 'new assignment version missing');
    const events = (tripRow.events as Row[]) ?? [];
    check(
      events.some((entry) => entry.kind === 'ASSIGNMENT_REPLACED'),
      'ASSIGNMENT_REPLACED trip event missing',
    );
    // The replacement assignment must be acknowledged by the driver again
    const ack = await api({
      method: 'POST',
      path: `/api/v1/driver/assignments/${String(newAssignment.id)}/acknowledge`,
      cookie: driverSession.cookie,
    });
    check(
      String(data(ack.body, ack.status, 'replacement ack').status) ===
        'ACKNOWLEDGED',
      'replacement not acknowledged',
    );
    const after = await api({
      method: 'GET',
      path: `/api/v1/trips/${extra.tripId3}`,
      cookie: fleetSession.cookie,
    });
    check(
      String(data(after.body, after.status, 'trip after ack').status) ===
        'ACKNOWLEDGED',
      'trip not ACKNOWLEDGED after replacement ack',
    );
    return 'REPLACED history + re-ack ok';
  });

  const onDemandBuyer = {} as Record<string, string>;
  await runStep(
    'pooled trip requires each buyer to confirm only their consignment',
    async () => {
      const otherPhone = `+919${String(randomInt(100000000, 999999999))}`;
      await pg.query(
        `insert into app.onboarding_phones (phone_e164,purpose,expires_at)
       values ($1,'BUSINESS',now()+interval '1 day')`,
        [otherPhone],
      );
      const sent = await api({
        method: 'POST',
        path: '/api/auth/phone-number/send-otp',
        body: { phoneNumber: otherPhone },
      });
      check(sent.status === 200, 'second buyer OTP could not be sent');
      const otp = await pg.query(
        `select left(value,6) as code from better_auth.verification where identifier=$1
       order by "createdAt" desc limit 1`,
        [otherPhone],
      );
      const verified = await api({
        method: 'POST',
        path: '/api/auth/phone-number/verify',
        body: { phoneNumber: otherPhone, code: otp.rows[0].code },
      });
      check(verified.status === 200, 'second buyer OTP could not be verified');
      const otherCookie = verified.setCookies
        .map((line) => line.split(';')[0])
        .join('; ');
      onDemandBuyer.cookie = otherCookie;
      const businessResponse = await api({
        method: 'POST',
        path: '/api/v1/businesses',
        cookie: otherCookie,
        body: {
          name: `Smoke second buyer ${runId}`,
          kind: 'VENDOR',
          capabilities: ['BUYER'],
        },
      });
      const otherBusinessId = field(
        data(
          businessResponse.body,
          businessResponse.status,
          'second buyer business',
        ),
        'id',
        'second buyer business',
      );
      onDemandBuyer.businessId = otherBusinessId;
      const createOrderFixture = async (
        buyerBusinessId: string,
        suffix: string,
      ) => {
        const order = await pg.query(
          `insert into app.orders (public_ref,buyer_business_id,status,goods_subtotal_minor,total_minor,advance_due_minor)
         values ($1,$2,'DELIVERY_PENDING_CONFIRMATION',10000,10000,2000) returning id`,
          [`ORD-POOL-${runId}-${suffix}`, buyerBusinessId],
        );
        const consignment = await pg.query(
          `insert into app.consignments (public_ref,order_id,seller_business_id,status)
         values ($1,$2,$3,'DELIVERY_PENDING_CONFIRMATION') returning id`,
          [`CON-POOL-${runId}-${suffix}`, order.rows[0].id, vendor.businessId],
        );
        return {
          orderId: order.rows[0].id as string,
          consignmentId: consignment.rows[0].id as string,
        };
      };
      const first = await createOrderFixture(vendor.businessId, 'A');
      const second = await createOrderFixture(otherBusinessId, 'B');
      const trip = await pg.query(
        `insert into app.trips (public_ref,owner_business_id,planned_start_at,planned_end_at,status)
       values ($1,$2,now(),now()+interval '1 day','DELIVERY_PENDING_CONFIRMATION') returning id`,
        [`TRP-POOL-${runId}`, fleet.businessId],
      );
      const tripId = trip.rows[0].id as string;
      await pg.query(
        `insert into app.trip_consignments (trip_id,consignment_id) values ($1,$2),($1,$3)`,
        [tripId, first.consignmentId, second.consignmentId],
      );
      const wrongBuyer = await api({
        method: 'POST',
        path: `/api/v1/trips/${tripId}/consignments/${second.consignmentId}/confirm-delivery`,
        cookie: vendorSession.cookie,
        body: {},
      });
      check(
        wrongBuyer.status === 403 || wrongBuyer.status === 404,
        `first buyer confirmed second buyer's cargo: HTTP ${wrongBuyer.status}`,
      );
      const issued = await api({
        method: 'POST',
        path: `/api/v1/trips/${tripId}/consignments/${first.consignmentId}/delivery-code`,
        cookie: vendorSession.cookie,
      });
      const code = field(
        data(issued.body, issued.status, 'pooled consignment handoff'),
        'code',
        'pooled handoff',
      );
      const early = await api({
        method: 'POST',
        path: `/api/v1/trips/${tripId}/consignments/${first.consignmentId}/confirm-delivery`,
        cookie: vendorSession.cookie,
        body: {},
      });
      check(
        early.status === 409,
        'unverified pooled handoff did not block confirmation',
      );
      const fleetUser = await pg.query(
        "select auth_user_id from app.business_memberships where business_id=$1 and status='ACTIVE' limit 1",
        [fleet.businessId],
      );
      await pg.query(
        `insert into app.driver_assignments
         (trip_id,driver_id,vehicle_id,status,acknowledgement_due_at,assigned_by,acknowledged_at)
       values ($1,$2,$3,'ACKNOWLEDGED',now()+interval '1 day',$4,now())`,
        [
          tripId,
          fleet.driverId,
          fleet.vehicleId,
          fleetUser.rows[0].auth_user_id,
        ],
      );
      const media = await pg.query(
        `insert into app.media_assets (trip_id,driver_id,storage_path,mime_type,max_bytes,status,verified_at)
       values ($1,$2,$3,'image/png',1024,'READY',now()) returning id`,
        [tripId, fleet.driverId, `smoke/pooled/${runId}.png`],
      );
      const evidence = await pg.query(
        `insert into app.evidence_records (trip_id,driver_id,kind,storage_path,media_asset_id)
       values ($1,$2,'DELIVERY',$3,$4) returning id`,
        [tripId, fleet.driverId, `smoke/pooled/${runId}.png`, media.rows[0].id],
      );
      const checked = await api({
        method: 'POST',
        path: `/api/v1/driver/trips/${tripId}/consignments/${first.consignmentId}/verify-delivery-otp`,
        cookie: driverSession.cookie,
        body: { otp: code, evidenceId: evidence.rows[0].id },
      });
      check(
        data(checked.body, checked.status, 'pooled handoff verification')
          .codeVerified === true,
        'driver could not verify the consignment code',
      );
      const firstConfirmed = await api({
        method: 'POST',
        path: `/api/v1/trips/${tripId}/consignments/${first.consignmentId}/confirm-delivery`,
        cookie: vendorSession.cookie,
        body: {},
      });
      check(
        data(
          firstConfirmed.body,
          firstConfirmed.status,
          'first pooled confirmation',
        ).tripStatus === 'DELIVERY_PENDING_CONFIRMATION',
        'first buyer closed the pooled trip early',
      );
      const secondConfirmed = await api({
        method: 'POST',
        path: `/api/v1/trips/${tripId}/consignments/${second.consignmentId}/confirm-delivery`,
        cookie: otherCookie,
        body: {},
      });
      check(
        data(
          secondConfirmed.body,
          secondConfirmed.status,
          'second pooled confirmation',
        ).tripStatus === 'DELIVERED',
        'second buyer did not close the pooled trip',
      );
      const statuses = await pg.query(
        'select status from app.orders where id=any($1::uuid[]) order by id',
        [[first.orderId, second.orderId]],
      );
      check(
        statuses.rows.every((order) => order.status === 'DELIVERED'),
        'pooled buyer orders were not delivered',
      );
      return 'both buyers confirmed; pooled trip and orders DELIVERED';
    },
  );

  await runStep(
    'opt-in on-demand offer exceeds on-hand stock without inventing inventory',
    async () => {
      const stockBefore = await pg.query(
        'select available_qty from app.product_lots where id=$1',
        [vendor.lotId],
      );
      const mode = await api({
        method: 'POST',
        path: `/api/v1/lots/${vendor.lotId}/supply-mode`,
        cookie: vendorSession.cookie,
        body: { supplyMode: 'ON_DEMAND', leadTimeDays: 7 },
      });
      check(
        data(mode.body, mode.status, 'on-demand mode').supply_mode ===
          'ON_DEMAND',
        'seller opt-in failed',
      );
      const offer = await api({
        method: 'POST',
        path: '/api/v1/offers',
        cookie: onDemandBuyer.cookie,
        headers: { 'Idempotency-Key': `${runId}-on-demand-offer` },
        body: {
          lotId: vendor.lotId,
          buyerBusinessId: onDemandBuyer.businessId,
          validUntil: isoInHours(24),
          items: [
            { lotId: vendor.lotId, quantity: 5000, unitPriceMinor: 25000 },
          ],
        },
      });
      const offerId = field(
        data(offer.body, offer.status, 'on-demand offer'),
        'id',
        'on-demand offer',
      );
      const accepted = await api({
        method: 'POST',
        path: `/api/v1/offers/${offerId}/respond`,
        cookie: vendorSession.cookie,
        headers: { 'Idempotency-Key': `${runId}-on-demand-accept` },
        body: { responseType: 'ACCEPT' },
      });
      check(
        data(accepted.body, accepted.status, 'on-demand acceptance').status ===
          'ACCEPTED',
        'seller acceptance failed',
      );
      const converted = await api({
        method: 'POST',
        path: `/api/v1/offers/${offerId}/convert-to-order`,
        cookie: onDemandBuyer.cookie,
        headers: { 'Idempotency-Key': `${runId}-on-demand-convert` },
        body: { destination: { city: 'Jodhpur', state: 'RJ' } },
      });
      onDemandBuyer.orderId = field(
        data(converted.body, converted.status, 'on-demand conversion'),
        'id',
        'on-demand order',
      );
      const detail = await api({
        method: 'GET',
        path: `/api/v1/orders/${onDemandBuyer.orderId}`,
        cookie: onDemandBuyer.cookie,
      });
      const order = data(detail.body, detail.status, 'on-demand order detail');
      onDemandBuyer.consignmentId = field(
        (order.consignments as Row[])[0]!,
        'id',
        'on-demand consignment',
      );
      const line = (order.items as Row[])[0]!;
      onDemandBuyer.orderItemId = field(line, 'id', 'on-demand item');
      check(
        line.supply_mode_snapshot === 'ON_DEMAND' &&
          Number(line.stock_reserved_qty) === 0,
        'on-demand order falsely reserved stock',
      );
      const stockAfter = await pg.query(
        'select available_qty from app.product_lots where id=$1',
        [vendor.lotId],
      );
      check(
        String(stockAfter.rows[0].available_qty) ===
          String(stockBefore.rows[0].available_qty),
        'on-demand conversion changed on-hand stock',
      );
      return `5000 units ordered, stock remains ${stockAfter.rows[0].available_qty}`;
    },
  );

  await runStep(
    'seller draft invoice and self-dispatch require buyer sign-off',
    async () => {
      const draft = await api({
        method: 'POST',
        path: `/api/v1/orders/${onDemandBuyer.orderId}/invoice-drafts`,
        cookie: vendorSession.cookie,
        body: {
          sellerBusinessId: vendor.businessId,
          kind: 'PROFORMA',
          originStateCode: '08',
          placeOfSupplyStateCode: '08',
          lines: [
            {
              orderItemId: onDemandBuyer.orderItemId,
              hsnCode: '1001',
              gstRateBp: 500,
            },
          ],
        },
      });
      const invoice = data(draft.body, draft.status, 'proforma draft');
      check(
        row(invoice.snapshot).documentStatus === 'UNVERIFIED_DRAFT',
        'invoice claimed to be issued',
      );
      const html = await fetch(
        `${BASE}/api/v1/orders/${onDemandBuyer.orderId}/invoice-drafts/${invoice.id}/html`,
        { headers: { Cookie: vendorSession.cookie } },
      );
      check(
        html.ok && (await html.text()).includes('Draft only'),
        'invoice HTML was not rendered',
      );
      const readiness = await api({
        method: 'GET',
        path: `/api/v1/orders/${onDemandBuyer.orderId}/payment-readiness`,
        cookie: onDemandBuyer.cookie,
      });
      const paymentReadiness = data(
        readiness.body,
        readiness.status,
        'payment readiness',
      );
      check(
        (paymentReadiness.missingFreightConsignmentIds as string[]).includes(
          onDemandBuyer.consignmentId!,
        ),
        'missing freight was not surfaced before payment',
      );
      check(
        paymentReadiness.canPayAdvance === true &&
          paymentReadiness.advanceDueMinor !== null,
        'goods advance should be available before a carrier quote',
      );
      await acceptCarrierQuote(
        onDemandBuyer.orderId!,
        onDemandBuyer.cookie!,
        onDemandBuyer.consignmentId!,
        '50000',
        'self-dispatch',
      );
      const paid = await api({
        method: 'POST',
        path: `/api/v1/orders/${onDemandBuyer.orderId}/payments/demo`,
        cookie: onDemandBuyer.cookie,
        headers: { 'Idempotency-Key': `${runId}-self-dispatch-advance` },
        body: { purpose: 'ADVANCE', method: 'UPI_SIMULATED' },
      });
      data(paid.body, paid.status, 'on-demand advance');
      const ready = await api({
        method: 'POST',
        path: `/api/v1/consignments/${onDemandBuyer.consignmentId}/ready`,
        cookie: vendorSession.cookie,
        body: {
          origin: { city: 'Jaipur' },
          weightKg: 5000,
          volumeM3: 30,
          packageEquivalent: 40,
          packageCount: 40,
        },
      });
      data(ready.body, ready.status, 'on-demand readiness');
      const disabled = await api({
        method: 'POST',
        path: `/api/v1/consignments/${onDemandBuyer.consignmentId}/self-dispatch`,
        cookie: vendorSession.cookie,
        headers: { 'Idempotency-Key': `${runId}-self-dispatch-disabled` },
        body: {
          vehicleRegistration: 'RJ14GA8921',
          driverName: 'Demo Driver',
          driverPhoneE164: '+919876543210',
        },
      });
      check(
        disabled.status === 403,
        'self-dispatch was allowed without seller opt-in',
      );
      const setting = await api({
        method: 'POST',
        path: `/api/v1/businesses/${vendor.businessId}/self-dispatch-settings`,
        cookie: vendorSession.cookie,
        body: { enabled: true },
      });
      check(
        data(setting.body, setting.status, 'self-dispatch opt-in').enabled ===
          true,
        'self-dispatch setting failed',
      );
      const dispatch = await api({
        method: 'POST',
        path: `/api/v1/consignments/${onDemandBuyer.consignmentId}/self-dispatch`,
        cookie: vendorSession.cookie,
        headers: { 'Idempotency-Key': `${runId}-self-dispatch` },
        body: {
          vehicleRegistration: 'RJ14GA8921',
          driverName: 'Demo Driver',
          driverPhoneE164: '+919876543210',
        },
      });
      check(
        data(dispatch.body, dispatch.status, 'seller self-dispatch').status ===
          'IN_TRANSIT',
        'self-dispatch did not start',
      );
      const submitted = await api({
        method: 'POST',
        path: `/api/v1/consignments/${onDemandBuyer.consignmentId}/self-dispatch/submit-delivery`,
        cookie: vendorSession.cookie,
        headers: { 'Idempotency-Key': `${runId}-self-delivery` },
        body: {
          proofReference: `SIGNED-CHALLAN-${runId}`,
          receiverName: 'Buyer Receiver',
        },
      });
      check(
        data(submitted.body, submitted.status, 'seller delivery submission')
          .status === 'DELIVERY_PENDING_CONFIRMATION',
        'seller delivery submission failed',
      );
      const confirmed = await api({
        method: 'POST',
        path: `/api/v1/consignments/${onDemandBuyer.consignmentId}/self-dispatch/confirm-delivery`,
        cookie: onDemandBuyer.cookie,
        body: {},
      });
      check(
        data(
          confirmed.body,
          confirmed.status,
          'buyer self-dispatch confirmation',
        ).status === 'DELIVERED',
        'buyer could not confirm seller delivery',
      );
      const final = await api({
        method: 'GET',
        path: `/api/v1/orders/${onDemandBuyer.orderId}`,
        cookie: onDemandBuyer.cookie,
      });
      const finalOrder = data(
        final.body,
        final.status,
        'seller-dispatched order',
      );
      check(
        finalOrder.status === 'DELIVERED' &&
          row((finalOrder.journey as Row[])[0]?.sellerDispatch).status ===
            'DELIVERED',
        'self-dispatch journey did not finish',
      );
      return 'draft stored, seller dispatched, buyer confirmed';
    },
  );

  console.info(
    step > 0 && !process.exitCode
      ? `E2E smoke passed (${step} steps)`
      : 'E2E smoke incomplete',
  );
}

function body_notice(payload: unknown): boolean {
  const text = JSON.stringify(payload);
  return text.includes('DEMO — NO REAL MONEY MOVED');
}

try {
  await main();
} catch (error) {
  console.error(
    'SMOKE FAILED:',
    error instanceof Error ? error.message : String(error),
  );
  process.exitCode = 1;
} finally {
  await pg.end().catch(() => undefined);
}
