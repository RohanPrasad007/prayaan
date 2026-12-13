import { expect, it } from "vitest";
import { workerHeartbeatAlert } from "./worker-heartbeat.js";

it("alerts on a missing or stale scheduled worker tick", () => {
  const now = new Date("2026-11-06T12:00:00.000Z").getTime();
  expect(workerHeartbeatAlert(null, true, now)).toBe("WORKER_NOT_STARTED");
  expect(workerHeartbeatAlert("2026-11-06T11:44:59.000Z", true, now)).toBe("WORKER_STALE");
  expect(workerHeartbeatAlert("2026-11-06T11:45:00.000Z", true, now)).toBeNull();
  expect(workerHeartbeatAlert(null, false, now)).toBeNull();
});
