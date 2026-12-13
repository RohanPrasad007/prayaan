import {
  reviewAttempt,
  isDefinitiveReviewError,
  hasPendingReview,
} from './document-reviews';
import { platformFetch } from './platform';
async function identityHash(value: string) {
  const bytes = await crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(value),
  );
  return Array.from(new Uint8Array(bytes), (x) =>
    x.toString(16).padStart(2, '0'),
  ).join('');
}
export async function safePlatformWrite(
  actor: string,
  path: string,
  input: object,
  method = 'POST',
) {
  const slot = `vt:admin:write-version:${await identityHash(JSON.stringify([actor, path]))}`;
  const pending = await hasPendingReview(actor, path, 'operation');
  const supplied = (input as { expectedVersion?: number }).expectedVersion;
  let version = supplied;
  if (pending) {
    const raw = sessionStorage.getItem(slot);
    if (raw !== null) {
      const saved = Number(raw);
      if (!Number.isSafeInteger(saved) || saved < 1)
        throw new Error(
          'Invalid original operation version; resolve the earlier write before changing it.',
        );
      version = saved;
    }
  }
  const body =
    version === undefined ? input : { ...input, expectedVersion: version };
  if (version !== undefined) sessionStorage.setItem(slot, String(version));
  const attempt = await reviewAttempt(actor, path, 'operation', body);
  try {
    const result = await platformFetch(path, {
      method,
      headers: { 'idempotency-key': attempt.key },
      body: JSON.stringify(body),
    });
    attempt.clear();
    sessionStorage.removeItem(slot);
    return result;
  } catch (error) {
    if (isDefinitiveReviewError(error)) {
      attempt.clear();
      sessionStorage.removeItem(slot);
    }
    throw error;
  }
}
