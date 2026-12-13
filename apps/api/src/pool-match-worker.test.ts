import { afterAll, expect, it } from 'vitest';
import {
  qualificationExpiry,
  qualificationMetrics,
} from './pool-match-worker.js';
import { adminPool, authPool, pool } from './db.js';
import type { RemainingPoolPlan } from './remaining-pool-plan.js';
afterAll(async () => {
  await Promise.all([adminPool.end(), authPool.end(), pool.end()]);
});
const now = Date.parse('2026-12-13T10:00:00Z');
it.each([
  [now, now + 3600000, now + 300000],
  [now - 599000, now + 3600000, now + 1000],
  [now, now + 10000, now + 10000],
])(
  'bounds invitation expiry by qualification, GPS and trip window (%s)',
  (gps, end, expected) => {
    expect(
      qualificationExpiry(new Date(gps), new Date(end), now).getTime(),
    ).toBe(expected);
  },
);
it.each([
  ['bad', new Date(now + 3600000)],
  [new Date(now - 600001), new Date(now + 3600000)],
  [new Date(now), new Date(now - 1)],
] as const)('rejects expired or invalid qualification clocks', (gps, end) => {
  expect(() => qualificationExpiry(gps, end, now)).toThrow(
    'Matching facts expired',
  );
});
it('measures road approach through preceding locked stops instead of using the first leg', () => {
  const plan = {
    stops: [
      { completed: true, pickupConsignmentIds: [] },
      { completed: false, pickupConsignmentIds: [] },
      { completed: false, pickupConsignmentIds: ['incoming'] },
    ],
    remainingLegs: [{ distanceM: 1000 }, { distanceM: 5000 }],
    extraDistanceM: 2000,
    extraDurationSeconds: 300,
    capacity: { remainingWeightKg: 500, remainingVolumeM3: 2 },
  } as unknown as RemainingPoolPlan;
  expect(qualificationMetrics(plan, 'incoming')).toEqual({
    extraDistanceM: 2000,
    extraDurationSeconds: 300,
    approachDistanceM: 6000,
    remainingWeightKg: 500,
    remainingVolumeM3: 2,
  });
  expect(() => qualificationMetrics(plan, 'other')).toThrow(
    'Incoming pickup is missing',
  );
  expect(() =>
    qualificationMetrics(
      { ...plan, capacity: { ...plan.capacity, remainingWeightKg: NaN } },
      'incoming',
    ),
  ).toThrow('Qualification metrics unavailable');
});
