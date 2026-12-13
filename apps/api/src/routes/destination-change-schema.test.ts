import type { PoolClient } from 'pg';
import { expect, it, vi } from 'vitest';
import { bookingLocationSnapshot } from '../operational-location-snapshot.js';
import {
  decideDestinationChangeSchema,
  proposeDestinationChangeSchema,
  proposeOriginChangeSchema,
  remediateRouteSchema,
} from './destination-change-schema.js';

const gate = { locationId: '550e8400-e29b-41d4-a716-446655440000', version: 2 };
it('requires a selected gate version, never a client-certified raw address for a booked correction', () => {
  const base = {
    expectedConsignmentVersion: 3,
    destination: gate,
    reason: 'The warehouse entrance has changed.',
  };
  expect(proposeDestinationChangeSchema.safeParse(base).success).toBe(true);
  expect(
    proposeDestinationChangeSchema.safeParse({
      ...base,
      destination: { city: 'Pune', latitude: 18.5, longitude: 73.8 },
    }).success,
  ).toBe(false);
  expect(
    proposeDestinationChangeSchema.safeParse({
      ...base,
      destination: { ...gate, confirmationStatus: 'USER_CONFIRMED' },
    }).success,
  ).toBe(false);
  expect(
    proposeDestinationChangeSchema.safeParse({
      ...base,
      expectedConsignmentVersion: 0,
    }).success,
  ).toBe(false);
  expect(
    proposeOriginChangeSchema.safeParse({
      expectedConsignmentVersion: 3,
      origin: gate,
      reason: base.reason,
    }).success,
  ).toBe(true);
});
it('requires explicit business consent and invalidation acknowledgement', () => {
  const input = {
    businessId: gate.locationId,
    expectedVersion: 2,
    decision: 'APPROVE',
    note: 'I reviewed the exact replacement gate.',
    acknowledgeInvalidation: true,
  };
  expect(decideDestinationChangeSchema.safeParse(input).success).toBe(true);
  expect(
    decideDestinationChangeSchema.safeParse({
      ...input,
      acknowledgeInvalidation: false,
    }).success,
  ).toBe(false);
  expect(
    decideDestinationChangeSchema.safeParse({ ...input, businessId: undefined })
      .success,
  ).toBe(false);
  expect(
    remediateRouteSchema.safeParse({
      businessId: gate.locationId,
      expectedTripVersion: 1,
      reason: input.note,
      acknowledgeInvalidation: true,
    }).success,
  ).toBe(true);
});
it('never lets legacy booking input certify a provider or precise pin', async () => {
  const query = vi.fn();
  const client = { query } as unknown as PoolClient;
  const snapshot = await bookingLocationSnapshot(
    client,
    gate.locationId,
    'PICKUP_GATE',
    {
      city: 'Pune',
      latitude: 18.5,
      longitude: 73.8,
      source: 'GEOAPIFY',
      precision: 'GATE',
    },
  );
  expect(snapshot).toMatchObject({
    source: 'MANUAL_TEXT',
    precision: 'UNKNOWN',
    confirmationStatus: 'UNCONFIRMED',
    city: 'Pune',
  });
  expect(query).not.toHaveBeenCalled();
  await expect(
    bookingLocationSnapshot(client, gate.locationId, 'DELIVERY_GATE', {
      city: 'Pune',
      confirmedBy: 'someone',
    }),
  ).rejects.toMatchObject({ code: 'INVALID_LOCATION_PROVENANCE' });
});
