import { expect, it } from 'vitest';
import { pickupNotBefore } from './pickup-timing.js';
import { assertGeneratedPickupRepair } from './repair-pickup-timing.js';
const target = '2026-12-13T14:18:36.303Z';
const cargo = {
  target_pickup_at: target,
  created_at: '2026-12-12T14:18:35.589Z',
  pickup_timing_source: 'LEGACY_UNSPECIFIED',
  status: 'PENDING',
};
it('keeps genuine, lead-time and unknown historical restrictions binding', () => {
  for (const source of [
    undefined,
    'LEGACY_UNSPECIFIED',
    'AGREED_WINDOW',
    'LISTING_LEAD_TIME',
  ])
    expect(
      pickupNotBefore({
        target_pickup_at: target,
        pickup_timing_source: source,
      }),
    ).toBe(Date.parse(target));
  expect(
    pickupNotBefore({
      target_pickup_at: null,
      pickup_timing_source: 'UNSCHEDULED',
    }),
  ).toBeNull();
  expect(() =>
    pickupNotBefore({
      target_pickup_at: target,
      pickup_timing_source: 'UNSCHEDULED',
    }),
  ).toThrow();
  expect(() => pickupNotBefore({ target_pickup_at: 'invalid' })).toThrow();
});
it('allows only an explicit matching review of an unassigned one-day default', () => {
  expect(() =>
    assertGeneratedPickupRepair(cargo, target, [null, 0], false),
  ).not.toThrow();
  for (const [changed, leads, linked, expected] of [
    [{}, [2], false, target],
    [{}, [], false, target],
    [{}, [null], true, target],
    [{ status: 'ASSIGNED' }, [null], false, target],
    [{ pickup_timing_source: 'AGREED_WINDOW' }, [null], false, target],
    [{ created_at: '2026-12-11T14:18:35Z' }, [null], false, target],
    [{}, [null], false, '2026-12-14T14:18:36Z'],
  ] as const)
    expect(() =>
      assertGeneratedPickupRepair(
        { ...cargo, ...changed },
        expected,
        [...leads],
        linked,
      ),
    ).toThrow();
});
