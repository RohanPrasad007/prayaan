import { expect, it } from 'vitest';
import { randomUUID } from 'node:crypto';
import { capacityHoldInput } from './capacity-hold-schema.js';
const input = {
  businessId: randomUUID(),
  vehicleId: randomUUID(),
  cargoVersion: 1,
  packingVersion: 1,
  plannedStartAt: '2026-12-15T10:00:00Z',
  plannedEndAt: '2026-12-15T18:00:00Z',
  operatorReviewConfirmed: true,
  stops: [
    { kind: 'PICKUP', address: { city: 'A' } },
    { kind: 'DROP', address: { city: 'B' } },
  ],
  legs: [{ consignmentIds: [randomUUID()] }],
};
it('requires exact cargo, packing, physical review and an increasing bounded vehicle window', () => {
  expect(capacityHoldInput.safeParse(input).success).toBe(true);
  for (const patch of [
    { packingVersion: null },
    { cargoVersion: 0 },
    { vehicleId: 'guess' },
    { operatorReviewConfirmed: false },
    { plannedEndAt: input.plannedStartAt },
    { plannedEndAt: '2027-12-15T10:00:00Z' },
  ])
    expect(capacityHoldInput.safeParse({ ...input, ...patch }).success).toBe(
      false,
    );
});
