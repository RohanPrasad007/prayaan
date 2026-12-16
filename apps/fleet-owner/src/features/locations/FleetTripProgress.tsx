'use client';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { FleetTripProgress as Progress } from '@vt/api-contract';
import { useAuth } from '@/context/AuthContext';
import { apiOwnerRepository } from '@/api/repositories/apiOwner.repository';
import { httpClient } from '@/api/client/httpClient';
import { Button } from '@vt/ui/components/button';
import {
  useWorkflowError,
  useWorkflowMessages,
} from '@/i18n/workflow-messages';

type Quantity = {
  readonly weightKg: string;
  readonly packageCount: number;
  readonly items: readonly {
    readonly orderItemId: string;
    readonly quantity: string;
  }[];
};
function Quantities({
  label,
  value,
}: {
  label: string;
  value: Quantity | null;
}) {
  const vt = useWorkflowMessages();

  return (
    <div>
      <p>
        {label}:{' '}
        {value
          ? vt('maf6a1d4ad1d2', { v0: value.weightKg, v1: value.packageCount })
          : vt('mb37c7879f6c3')}
      </p>
      {value?.items.map((i) => (
        <p className="text-sm" key={i.orderItemId}>
          {vt('m652bcc3a4784')} {i.orderItemId}: {i.quantity}
        </p>
      ))}
    </div>
  );
}
function ProofPhoto({ assetId }: { assetId: string }) {
  const workflowError = useWorkflowError();

  const vt = useWorkflowMessages();

  const [link, setLink] = useState<{ url: string; expires: number } | null>(
      null,
    ),
    [busy, setBusy] = useState(false),
    [error, setError] = useState('');
  const prepare = async () => {
    setBusy(true);
    setError('');
    setLink(null);
    try {
      const signed = await httpClient.get<{
        signedUrl: string;
        expiresInSeconds: number;
      }>(`/api/v1/media/${encodeURIComponent(assetId)}/download-url`);
      const url = new URL(signed.signedUrl);
      if (
        url.protocol !== 'https:' ||
        url.username ||
        url.password ||
        !Number.isFinite(signed.expiresInSeconds) ||
        signed.expiresInSeconds <= 0
      )
        throw Error('Invalid proof link. Refresh and try again.');
      setLink({
        url: url.href,
        expires: Date.now() + Math.min(60, signed.expiresInSeconds) * 1000,
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Proof unavailable');
    } finally {
      setBusy(false);
    }
  };
  return (
    <div>
      <Button variant="outline" disabled={busy} onClick={() => void prepare()}>
        {busy ? vt('mf6b4919ff9d2') : vt('m79ac0c136baf')}
      </Button>
      {link && (
        <a
          className="ml-3 underline"
          href={link.url}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(e) => {
            if (Date.now() >= link.expires) {
              e.preventDefault();
              setLink(null);
              setError('Proof link expired. Prepare it again.');
            }
          }}
        >
          {vt('m9414db2da7f5')}
        </a>
      )}
      {error && <p role="alert">{workflowError(error)}</p>}
    </div>
  );
}
function RevisionNotice({ version }: { version: number }) {
  const vt = useWorkflowMessages();

  const [openedVersion] = useState(version);
  return openedVersion !== version ? (
    <p role="alert">
      {vt('m3689b67af8c0')} {openedVersion} {vt('m663ea1bfffe5')} {version}
      {vt('m3d49b42ea4d4')}
    </p>
  ) : null;
}
export function FleetTripProgress({ tripId }: { tripId: string }) {
  const { session } = useAuth(),
    userId = session?.user?.userId ?? session?.userId ?? '',
    businessId = apiOwnerRepository.getActiveBusinessId() ?? '';
  if (
    !userId ||
    !businessId ||
    !/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(tripId)
  )
    return null;
  return (
    <Scoped
      key={`${userId}:${businessId}:${tripId}`}
      {...{ tripId, userId, businessId }}
    />
  );
}
function Scoped({
  tripId,
  userId,
  businessId,
}: {
  tripId: string;
  userId: string;
  businessId: string;
}) {
  const workflowError = useWorkflowError();

  const vt = useWorkflowMessages();

  const query = useQuery({
    queryKey: ['fleet', 'trip-progress', userId, businessId, tripId],
    queryFn: async ({ signal }) => {
      const data = await httpClient.get<Progress>(
        `/api/v1/fleet/pooling/trips/${tripId}/progress`,
        { params: { businessId }, signal },
      );
      if (
        data &&
        (data.tripId !== tripId ||
          data.businessId !== businessId ||
          !Number.isInteger(data.tripVersion) ||
          !Array.isArray(data.stops) ||
          !Array.isArray(data.consignments) ||
          !Array.isArray(data.legs))
      )
        throw Error(
          'Route progress does not match this trip and Fleet business.',
        );
      return data;
    },
    refetchInterval: 15000,
    refetchOnWindowFocus: false,
    refetchOnMount: 'always',
  });
  const data = query.isError ? null : query.data;
  if (query.isSuccess && query.data === null) return null;
  return (
    <section
      aria-label={vt('m17d87e07f2f7')}
      className="space-y-4 rounded border p-4"
    >
      <h2 className="font-bold">{vt('mf6ab92a14b86')}</h2>
      <Button
        variant="outline"
        disabled={query.isFetching}
        onClick={() => void query.refetch()}
      >
        {vt('md8ec7da55171')}
      </Button>
      {query.isPending && <p role="status">{vt('m8c27e84189af')}</p>}
      {query.isError && (
        <p role="alert">
          {vt('m6a04c1eae494')} {workflowError(query.error.message)}{' '}
          {vt('mf35154ac46fb')}
        </p>
      )}
      {data && (
        <>
          <RevisionNotice version={data.tripVersion} />
          <p>
            {vt('m0e157b136024')} {data.tripVersion} {vt('mb03192685410')}{' '}
            {data.routeRevision} · {data.tripStatus}
          </p>
          <p className="text-sm">{vt('m2afdfe5bc579')}</p>
          {data.waiting && <p role="status">{vt('m714cc24441f1')}</p>}
          {data.exceptions.length > 0 && (
            <div aria-label={vt('m69b533fb8507')}>
              <h3 className="font-semibold">{vt('ma0c002f91bf9')}</h3>
              {data.exceptions.map((e) => (
                <p key={e.id}>
                  {e.kind} · {e.status}: {e.description}
                </p>
              ))}
            </div>
          )}
          <h3 className="font-semibold">{vt('ma47708eb03e9')}</h3>
          <ol className="space-y-3">
            {data.stops.map((s) => {
              const cargo = data.consignments.find((c) =>
                  s.cargoIds.includes(c.id),
                ),
                drop = cargo?.splitState?.drops.find(
                  (d) => d.id === s.splitDropId,
                );
              return (
                <li className="rounded border p-3" key={s.id}>
                  <p>
                    {s.sequence + 1}. {s.kind} · {s.label} ·{' '}
                    {s.completed
                      ? vt('m22a970d2e5b1')
                      : s.preparedAt
                        ? vt('ma7229f0ad431')
                        : vt('m331551b0de41')}
                  </p>
                  <p>
                    {vt('mcff13d432bf1')}{' '}
                    {s.cargoIds
                      .map(
                        (id) =>
                          data.consignments.find((c) => c.id === id)
                            ?.publicRef ?? id,
                      )
                      .join(', ') || vt('m96086cba1f52')}
                  </p>
                  {drop && (
                    <>
                      <p>
                        {vt('m17585be80ed6')} {drop.plannedWeightKg}{' '}
                        {vt('m3fb505e73c76')} {drop.plannedPackageCount}{' '}
                        {vt('m704d628f4466')} {drop.plannedVolumeM3} m³
                      </p>
                      {drop.items.map((i) => (
                        <p className="text-sm" key={i.orderItemId}>
                          {vt('m6557677e8574')} {i.orderItemId}: {i.quantity}
                        </p>
                      ))}
                    </>
                  )}
                  <Quantities
                    label={
                      s.kind === 'PICKUP'
                        ? vt('m575c6443840f')
                        : vt('mbd3bbb2a808e')
                    }
                    value={s.measurement}
                  />
                  {s.measurement && (
                    <p>
                      {vt('m8435fb737c35')} {s.measurement.status}
                      {vt('mff0b75d7f195')}{' '}
                      {s.measurement.evidenceId ?? vt('mb37c7879f6c3')}
                    </p>
                  )}
                  <p>
                    {vt('mfa8f34ad8c8f')}{' '}
                    {s.evidenceId
                      ? vt('ma925ddd2c253', { v0: s.evidenceId })
                      : vt('mb37c7879f6c3')}{' '}
                    {vt('m9be9362a14bc')}{' '}
                    {s.receiptVerifiedAt ?? vt('mbc1c29a467ae')}
                  </p>
                  {s.proofMediaAssetId && (
                    <ProofPhoto
                      key={s.proofMediaAssetId}
                      assetId={s.proofMediaAssetId}
                    />
                  )}
                  {s.completed && (
                    <p>
                      {vt('mc291e4e4aa7c')}{' '}
                      {s.completedAt ?? vt('mc3e7fa64615a')}
                    </p>
                  )}
                </li>
              );
            })}
          </ol>
          <details>
            <summary className="min-h-11 cursor-pointer">
              {vt('me32ca5728c22')}
            </summary>
            <ol>
              {data.actualOrder.map((s) => (
                <li key={s.stopId}>
                  {data.stops.find((stop) => stop.id === s.stopId)?.label ??
                    s.stopId}{' '}
                  · {s.completedAt ?? vt('m1e98429e34af')}
                </li>
              ))}
            </ol>
          </details>
          <h3 className="font-semibold">{vt('md5e7e4e51f67')}</h3>
          {data.consignments.map((c) => (
            <article
              aria-label={vt('m4e8b5fb3d4ef', { v0: c.publicRef })}
              className="space-y-2 rounded border p-3"
              key={c.id}
            >
              <h4 className="font-semibold">
                {c.publicRef} · {c.status}
              </h4>
              <p>
                {vt('m850508a3e8fb')}{' '}
                {c.pickupState.replace(/_/g, ' ').toLowerCase()}
              </p>
              {c.reviewRequired && <p role="alert">{vt('me5f3bed6845c')}</p>}
              <Quantities label={vt('m145941533006')} value={c.loaded} />
              <Quantities label={vt('m9b581aafc5af')} value={c.unloaded} />
              <Quantities label={vt('mf3db482c343d')} value={c.remaining} />
              {c.splitState && (
                <p>
                  {vt('m0b9f34c25c5c')}{' '}
                  {c.splitState.drops.filter((d) => d.receipt).length} /{' '}
                  {c.splitState.drops.length}
                  {vt('mb136a6e0603b')}
                </p>
              )}
              {c.splitState?.reconciliation && (
                <p>
                  {vt('ma88df31af066')} {c.splitState.reconciliation.weightKg}{' '}
                  {vt('m3fb505e73c76')}{' '}
                  {c.splitState.reconciliation.packageCount}{' '}
                  {vt('m4b2249b3ad8a')} {c.splitState.reconciliation.reason}
                  {vt('m7a5e28b01ddb')}
                </p>
              )}
            </article>
          ))}
          <details>
            <summary className="min-h-11 cursor-pointer">
              {vt('mb4f5809f08c0')}
            </summary>
            <p>{vt('m3958665c4d9e')}</p>
            {data.legs.map((l) => (
              <article className="rounded border p-3" key={l.id}>
                <h4>
                  {vt('m7c94ee113e1b')} {l.sequence + 1}:{' '}
                  {data.stops.find((s) => s.id === l.fromStopId)?.label} →{' '}
                  {data.stops.find((s) => s.id === l.toStopId)?.label}
                </h4>
                <p>
                  {vt('m061080cae919')} {l.plannedWeightKg}{' '}
                  {vt('m3fb505e73c76')} {l.plannedVolumeM3} m³ ·{' '}
                  {l.plannedPackageCount ?? vt('mb764cdc0eab7')}{' '}
                  {vt('mb28b1ed9821f')}
                </p>
                {l.recordedCargo.map((c) => (
                  <div key={c.consignmentId}>
                    <p>
                      {data.consignments.find(
                        (item) => item.id === c.consignmentId,
                      )?.publicRef ?? c.consignmentId}
                      {c.reviewRequired ? vt('md1ff04dd42a8') : ''}
                    </p>
                    <Quantities
                      label={vt('mf5ca23b3dc2f')}
                      value={c.remaining}
                    />
                  </div>
                ))}
              </article>
            ))}
          </details>
        </>
      )}
    </section>
  );
}
