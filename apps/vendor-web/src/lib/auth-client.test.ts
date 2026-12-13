import { afterEach, describe, expect, it, vi } from 'vitest';

afterEach(() => vi.unstubAllGlobals());

describe('vendor Better Auth HTTP client', () => {
  it('preserves session 429 retry timing without transport retries', async () => {
    const fetcher = vi.fn(async () =>
      Response.json(
        { message: 'Too many requests' },
        { status: 429, headers: { 'Retry-After': '15' } },
      ),
    );
    vi.stubGlobal('fetch', fetcher);
    vi.resetModules();
    const { authClient } = await import('./auth-client');
    await expect(authClient.getSession()).rejects.toMatchObject({
      status: 429,
      retryAfterSeconds: 15,
    });
    expect(fetcher).toHaveBeenCalledOnce();
  });
  it('calls the backend email OTP route with browser credentials', async () => {
    const fetchMock = vi.fn(
      async (_url: RequestInfo | URL, _options?: RequestInit) =>
        Response.json({ success: true }),
    );
    vi.stubGlobal('fetch', fetchMock);
    vi.resetModules();
    const { authClient } = await import('./auth-client');

    const result = await authClient.emailOtp.sendVerificationOtp({
      email: 'owner@example.com',
      type: 'sign-in',
    });

    expect(result.error).toBeNull();
    expect(result.data?.success).toBe(true);
    expect(fetchMock).toHaveBeenCalledOnce();
    const [url, options] = fetchMock.mock.calls[0];
    expect(String(url)).toBe(
      'http://localhost:4000/api/auth/vendor/email-otp/send-verification-otp',
    );
    expect(options?.credentials).toBe('include');
    expect(options?.cache).toBe('no-store');
    expect(new Headers(options?.headers).get('X-VT-App')).toBe('vendor');
    expect(JSON.parse(String(options?.body))).toEqual({
      email: 'owner@example.com',
      type: 'sign-in',
    });
  });

  it('uses the Better Auth session and sign-out endpoints', async () => {
    const fetchMock = vi.fn(
      async (url: RequestInfo | URL, _options?: RequestInit) => {
        const path = String(url);
        if (path.endsWith('/get-session')) {
          return Response.json({
            session: { id: 'session-1' },
            user: { id: 'user-1' },
          });
        }
        if (path.endsWith('/sign-out')) return Response.json({ success: true });
        return Response.json({ user: { id: 'user-1' }, token: 'test-token' });
      },
    );
    vi.stubGlobal('fetch', fetchMock);
    vi.resetModules();
    const { authClient } = await import('./auth-client');

    const signIn = await authClient.signIn.emailOtp({
      email: 'owner@example.com',
      otp: '123456',
    });
    expect(signIn.error).toBeNull();
    expect(signIn.data?.user.id).toBe('user-1');
    const session = await authClient.getSession();
    expect(session.data?.user.id).toBe('user-1');
    const signOut = await authClient.signOut();
    expect(signOut.error).toBeNull();

    const calls = fetchMock.mock.calls.map(([url]) => String(url));
    expect(calls).toContain(
      'http://localhost:4000/api/auth/vendor/sign-in/email-otp',
    );
    expect(calls).toContain(
      'http://localhost:4000/api/auth/vendor/get-session',
    );
    expect(calls).toContain('http://localhost:4000/api/auth/vendor/sign-out');
  });
});
