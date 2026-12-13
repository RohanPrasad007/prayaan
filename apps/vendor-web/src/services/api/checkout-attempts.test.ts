import { afterEach, expect, it, vi } from 'vitest';
import { setAuthUser } from '@/lib/api-client';
import {
  checkoutAttemptKey,
  finishCheckoutRequest,
  rememberCheckoutOrder,
  finishConfirmedCheckoutOrder,
} from './checkout-attempts';
afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});
it('persists only a digest for private receivers and recovers the same attempt after reload', async () => {
  setAuthUser({ userId: 'private-account-a' });
  const request = {
    buyerBusinessId: 'private-business',
    deliveryContact: {
      contactName: 'Private Receiver Sentinel',
      contactPhone: '+919876543210',
    },
  };
  const original = await checkoutAttemptKey(request);
  await rememberCheckoutOrder(request, 'private-order');
  const stored = Array.from({ length: localStorage.length }, (_, i) => {
    const key = localStorage.key(i)!;
    return `${key}:${localStorage.getItem(key)}`;
  }).join('\n');
  expect(stored).not.toContain('Private Receiver Sentinel');
  expect(stored).not.toContain('+919876543210');
  expect(stored).not.toContain('private-business');
  expect(stored).toContain('vt_checkout_attempt:private-v2:');
  vi.resetModules();
  const reloaded = await import('./checkout-attempts');
  expect(await reloaded.checkoutAttemptKey(request)).toBe(original);
  expect(
    await reloaded.checkoutAttemptKey({
      ...request,
      deliveryContact: {
        ...request.deliveryContact,
        contactName: 'Another Receiver',
      },
    }),
  ).not.toBe(original);
  setAuthUser({ userId: 'private-account-b' });
  expect(await reloaded.checkoutAttemptKey(request)).not.toBe(original);
  setAuthUser({ userId: 'private-account-a' });
  reloaded.finishConfirmedCheckoutOrder('private-order');
  expect(await reloaded.checkoutAttemptKey(request)).not.toBe(original);
});
it('fails closed if secure hashing is unavailable and does not persist a receiver', async () => {
  const original = globalThis.crypto;
  vi.stubGlobal('crypto', {});
  try {
    await expect(
      checkoutAttemptKey({
        deliveryContact: {
          contactName: 'Never Store',
          contactPhone: '+919876543210',
        },
      }),
    ).rejects.toThrow('Secure browser');
    expect(localStorage.length).toBe(0);
  } finally {
    vi.stubGlobal('crypto', original);
  }
});
it('rejects an account switch while the private scope digest is pending', async () => {
  setAuthUser({ userId: 'digest-before' });
  vi.spyOn(crypto.subtle, 'digest').mockImplementation(async () => {
    setAuthUser({ userId: 'digest-after' });
    return new ArrayBuffer(32);
  });
  await expect(
    checkoutAttemptKey({
      deliveryContact: { contactName: 'Changing Account', contactPhone: null },
    }),
  ).rejects.toThrow('account changed');
  expect(
    Array.from({ length: localStorage.length }, (_, i) =>
      localStorage.key(i),
    ).some((key) => key?.startsWith('vt_checkout_attempt:')),
  ).toBe(false);
});
it('does not index an old account response against the current account attempt', async () => {
  const request = {
    deliveryContact: { contactName: 'Receiver', contactPhone: null },
  };
  setAuthUser({ userId: 'submitted-account' });
  const submitted = await checkoutAttemptKey(request);
  setAuthUser({ userId: 'replacement-account' });
  const replacement = await checkoutAttemptKey(request);
  await rememberCheckoutOrder(request, 'late-other-account-order', submitted);
  finishConfirmedCheckoutOrder('late-other-account-order');
  expect(await checkoutAttemptKey(request)).toBe(replacement);
});
it('releases the original booking attempt when payment completes from the order page, allowing an intentional identical reorder', async () => {
  const request = {
    buyerBusinessId: 'controlled-buyer-a',
    items: [{ lotId: 'lot-a', quantity: 1 }],
    destination: { locationId: 'gate-a', version: 2 },
  };
  const original = await checkoutAttemptKey(request);
  await rememberCheckoutOrder(request, 'order-a');
  expect(await checkoutAttemptKey(request)).toBe(original);
  finishConfirmedCheckoutOrder('order-a');
  expect(await checkoutAttemptKey(request)).not.toBe(original);
});
it('does not erase a newer booking generation when a delayed old receipt is read back', async () => {
  const request = {
    buyerBusinessId: 'controlled-buyer-b',
    items: [{ lotId: 'lot-b', quantity: 1 }],
  };
  await rememberCheckoutOrder(request, 'old-order');
  await finishCheckoutRequest(request);
  const current = await checkoutAttemptKey(request);
  await rememberCheckoutOrder(request, 'new-order');
  finishConfirmedCheckoutOrder('old-order');
  expect(await checkoutAttemptKey(request)).toBe(current);
  finishConfirmedCheckoutOrder('new-order');
  expect(await checkoutAttemptKey(request)).not.toBe(current);
});
it('retains unknown-outcome keys and order completion behavior when browser storage is unavailable', async () => {
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
    throw Error('Unavailable');
  });
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
    throw Error('Unavailable');
  });
  vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
    throw Error('Unavailable');
  });
  const request = {
    buyerBusinessId: 'controlled-buyer-c',
    items: [{ lotId: 'lot-c', quantity: 2 }],
  };
  const first = await checkoutAttemptKey(request);
  await rememberCheckoutOrder(request, 'storage-off-order');
  expect(await checkoutAttemptKey(request)).toBe(first);
  finishConfirmedCheckoutOrder('storage-off-order');
  expect(await checkoutAttemptKey(request)).not.toBe(first);
});
