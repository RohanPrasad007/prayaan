import { afterEach, expect, it, vi } from 'vitest';
import {
  isJudgeDemoEmail,
  signInJudgeEmail,
} from '@vt/ui/lib/judge-email-sign-in';
afterEach(() => vi.unstubAllGlobals());
it.each([
  'buyer-a',
  'buyer-b',
  'seller-a',
  'seller-b',
  'fleet',
  'driver',
  'admin',
])(
  'accepts only the exact %s demo email and posts it without an OTP',
  async (key) => {
    const email = `${key}@judge.prayaan.invalid`;
    const fetcher = vi
      .fn()
      .mockResolvedValue(
        new Response(
          JSON.stringify({ user: { id: 'judge-demo:owned' }, synthetic: true }),
        ),
      );
    vi.stubGlobal('fetch', fetcher);
    expect(isJudgeDemoEmail(` ${email.toUpperCase()} `)).toBe(true);
    await expect(
      signInJudgeEmail('/api/auth/vendor', ` ${email.toUpperCase()} `),
    ).resolves.toBe(true);
    expect(fetcher).toHaveBeenCalledWith(
      '/api/auth/vendor/judge-sign-in',
      expect.objectContaining({
        credentials: 'include',
        method: 'POST',
        body: JSON.stringify({ email }),
      }),
    );
  },
);
it.each([
  'ordinary@example.com',
  'fake@judge.prayaan.invalid',
  'buyer-a@judge.prayaan.invalid.evil.com',
])('leaves %s on ordinary login', async (email) => {
  const fetcher = vi.fn();
  vi.stubGlobal('fetch', fetcher);
  await expect(signInJudgeEmail('/api/auth/vendor', email)).resolves.toBe(
    false,
  );
  expect(fetcher).not.toHaveBeenCalled();
});
it.each([
  new Response('{}', { status: 503 }),
  new Response('{}', { status: 200 }),
])(
  'rejects failure or an unconfirmed session instead of continuing',
  async (response) => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response));
    await expect(
      signInJudgeEmail('/api/auth/vendor', 'buyer-a@judge.prayaan.invalid'),
    ).rejects.toThrow();
  },
);
