import { generateIdempotencyKey, getAuthUser } from '@/lib/api-client';
const attempts = new Map<string, string>();
type IndexedAttempt = { scope: string; key: string };
const orders = new Map<string, IndexedAttempt[]>();
async function scopeFor(request: unknown): Promise<string> {
  const serialized = JSON.stringify(request);
  // Preserve old no-contact attempt keys so an unknown legacy booking is never duplicated.
  if (
    !request ||
    typeof request !== 'object' ||
    !('deliveryContact' in request) ||
    !request.deliveryContact
  )
    return `vt_checkout_attempt:${serialized}`;
  const actor = () => {
    const user = getAuthUser<{
      userId?: string;
      id?: string;
      email?: string;
    }>();
    return user?.userId ?? user?.id ?? user?.email ?? 'unavailable-account';
  };
  const before = actor();
  if (!globalThis.crypto?.subtle)
    throw Error(
      'Secure browser storage hashing is unavailable. Use HTTPS or localhost before confirming this receiver.',
    );
  const digest = await globalThis.crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(JSON.stringify([before, serialized])),
  );
  if (actor() !== before)
    throw Error(
      'The signed-in account changed before checkout. Review the selected receiver again.',
    );
  return `vt_checkout_attempt:private-v2:${Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, '0')).join('')}`;
}
export async function checkoutAttemptKey(request: unknown): Promise<string> {
  const scope = await scopeFor(request);
  let key = attempts.get(scope);
  try {
    key = localStorage.getItem(scope) ?? key;
  } catch {
    /* Keep unknown outcomes in memory if browser storage is unavailable. */
  }
  key ??= generateIdempotencyKey('ord');
  attempts.set(scope, key);
  try {
    localStorage.setItem(scope, key);
  } catch {
    /* Memory fallback above remains valid. */
  }
  return key;
}
function indexed(orderId: string): IndexedAttempt[] {
  let records = orders.get(orderId) ?? [];
  try {
    const raw: unknown = JSON.parse(
      localStorage.getItem(`vt_checkout_order_attempts:${orderId}`) ?? '[]',
    );
    if (Array.isArray(raw))
      records = [
        ...records,
        ...raw.filter(
          (v): v is IndexedAttempt =>
            typeof v?.scope === 'string' &&
            v.scope.startsWith('vt_checkout_attempt:') &&
            typeof v.key === 'string',
        ),
      ];
  } catch {
    /* Preserve memory records on unavailable/corrupt storage. */
  }
  return records;
}
export async function rememberCheckoutOrder(
  request: unknown,
  orderId: string,
  submittedKey?: string,
) {
  const scope = await scopeFor(request);
  let key = attempts.get(scope);
  try {
    key = localStorage.getItem(scope) ?? key;
  } catch {
    /* Memory scope remains available. */
  }
  // A late response from another account must not create or index its replacement attempt.
  if (submittedKey && key !== submittedKey) return;
  key ??= await checkoutAttemptKey(request);
  const entry = { scope, key };
  const records = [
    ...indexed(orderId).filter(
      (v) => v.scope !== entry.scope || v.key !== entry.key,
    ),
    entry,
  ];
  orders.set(orderId, records);
  try {
    localStorage.setItem(
      `vt_checkout_order_attempts:${orderId}`,
      JSON.stringify(records),
    );
  } catch {
    /* Memory fallback retained. */
  }
}
export async function finishCheckoutRequest(request: unknown) {
  const scope = await scopeFor(request);
  attempts.delete(scope);
  try {
    localStorage.removeItem(scope);
  } catch {
    /* Nothing else to clear. */
  }
}
/** A payment completed on the order page also releases its original booking key. */
export function finishConfirmedCheckoutOrder(orderId: string) {
  for (const record of indexed(orderId)) {
    if (attempts.get(record.scope) === record.key)
      attempts.delete(record.scope);
    try {
      if (localStorage.getItem(record.scope) === record.key)
        localStorage.removeItem(record.scope);
    } catch {
      /* Never clear a newer generation through an old receipt. */
    }
  }
  orders.delete(orderId);
  try {
    localStorage.removeItem(`vt_checkout_order_attempts:${orderId}`);
  } catch {
    /* Memory index already cleared. */
  }
}
