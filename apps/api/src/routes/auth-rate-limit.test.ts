import { expect, it, vi } from 'vitest';
import {
  scopedAuthRateLimit,
  scopedRateKey,
  databaseRateStore,
  redisRateStore,
} from '../scoped-auth-rate-limit.js';
import { betterAuth } from 'better-auth';
import { memoryAdapter } from 'better-auth/adapters/memory';
import { emailOTP } from 'better-auth/plugins/email-otp';
import { bearer } from 'better-auth/plugins';
import { withAuthRetryHeader } from '../auth-response.js';
it('namespaces session reads by app without touching the legacy shared bucket', async () => {
  const consume = vi.fn(async () => ({ allowed: true, retryAfter: null }));
  for (const scope of ['vendor', 'fleet', 'driver', 'legacy'] as const)
    await scopedAuthRateLimit(scope, { consume }, { consume }).consume(
      'no-trusted-ip|/get-session',
      { max: 120, window: 60 },
    );
  expect(
    new Set(consume.mock.calls.map((call: unknown[]) => call[0])).size,
  ).toBe(4);
  expect(consume).toHaveBeenCalledTimes(4);
  expect(scopedRateKey('vendor', 'no-trusted-ip|/get-session')).not.toContain(
    'no-trusted-ip',
  );
});
it('retains existing aggregate sign-in/OTP protection before app counters, including fail-closed outages', async () => {
  const legacy = {
    consume: vi.fn(async () => ({ allowed: false, retryAfter: 20 })),
  };
  const scoped = { consume: vi.fn() };
  const limiter = scopedAuthRateLimit('vendor', scoped, legacy);
  await expect(
    limiter.consume('ip|/sign-in/email-otp', { max: 3, window: 10 }),
  ).resolves.toEqual({ allowed: false, retryAfter: 20 });
  expect(legacy.consume).toHaveBeenCalledWith('ip|/sign-in/email-otp', {
    max: 3,
    window: 10,
  });
  expect(scoped.consume).not.toHaveBeenCalled();
  legacy.consume.mockRejectedValueOnce(Error('outage'));
  await expect(
    limiter.consume('ip|/email-otp/send-verification-otp', {
      max: 3,
      window: 60,
    }),
  ).rejects.toThrow('outage');
});
it('uses an atomic guarded database upsert and computes retry timing after a rejected consume', async () => {
  const query = vi.fn(async (sql: string) => ({
    rows: sql.startsWith('select') ? [{ lastRequest: 1000 }] : [],
  }));
  await expect(
    databaseRateStore(query, () => 5000).consume('fixture', {
      max: 3,
      window: 60,
    }),
  ).resolves.toEqual({ allowed: false, retryAfter: 56 });
  expect(query.mock.calls[1]![0]).toContain('on conflict(key) do update');
  expect(query.mock.calls[1]![0]).toContain('"rateLimit".count < $4');
});
it('adds the standard Retry-After while retaining status/body and leaves successful cookies untouched', async () => {
  const blocked = await withAuthRetryHeader(async () =>
    Response.json(
      { message: 'limited' },
      { status: 429, headers: { 'X-Retry-After': '12' } },
    ),
  )(new Request('http://localhost'));
  expect(blocked.headers.get('Retry-After')).toBe('12');
  expect(blocked.status).toBe(429);
  expect(await blocked.json()).toEqual({ message: 'limited' });
  const success = new Response('ok', {
    headers: { 'Set-Cookie': 'fixture=only' },
  });
  expect(
    await withAuthRetryHeader(async () => success)(
      new Request('http://localhost'),
    ),
  ).toBe(success);
});
it('uses a single Redis EVAL and forward scoped keys, retains legacy hashing and rejects malformed/outage decisions', async () => {
  const redis = { eval: vi.fn(async () => [0, 9]) };
  const store = redisRateStore(redis);
  await expect(
    store.consume(scopedRateKey('fleet', 'ip|/get-session'), {
      max: 120,
      window: 60,
    }),
  ).resolves.toEqual({ allowed: false, retryAfter: 9 });
  expect(redis.eval).toHaveBeenCalledWith(
    expect.stringContaining("redis.call('INCR'"),
    [expect.stringMatching(/^vt:auth-rate:v2:fleet:/)],
    [60, 120],
  );
  await store.consume('ip|/sign-in/email-otp', { max: 3, window: 10 });
  expect(redis.eval).toHaveBeenLastCalledWith(
    expect.any(String),
    [expect.stringMatching(/^vt:auth-rate:v1:/)],
    [10, 3],
  );
  redis.eval.mockResolvedValueOnce([0, NaN]);
  await expect(
    store.consume('fixture', { max: 3, window: 10 }),
  ).rejects.toThrow('RATE_LIMIT_STORE_UNAVAILABLE');
  redis.eval.mockRejectedValueOnce(Error('unavailable'));
  await expect(
    store.consume('fixture', { max: 3, window: 10 }),
  ).rejects.toThrow('unavailable');
});
it('actual Better Auth normalizes scoped get-session paths into independent bounded budgets, while OTP limits remain strict', async () => {
  const counters = new Map<string, number>();
  const backing = {
    async consume(key: string, rule: { max: number; window: number }) {
      const count = (counters.get(key) ?? 0) + 1;
      counters.set(key, count);
      return {
        allowed: count <= rule.max,
        retryAfter: count <= rule.max ? null : rule.window,
      };
    },
  };
  const apps = (['vendor', 'fleet', 'driver'] as const).map((scope) => ({
    scope,
    auth: betterAuth({
      baseURL: 'http://localhost:4000',
      basePath: `/api/auth/${scope}`,
      secret: 'controlled-fixture-secret-with-32-characters',
      database: memoryAdapter({
        user: [],
        session: [],
        account: [],
        verification: [],
      }),
      rateLimit: {
        enabled: true,
        window: 60,
        max: 10,
        customRules: { '/get-session': { window: 60, max: 120 } },
        customStorage: scopedAuthRateLimit(scope, backing, backing),
      },
      plugins: [emailOTP({ sendVerificationOTP: async () => {} })],
    }),
  }));
  const request = (scope: string, path: string, body?: unknown) =>
    new Request(`http://localhost:4000/api/auth/${scope}${path}`, {
      method: body ? 'POST' : 'GET',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'http://localhost:4000',
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
  // Seven independent actor contexts sharing one trusted/fallback IP; no cookies
  // are reused and no real users/SMTP provider participate in this fixture.
  for (let account = 0; account < 7; account++)
    for (const app of apps)
      expect(
        (await app.auth.handler(request(app.scope, '/get-session'))).status,
      ).toBe(200);
  const vendor = apps[0]!;
  for (let i = 7; i < 120; i++)
    expect(
      (await vendor.auth.handler(request('vendor', '/get-session'))).status,
    ).toBe(200);
  const limited = await withAuthRetryHeader(vendor.auth.handler)(
    request('vendor', '/get-session'),
  );
  expect(limited.status).toBe(429);
  expect(limited.headers.get('Retry-After')).toBe('60');
  expect(
    (await apps[1]!.auth.handler(request('fleet', '/get-session'))).status,
  ).toBe(200);
  const otp = { email: 'controlled@example.test', type: 'sign-in' };
  for (let i = 0; i < 3; i++)
    expect(
      (
        await vendor.auth.handler(
          request('vendor', '/email-otp/send-verification-otp', otp),
        )
      ).status,
    ).toBeLessThan(429);
  expect(
    (
      await vendor.auth.handler(
        request('vendor', '/email-otp/send-verification-otp', otp),
      )
    ).status,
  ).toBe(429);
  expect(
    (
      await apps[1]!.auth.handler(
        request('fleet', '/email-otp/send-verification-otp', otp),
      )
    ).status,
  ).toBe(429);
});
it('resolves seven distinct controlled sessions across apps on the same IP without sharing account identity', async () => {
  const consume = async () => ({ allowed: true, retryAfter: null });
  for (const scope of ['vendor', 'fleet', 'driver'] as const) {
    const now = new Date();
    const users = Array.from({ length: 7 }, (_, i) => ({
      id: `actor-${i}`,
      name: `Fixture ${i}`,
      email: `fixture-${i}@example.test`,
      emailVerified: true,
      createdAt: now,
      updatedAt: now,
    }));
    const sessions = users.map((user, i) => ({
      id: `session-${i}`,
      userId: user.id,
      token: `fixture-${scope}-${i}`,
      createdAt: now,
      updatedAt: now,
      expiresAt: new Date(now.getTime() + 3600000),
    }));
    const auth = betterAuth({
      baseURL: 'http://localhost:4000',
      basePath: `/api/auth/${scope}`,
      secret: 'controlled-fixture-secret-with-32-characters',
      database: memoryAdapter({
        user: users,
        session: sessions,
        account: [],
        verification: [],
      }),
      rateLimit: {
        enabled: true,
        window: 60,
        max: 10,
        customRules: { '/get-session': { window: 60, max: 120 } },
        customStorage: scopedAuthRateLimit(scope, { consume }, { consume }),
      },
      plugins: [bearer()],
    });
    for (let i = 0; i < 7; i++) {
      const response = await auth.handler(
        new Request(
          `http://localhost:4000/api/auth/${scope}/get-session?disableCookieCache=true`,
          { headers: { Authorization: `Bearer fixture-${scope}-${i}` } },
        ),
      );
      expect(response.status).toBe(200);
      expect((await response.json()).user.id).toBe(`actor-${i}`);
    }
  }
});
it('ignores untrusted forwarding headers when using the deployed x-real-ip policy and keeps missing-IP fallback bounded', async () => {
  const seen: string[] = [];
  const store = {
    async consume(key: string) {
      seen.push(key);
      return { allowed: true, retryAfter: null };
    },
  };
  const auth = betterAuth({
    baseURL: 'http://localhost:4000',
    secret: 'controlled-fixture-secret-with-32-characters',
    database: memoryAdapter({
      user: [],
      session: [],
      account: [],
      verification: [],
    }),
    advanced: { ipAddress: { ipAddressHeaders: ['x-real-ip'] } },
    rateLimit: {
      enabled: true,
      customStorage: scopedAuthRateLimit('vendor', store, store),
    },
  });
  for (const forwarded of ['198.51.100.1', '198.51.100.2'])
    await auth.handler(
      new Request('http://localhost:4000/api/auth/get-session', {
        headers: { 'x-real-ip': '192.0.2.1', 'x-forwarded-for': forwarded },
      }),
    );
  expect(seen[0]).toBe(seen[1]);
  for (const forwarded of ['198.51.100.3', '198.51.100.4'])
    await auth.handler(
      new Request('http://localhost:4000/api/auth/get-session', {
        headers: { 'x-forwarded-for': forwarded },
      }),
    );
  expect(seen[2]).toBe(seen[3]);
  expect(seen[0]).not.toBe(seen[2]);
});
