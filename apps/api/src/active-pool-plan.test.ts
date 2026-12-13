import { describe, it, expect, vi } from 'vitest';
import {
  checkPoolCapacity,
  assertFreshPoolPosition,
  planActivePool,
  type PoolCargo,
} from './active-pool-plan.js';
import type { RoadRoute } from './road-routing.js';
import { ApiError } from './errors.js';
import { pooledDeliveryEstimates } from './platform-tariff.js';
const cargo = (id: string, lat: number): PoolCargo => ({
  id,
  origin: { city: 'Mumbai', latitude: lat, longitude: 73 },
  destination: { city: 'Navi Mumbai', latitude: lat + 0.05, longitude: 73.1 },
  weight_kg: 1000,
  volume_m3: 4,
  package_equivalent: 10,
  package_count: 10,
  packing_version: 1,
  is_hazmat: false,
  requires_refrigeration: false,
  required_body_type: 'CLOSED',
  max_package_length_m: 1,
});
const a = cargo('a', 19),
  b = cargo('b', 19.01),
  vehicle = {
    payload_kg: 5000,
    volume_m3: 12,
    package_capacity: 100,
    body_type: 'CLOSED',
    refrigerated: false,
    hazmat_permitted: false,
    max_cargo_length_m: 5,
  };
describe('active pooling safeguards', () => {
  it('checks volume separately even when weight fits', () =>
    expect(() => checkPoolCapacity({ ...vehicle, volume_m3: 7 }, a, b)).toThrow(
      'exceeds',
    ));
  it('rejects overweight and standardized package overflow independently', () => {
    expect(() =>
      checkPoolCapacity({ ...vehicle, payload_kg: 1999 }, a, b),
    ).toThrow('exceeds');
    expect(() =>
      checkPoolCapacity({ ...vehicle, package_capacity: 19 }, a, b),
    ).toThrow('exceeds');
  });
  it('does not treat missing packing, zero quantities or incompatible body as eligible', () => {
    expect(() =>
      checkPoolCapacity(vehicle, a, { ...b, packing_version: null }),
    ).toThrow('declared');
    expect(() => checkPoolCapacity(vehicle, a, { ...b, volume_m3: 0 })).toThrow(
      'declared',
    );
    expect(() =>
      checkPoolCapacity(vehicle, a, { ...b, required_body_type: 'OPEN' }),
    ).toThrow('body type');
  });
  it('excludes hazardous and mixed-temperature cargo from the pilot', () => {
    expect(() =>
      checkPoolCapacity(vehicle, a, { ...b, is_hazmat: true }),
    ).toThrow('Hazardous');
    expect(() =>
      checkPoolCapacity({ ...vehicle, refrigerated: true }, a, {
        ...b,
        requires_refrigeration: true,
      }),
    ).toThrow('temperature');
  });
  it('reports physical fit review rather than inventing standardized packing', () =>
    expect(
      checkPoolCapacity(vehicle, a, { ...b, package_equivalent: null }),
    ).toMatchObject({
      packageEquivalent: null,
      physicalFitReviewRequired: true,
      remainingWeightKg: 3000,
      remainingVolumeM3: 4,
    }));
  it('uses captured time and accuracy, never receipt time, for GPS freshness', () => {
    const now = Date.now();
    expect(() =>
      assertFreshPoolPosition(
        { captured_at: new Date(now - 600001), accuracy_m: 10 },
        now,
      ),
    ).toThrow('GPS');
    expect(() =>
      assertFreshPoolPosition(
        { captured_at: new Date(now), accuracy_m: 201 },
        now,
      ),
    ).toThrow('GPS');
    expect(() => assertFreshPoolPosition(undefined, now)).toThrow('GPS');
    expect(() =>
      assertFreshPoolPosition(
        { captured_at: new Date(now + 120001), accuracy_m: 10 },
        now,
      ),
    ).toThrow('GPS');
    expect(() =>
      assertFreshPoolPosition(
        { captured_at: new Date(now), accuracy_m: 20 },
        now,
      ),
    ).not.toThrow();
  });
  it('calculates directed alternatives and picks B pickup then the faster drop order', async () => {
    const lookup = vi.fn(
      async (
        from: { latitude: number; longitude: number },
        to: { latitude: number; longitude: number },
      ): Promise<RoadRoute> => ({
        distanceM: 1000,
        durationSeconds:
          from.latitude === Number(b.destination.latitude) &&
          to.latitude === Number(a.destination.latitude)
            ? 100
            : 500,
        provider: 'GEOAPIFY',
        profile: 'drive',
        observedAt: new Date().toISOString(),
        truckSafe: false,
        geometry: {
          type: 'LineString',
          coordinates: [
            [from.longitude, from.latitude],
            [to.longitude, to.latitude],
          ],
        },
      }),
    );
    const plan = await planActivePool(
      a,
      b,
      { latitude: 19.005, longitude: 73 },
      lookup,
    );
    expect(lookup).toHaveBeenCalledTimes(7);
    expect(plan.dropIds).toEqual(['b', 'a']);
    expect(plan.legCargo).toEqual([['a'], ['a', 'b'], ['a']]);
    expect(plan.stops.map((x) => x.kind)).toEqual([
      'PICKUP',
      'PICKUP',
      'DROP',
      'DROP',
    ]);
    expect(plan.extraDistanceM).toBe(2000);
    expect(plan.truckSafe).toBe(false);
  });
  it('never claims that straight-line or missing provider results are road routes', async () => {
    await expect(
      planActivePool(a, b, { latitude: 19, longitude: 73 }, async () => null),
    ).rejects.toMatchObject({ code: 'ROUTE_UNAVAILABLE' });
    await expect(
      planActivePool(
        a,
        { ...b, origin: { city: 'Mumbai' } },
        { latitude: 19, longitude: 73 },
      ),
    ).rejects.toMatchObject({ code: 'ROUTE_PIN_REQUIRED' });
  });
  it.each(['deadline', 'detour'])(
    'tries the other drop order when the fastest violates the %s',
    async (constraint) => {
      const lookup = vi.fn(
        async (
          from: { latitude: number; longitude: number },
          to: { latitude: number; longitude: number },
        ): Promise<RoadRoute> => ({
          distanceM:
            from.latitude === Number(b.destination.latitude) ? 10000 : 1000,
          durationSeconds:
            from.latitude === Number(b.destination.latitude) ? 100 : 500,
          provider: 'GEOAPIFY',
          profile: 'drive',
          observedAt: new Date().toISOString(),
          truckSafe: false,
          geometry: {
            type: 'LineString',
            coordinates: [
              [from.longitude, from.latitude],
              [to.longitude, to.latitude],
            ],
          },
        }),
      );
      const plan = await planActivePool(
        a,
        b,
        { latitude: 19.005, longitude: 73 },
        lookup,
        (candidate) => {
          const etaA = pooledDeliveryEstimates(candidate, 0).find(
            (e) => e.consignmentId === 'a',
          )!;
          if (
            constraint === 'deadline' &&
            new Date(etaA.estimatedDeliveryAt).getTime() > 5000 * 1000
          )
            throw new ApiError(
              409,
              'DELIVERY_WINDOW_CONFLICT',
              'A deadline exceeded',
            );
          if (constraint === 'detour' && candidate.extraDistanceM > 5000)
            throw new ApiError(
              409,
              'DETOUR_LIMIT',
              'Extra kilometres exceeded',
            );
        },
      );
      expect(plan.dropIds).toEqual(['a', 'b']);
      expect(lookup).toHaveBeenCalledTimes(7);
    },
  );
  it('rejects when neither drop order is feasible and preserves unexpected failures', async () => {
    const lookup = async (): Promise<RoadRoute> => ({
      distanceM: 1000,
      durationSeconds: 300,
      provider: 'GEOAPIFY',
      profile: 'drive',
      observedAt: new Date().toISOString(),
      truckSafe: false,
      geometry: {
        type: 'LineString',
        coordinates: [
          [73, 19],
          [73.1, 19.1],
        ],
      },
    });
    await expect(
      planActivePool(a, b, { latitude: 19, longitude: 73 }, lookup, () => {
        throw new ApiError(409, 'DELIVERY_WINDOW_CONFLICT', 'No deadline fits');
      }),
    ).rejects.toMatchObject({ code: 'DELIVERY_WINDOW_CONFLICT' });
    await expect(
      planActivePool(a, b, { latitude: 19, longitude: 73 }, lookup, () => {
        throw new Error('Unexpected validator failure');
      }),
    ).rejects.toThrow('Unexpected validator failure');
  });
});

