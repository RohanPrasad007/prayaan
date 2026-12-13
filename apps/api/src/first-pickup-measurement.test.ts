import { expect, it, vi } from 'vitest';
import {
  isFirstPickupCandidate,
  requireFirstPickupCapacity,
} from './first-pickup-measurement.js';
const valid = {
  profileBaseline: true,
  allowanceKg: 1020,
  actualWeightKg: 1020,
  actualPackages: 20,
  plannedPackages: 20,
  itemVariance: false,
};
it('accepts matching or lighter positive measured weight without inventing a tolerance against an allowance', () => {
  expect(isFirstPickupCandidate(valid)).toBe(true);
  expect(isFirstPickupCandidate({ ...valid, actualWeightKg: 1000 })).toBe(true);
});
it.each([
  { actualWeightKg: 1020.001 },
  { actualWeightKg: 0 },
  { actualWeightKg: NaN },
  { allowanceKg: 0 },
  { actualPackages: 19 },
  { itemVariance: true },
  { profileBaseline: false },
])('does not waive a discrepancy or unknown reference: %j', (change) => {
  expect(isFirstPickupCandidate({ ...valid, ...change })).toBe(false);
});
const vehicle = {
  id: 'vehicle',
  payload_kg: 19000,
  volume_m3: 58,
  package_capacity: 600,
};
const leg = {
  contains_cargo: true,
  complete: true,
  cargo_fit_reviewed_at: 'now',
  cargo_fit_reviewed_by: 'fleet',
  weight: 2040,
  volume: 4,
  packages: 0,
};
function db(v = [vehicle], l = [leg]) {
  return {
    query: vi.fn(async (sql: string) => {
      if (sql.includes('app.lock_driver_pickup_vehicle')) {
        return { rows: v };
      }
      expect(sql).toContain(
        'greatest(c.weight_kg,coalesce(e.actual_weight_kg,c.weight_kg))',
      );
      return { rows: l };
    }),
  };
}
it('rechecks route capacity including heavier peer measurements under vehicle lock', async () => {
  await expect(
    requireFirstPickupCapacity(db() as never, 'trip', 'cargo', 1020),
  ).resolves.toBeUndefined();
});
it.each([
  [{ ...leg, weight: 19000.001 }, 'CAPACITY_EXCEEDED'],
  [{ ...leg, volume: 58.001 }, 'CAPACITY_EXCEEDED'],
  [{ ...leg, packages: 601 }, 'CAPACITY_EXCEEDED'],
  [{ ...leg, complete: false }, 'CARGO_FIT_REVIEW_REQUIRED'],
  [{ ...leg, cargo_fit_reviewed_by: null }, 'CARGO_FIT_REVIEW_REQUIRED'],
  [{ ...leg, contains_cargo: false }, 'ROUTE_REQUIRED'],
] as const)('refuses unsafe route context: %j', async (row, code) => {
  await expect(
    requireFirstPickupCapacity(
      db([vehicle], [row as never]) as never,
      'trip',
      'cargo',
      1020,
    ),
  ).rejects.toMatchObject({ code });
});
it('refuses missing assignment and empty route', async () => {
  await expect(
    requireFirstPickupCapacity(db([]) as never, 'trip', 'cargo', 1020),
  ).rejects.toMatchObject({ code: 'ASSIGNMENT_REQUIRED' });
  await expect(
    requireFirstPickupCapacity(
      db([vehicle], []) as never,
      'trip',
      'cargo',
      1020,
    ),
  ).rejects.toMatchObject({ code: 'ROUTE_REQUIRED' });
});
