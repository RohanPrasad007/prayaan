import { pickupDepartureDecision } from './pickupDeparture';
import type { PickupReadiness } from './api/pickupReadiness';
import type { QuantityRecord } from '@/src/models';
const readiness = {
  tripId: 'trip',
  canDepart: true,
  consignments: [{ consignmentId: 'a' }, { consignmentId: 'b' }],
} as PickupReadiness;
const load = (consignmentId: string, extra = {}) =>
  ({
    tripId: 'trip',
    consignmentId,
    stage: 'pickup',
    syncStatus: 'confirmed',
    ...extra,
  }) as QuantityRecord;
it('requires every pooled consignment to have its own confirmed load', () => {
  expect(() => pickupDepartureDecision(readiness, [load('a')])).toThrow(
    'every trip consignment',
  );
  for (const extra of [
    { syncStatus: 'local' },
    { tripId: 'other' },
    { stage: 'delivery' },
  ])
    expect(() =>
      pickupDepartureDecision(readiness, [load('a'), load('b', extra)]),
    ).toThrow();
  expect(pickupDepartureDecision(readiness, [load('b'), load('a')])).toBe(
    'ready',
  );
});
it('surfaces pending review without treating it as rejection or approval', () => {
  expect(
    pickupDepartureDecision(readiness, [
      load('a', { reviewRequired: true }),
      load('b'),
    ]),
  ).toBe('review');
  expect(() =>
    pickupDepartureDecision({ ...readiness, canDepart: false }, [
      load('a'),
      load('b'),
    ]),
  ).toThrow('not ready');
});
it('rejects missing scope and ambiguous duplicate readback', () => {
  expect(() =>
    pickupDepartureDecision({ ...readiness, consignments: [] }, []),
  ).toThrow();
  expect(() =>
    pickupDepartureDecision(readiness, [load('a'), load('a'), load('b')]),
  ).toThrow();
});
