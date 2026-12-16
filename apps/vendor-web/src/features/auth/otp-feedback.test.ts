import { afterEach, expect, it, vi } from 'vitest';
import { otpFailure, otpRetrySeconds } from './otp-feedback';
afterEach(() => vi.useRealTimers());
it('honours standard, Better Auth and dated cooldowns without accepting invalid values', () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2026-12-14T00:00:00Z'));
  expect(otpRetrySeconds(new Headers({ 'Retry-After': '90' }))).toBe(90);
  expect(otpRetrySeconds(new Headers({ 'X-Retry-After': '45' }))).toBe(45);
  expect(
    otpRetrySeconds(
      new Headers({ 'Retry-After': 'Mon, 14 Dec 2026 00:01:00 GMT' }),
    ),
  ).toBe(60);
  for (const value of ['garbage', '0', '-1'])
    expect(
      otpRetrySeconds(new Headers({ 'Retry-After': value })),
    ).toBeUndefined();
});
it('retains actionable server errors and supplies a bounded fallback for rate limits', () => {
  expect(otpFailure({ status: 429, retryAfterSeconds: 120 })).toMatchObject({
    retryAfterSeconds: 120,
  });
  expect(otpFailure({ status: 429 })).toMatchObject({ retryAfterSeconds: 30 });
  expect(otpFailure(Error('Code expired. Request a new code.')).message).toBe(
    'Code expired. Request a new code.',
  );
});
