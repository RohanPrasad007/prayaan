import { afterEach, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ query: vi.fn() }));
vi.mock('./db.js', () => ({ pool: { query: mocks.query } }));
import {
  reserveGeoapifyCredits,
  RESERVE_GEOAPIFY_SQL,
  settleGeoapifyRouteCredits,
} from './geoapify-budget.js';
afterEach(() => {
  vi.useRealTimers();
  mocks.query.mockReset();
});
it('waits for a shared second bucket and reserves atomically before continuing', async () => {
  vi.useFakeTimers();
  mocks.query
    .mockResolvedValueOnce({ rowCount: 0 })
    .mockResolvedValueOnce({
      rows: [{ within_day_budget: true, retry_after_ms: 100 }],
    })
    .mockResolvedValueOnce({ rowCount: 1 });
  const request = reserveGeoapifyCredits(21);
  await vi.runAllTimersAsync();
  expect(await request).toBe(true);
  expect(
    mocks.query.mock.calls.filter(([sql]) => sql === RESERVE_GEOAPIFY_SQL),
  ).toHaveLength(2);
});
it('does not wait or bypass an exhausted daily budget', async () => {
  mocks.query.mockResolvedValueOnce({ rowCount: 0 }).mockResolvedValueOnce({
    rows: [{ within_day_budget: false, retry_after_ms: 100 }],
  });
  expect(await reserveGeoapifyCredits(21)).toBe(false);
  expect(mocks.query).toHaveBeenCalledTimes(2);
});
it('bounds retries under sustained contention', async () => {
  vi.useFakeTimers();
  mocks.query.mockImplementation(async (sql: string) =>
    sql === RESERVE_GEOAPIFY_SQL
      ? { rowCount: 0 }
      : { rows: [{ within_day_budget: true, retry_after_ms: 100 }] },
  );
  const request = reserveGeoapifyCredits(21);
  await vi.runAllTimersAsync();
  expect(await request).toBe(false);
  expect(
    mocks.query.mock.calls.filter(([sql]) => sql === RESERVE_GEOAPIFY_SQL),
  ).toHaveLength(3);
});
it('fails closed when database acquisition or budget state is unavailable', async () => {
  mocks.query.mockRejectedValueOnce(new Error('Database unavailable'));
  await expect(reserveGeoapifyCredits(1)).rejects.toThrow(
    'Database unavailable',
  );
  mocks.query
    .mockResolvedValueOnce({ rowCount: 0 })
    .mockResolvedValueOnce({ rows: [] });
  expect(await reserveGeoapifyCredits(1)).toBe(false);
});

it.each([
  [337446, 20],
  [630340, 19],
  [2268071, 16],
])(
  'settles a successful %i metre route without refunding its real cost',
  async (distance, refund) => {
    await settleGeoapifyRouteCredits(
      distance,
      new Date('2026-12-09T12:00:00Z'),
    );
    expect(mocks.query).toHaveBeenCalledWith(
      expect.stringContaining('utc_day=$2::date'),
      [refund, '2026-12-09'],
    );
  },
);
it('does not release credits for invalid distances or a maximum-cost route', async () => {
  for (const d of [NaN, 0, -1, 10_000_001, 10_000_000])
    await settleGeoapifyRouteCredits(d, new Date());
  expect(mocks.query).not.toHaveBeenCalled();
});
