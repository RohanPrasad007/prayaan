import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { readVehicleFit, fitReason, type FitWindow } from './service';
import { Button } from '@/components/common/Button';
export function useVehicleFit(
  requestId: string,
  userId: string,
  businessId: string,
) {
  const scope = JSON.stringify([requestId, userId, businessId]);
  const [selection, setSelection] = useState<{
    scope: string;
    window?: FitWindow;
  }>({ scope });
  const window = selection.scope === scope ? selection.window : undefined;
  const setWindow = (value: FitWindow | undefined) =>
    setSelection({ scope, window: value });
  const query = useQuery({
    queryKey: [
      'fleet',
      'vehicle-fit',
      userId,
      businessId,
      requestId,
      window?.plannedStartAt ?? '',
      window?.plannedEndAt ?? '',
    ],
    queryFn: () => readVehicleFit(requestId, businessId, window),
    enabled: !!requestId && !!userId && !!businessId,
    retry: false,
    staleTime: 0,
    gcTime: 0,
    refetchInterval: 30000,
    refetchOnMount: 'always',
  });
  return { query, setWindow, window };
}
export function VehicleFitPanel({
  fit,
  registrations = {},
}: {
  fit: ReturnType<typeof useVehicleFit>;
  registrations?: Record<string, string>;
}) {
  const [error, setError] = useState('');
  const { query } = fit;
  const data = query.isSuccess && !query.isFetching ? query.data : undefined;
  return (
    <section
      aria-label="Advisory vehicle fit"
      className="space-y-3 rounded-card border border-line bg-white p-4"
    >
      <h2 className="font-bold">Vehicle fit preview — no reservation</h2>
      <p className="text-sm">
        Weight (kg) and packed volume (m³) are independent limits. Static checks
        do not prove package orientation, door clearance, stacking or truck
        access. Final physical review and locked booking are still required.
      </p>
      <form
        className="flex flex-wrap items-end gap-3"
        onSubmit={(event) => {
          event.preventDefault();
          const form = new FormData(event.currentTarget);
          const start = String(form.get('start') ?? ''),
            end = String(form.get('end') ?? '');
          if (!start && !end) {
            setError('');
            if (fit.window) fit.setWindow(undefined);
            else void query.refetch();
            return;
          }
          if (
            !start ||
            !end ||
            !Number.isFinite(Date.parse(start)) ||
            !Number.isFinite(Date.parse(end)) ||
            Date.parse(end) <= Date.parse(start)
          ) {
            setError(
              'Enter both planning times, with the end after the start.',
            );
            return;
          }
          setError('');
          const window = {
            plannedStartAt: new Date(start).toISOString(),
            plannedEndAt: new Date(end).toISOString(),
          };
          if (JSON.stringify(window) === JSON.stringify(fit.window))
            void query.refetch();
          else fit.setWindow(window);
        }}
      >
        <label className="text-sm">
          Planned start (local time)
          <input
            type="datetime-local"
            name="start"
            className="block rounded border p-2"
          />
        </label>
        <label className="text-sm">
          Planned end (local time)
          <input
            type="datetime-local"
            name="end"
            className="block rounded border p-2"
          />
        </label>
        <Button type="submit" disabled={query.isFetching}>
          Check fit and window
        </Button>
      </form>
      {error && <p role="alert">{error}</p>}
      {query.isFetching && <p role="status">Checking current vehicle fit…</p>}
      {query.isError && (
        <p role="alert">
          {query.error instanceof Error
            ? query.error.message
            : 'Fit preview unavailable.'}{' '}
          No fit or reservation is confirmed.{' '}
          <button
            type="button"
            className="underline"
            onClick={() => void query.refetch()}
          >
            Retry fit preview
          </button>
        </p>
      )}
      {data && (
        <>
          <p className="text-sm">
            Assessed {data.assessedAt} · cargo revision {data.cargoVersion} ·
            packing revision {data.packingVersion ?? 'not declared'}.{' '}
            {data.window
              ? `Recorded overlaps checked: ${data.window.plannedStartAt} to ${data.window.plannedEndAt}.`
              : 'Planning window not checked.'}{' '}
            Up to 100 roster vehicles; this is not a complete supply guarantee.
            Saved packing is a physical allowance, not proof of measured weight
            or actual loading. Physical package count is not a legacy package
            equivalent; review floor, stacking, orientation and door clearance.
          </p>
          {!data.candidates.length && (
            <p>
              No roster candidates returned. Review Fleet capacity; no
              substitute vehicle is promised.
            </p>
          )}
          <ul className="space-y-2">
            {data.candidates.map((item) => (
              <li className="rounded border p-3" key={item.vehicleId}>
                <b>
                  {registrations[item.vehicleId] ?? `Vehicle ${item.vehicleId}`}
                </b>
                <p>
                  {item.staticChecksPassed
                    ? 'Static checks passed — physical review required.'
                    : 'Needs information or incompatible.'}
                </p>
                <ul>
                  {item.reasons.map((code) => (
                    <li key={code}>{fitReason(code)}</li>
                  ))}
                </ul>
                <p>
                  {item.windowAssessment === 'NOT_CHECKED'
                    ? 'Schedule not checked.'
                    : item.windowAssessment === 'RECORDED_CONFLICT'
                      ? 'Recorded reservation, trip or hold overlaps this window.'
                      : 'No recorded conflict in this window — availability is not guaranteed.'}
                </p>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
export function RequestVehicleFit({
  requestId,
  userId,
  businessId,
}: {
  requestId: string;
  userId: string;
  businessId: string;
}) {
  const fit = useVehicleFit(requestId, userId, businessId);
  return (
    <VehicleFitPanel key={`${requestId}:${userId}:${businessId}`} fit={fit} />
  );
}
