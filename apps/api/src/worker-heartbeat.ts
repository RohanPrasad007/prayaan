import { adminPool } from "./db.js";

export async function recordWorkerHeartbeat(): Promise<void> {
  // Continuous workers tick every few seconds; one write per minute is enough
  // to detect a missing five-minute scheduled tick.
  await adminPool.query(
    `insert into app.worker_heartbeat (singleton,last_completed_at) values (true,now())
     on conflict (singleton) do update set last_completed_at=excluded.last_completed_at
     where app.worker_heartbeat.last_completed_at<excluded.last_completed_at-interval '1 minute'`,
  );
}

export function workerHeartbeatAlert(lastCompletedAt: Date | string | null, expected: boolean,
  now = Date.now()): "WORKER_NOT_STARTED" | "WORKER_STALE" | null {
  if (!expected) return null;
  if (!lastCompletedAt) return "WORKER_NOT_STARTED";
  const age = now - new Date(lastCompletedAt).getTime();
  return !Number.isFinite(age) || age > 15 * 60_000 ? "WORKER_STALE" : null;
}
