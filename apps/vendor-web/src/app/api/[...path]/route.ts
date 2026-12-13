import type { NextRequest } from 'next/server';
import { vendorServerEnv } from '@/env/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Context = { params: Promise<{ path: string[] }> };

async function proxy(
  request: NextRequest,
  context: Context,
): Promise<Response> {
  if (vendorServerEnv.VERCEL && !vendorServerEnv.VT_API_BASE_URL) {
    return Response.json(
      { error: { message: 'API proxy is unavailable in this preview' } },
      { status: 503 },
    );
  }
  const base = vendorServerEnv.VT_API_BASE_URL || 'http://localhost:4000';
  const upstream = new URL(base);
  if (vendorServerEnv.VERCEL && upstream.protocol !== 'https:') {
    return Response.json(
      { error: { message: 'Invalid API origin' } },
      { status: 503 },
    );
  }

  const { path } = await context.params;
  if (
    !path.length ||
    path.some(
      (segment) => segment === '.' || segment === '..' || segment.includes('/'),
    )
  ) {
    return Response.json(
      { error: { message: 'Invalid API path' } },
      { status: 400 },
    );
  }
  // This proxy is a Vendor trust boundary, not a general auth relay.
  if (path[0] === 'auth' && path[1] !== 'vendor') {
    return Response.json(
      { error: { message: 'Use Vendor sign-in.', code: 'WRONG_APP_SESSION' } },
      { status: 403 },
    );
  }
  const target = new URL(
    `/api/${path.map(encodeURIComponent).join('/')}${request.nextUrl.search}`,
    upstream,
  );
  const headers = new Headers();
  for (const name of [
    'accept',
    'content-type',
    'idempotency-key',
    'if-none-match',
    'origin',
    'x-request-id',
  ]) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }
  headers.set('X-VT-App', 'vendor');
  const authCookies = request.cookies
    .getAll()
    .filter(({ name }) =>
      /^(?:__Secure-)?vt-vendor\.(?:session_token|session_data|account_data)(?:\.\d+)?$/.test(
        name,
      ),
    )
    .map(({ name, value }) => `${name}=${value}`);
  if (authCookies.length) headers.set('cookie', authCookies.join('; '));
  const bypass = vendorServerEnv.VT_API_BYPASS_SECRET;
  if (bypass) headers.set('x-vercel-protection-bypass', bypass);

  try {
    const response = await fetch(target, {
      method: request.method,
      headers,
      body:
        request.method === 'GET' || request.method === 'HEAD'
          ? undefined
          : await request.arrayBuffer(),
      cache: 'no-store',
      redirect: 'manual',
      signal: AbortSignal.timeout(30_000),
    });
    const resultHeaders = new Headers();
    for (const name of [
      'cache-control',
      'content-type',
      'content-disposition',
      'location',
      'x-request-id',
    ]) {
      const value = response.headers.get(name);
      if (value) resultHeaders.set(name, value);
    }
    resultHeaders.set('cache-control', 'private, no-store');
    for (const cookie of response.headers.getSetCookie()) {
      if (
        /^(?:__Secure-)?vt-vendor\.(?:session_token|session_data|account_data)(?:\.\d+)?=/.test(
          cookie,
        )
      )
        resultHeaders.append('set-cookie', cookie);
    }
    return new Response(
      response.status === 204 || response.status === 304 ? null : response.body,
      {
        status: response.status,
        headers: resultHeaders,
      },
    );
  } catch {
    return Response.json(
      { error: { message: 'API temporarily unavailable' } },
      { status: 502 },
    );
  }
}

export const GET = proxy;
export const POST = proxy;
export const PUT = proxy;
export const PATCH = proxy;
export const DELETE = proxy;
export const HEAD = proxy;
