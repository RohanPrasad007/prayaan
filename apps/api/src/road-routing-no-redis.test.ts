import { expect, it, vi } from 'vitest';
vi.mock('./config.js', async (original) => {
  const actual = await original<typeof import('./config.js')>();
  return {
    ...actual,
    config: {
      ...actual.config,
      GEOAPIFY_API_KEY: 'fixture-only',
      ORS_API_KEY: undefined,
      UPSTASH_REDIS_REST_URL: undefined,
      UPSTASH_REDIS_REST_TOKEN: undefined,
    },
  };
});
vi.mock('./geoapify-budget.js', () => ({
  reserveGeoapifyCredits: vi.fn(async () => true),
  settleGeoapifyRouteCredits: vi.fn(async () => undefined),
}));
import { roadRoute } from './road-routing.js';
it('coalesces and backs off geometry-required failures without Redis', async () => {
  const fetchMock = vi.fn().mockRejectedValue(new Error('Timeout'));
  vi.stubGlobal('fetch', fetchMock);
  try {
    const from = { latitude: 19, longitude: 73 },
      to = { latitude: 22, longitude: 72 };
    const results = await Promise.allSettled(
      Array.from({ length: 8 }, () =>
        roadRoute(from, to, { requireGeometry: true }),
      ),
    );
    expect(results.every((x) => x.status === 'rejected')).toBe(true);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    await expect(
      roadRoute(from, to, { requireGeometry: true }),
    ).rejects.toMatchObject({ code: 'ROUTING_PROVIDER_UNAVAILABLE' });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  } finally {
    vi.unstubAllGlobals();
  }
});