it('keeps fixed freight totals exact across revised legs, including odd paise and zero quotes', async () => {
  const { allocatePoolFreight } = await import('./active-pool-plan.js');
  const result = allocatePoolFreight(
    [{ distanceM: 10 }, { distanceM: 10 }, { distanceM: 10 }],
    [['a'], ['a', 'b'], ['b']],
    [
      { consignmentId: 'a', amountMinor: '101' },
      { consignmentId: 'b', amountMinor: '203' },
    ],
  );
  expect(result.reduce((sum, leg) => sum + BigInt(leg.costMinor), 0n)).toBe(
    304n,
  );
  for (const [id, total] of [
    ['a', 101n],
    ['b', 203n],
  ] as const)
    expect(
      result.reduce((sum, leg) => sum + BigInt(leg.allocations[id] ?? 0), 0n),
    ).toBe(total);
  expect(
    allocatePoolFreight(
      [{ distanceM: 1 }],
      [['a']],
      [{ consignmentId: 'a', amountMinor: '0' }],
    )[0]?.costMinor,
  ).toBe('0');
});

it('preserves the actionable routing-budget error rather than reporting missing geometry', async () => {
  const lookup = vi
    .fn()
    .mockRejectedValue(
      new ApiError(
        503,
        'ROUTING_BUDGET_EXHAUSTED',
        'VT routing allowance is exhausted',
      ),
    );
  await expect(
    planActivePool(a, b, { latitude: 19.02, longitude: 73 }, lookup),
  ).rejects.toMatchObject({ code: 'ROUTING_BUDGET_EXHAUSTED' });
});
