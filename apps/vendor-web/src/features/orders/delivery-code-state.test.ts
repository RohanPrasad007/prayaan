import { afterEach, expect, it, vi } from 'vitest';
import {
  normalizeDeliveryCodeState,
  deliveryCodeDeadline,
} from './delivery-code-state';
const cid = '550e8400-e29b-41d4-a716-446655440003';
const raw = {
  consignmentId: cid,
  challengeId: '550e8400-e29b-41d4-a716-446655440005',
  tripId: '550e8400-e29b-41d4-a716-446655440004',
  issuedAt: '2026-12-14T00:00:00+00:00',
  expiresAt: '2026-12-14T00:05:00+00:00',
  reissueAt: '2026-12-14T00:01:00+00:00',
  serverNow: '2026-12-14T00:00:10+00:00',
  codeState: 'ACTIVE',
};
afterEach(() => vi.useRealTimers());
it('anchors server deadlines to readback time and strips secret-shaped extras', () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date('2030-01-01T00:00:00Z'));
  const state = normalizeDeliveryCodeState(
    { ...raw, code: '123456', code_hash: 'not-public' },
    cid,
  )!;
  expect(state).not.toHaveProperty('code');
  expect(state).not.toHaveProperty('code_hash');
  expect(deliveryCodeDeadline(state, 'reissueAt') - Date.now()).toBe(50000);
  expect(deliveryCodeDeadline(state, 'expiresAt') - Date.now()).toBe(290000);
});
it('keeps absent, malformed and cross-delivery timing unknown, distinct from no code record', () => {
  expect(normalizeDeliveryCodeState(undefined, cid)).toBeUndefined();
  expect(normalizeDeliveryCodeState(null, cid)).toBeNull();
  expect(
    normalizeDeliveryCodeState(
      { ...raw, consignmentId: '550e8400-e29b-41d4-a716-446655440009' },
      cid,
    ),
  ).toBeUndefined();
  expect(
    normalizeDeliveryCodeState(
      { ...raw, reissueAt: '2026-12-14T01:00:00Z' },
      cid,
    ),
  ).toBeUndefined();
});
it.each(['EXPIRED', 'REVOKED', 'VERIFIED', 'EXHAUSTED'])(
  'retains server code state %s without treating it as a usable PIN',
  (codeState) => {
    expect(
      normalizeDeliveryCodeState({ ...raw, codeState }, cid)?.codeState,
    ).toBe(codeState);
  },
);
