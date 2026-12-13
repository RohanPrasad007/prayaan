export const workerJobNames = ['prayaan-worker'] as const;
export function isWorkerSchedule(
  schedule: { labels?: string[]; label?: string; destination?: string },
  destination: string,
): boolean {
  return (
    schedule.destination === destination ||
    workerJobNames.some(
      (name) => schedule.label === name || schedule.labels?.includes(name),
    )
  );
}
