import { expect, it } from 'vitest';
import { isWorkerSchedule } from './worker-schedule-names.js';
it('recognizes the canonical name and the same destination so rollout cannot create a duplicate worker', () => {
  const destination = 'https://worker.example/internal/qstash/worker/tick';
  for (const schedule of [{ labels: ['prayaan-worker'] }, { destination }])
    expect(isWorkerSchedule(schedule, destination)).toBe(true);
  expect(
    isWorkerSchedule(
      { label: 'unrelated-job', destination: 'https://elsewhere.example' },
      destination,
    ),
  ).toBe(false);
});
