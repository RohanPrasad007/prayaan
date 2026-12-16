'use client';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { readVehicleFit, fitReason, type FitWindow } from './service';
import { Button } from '@/components/common/Button';
import {
  useWorkflowError,
  useWorkflowMessages,
} from '@/i18n/workflow-messages';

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
  const workflowError = useWorkflowError();

  const vt = useWorkflowMessages();

  const [error, setError] = useState('');
  const { query } = fit;
  const data = query.isSuccess && !query.isFetching ? query.data : undefined;
  return (
    <section
      aria-label={vt('m334a60f06b66')}
      className="space-y-3 rounded-card border border-line bg-white p-4"
    >
      <h2 className="font-bold">{vt('mc6511a580d5c')}</h2>
      <p className="text-sm">{vt('mafcf5d6c7b69')}</p>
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
          {vt('mf80120a1ad41')}
          <input
            type="datetime-local"
            name="start"
            className="block rounded border p-2"
          />
        </label>
        <label className="text-sm">
          {vt('mfd2ced7a0ff3')}
          <input
            type="datetime-local"
            name="end"
            className="block rounded border p-2"
          />
        </label>
        <Button type="submit" disabled={query.isFetching}>
          {vt('m23ff82681704')}
        </Button>
      </form>
      {error && <p role="alert">{workflowError(error)}</p>}
      {query.isFetching && <p role="status">{vt('mdebc3ce98c49')}</p>}
      {query.isError && (
        <p role="alert">
          {query.error instanceof Error
            ? workflowError(query.error)
            : vt('m5e231072d229')}{' '}
          {vt('mbb3956578678')}{' '}
          <button
            type="button"
            className="underline"
            onClick={() => void query.refetch()}
          >
            {vt('m2ddb962642bd')}
          </button>
        </p>
      )}
      {data && (
        <>
          <p className="text-sm">
            {vt('mb50505c1401f')} {data.assessedAt} {vt('m57254d4963c0')}{' '}
            {data.cargoVersion} {vt('me15bdb750822')}{' '}
            {data.packingVersion ?? vt('mafdbd7b988d7')}.{' '}
            {data.window
              ? vt('m87c0edac4e37', {
                  v0: data.window.plannedStartAt,
                  v1: data.window.plannedEndAt,
                })
              : vt('mc9a863ed61eb')}{' '}
            {vt('m88a45ec49c70')}
          </p>
          {!data.candidates.length && <p>{vt('mcdad973bec93')}</p>}
          <ul className="space-y-2">
            {data.candidates.map((item) => (
              <li className="rounded border p-3" key={item.vehicleId}>
                <b>
                  {registrations[item.vehicleId] ??
                    vt('mae38e11a15da', { v0: item.vehicleId })}
                </b>
                <p>
                  {item.staticChecksPassed
                    ? vt('m45ebb20ceb14')
                    : vt('mefb78f8dd16a')}
                </p>
                <ul>
                  {item.reasons.map((code) => (
                    <li key={code}>{fitReason(code)}</li>
                  ))}
                </ul>
                <p>
                  {item.windowAssessment === 'NOT_CHECKED'
                    ? vt('m31f20cc97435')
                    : item.windowAssessment === 'RECORDED_CONFLICT'
                      ? vt('m5405f1ca9f93')
                      : vt('m43fa561c2193')}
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
