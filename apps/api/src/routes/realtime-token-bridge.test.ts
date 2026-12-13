import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import express from 'express';
import { jwtVerify } from 'jose';
import { afterAll, beforeAll, expect, it, vi } from 'vitest';
const mock = vi.hoisted(() => ({ query: vi.fn() }));
vi.mock('../db.js', async (original) => ({
  ...(await original<typeof import('../db.js')>()),
  pool: { query: mock.query },
}));
vi.mock('../config.js', async (original) => {
  const actual = await original<typeof import('../config.js')>();
  return {
    ...actual,
    config: {
      ...actual.config,
      SUPABASE_JWT_SECRET: 'controlled-realtime-signing-secret-at-least-32',
      SUPABASE_URL: 'https://fixture.supabase.co',
      SUPABASE_PUBLISHABLE_KEY: 'controlled-publishable',
    },
  };
});
import routes from './realtime.js';
import { errorHandler, type AuthedRequest } from '../http.js';
let server: ReturnType<ReturnType<typeof express>['listen']>, base: string;
beforeAll(async () => {
  const app = express();
  app.use((request, _response, next) => {
    (request as AuthedRequest).actor = {
      userId: 'controlled-actor',
      sessionId: 'controlled-session',
      sessionCreatedAt: new Date(),
    };
    next();
  });
  app.use(routes, errorHandler);
  server = app.listen(0);
  await once(server, 'listening');
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/realtime/token?topic=offer:00000000-0000-4000-8000-000000000001`;
});
afterAll(async () => {
  server.close();
  await once(server, 'close');
});
it('issues a short-lived private token with the canonical identity claim and the new issuer', async () => {
  mock.query.mockResolvedValue({ rows: [{ id: 'authorized-offer' }] });
  const response = await fetch(base);
  expect(response.status).toBe(200);
  expect(response.headers.get('cache-control')).toBe('private, no-store');
  const body = await response.json();
  const { payload } = await jwtVerify(
    body.data.token,
    new TextEncoder().encode('controlled-realtime-signing-secret-at-least-32'),
    { issuer: 'prayaan-api', audience: 'authenticated' },
  );
  expect(payload).toMatchObject({
    sub: 'controlled-actor',
    role: 'authenticated',
    prayaan_user_id: 'controlled-actor',
  });
  expect(payload.exp! - payload.iat!).toBe(300);
  expect(body.data.private).toBe(true);
});
it('does not mint a token when the runtime query cannot read the topic', async () => {
  mock.query.mockResolvedValue({ rows: [] });
  const response = await fetch(base);
  expect(response.status).toBe(404);
  expect((await response.json()).data?.token).toBeUndefined();
});
