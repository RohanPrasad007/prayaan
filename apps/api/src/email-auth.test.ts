import { createPackingFixture } from './testing/commerce-fixture.js';
import { createHmac, randomInt, randomUUID } from 'node:crypto';
import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { Client } from 'pg';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
import { testDatabaseSsl } from './test-database.js';

const sentCodes = vi.hoisted(() => new Map<string, string>());
vi.mock('./email-otp-delivery.js', () => ({
  sendEmailOtp: vi.fn(
    async (
      email: string,
      code: string,
      _settings: unknown,
      purpose = 'sign-in',
    ) => {
      sentCodes.set(`${purpose}:${email}`, code);
    },
  ),
}));

let server: Server;
let client: Client;
let base: string;

beforeAll(async () => {
  // Shared database tests reuse IP rate-limit rows; keep the test-only limit.
  vi.stubEnv('NODE_ENV', 'test');
  vi.stubEnv('EMAIL_OTP_MODE', 'smtp');
  vi.stubEnv('SMTP_HOST', 'smtp.example.test');
  vi.stubEnv('SMTP_PORT', '587');
  vi.stubEnv('SMTP_USER', 'ci@example.test');
  vi.stubEnv('SMTP_PASSWORD', 'ci-only-placeholder');
  vi.stubEnv('SMTP_FROM', 'ci@example.test');
  const { config } = await import('./config.js');
  const { createApp } = await import('./server.js');
  client = new Client({
    connectionString: config.DATABASE_URL,
    ssl: testDatabaseSsl(config.DATABASE_URL),
  });
  await client.connect();
  const target = new URL(config.DATABASE_URL);
  if (['127.0.0.1', 'localhost', '[::1]'].includes(target.hostname)) {
    // Better Auth persists per-IP rate limits across local test runs.
    // Reset only the disposable loopback database; never clear shared service limits.
    await client.query('truncate better_auth."rateLimit"');
  }
  server = createApp().listen(0);
  await once(server, 'listening');
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}, 60_000);

afterAll(async () => {
  if (server)
    await new Promise<void>((resolve) => server.close(() => resolve()));
  if (client) await client.end();
  vi.unstubAllEnvs();
}, 30_000);

