import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  sendVerificationOtp: vi.fn(),
  signInEmailOtp: vi.fn(),
  getSession: vi.fn(),
  signOut: vi.fn(),
  vtFetch: vi.fn(),
  clearAuthToken: vi.fn(),
  setAuthUser: vi.fn(),
  loadContext: vi.fn(),
}));

vi.mock('@/features/auth/vendor-context', () => ({
  loadVendorContext: mocks.loadContext,
}));

vi.mock('@/lib/auth-client', () => ({
  authClient: {
    emailOtp: { sendVerificationOtp: mocks.sendVerificationOtp },
    signIn: { emailOtp: mocks.signInEmailOtp },
    getSession: mocks.getSession,
    signOut: mocks.signOut,
  },
}));

vi.mock('@/lib/api-client', () => ({
  vtFetch: mocks.vtFetch,
  clearAuthToken: mocks.clearAuthToken,
  setAuthUser: mocks.setAuthUser,
}));

import { authApiService } from './auth-api.service';

const me = {
  userId: 'user-1',
  email: 'owner@example.com',
  phoneNumber: null,
  profile: null,
  businesses: [{ id: 'business-1', capabilities: ['BUYER'] }],
};

describe('vendor Better Auth client boundary', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    mocks.loadContext.mockResolvedValue({
      app: 'vendor',
      userId: 'user-1',
      state: 'ONBOARDING_REQUIRED',
      context: null,
      choices: [],
      displayName: null,
    });
  });

  it('sends sign-in OTP through the Better Auth plugin', async () => {
    mocks.sendVerificationOtp.mockResolvedValue({
      data: { success: true },
      error: null,
    });
    await expect(
      authApiService.sendOtp(' Owner@Example.com '),
    ).resolves.toEqual({
      success: true,
      maskedContact: 'ow•••••@example.com',
    });
    expect(mocks.sendVerificationOtp).toHaveBeenCalledWith(
      {
        email: 'owner@example.com',
        type: 'sign-in',
      },
      expect.objectContaining({ onResponse: expect.any(Function) }),
    );
  });

  it('passes retry metadata from the SDK response to the form', async () => {
    mocks.sendVerificationOtp.mockImplementationOnce(async (_body, options) => {
      options.onResponse({
        response: new Response(null, {
          status: 429,
          headers: { 'X-Retry-After': '85' },
        }),
      });
      return {
        data: null,
        error: { status: 429, code: 'TOO_MANY_REQUESTS', message: 'Wait' },
      };
    });
    await expect(
      authApiService.sendOtp('owner@example.com'),
    ).rejects.toMatchObject({ status: 429, retryAfterSeconds: 85 });
  });

  it('requires the server actor before saving a signed-in user', async () => {
    mocks.signInEmailOtp.mockResolvedValue({
      data: {
        user: { id: 'user-1' },
        session: {
          id: 'session-1',
          userId: 'user-1',
          createdAt: new Date('2026-01-01'),
          expiresAt: new Date('2030-01-01'),
        },
      },
      error: null,
    });
    mocks.vtFetch.mockResolvedValue({ data: me });
    await expect(
      authApiService.verifyOtp('Owner@Example.com', '123456'),
    ).resolves.toMatchObject({ me });
    expect(mocks.signInEmailOtp).toHaveBeenCalledWith(
      {
        email: 'owner@example.com',
        otp: '123456',
      },
      expect.objectContaining({ onResponse: expect.any(Function) }),
    );
    expect(mocks.vtFetch).toHaveBeenCalledWith('/api/v1/me', {
      cache: 'no-store',
    });
    expect(mocks.setAuthUser).toHaveBeenCalledWith(me);

    mocks.vtFetch.mockResolvedValueOnce({
      data: { ...me, email: 'another@example.com' },
    });
    await expect(
      authApiService.verifyOtp('owner@example.com', '123456'),
    ).rejects.toThrow(
      'Sign-in completed without an authenticated user profile.',
    );
    expect(mocks.setAuthUser).toHaveBeenCalledTimes(1);
  });

  it('refreshes only while a Better Auth session is present', async () => {
    mocks.getSession.mockResolvedValueOnce({ data: null, error: null });
    await expect(authApiService.getMe()).resolves.toBeNull();
    expect(mocks.vtFetch).not.toHaveBeenCalled();

    mocks.getSession.mockResolvedValueOnce({
      data: {
        user: { id: 'user-1' },
        session: {
          id: 'session-1',
          userId: 'user-1',
          createdAt: new Date('2026-01-01'),
          expiresAt: new Date('2030-01-01'),
        },
      },
      error: null,
    });
    mocks.vtFetch.mockResolvedValueOnce({ data: me });
    await expect(authApiService.getMe()).resolves.toEqual(me);
    expect(mocks.setAuthUser).toHaveBeenCalledWith(me);

    mocks.getSession.mockResolvedValueOnce({
      data: {
        user: { id: 'other-user' },
        session: {
          id: 'session-1',
          userId: 'other-user',
          createdAt: new Date('2026-01-01'),
          expiresAt: new Date('2030-01-01'),
        },
      },
      error: null,
    });
    mocks.vtFetch.mockResolvedValueOnce({ data: me });
    await expect(authApiService.getMe()).rejects.toThrow(
      'Session actor did not match the business profile.',
    );
    expect(mocks.setAuthUser).toHaveBeenCalledOnce();
  });

  it('clears local state on failed sign-out and requires a revoke retry', async () => {
    mocks.signOut.mockResolvedValueOnce({
      error: { message: 'Network unavailable' },
    });
    await expect(authApiService.signOut()).rejects.toThrow(
      'Network unavailable',
    );
    expect(mocks.clearAuthToken).toHaveBeenCalledOnce();
    await expect(authApiService.getMe()).rejects.toThrow(
      /sign-out is not confirmed/,
    );

    mocks.signOut.mockResolvedValueOnce({ error: null });
    await expect(authApiService.signOut()).resolves.toBeUndefined();
    expect(mocks.clearAuthToken).toHaveBeenCalledTimes(2);
  });

  it('deduplicates concurrent getMe calls and preserves 429 status on rate limit', async () => {
    mocks.getSession.mockResolvedValueOnce({
      data: {
        user: { id: 'user-1' },
        session: {
          id: 'session-1',
          userId: 'user-1',
          createdAt: new Date('2026-01-01'),
          expiresAt: new Date('2030-01-01'),
        },
      },
      error: null,
    });
    mocks.vtFetch.mockResolvedValueOnce({ data: me });

    const [firstRes, secondRes] = await Promise.all([
      authApiService.getMe(),
      authApiService.getMe(),
    ]);
    expect(firstRes).toEqual(me);
    expect(secondRes).toEqual(me);
    expect(mocks.getSession).toHaveBeenCalledTimes(1);

    mocks.getSession.mockResolvedValueOnce({
      data: null,
      error: { status: 429, message: 'Too many requests' },
    });
    await expect(authApiService.getMe()).rejects.toMatchObject({
      status: 429,
      message: 'Too many requests',
    });
  });
});

