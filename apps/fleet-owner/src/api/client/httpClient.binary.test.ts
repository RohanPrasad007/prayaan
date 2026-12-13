import { Blob as NativeBlob } from 'node:buffer';
import { afterEach, expect, it, vi } from 'vitest';
import { HttpClient } from './httpClient';
afterEach(() => vi.unstubAllGlobals());
it('preserves the backend idempotency outcome while retaining conflict classification', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => ({
      ok: false,
      status: 409,
      json: async () => ({
        error: {
          code: 'REQUEST_IN_PROGRESS',
          message: 'Request is still in progress',
        },
      }),
    })),
  );
  await expect(
    new HttpClient().post('/api/v1/fleet/pooling/claim', {}),
  ).rejects.toMatchObject({
    status: 409,
    code: 'BUSINESS_CONFLICT',
    backendCode: 'REQUEST_IN_PROGRESS',
  });
});
it('keeps metric envelopes when requested and preserves the existing default unwrap', async () => {
  const body = { data: [{ id: 'review' }], metrics: { sampleCount: 1 } };
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => ({ ok: true, status: 200, json: async () => body })),
  );
  const client = new HttpClient();
  expect(
    await client.get('/api/v1/businesses/business/reviews', {
      preserveEnvelope: true,
    }),
  ).toEqual(body);
  expect(await client.get('/api/v1/businesses/business/reviews')).toEqual(
    body.data,
  );
});
it('retrieves authenticated blobs without forwarding custom transport options and keeps API errors', async () => {
  const blob = new NativeBlob(['%PDF-fixture'], { type: 'application/pdf' });
  const fetcher = vi
    .fn()
    .mockResolvedValueOnce({ ok: true, status: 200, blob: async () => blob })
    .mockResolvedValueOnce({
      ok: false,
      status: 403,
      json: async () => ({
        error: { code: 'FORBIDDEN', message: 'Not authorized' },
      }),
    });
  vi.stubGlobal('fetch', fetcher);
  const client = new HttpClient();
  expect(
    await client.get('/api/v1/trips/trip/document-packet/pdf', {
      responseType: 'blob',
    }),
  ).toBe(blob);
  const options = fetcher.mock.calls[0]![1];
  expect(options.credentials).toBe('include');
  expect(options.headers.get('Accept')).toBe('application/pdf');
  expect(options).not.toHaveProperty('responseType');
  await expect(
    client.get('/api/v1/trips/trip/document-packet/pdf', {
      responseType: 'blob',
    }),
  ).rejects.toThrow('Not authorized');
});
