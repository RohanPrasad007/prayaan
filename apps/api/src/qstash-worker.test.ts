import { createHash } from 'node:crypto';
import { SignJWT } from 'jose';
import { afterEach, expect, it, vi } from 'vitest';
import { config } from './config.js';
import {
  probeQstashEndpoint,
  qstashTickUrl,
  verifyQstashTick,
} from './qstash-worker.js';

const previous = {
  url: config.WORKER_PUBLIC_URL,
  current: config.QSTASH_CURRENT_SIGNING_KEY,
  next: config.QSTASH_NEXT_SIGNING_KEY,
};
afterEach(() => {
  config.WORKER_PUBLIC_URL = previous.url;
  config.QSTASH_CURRENT_SIGNING_KEY = previous.current;
  config.QSTASH_NEXT_SIGNING_KEY = previous.next;
  vi.unstubAllGlobals();
});

it('preflights the deployed worker without allowing an unsigned tick to execute', async () => {
  config.WORKER_PUBLIC_URL = 'https://prayaan.example';
  const fetchMock = vi.fn(
    async (_url: string, _init: RequestInit) =>
      new Response(JSON.stringify({ error: { code: 'UNAUTHORIZED' } }), {
        status: 401,
      }),
  );
  vi.stubGlobal('fetch', fetchMock);
  expect(await probeQstashEndpoint()).toBe('ready');
  expect(fetchMock.mock.calls[0]?.[0]).toBe(
    'https://prayaan.example/internal/qstash/worker/tick',
  );
  expect(fetchMock.mock.calls[0]?.[1]).toMatchObject({
    method: 'POST',
    body: '',
  });
  fetchMock.mockResolvedValueOnce(new Response(null, { status: 404 }));
  expect(await probeQstashEndpoint()).toBe('missing');
  fetchMock.mockResolvedValueOnce(new Response(null, { status: 200 }));
  expect(await probeQstashEndpoint()).toBe('unavailable');
});

it('accepts only a QStash-signed empty tick for the configured destination', async () => {
  config.WORKER_PUBLIC_URL = 'https://prayaan.example';
  config.QSTASH_CURRENT_SIGNING_KEY = 'a-current-signing-key-for-tests';
  config.QSTASH_NEXT_SIGNING_KEY = 'a-next-signing-key-for-tests';
  const url = qstashTickUrl()!;
  const signature = await new SignJWT({
    body: createHash('sha256').update('').digest('base64url'),
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuer('Upstash')
    .setSubject(url)
    .setIssuedAt()
    .setNotBefore('0s')
    .setExpirationTime('5m')
    .sign(new TextEncoder().encode(config.QSTASH_CURRENT_SIGNING_KEY));
  expect(await verifyQstashTick(signature, '')).toBe(true);
  expect(await verifyQstashTick(signature, 'unexpected body')).toBe(false);
  config.WORKER_PUBLIC_URL = 'https://another.example';
  expect(await verifyQstashTick(signature, '')).toBe(false);
  expect(await verifyQstashTick('not-a-signature', '')).toBe(false);
});

it('rejects unsigned worker ticks before invoking the worker', async () => {
  config.WORKER_PUBLIC_URL = 'https://prayaan.example';
  config.QSTASH_CURRENT_SIGNING_KEY = 'a-current-signing-key-for-tests';
  config.QSTASH_NEXT_SIGNING_KEY = 'a-next-signing-key-for-tests';
  const { createApp } = await import('./server.js');
  const server = createApp().listen(0);
  try {
    const address = server.address();
    if (!address || typeof address === 'string')
      throw new Error('No test port');
    const response = await fetch(
      `http://127.0.0.1:${address.port}/internal/qstash/worker/tick`,
      { method: 'POST', body: '' },
    );
    expect(response.status).toBe(401);
    expect((await response.json()).error.code).toBe('UNAUTHORIZED');
  } finally {
    server.closeAllConnections();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}, 20_000);
