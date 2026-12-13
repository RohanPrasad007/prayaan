import { expect, it } from 'vitest';
import { onTripAvailabilityReason } from '../services/driverAvailabilityReason';
it('does not claim an overlap or print a placeholder when only duty is known', () => {
  for (const ref of [undefined, null, '', '—']) {
    expect(onTripAvailabilityReason(ref)).toContain('still marked on trip');
    expect(onTripAvailabilityReason(ref)).not.toContain('overlaps');
  }
});
it('identifies a known assignment without changing eligibility', () => {
  expect(onTripAvailabilityReason('TRP-123')).toBe(
    'Active assignment overlaps current trip (TRP-123)',
  );
});
