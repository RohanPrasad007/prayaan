'use client';
import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { httpClient, generateIdempotencyKey } from '@/api/client/httpClient';
import { apiOwnerRepository } from '@/api/repositories/apiOwner.repository';
import { Button } from '@/components/common/Button';
import type {
  RouteStopPayload,
  RouteLegPayload,
} from '@/api/repositories/apiAssignment.repository';
import {
  useWorkflowError,
  useWorkflowMessages,
  useWorkflowPresentation,
} from '@/i18n/workflow-messages';

type HoldState = import('@vt/api-contract').FleetCapacityHoldState;
export function CapacityHoldPanel(p: {
  requestId: string;
  businessId: string;
  userId: string;
  vehicleId: string;
  start: string;
  end: string;
  stops?: RouteStopPayload[];
  legs?: RouteLegPayload[];
  reviewed: boolean;
  note?: string;
  pooling: boolean;
  disabled: boolean;
  onRestoreWindow?: (v: { start: string; end: string }) => void;
  onChange: (v: { id?: string; blocked: boolean }) => void;
}) {
  const workflowError = useWorkflowError();
  const workflowText = useWorkflowPresentation();

  const vt = useWorkflowMessages();

  const [busy, setBusy] = useState(false),
    [notice, setNotice] = useState(''),
    [now, setNow] = useState(Date.now());
  const alive = useRef(true),
    lock = useRef(false);
  const query = useQuery({
    queryKey: ['capacity-hold', p.userId, p.businessId, p.requestId],
    enabled: !!p.businessId && !!p.userId,
    queryFn: async () => {
      const observedAt = Date.now();
      const data = await httpClient.get<HoldState>(
        `/api/v1/transport-requests/${p.requestId}/capacity-hold`,
        { params: { businessId: p.businessId } },
      );
      if (
        !data ||
        data.requestId !== p.requestId ||
        data.businessId !== p.businessId ||
        !Number.isInteger(data.cargoVersion) ||
        (data.hold &&
          (!data.hold.id ||
            !Number.isFinite(Date.parse(data.hold.expiresAt)) ||
            !Number.isFinite(Date.parse(data.hold.checkedAt))))
      )
        throw Error(
          'Hold state could not be verified. Refresh before dispatch.',
        );
      return { ...data, observedAt };
    },
    refetchOnWindowFocus: false,
  });
  useEffect(() => {
    alive.current = true;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => {
      alive.current = false;
      clearInterval(t);
    };
  }, []);
  const h = query.data?.hold;
  const deadline =
    h && query.data
      ? query.data.observedAt +
        Math.max(0, Date.parse(h.expiresAt) - Date.parse(h.checkedAt))
      : 0;
  const live = h?.state === 'ACTIVE' && deadline > now;
  const matches =
    !!h &&
    h.vehicleId === p.vehicleId &&
    Date.parse(h.plannedStartAt) === Date.parse(p.start) &&
    Date.parse(h.plannedEndAt) === Date.parse(p.end) &&
    !p.pooling;
  const blocked =
    busy ||
    query.isError ||
    query.isPending ||
    h?.state === 'CONSUMED' ||
    h?.state === 'STALE' ||
    (!!live && !matches);
  const onChange = p.onChange;
  useEffect(() => {
    onChange({ id: live && matches ? h?.id : undefined, blocked });
  }, [onChange, h?.id, live, matches, blocked]);
  const act = async (release: boolean) => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setNotice('');
    const path = `/api/v1/transport-requests/${p.requestId}/capacity-hold${release ? '/release' : ''}`;
    const body = release
      ? { businessId: p.businessId, holdId: h?.id }
      : {
          businessId: p.businessId,
          vehicleId: p.vehicleId,
          cargoVersion: query.data?.cargoVersion,
          packingVersion: query.data?.packingVersion,
          plannedStartAt: p.start,
          plannedEndAt: p.end,
          stops: p.stops,
          legs: p.legs,
          operatorReviewConfirmed: p.reviewed,
          operatorReviewNote: p.note,
        };
    const attempt = {
      key: generateIdempotencyKey(release ? 'hold_release' : 'hold_create'),
      path,
      body,
    };
    try {
      if (apiOwnerRepository.getActiveBusinessId() !== p.businessId)
        throw Error('Fleet business changed; return to the current workspace.');
      await httpClient.post(path, body, {
        idempotencyKey: attempt.key,
      });
      if (!alive.current) return;
      const fresh = await query.refetch();
      if (fresh.isError) throw Error('Saved hold could not be read back');
      if (alive.current)
        setNotice(
          release
            ? 'Temporary hold released. The accepted request stays visible.'
            : 'Reservation saved. The server will recheck it when creating the trip.',
        );
    } catch (e) {
      if (alive.current) {
        setNotice(
          `${e instanceof Error ? e.message : 'Hold outcome could not be confirmed'}. Refresh the recorded hold before another action.`,
        );
        await query.refetch();
      }
    } finally {
      lock.current = false;
      if (alive.current) setBusy(false);
    }
  };
  return (
    <section
      aria-label={vt('me4d78b318d8e')}
      className="space-y-2 rounded border border-line bg-white p-4 break-words"
    >
      <h3 className="font-bold">{vt('mf1bd71cea485')}</h3>
      <p>{vt('m5f0d4419fe73')}</p>
      {query.isPending && <p role="status">{vt('m97f861f22bf3')}</p>}
      {query.isError && (
        <p role="alert">
          {vt('m4518fa19dc6f')} {workflowError(query.error.message)}
        </p>
      )}
      {h && (
        <p role="status">
          {vt('m8e685d5409b3')} {h.id} ·{' '}
          {live
            ? vt('m630c2f1c0ee1')
            : h.state === 'ACTIVE'
              ? vt('mb0055e6950e4')
              : h.state}{' '}
          {vt('m987b131e4aa3')} {h.vehicleId} · {h.plannedStartAt}{' '}
          {vt('m663ea1bfffe5')} {h.plannedEndAt} {vt('mf871602befd8')}{' '}
          {h.expiresAt}
          {live
            ? vt('me17948d7f95f', {
                v0: Math.min(
                  900,
                  Math.max(0, Math.ceil((deadline - now) / 1000)),
                ),
              })
            : ''}
        </p>
      )}
      {h && (live || h.state === 'STALE') && !matches && (
        <p role="alert">{vt('m7c8e27a10002')}</p>
      )}
      {h?.state === 'CONSUMED' && (
        <p role="status">
          {vt('mb94bafec6e6f')} {h.tripId}
          {vt('medbccde81e22')}
        </p>
      )}
      {h && !live && h.state !== 'CONSUMED' && (
        <p role="status">{vt('mefd0b8333449')}</p>
      )}
      {!h && query.isSuccess && <p>{vt('m0acc48ba92f4')}</p>}
      {notice && <p role="status">{workflowText(notice)}</p>}
      <div className="flex flex-wrap gap-2">
        {h &&
          live &&
          !matches &&
          h.vehicleId === p.vehicleId &&
          !p.pooling &&
          p.onRestoreWindow && (
            <Button
              type="button"
              disabled={busy || p.disabled}
              onClick={() =>
                p.onRestoreWindow?.({
                  start: h.plannedStartAt,
                  end: h.plannedEndAt,
                })
              }
            >
              {vt('mda79cb702d1e')}
            </Button>
          )}
        <Button
          type="button"
          disabled={busy || p.disabled}
          onClick={() => void query.refetch()}
        >
          {vt('m79a3dbb08476')}
        </Button>
        <Button
          type="button"
          disabled={
            busy ||
            p.disabled ||
            !query.isSuccess ||
            !!live ||
            h?.state === 'CONSUMED' ||
            h?.state === 'STALE' ||
            p.pooling ||
            !p.reviewed ||
            !p.stops ||
            !p.legs ||
            !query.data?.packingVersion ||
            !p.start ||
            !p.end
          }
          onClick={() => void act(false)}
        >
          {vt('md319630908ea')}
        </Button>
        {h && h.state !== 'CONSUMED' && (
          <Button
            type="button"
            disabled={busy || p.disabled}
            onClick={() => void act(true)}
          >
            {vt('m21949297edc1')}
          </Button>
        )}
      </div>
      {p.pooling && <p>{vt('m3aa91c88365c')}</p>}
    </section>
  );
}
