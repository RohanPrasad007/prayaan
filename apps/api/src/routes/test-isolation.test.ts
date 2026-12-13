import { expect, it } from 'vitest';
import { config } from '../config.js';
import { createServer } from 'node:http';
import { once } from 'node:events';

it('keeps automatically discovered unit tests off shared owner and runtime databases', () => {
  for (const raw of [config.DATABASE_URL, config.RUNTIME_DATABASE_URL!]) {
    const target = new URL(raw);
    expect(target.hostname).toBe('127.0.0.1');
    expect(target.port).toBe('1');
    expect(target.pathname).toBe('/vt_unit_test');
  }
});
it('rejects an unmocked external provider call before it leaves the test process', async () => {
  await expect(fetch('https://provider.example.test/')).rejects.toThrow(
    'Test HTTP requires a loopback endpoint',
  );
});

it('rejects redirects before any destination request, including Request-level follow', async () => {
  let destinationHits = 0;
  const server = createServer((request, response) => {
    if (request.url === '/destination') {
      destinationHits++;
      response.end('must not be requested');
      return;
    }
    response.writeHead(302, { location: '/destination' });
    response.end();
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  if (!address || typeof address === 'string') throw Error('Test port missing');
  const url = `http://127.0.0.1:${address.port}/redirect`;
  try {
    await expect(fetch(url)).rejects.toThrow();
    await expect(
      fetch(new Request(url, { redirect: 'follow' }), { redirect: 'follow' }),
    ).rejects.toThrow();
    expect(destinationHits).toBe(0);
  } finally {
    await new Promise<void>((r) => server.close(() => r()));
  }
});
