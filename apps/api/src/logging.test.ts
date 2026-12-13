import { Writable } from 'node:stream';
import express from 'express';
import { afterEach, describe, expect, it } from 'vitest';
import {
  createApiLogger,
  createHttpLogger,
  contextualLogger,
  requestContextMiddleware,
  withRequestContext,
} from './logging.js';

function captureLogs() {
  const lines: string[] = [];
  const stream = new Writable({
    write(chunk, _encoding, callback) {
      lines.push(String(chunk));
      callback();
    },
  });
  return { lines, stream };
}

describe('API structured logging', () => {
  const servers: Array<{ close: (callback: () => void) => void }> = [];
  afterEach(async () => {
    await Promise.all(
      servers
        .splice(0)
        .map((server) => new Promise<void>((resolve) => server.close(resolve))),
    );
  });

  it('redacts credentials in structured fields', () => {
    const { lines, stream } = captureLogs();
    const logger = createApiLogger(stream);
    logger.info(
      {
        authorization: 'Bearer synthetic-token',
        cookie: 'session=synthetic-cookie',
        password: 'synthetic-password',
        otp: '123456',
        nested: { token: 'synthetic-secret' },
      },
      'safe event',
    );
    const output = lines.join('');
    expect(output).toContain('[Redacted]');
    for (const secret of [
      'synthetic-token',
      'synthetic-cookie',
      'synthetic-password',
      '123456',
      'synthetic-secret',
    ]) {
      expect(output).not.toContain(secret);
    }
  });

  it('uses a validated request ID and omits headers and query parameters from HTTP logs', async () => {
    const { lines, stream } = captureLogs();
    const app = express();
    let nestedRequestId: unknown;
    app.use(
      createHttpLogger(createApiLogger(stream)),
      requestContextMiddleware,
    );
    app.get('/probe', (_request, response) => {
      nestedRequestId = contextualLogger().bindings().requestId;
      response.setHeader('Set-Cookie', 'session=synthetic-cookie');
      response.json({ ok: true });
    });
    app.get('/failure', (_request, response) => {
      response.err = new Error('synthetic-error-secret');
      response.status(500).json({ error: 'unavailable' });
    });
    const server = app.listen(0);
    servers.push(server);
    const address = server.address();
    if (!address || typeof address === 'string')
      throw new Error('No test port');
    const response = await fetch(
      `http://127.0.0.1:${address.port}/probe?otp=654321`,
      {
        headers: {
          authorization: 'Bearer synthetic-token',
          cookie: 'session=synthetic-cookie',
          'x-request-id': 'malicious-id',
        },
      },
    );
    expect(response.status).toBe(200);
    expect(response.headers.get('x-request-id')).toMatch(/^[0-9a-f-]{36}$/);
    expect(nestedRequestId).toBe(response.headers.get('x-request-id'));
    const output = lines.join('');
    expect(output).toContain(response.headers.get('x-request-id'));
    expect(JSON.parse(lines.at(-1)!).route).toBe('/probe');
    for (const secret of [
      'synthetic-token',
      'synthetic-cookie',
      '654321',
      'malicious-id',
    ]) {
      expect(output).not.toContain(secret);
    }
    expect(
      (await fetch(`http://127.0.0.1:${address.port}/failure`)).status,
    ).toBe(500);
    expect(JSON.parse(lines.at(-1)!).route).toBe('/failure');
    expect(lines.join('')).not.toContain('synthetic-error-secret');
  });

  it('passes the HTTP request ID into nested worker log context', () => {
    // The context helper is used by the HTTP middleware; worker stages retain it across awaits.
    const id = '00000000-0000-4000-8000-000000000001';
    const child = withRequestContext(id, () => contextualLogger());
    expect(child.bindings().requestId).toBe(id);
  });
});