it('does not persist an old session result after scoped sign-out', async () => {
  vi.resetAllMocks();
  let resolve!: (value: unknown) => void;
  mocks.getSession.mockImplementationOnce(
    () =>
      new Promise((done) => {
        resolve = done;
      }),
  );
  mocks.signOut.mockResolvedValue({ error: null });
  const pending = authApiService.getMe();
  await authApiService.signOut();
  resolve({
    data: {
      user: { id: 'user-1' },
      session: {
        id: 'old-session',
        userId: 'user-1',
        createdAt: new Date('2026-01-01'),
        expiresAt: new Date('2030-01-01'),
      },
    },
    error: null,
  });
  await expect(pending).rejects.toMatchObject({
    code: 'VENDOR_SESSION_CHANGED',
  });
  expect(mocks.setAuthUser).not.toHaveBeenCalled();
  expect(mocks.vtFetch).not.toHaveBeenCalled();
});

it('times out a stuck identity check, ignores its late reply and permits a fresh retry', async () => {
  vi.resetAllMocks();
  vi.useFakeTimers();
  try {
    let finish!: (value: unknown) => void;
    mocks.getSession.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
    const pending = authApiService.getMe();
    const rejected = expect(pending).rejects.toThrow(
      'Vendor identity check timed out',
    );
    await vi.advanceTimersByTimeAsync(30_000);
    await rejected;
    finish({
      data: {
        user: { id: 'late-user' },
        session: {
          id: 'late-session',
          userId: 'late-user',
          createdAt: '2026-01-01',
          expiresAt: '2030-01-01',
        },
      },
      error: null,
    });
    await Promise.resolve();
    await Promise.resolve();
    expect(mocks.vtFetch).not.toHaveBeenCalled();
    expect(mocks.setAuthUser).not.toHaveBeenCalled();
    mocks.getSession.mockResolvedValueOnce({ data: null, error: null });
    await expect(authApiService.getMe()).resolves.toBeNull();
  } finally {
    vi.useRealTimers();
  }
});
