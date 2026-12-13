/** Shared presentation scheduling only. Never a cached authorization decision. */
export function sessionRetrySeconds(
  headers: Headers,
  now = Date.now(),
): number {
  const raw = headers.get('Retry-After') ?? headers.get('X-Retry-After');
  const seconds =
    raw && /^\d+(?:\.\d+)?$/.test(raw.trim())
      ? Number(raw)
      : raw
        ? (Date.parse(raw) - now) / 1000
        : NaN;
  return Number.isFinite(seconds) && seconds > 0
    ? Math.min(300, Math.max(1, Math.ceil(seconds)))
    : 30;
}
export class SessionThrottleError extends Error {
  readonly status = 429;
  readonly code = 'SESSION_THROTTLED';
  readonly retryAfterSeconds: number;
  constructor(retryAfterSeconds: number) {
    super(
      `Session verification is temporarily rate limited. Retry in ${retryAfterSeconds} seconds. Your session has not been declared expired.`,
    );
    this.retryAfterSeconds = retryAfterSeconds;
  }
}
export function throttleSeconds(error: unknown): number | null {
  const value = error as { status?: number; retryAfterSeconds?: number } | null;
  if (value?.status !== 429) return null;
  const seconds = value.retryAfterSeconds;
  return typeof seconds === 'number' && Number.isFinite(seconds) && seconds > 0
    ? Math.min(300, Math.ceil(seconds))
    : 30;
}
export function createSessionRefreshGate(clock = () => Date.now()) {
  let lastBackground = -Infinity,
    blockedUntil = 0;
  return {
    begin(background: boolean) {
      const now = clock();
      if (now < blockedUntil || (background && now - lastBackground < 5000))
        return false;
      if (background) lastBackground = now;
      return true;
    },
    throttle(error: unknown) {
      const seconds = throttleSeconds(error);
      if (seconds !== null)
        blockedUntil = Math.max(blockedUntil, clock() + seconds * 1000);
      return blockedUntil;
    },
    reset() {
      lastBackground = -Infinity;
      blockedUntil = 0;
    },
  };
}
