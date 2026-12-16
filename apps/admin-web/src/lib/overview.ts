/** Bounded overview reads are observations, never operational authorization. */
export function overviewSnapshot(raw: unknown) {
  const record = (v: unknown): Record<string, unknown> =>
    v && typeof v === 'object' && !Array.isArray(v)
      ? (v as Record<string, unknown>)
      : {};
  const count = (v: unknown): number | null =>
    typeof v === 'number' && Number.isSafeInteger(v) && v >= 0 ? v : null;
  const time = (v: unknown): string | null =>
    typeof v === 'string' && Number.isFinite(Date.parse(v)) ? v : null;
  const root = record(raw),
    worker = record(root.worker),
    jobs = record(root.jobs),
    outbox = record(root.outbox),
    cases = record(root.cases);
  return {
    checkedAt: time(root.checkedAt),
    worker: {
      lastCompletedAt: time(worker.lastCompletedAt),
      stale: typeof worker.stale === 'boolean' ? worker.stale : null,
    },
    jobs: { pending: count(jobs.pending), failed: count(jobs.failed) },
    outbox: {
      pending: count(outbox.pending),
      dead_lettered: count(outbox.dead_lettered),
    },
    cases: {
      support_open: count(cases.support_open),
      dispute_open: count(cases.dispute_open),
      incident_open: count(cases.incident_open),
    },
  };
}
export type OverviewSnapshot = ReturnType<typeof overviewSnapshot>;
export const Health = {
  UNKNOWN: 'UNKNOWN',
  STALE: 'STALE',
  OLD: 'OLD',
  HEALTHY: 'HEALTHY',
} as const;
export function overviewHealth(
  data: OverviewSnapshot | null,
  now: number,
): 'UNKNOWN' | 'STALE' | 'OLD' | 'HEALTHY' {
  if (!data?.checkedAt) return Health.UNKNOWN;
  const snapshot = Date.parse(data.checkedAt);
  if (snapshot > now + 5000) return Health.UNKNOWN;
  if (data.worker.stale === true) return Health.STALE;
  if (!data.worker.lastCompletedAt || data.worker.stale === null)
    return Health.UNKNOWN;
  const heartbeat = Date.parse(data.worker.lastCompletedAt);
  if (heartbeat > now + 5000) return Health.UNKNOWN;
  if (now - heartbeat > 15 * 60000) return Health.STALE;
  return now - snapshot > 2 * 60000 ? Health.OLD : Health.HEALTHY;
}
export function caseTotal(data: OverviewSnapshot | null) {
  if (!data) return null;
  const values = Object.values(data.cases);
  if (values.some((v) => v === null)) return null;
  const total = values.reduce<number>((sum, v) => sum + (v ?? 0), 0);
  return Number.isSafeInteger(total) ? total : null;
}