it('email OTP signs in and production offer acceptance needs no action code', async () => {
  const email = `vt-${randomUUID()}@example.test`;
  const browserOrigin = 'http://localhost:43219';
  const send = await fetch(`${base}/api/auth/email-otp/send-verification-otp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: browserOrigin },
    body: JSON.stringify({ email, type: 'sign-in' }),
  });
  expect(send.status, await send.text()).toBe(200);
  expect(send.headers.get('access-control-allow-origin')).toBe(browserOrigin);
  const otp = sentCodes.get(`sign-in:${email}`);
  expect(otp).toMatch(/^\d{6}$/);
  const signIn = await fetch(`${base}/api/auth/sign-in/email-otp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: browserOrigin },
    body: JSON.stringify({ email, otp }),
  });
  expect(signIn.status, await signIn.text()).toBe(200);
  const cookie = signIn.headers
    .getSetCookie()
    .map((line) => line.split(';')[0])
    .join('; ');
  expect(cookie).toContain('better-auth.session_token');
  const business = await fetch(`${base}/api/v1/businesses`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Cookie: cookie,
      Origin: browserOrigin,
    },
    body: JSON.stringify({
      name: 'Email OTP Business',
      kind: 'VENDOR',
      capabilities: ['BUYER'],
    }),
  });
  expect(business.status, await business.clone().text()).toBe(201);
  const profile = await fetch(`${base}/api/v1/me`, {
    headers: { Cookie: cookie },
  });
  expect(profile.status).toBe(200);
  const me = (await profile.json()).data;
  expect(me.email).toBe(email);

  const seller = await client.query(
    `insert into app.businesses (public_ref,name,kind,created_by)
     values ($1,'Email Seller','VENDOR',$2) returning id`,
    [`BUS-${randomUUID()}`, me.userId],
  );
  const sellerId = seller.rows[0].id as string;
  await client.query(
    "insert into app.business_memberships (business_id,auth_user_id,role) values ($1,$2,'OWNER')",
    [sellerId, me.userId],
  );
  await client.query(
    "insert into app.business_capabilities (business_id,capability) values ($1,'SELLER')",
    [sellerId],
  );
  const lot = await client.query(
    `insert into app.product_lots (public_ref,seller_business_id,title,unit_code,asking_price_minor,available_qty,minimum_order_qty,status)
     values ($1,$2,'Email offer lot','KG',10000,100,1,'PUBLISHED') returning id`,
    [`LOT-${randomUUID()}`, sellerId],
  );
  await client.query('begin');
  try {
    await createPackingFixture(
      client,
      sellerId,
      me.userId,
      'KG',
      lot.rows[0].id,
    );
    await client.query('commit');
  } catch (error) {
    await client.query('rollback');
    throw error;
  }
  const buyerId = (await business.clone().json()).data.id as string;
  const createOffer = await fetch(`${base}/api/v1/offers`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Cookie: cookie,
      'Idempotency-Key': `email-offer-${randomUUID()}`,
    },
    body: JSON.stringify({
      lotId: lot.rows[0].id,
      buyerBusinessId: buyerId,
      proposedByBusinessId: sellerId,
      validUntil: new Date(Date.now() + 3600_000).toISOString(),
      items: [{ lotId: lot.rows[0].id, quantity: 2, unitPriceMinor: 10000 }],
    }),
  });
  expect(createOffer.status, await createOffer.clone().text()).toBe(201);
  const offerId = (await createOffer.json()).data.id as string;
  const publish = await fetch(`${base}/api/v1/offers/${offerId}/publish`, {
    method: 'POST',
    headers: {
      Cookie: cookie,
      'Idempotency-Key': `email-publish-${randomUUID()}`,
    },
  });
  expect(publish.status, await publish.text()).toBe(200);
  const challenge = await fetch(`${base}/api/v1/action-confirmations`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookie },
    body: JSON.stringify({ action: 'ACCEPT_OFFER', resourceId: offerId }),
  });
  expect(challenge.status, await challenge.clone().text()).toBe(201);
  const challengeId = (await challenge.json()).data.confirmationId as string;
  const challengeCode = sentCodes.get(`action confirmation:${email}`);
  expect(challengeCode).toMatch(/^\d{6}$/);
  const verifiedChallenge = await fetch(
    `${base}/api/v1/action-confirmations/${challengeId}/verify`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ code: challengeCode }),
    },
  );
  expect(verifiedChallenge.status, await verifiedChallenge.text()).toBe(200);
  const { config: productionCheckConfig } = await import('./config.js');
  const previousNodeEnv = productionCheckConfig.NODE_ENV;
  productionCheckConfig.NODE_ENV = 'production';
  let accepted: Response;
  try {
    accepted = await fetch(`${base}/api/v1/offers/${offerId}/respond`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Cookie: cookie,
        'Idempotency-Key': `email-accept-${randomUUID()}`,
      },
      body: JSON.stringify({ responseType: 'ACCEPT', businessId: buyerId }),
    });
  } finally {
    productionCheckConfig.NODE_ENV = previousNodeEnv;
  }
  expect(accepted.status, await accepted.text()).toBe(200);
  const unusedOfferChallenge = await client.query(
    'select consumed_at from app.action_confirmations where id=$1',
    [challengeId],
  );
  expect(unusedOfferChallenge.rows[0].consumed_at).toBeNull();
  const offerResponse = await client.query(
    "select version_number from app.offer_responses where offer_id=$1 and response_type='ACCEPT'",
    [offerId],
  );
  expect(offerResponse.rows[0].version_number).toBe(1);

  // The confirmation record never stores the code. Three failed attempts are
  // committed even when the verification request returns an error.
  const confirmationId = randomUUID();
  const resourceId = randomUUID();
  const { config } = await import('./config.js');
  const code = '246810';
  const digest = createHmac('sha256', config.DRIVER_ACTIVATION_PEPPER)
    .update(`${confirmationId}:${code}`)
    .digest('hex');
  await client.query(
    `insert into app.action_confirmations (id,actor_user_id,action,resource_id,resource_version,code_hash,expires_at)
     values ($1,$2,'ACCEPT_OFFER',$3,1,$4,now()+interval '5 minutes')`,
    [confirmationId, me.userId, resourceId, digest],
  );
  const wrong = await fetch(
    `${base}/api/v1/action-confirmations/${confirmationId}/verify`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ code: '000000' }),
    },
  );
  expect(wrong.status).toBe(403);
  const attempts = await client.query(
    'select attempts from app.action_confirmations where id=$1',
    [confirmationId],
  );
  expect(attempts.rows[0].attempts).toBe(1);
  const verified = await fetch(
    `${base}/api/v1/action-confirmations/${confirmationId}/verify`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: cookie },
      body: JSON.stringify({ code }),
    },
  );
  expect(verified.status, await verified.text()).toBe(200);
  const { actorContext, transaction } = await import('./db.js');
  const { consumeActionConfirmation } =
    await import('./action-confirmations.js');
  const actor = {
    userId: me.userId as string,
    sessionId: 'test',
    sessionCreatedAt: new Date(),
    email,
  };
  await actorContext.run(actor.userId, () =>
    transaction((db) =>
      consumeActionConfirmation(
        db,
        actor,
        confirmationId,
        'ACCEPT_OFFER',
        resourceId,
        1,
      ),
    ),
  );
  await expect(
    actorContext.run(actor.userId, () =>
      transaction((db) =>
        consumeActionConfirmation(
          db,
          actor,
          confirmationId,
          'ACCEPT_OFFER',
          resourceId,
          1,
        ),
      ),
    ),
  ).rejects.toMatchObject({ code: 'CONFIRMATION_REQUIRED' });

  const fleet = await client.query(
    `insert into app.businesses (public_ref,name,kind,created_by)
     values ($1,'Email Fleet','FLEET_OWNER',$2) returning id`,
    [`BUS-${randomUUID()}`, me.userId],
  );
  const fleetId = fleet.rows[0].id as string;
  await client.query(
    "insert into app.business_memberships (business_id,auth_user_id,role) values ($1,$2,'OWNER')",
    [fleetId, me.userId],
  );
  await client.query(
    "insert into app.business_capabilities (business_id,capability) values ($1,'FLEET_OPERATOR')",
    [fleetId],
  );
  const driverEmail = `vt-driver-${randomUUID()}@example.test`;
  const driver = await fetch(`${base}/api/v1/drivers`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: cookie },
    body: JSON.stringify({
      ownerBusinessId: fleetId,
      fullName: 'Email Driver',
      phoneNumber: `+91${randomInt(7000000000, 9999999999)}`,
      email: driverEmail,
    }),
  });
  expect(driver.status, await driver.clone().text()).toBe(201);
  const driverId = (await driver.json()).data.id as string;
  const activation = await fetch(
    `${base}/api/v1/drivers/${driverId}/activation-code`,
    {
      method: 'POST',
      headers: { Cookie: cookie },
    },
  );
  expect(activation.status, await activation.clone().text()).toBe(201);
  const activationCode = (await activation.json()).data.code as string;
  const activationChallenge = await fetch(
    `${base}/api/v1/driver/activation-challenge`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: driverEmail, code: activationCode }),
    },
  );
  expect(activationChallenge.status, await activationChallenge.text()).toBe(
    200,
  );
  const driverOtp = await fetch(
    `${base}/api/auth/email-otp/send-verification-otp`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: driverEmail, type: 'sign-in' }),
    },
  );
  expect(driverOtp.status, await driverOtp.text()).toBe(200);
  const driverCode = sentCodes.get(`sign-in:${driverEmail}`);
  const driverSignIn = await fetch(`${base}/api/auth/sign-in/email-otp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: driverEmail, otp: driverCode }),
  });
  expect(driverSignIn.status, await driverSignIn.clone().text()).toBe(200);
  const driverCookie = driverSignIn.headers
    .getSetCookie()
    .map((line) => line.split(';')[0])
    .join('; ');
  const activate = await fetch(`${base}/api/v1/driver/activate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Cookie: driverCookie },
    body: JSON.stringify({ code: activationCode }),
  });
  expect(activate.status, await activate.text()).toBe(200);
  const nextOtp = await fetch(
    `${base}/api/auth/email-otp/send-verification-otp`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: driverEmail, type: 'sign-in' }),
    },
  );
  expect(nextOtp.status, await nextOtp.text()).toBe(200);
  const nextCode = sentCodes.get(`sign-in:${driverEmail}`);
  const nextSignIn = await fetch(`${base}/api/auth/sign-in/email-otp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: driverEmail, otp: nextCode }),
  });
  expect(nextSignIn.status, await nextSignIn.clone().text()).toBe(200);
  const nextCookie = nextSignIn.headers
    .getSetCookie()
    .map((line) => line.split(';')[0])
    .join('; ');
  const dashboard = await fetch(`${base}/api/v1/driver/dashboard`, {
    headers: { Cookie: nextCookie },
  });
  expect(dashboard.status, await dashboard.clone().text()).toBe(200);
  expect((await dashboard.json()).data.driver.id).toBe(driverId);
  const oldDashboard = await fetch(`${base}/api/v1/driver/dashboard`, {
    headers: { Cookie: driverCookie },
  });
  expect(oldDashboard.status, await oldDashboard.text()).toBe(403);
  const driverSession = await fetch(`${base}/api/v1/driver/session`, {
    method: 'POST',
    headers: { Cookie: nextCookie },
  });
  expect(driverSession.status, await driverSession.text()).toBe(200);
}, 120_000);
