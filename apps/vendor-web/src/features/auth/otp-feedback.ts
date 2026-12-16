/** Honour both Better Auth and standard HTTP cooldown headers. */
export function otpRetrySeconds(headers: Headers): number | undefined {
  const raw = headers.get('Retry-After') ?? headers.get('X-Retry-After');
  if (!raw) return undefined;
  const seconds = /^\d+$/.test(raw.trim())
    ? Number(raw)
    : Math.ceil((Date.parse(raw) - Date.now()) / 1000);
  return Number.isFinite(seconds) && seconds > 0
    ? Math.ceil(seconds)
    : undefined;
}

export function otpFailure(reason: unknown) {
  const error = reason as {
    message?: string;
    status?: number;
    code?: string;
    retryAfterSeconds?: number;
  };
  const retryAfterSeconds = error?.retryAfterSeconds;
  const throttled =
    error?.status === 429 || /RATE_LIMIT|TOO_MANY/i.test(error?.code ?? '');
  return {
    message: throttled
      ? 'Too many attempts. Please wait before trying again.'
      : error?.message ||
        'Could not connect. Check your connection and try again.',
    retryAfterSeconds:
      retryAfterSeconds &&
      Number.isFinite(retryAfterSeconds) &&
      retryAfterSeconds > 0
        ? Math.ceil(retryAfterSeconds)
        : throttled
          ? 30
          : undefined,
  };
}
