// @vitest-environment node
import { afterEach, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
vi.mock('@/env/server', () => ({
  vendorServerEnv: { VERCEL: false, VT_API_BASE_URL: 'http://localhost:4000' },
}));
import { GET, POST } from '../app/api/[...path]/route';
afterEach(() => vi.unstubAllGlobals());
const context = (path: string[]) => ({ params: Promise.resolve({ path }) });
it('forces Vendor scope, drops bearer/other cookies and only relays Vendor Set-Cookie', async () => {
  const headers = new Headers({
    'content-type': 'application/json',
    'cache-control': 'public,max-age=600',
  });
  headers.append(
    'set-cookie',
    'vt-vendor.session_token=fleet-only; HttpOnly; Path=/',
  );
  headers.append(
    'set-cookie',
    'vt-fleet.session_token=must-not-relay; HttpOnly; Path=/',
  );
  headers.append(
    'set-cookie',
    'better-auth.session_token=must-not-relay; HttpOnly; Path=/',
  );
  const fetcher = vi.fn<
    (input: RequestInfo | URL, init?: RequestInit) => Promise<unknown>
  >(async () => new Response('{"data":{"ok":true}}', { headers }));
  vi.stubGlobal('fetch', fetcher);
  const request = new NextRequest('http://localhost:3100/api/v1/me', {
    headers: {
      cookie:
        'better-auth.session_token=old; vt-fleet.session_token=vendor; vt-driver.session_token=driver; __Secure-vt-vendor.session_token=fleet; vt-vendor.session_data.0=chunk; vt-vendor.evil=drop',
      authorization: 'Bearer foreign',
      'x-vt-app': 'fleet',
    },
  });
  const response = await GET(request, context(['v1', 'me']));
  const options = fetcher.mock.calls[0]?.[1] as RequestInit;
  const forwarded = new Headers(options.headers);
  expect(forwarded.get('x-vt-app')).toBe('vendor');
  expect(forwarded.has('authorization')).toBe(false);
  expect(forwarded.get('cookie')).toBe(
    '__Secure-vt-vendor.session_token=fleet; vt-vendor.session_data.0=chunk',
  );
  expect(response.headers.getSetCookie()).toEqual([
    'vt-vendor.session_token=fleet-only; HttpOnly; Path=/',
  ]);
  expect(response.headers.get('cache-control')).toBe('private, no-store');
  expect(options.cache).toBe('no-store');
});
it.each([
  ['auth', 'sign-out'],
  ['auth', 'fleet', 'sign-out'],
  ['auth', 'driver', 'get-session'],
])('rejects foreign/legacy auth path %j before upstream', async (...path) => {
  const fetcher = vi.fn();
  vi.stubGlobal('fetch', fetcher);
  const response = await POST(
    new NextRequest('http://localhost:3100/api/' + path.join('/'), {
      method: 'POST',
    }),
    context(path),
  );
  expect(response.status).toBe(403);
  expect(fetcher).not.toHaveBeenCalled();
});
it('passes the scoped sign-out without changing its method or payload', async () => {
  const fetcher = vi.fn<
    (input: RequestInfo | URL, init?: RequestInit) => Promise<unknown>
  >(async () => Response.json({ success: true }));
  vi.stubGlobal('fetch', fetcher);
  const response = await POST(
    new NextRequest('http://localhost:3100/api/auth/vendor/sign-out', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        cookie: 'vt-vendor.session_token=fixture',
      },
      body: '{}',
    }),
    context(['auth', 'vendor', 'sign-out']),
  );
  expect(response.status).toBe(200);
  expect(String(fetcher.mock.calls[0]?.[0])).toBe(
    'http://localhost:4000/api/auth/vendor/sign-out',
  );
  expect(fetcher.mock.calls[0]?.[1]).toMatchObject({
    method: 'POST',
    redirect: 'manual',
  });
});
