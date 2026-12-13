import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';

const codes = vi.hoisted(() => new Map<string, string>());
vi.mock('./email-otp-delivery.js', () => ({
  sendEmailOtp: vi.fn(async (email: string, code: string) => {
    codes.set(email, code);
  }),
}));

let server: Server;
let base: string;

beforeAll(async () => {
  vi.stubEnv('NODE_ENV', 'test');
  vi.stubEnv('EMAIL_OTP_MODE', 'smtp');
  vi.stubEnv('SMTP_HOST', 'smtp.example.test');
  vi.stubEnv('SMTP_PORT', '587');
  vi.stubEnv('SMTP_USER', 'ci@example.test');
  vi.stubEnv('SMTP_PASSWORD', 'ci-only-placeholder');
  vi.stubEnv('SMTP_FROM', 'ci@example.test');
  const { createApp } = await import('./server.js');
  server = createApp().listen(0);
  await once(server, 'listening');
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}, 60_000);

afterAll(async () => {
  if (server)
    await new Promise<void>((resolve) => server.close(() => resolve()));
  vi.unstubAllEnvs();
});

async function signIn(scope: 'vendor' | 'fleet' | 'driver', email: string) {
  const prefix = `/api/auth/${scope}`;
  const origin = 'http://localhost:43219';
  const send = await fetch(`${base}${prefix}/email-otp/send-verification-otp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: origin },
    body: JSON.stringify({ email, type: 'sign-in' }),
  });
  expect(send.status, await send.text()).toBe(200);
  const otp = codes.get(email);
  expect(otp).toMatch(/^\d{6}$/);
  const login = await fetch(`${base}${prefix}/sign-in/email-otp`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: origin },
    body: JSON.stringify({ email, otp }),
  });
  expect(login.status, await login.clone().text()).toBe(200);
  const cookie = login.headers
    .getSetCookie()
    .map((line) => line.split(';')[0])
    .join('; ');
  expect(cookie).toContain(`vt-${scope}.session_token=`);
  if (scope === 'driver') {
    const payload = await login.json();
    expect(typeof payload.token).toBe('string');
    const nativeHeaders = {
      Authorization: `Bearer ${payload.token}`,
      'X-VT-App': 'driver',
      Origin: origin,
    };
    const nativeSession = await fetch(`${base}${prefix}/get-session`, {
      headers: nativeHeaders,
    });
    expect(nativeSession.status).toBe(200);
    const session = await nativeSession.json();
    expect(session.user.email).toBe(email);
    expect(Date.parse(session.session.expiresAt)).toBeGreaterThan(Date.now());
    expect(
      (await fetch(`${base}/api/v1/me`, { headers: nativeHeaders })).status,
    ).toBe(200);
    expect(
      (
        await fetch(`${base}/api/v1/me`, {
          headers: { ...nativeHeaders, 'X-VT-App': 'vendor' },
        })
      ).status,
    ).toBe(401);
  }
  return cookie;
}

it('keeps one person in three independent app sessions and revokes only the signed-out app', async () => {
  const wrongOrigin = await fetch(`${base}/api/auth/vendor/get-session`, {
    headers: { Origin: 'https://untrusted.example' },
  });
  expect(wrongOrigin.status).toBe(403);
  const email = `vt-scoped-${randomUUID()}@example.test`;
  const vendor = await signIn('vendor', email);
  const fleet = await signIn('fleet', email);
  const driver = await signIn('driver', email);
  const allCookies = [vendor, fleet, driver].join('; ');
  const me = async (scope: string, cookies = allCookies) =>
    fetch(`${base}/api/v1/me`, {
      headers: { Cookie: cookies, 'X-VT-App': scope },
    });
  for (const scope of ['vendor', 'fleet', 'driver']) {
    const result = await me(scope);
    expect(result.status, await result.clone().text()).toBe(200);
    expect((await result.json()).data.email).toBe(email);
  }
  const createBusiness = async (
    scope: string,
    kind: string,
    capabilities: string[],
  ) =>
    fetch(`${base}/api/v1/businesses`, {
      method: 'POST',
      headers: {
        Cookie: allCookies,
        'X-VT-App': scope,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name: `Scoped ${kind} ${randomUUID()}`,
        kind,
        capabilities,
      }),
    });
  const vendorBusiness = await createBusiness('vendor', 'VENDOR', ['BUYER']);
  expect(vendorBusiness.status, await vendorBusiness.clone().text()).toBe(201);
  const fleetBusiness = await createBusiness('fleet', 'FLEET_OWNER', [
    'FLEET_OPERATOR',
  ]);
  expect(fleetBusiness.status, await fleetBusiness.clone().text()).toBe(201);
  const fleetId = (await fleetBusiness.json()).data.id as string;
  const wrongBusiness = await fetch(`${base}/api/v1/businesses/${fleetId}`, {
    headers: { Cookie: allCookies, 'X-VT-App': 'vendor' },
  });
  expect(wrongBusiness.status).toBe(403);
  expect(
    (await createBusiness('vendor', 'FLEET_OWNER', ['FLEET_OPERATOR'])).status,
  ).toBe(403);
  for (const [scope, expected] of [
    ['vendor', 'VENDOR'],
    ['fleet', 'FLEET_OWNER'],
  ] as const) {
    const result = await me(scope);
    const businesses = (await result.json()).data.businesses;
    expect(businesses).toHaveLength(1);
    expect(businesses[0].kind).toBe(expected);
  }
  expect((await (await me('driver')).json()).data.businesses).toHaveLength(0);
  expect((await me('vendor', fleet)).status).toBe(401);
  expect((await me('fleet', vendor)).status).toBe(401);
  const wrongProjection = await fetch(`${base}/api/v1/app-context/fleet`, {
    headers: { Cookie: allCookies, 'X-VT-App': 'vendor' },
  });
  expect(wrongProjection.status).toBe(403);
  const webDriverBind = await fetch(`${base}/api/v1/driver/session`, {
    method: 'POST',
    headers: { Cookie: allCookies, 'X-VT-App': 'vendor' },
  });
  expect(webDriverBind.status).toBe(403);
  expect((await webDriverBind.json()).error.code).toBe('WRONG_APP_SESSION');

  const logout = await fetch(`${base}/api/auth/vendor/sign-out`, {
    method: 'POST',
    headers: { Cookie: allCookies, Origin: 'http://localhost:43219' },
  });
  expect(logout.status, await logout.clone().text()).toBe(200);
  expect((await me('vendor')).status).toBe(401);
  expect((await me('fleet')).status).toBe(200);
  expect((await me('driver')).status).toBe(200);
}, 60_000);
