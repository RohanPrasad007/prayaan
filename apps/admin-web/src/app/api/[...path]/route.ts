import { BRAND_NAME } from '@/config/brand';
import { resolveLanguage } from '@vt/i18n';
import type { NextRequest } from 'next/server';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
type Context = { params: Promise<{ path: string[] }> };
const staffEmails = new Set([
  'lakshaygoyal5280@gmail.com',
  '007rohanprasad@gmail.com',
  'niyazumra3@gmail.com',
  'shivendrasinghkushwah00n@gmail.com',
]);
async function proxy(
  request: NextRequest,
  context: Context,
): Promise<Response> {
  const { path } = await context.params;
  const authPath = path.join('/');
  const allowed =
    (authPath === 'auth/judge-sign-in' && request.method === 'POST') ||
    (authPath === 'auth/get-session' && request.method === 'GET') ||
    [
      'auth/email-otp/send-verification-otp',
      'auth/sign-in/email-otp',
      'auth/sign-out',
    ].includes(authPath) ||
    (path[0] === 'v1' && path[1] === 'platform');
  if (
    !allowed ||
    path.some(
      (part) => !part || part === '.' || part === '..' || part.includes('/'),
    )
  )
    return Response.json(
      { error: { message: 'Invalid API path' } },
      { status: 400 },
    );
  if (
    authPath === 'auth/email-otp/send-verification-otp' ||
    authPath === 'auth/sign-in/email-otp'
  ) {
    const payload = await request
      .clone()
      .json()
      .catch(() => null);
    if (
      !payload ||
      typeof payload.email !== 'string' ||
      !staffEmails.has(payload.email.trim().toLowerCase())
    )
      return Response.json(
        {
          error: {
            code: 'ADMIN_EMAIL_NOT_APPROVED',
            message: `This email is not approved for ${BRAND_NAME} Operations`,
          },
        },
        { status: 403 },
      );
  }
  const base =
    process.env.VT_API_BASE_URL ||
    (process.env.VERCEL ? '' : 'http://localhost:4000');
  if (!base)
    return Response.json(
      { error: { message: 'API origin is not configured' } },
      { status: 503 },
    );
  const upstream = new URL(base);
  if (process.env.VERCEL && upstream.protocol !== 'https:')
    return Response.json(
      { error: { message: 'Invalid API origin' } },
      { status: 503 },
    );
  const target = new URL(
    `/api/${path.map(encodeURIComponent).join('/')}${request.nextUrl.search}`,
    upstream,
  );
  const headers = new Headers();
  headers.set(
    'X-VT-Language',
    resolveLanguage(request.headers.get('X-VT-Language')),
  );
  for (const name of [
    'accept',
    'content-type',
    'origin',
    'idempotency-key',
    'x-request-id',
  ]) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }
  const cookies = request.cookies
    .getAll()
    .filter(
      ({ name }) =>
        name.startsWith('better-auth.') ||
        name.startsWith('__Secure-better-auth.'),
    )
    .map(({ name, value }) => `${name}=${value}`);
  if (cookies.length) headers.set('cookie', cookies.join('; '));
  if (process.env.VT_API_BYPASS_SECRET)
    headers.set('x-vercel-protection-bypass', process.env.VT_API_BYPASS_SECRET);
  try {
    const response = await fetch(target, {
      method: request.method,
      headers,
      body: ['GET', 'HEAD'].includes(request.method)
        ? undefined
        : await request.arrayBuffer(),
      cache: 'no-store',
      redirect: 'manual',
      signal: AbortSignal.timeout(30000),
    });
    const resultHeaders = new Headers();
    for (const name of ['content-type', 'location', 'x-request-id']) {
      const value = response.headers.get(name);
      if (value) resultHeaders.set(name, value);
    }
    resultHeaders.set('cache-control', 'no-store');
    for (const cookie of response.headers.getSetCookie())
      resultHeaders.append('set-cookie', cookie);
    return new Response(
      [204, 304].includes(response.status) ? null : response.body,
      { status: response.status, headers: resultHeaders },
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
export const PATCH = proxy;
export const PUT = proxy;
export const DELETE = proxy;
