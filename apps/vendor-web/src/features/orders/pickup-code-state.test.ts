import { expect, it } from 'vitest';
import {
  pickupDeadline,
  pickupReadinessSchema,
  issuedPickupSchema,
} from './pickup-code-state';
import {
  issuedPickupFixture,
  pickupReadinessFixture,
} from '@/test/pickup-fixtures';
const cargo = '550e8400-e29b-41d4-a716-446655440003';
it('anchors cooldown to server time despite an eight-hour browser clock difference', () => {
  const server = '2026-12-12T00:00:00.000Z',
    target = '2026-12-12T00:01:00.000Z',
    received = Date.parse(server) + 8 * 3600000;
  expect(pickupDeadline(target, server, received) - received).toBe(60000);
});
it('rejects incomplete timing, inconsistent permission and invented expiry while stripping unknown secrets from reads', () => {
  const valid = pickupReadinessFixture(cargo);
  expect(
    pickupReadinessSchema.safeParse({ ...valid, serverNow: undefined }).success,
  ).toBe(false);
  expect(
    pickupReadinessSchema.safeParse({ ...valid, assignmentReady: false })
      .success,
  ).toBe(false);
  expect(
    pickupReadinessSchema.parse({ ...valid, code: '654321' }),
  ).not.toHaveProperty('code');
  const issued = issuedPickupFixture();
  expect(
    issuedPickupSchema.safeParse({ ...issued, reissueAt: issued.expiresAt })
      .success,
  ).toBe(false);
});
