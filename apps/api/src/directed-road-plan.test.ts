import { ApiError } from './errors.js';
import { describe, expect, it, vi } from 'vitest';
import { calculateDirectedRoadPlan } from './directed-road-plan.js';

const stop = (latitude: number, longitude: number) => ({
  address: { city: 'Delhi', latitude, longitude },
});

describe('directed road planning', () => {
  it('looks up adjacent legs in order and keeps measured units and provenance', async () => {
    const lookup = vi.fn(async () => ({
      distanceM: 1000,
      durationSeconds: 120,
      provider: 'GEOAPIFY' as const,
      profile: 'drive' as const,
      observedAt: '2026-12-08T00:00:00.000Z',
      truckSafe: false as const,
    }));
    const stops = [stop(28.6, 77.2), stop(28.7, 77.3), stop(28.8, 77.4)];
    const plan = await calculateDirectedRoadPlan(stops, lookup);
    expect(lookup.mock.calls).toEqual([
      [
        { latitude: 28.6, longitude: 77.2 },
        { latitude: 28.7, longitude: 77.3 },
      ],
      [
        { latitude: 28.7, longitude: 77.3 },
        { latitude: 28.8, longitude: 77.4 },
      ],
    ]);
    expect(plan).toMatchObject({
      distanceM: 2000,
      durationSeconds: 240,
      truckSafe: false,
    });
    expect(plan.legs.map((leg) => leg.sequence)).toEqual([0, 1]);
  });

  it('rejects a missing pin without calling a provider', async () => {
    const lookup = vi.fn();
    await expect(
      calculateDirectedRoadPlan(
        [{ address: { city: 'Delhi' } }, stop(28.7, 77.3)],
        lookup,
      ),
    ).rejects.toMatchObject({ code: 'ROUTE_PIN_REQUIRED' });
    expect(lookup).not.toHaveBeenCalled();
  });

  it('fails the entire plan when a directed leg is unavailable', async () => {
    const lookup = vi
      .fn()
      .mockResolvedValueOnce({
        distanceM: 1000,
        durationSeconds: 120,
        provider: 'GEOAPIFY',
        profile: 'drive',
        observedAt: '2026-12-08T00:00:00.000Z',
        truckSafe: false,
      })
      .mockResolvedValueOnce(null);
    await expect(
      calculateDirectedRoadPlan(
        [stop(28.6, 77.2), stop(28.7, 77.3), stop(28.8, 77.4)],
        lookup,
      ),
    ).rejects.toMatchObject({ code: 'ROUTE_UNAVAILABLE' });
  });
});

it('requires geometry only for commit and preserves quota classification', async () => {
  const lookup = vi
    .fn()
    .mockRejectedValue(
      new ApiError(503, 'ROUTING_BUDGET_EXHAUSTED', 'Budget exhausted'),
    );
  await expect(
    calculateDirectedRoadPlan([stop(28.6, 77.2), stop(28.7, 77.3)], lookup, {
      requireGeometry: true,
    }),
  ).rejects.toMatchObject({ code: 'ROUTING_BUDGET_EXHAUSTED' });
  expect(lookup).toHaveBeenCalledWith(
    { latitude: 28.6, longitude: 77.2 },
    { latitude: 28.7, longitude: 77.3 },
    { requireGeometry: true },
  );
});
it('rejects summary-only commit while allowing an explicit summary preview', async () => {
  const lookup = vi.fn().mockResolvedValue({
    distanceM: 1000,
    durationSeconds: 120,
    provider: 'GEOAPIFY',
    profile: 'drive',
    observedAt: new Date().toISOString(),
    truckSafe: false,
  });
  const stops = [stop(28.6, 77.2), stop(28.7, 77.3)];
  await expect(calculateDirectedRoadPlan(stops, lookup)).resolves.toMatchObject(
    { distanceM: 1000 },
  );
  await expect(
    calculateDirectedRoadPlan(stops, lookup, { requireGeometry: true }),
  ).rejects.toMatchObject({ code: 'ROUTE_GEOMETRY_UNAVAILABLE' });
});
