import { afterEach, expect, it, vi } from 'vitest';
import { getFleetAuthClient } from './authClient';
import { apiConfig } from './apiConfig';
afterEach(() => vi.unstubAllGlobals());
it('preserves the session throttle deadline with no automatic retry', async () => {
  const fetcher = vi.fn(async () =>
    Response.json(
      { message: 'limited' },
      { status: 429, headers: { 'X-Retry-After': '11' } },
    ),
  );
  vi.stubGlobal('fetch', fetcher);
  await expect(getFleetAuthClient().getSession()).rejects.toMatchObject({
    status: 429,
    retryAfterSeconds: 11,
  });
  expect(fetcher).toHaveBeenCalledOnce();
});
it('uses the scoped path/header for OTP, sign-in, restore and ordinary logout', async () => {
  const fetcher = vi.fn<
    (input: RequestInfo | URL, init?: RequestInit) => Promise<unknown>
  >(async () => Response.json({ success: true }));
  vi.stubGlobal('fetch', fetcher);
  apiConfig.setApiBaseUrl('http://localhost:4000');
  const client = getFleetAuthClient();
  await client.emailOtp.sendVerificationOtp({
    email: 'fleet@example.test',
    type: 'sign-in',
  });
  await client.signIn.emailOtp({ email: 'fleet@example.test', otp: '654321' });
  await client.getSession();
  await client.signOut();
  expect(fetcher.mock.calls.map((call) => String(call[0]))).toEqual([
    'http://localhost:4000/api/auth/fleet/email-otp/send-verification-otp',
    'http://localhost:4000/api/auth/fleet/sign-in/email-otp',
    'http://localhost:4000/api/auth/fleet/get-session',
    'http://localhost:4000/api/auth/fleet/sign-out',
  ]);
  for (const call of fetcher.mock.calls) {
    const options = call[1] as RequestInit;
    expect(options.credentials).toBe('include');
    expect(new Headers(options.headers).get('x-vt-app')).toBe('fleet');
  }
});

it('bounds slow session checks with the configured timeout', async () => {
  const timeout = vi.spyOn(apiConfig, 'getTimeoutMs').mockReturnValue(5);
  let signal: AbortSignal | null | undefined;
  vi.stubGlobal(
    'fetch',
    vi.fn(async (_input, init?: RequestInit) => {
      signal = init?.signal;
      return new Promise<Response>((_resolve, reject) => {
        signal?.addEventListener('abort', () => reject(signal?.reason), {
          once: true,
        });
      });
    }),
  );
  try {
    await getFleetAuthClient()
      .getSession()
      .catch(() => undefined);
    expect(signal?.aborted).toBe(true);
  } finally {
    timeout.mockRestore();
  }
});
