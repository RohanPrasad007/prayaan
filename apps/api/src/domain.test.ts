import { describe, expect, it } from 'vitest';
import {
  advanceMinor,
  orderAdvanceMinor,
  allocateMinor,
  freightCostMinor,
  lineTotalMinor,
  occupancy,
  validateLegMembership,
} from './domain.js';

describe('money and freight calculations', () => {
  it('rounds one aggregate 20% advance to a minor unit', () => {
    expect(advanceMinor(101n)).toBe(20n);
    expect(advanceMinor(103n)).toBe(21n);
  });
  it('collects all freight and charges with the 20% goods advance', () => {
    expect(orderAdvanceMinor(100_000n, 20_000n, 500n)).toBe(40_500n);
    expect(orderAdvanceMinor(103n, 7n)).toBe(28n);
  });
  it('prices four-decimal quantities without floating money', () => {
    expect(lineTotalMinor(12345n, 2.5)).toBe(30863n);
  });
  it('preserves historical schedules while new checkout collects 20% of the full total', () => {
    expect(orderAdvanceMinor(100_000n, 20_000n, 500n, 'UPFRONT_20_TOTAL')).toBe(
      24_100n,
    );
    expect(
      orderAdvanceMinor(
        100_000n,
        20_000n,
        500n,
        'LEGACY_GOODS_20_FREIGHT_FULL',
      ),
    ).toBe(40_500n);
    expect(orderAdvanceMinor(103n, 7n, 0n, 'UPFRONT_20_TOTAL')).toBe(22n);
    expect(() => orderAdvanceMinor(-1n, 10n, 0n, 'UPFRONT_20_TOTAL')).toThrow();
  });
  it('uses the tightest capacity dimension', () => {
    expect(
      occupancy(
        { weightKg: 600, volumeM3: 4, packageEquivalent: 5 },
        { weightKg: 1000, volumeM3: 5, packageEquivalent: 10 },
      ),
    ).toBe(0.8);
    expect(
      occupancy(
        { weightKg: 600, volumeM3: 4 },
        { weightKg: 1000, volumeM3: 5, packageEquivalent: 10 },
      ),
    ).toBe(0.8);
  });
  it('reconciles pooled leg cost exactly', () => {
    const allocations = allocateMinor(100n, [1, 1, 1]);
    expect(allocations.reduce((a, b) => a + b, 0n)).toBe(100n);
  });
  it('calculates demo corridor freight in minor units', () => {
    expect(freightCostMinor(12_500, 5000n, 12_000, 750n)).toBe(75_750n);
  });
  it('rejects a consignment that leaves and re-enters a later leg', () => {
    expect(() =>
      validateLegMembership(['A', 'B'], [['A'], ['B'], ['A', 'B']]),
    ).toThrow(/consecutive/);
    expect(() =>
      validateLegMembership(['A', 'B'], [['A'], ['A', 'B'], ['B']]),
    ).not.toThrow();
  });
});
