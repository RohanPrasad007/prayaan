import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { FleetTripProgress as Progress } from '@vt/api-contract';
import { useAuth } from '@/context/AuthContext';
import { apiOwnerRepository } from '@/api/repositories/apiOwner.repository';
import { httpClient } from '@/api/client/httpClient';
import { Button } from '@vt/ui/components/button';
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
  return (
    <div>
      <p>
        {label}:{' '}
        {value
          ? `${value.weightKg} kg · ${value.packageCount} packages`
          : 'Not recorded'}
      </p>
      {value?.items.map((i) => (
        <p className="text-sm" key={i.orderItemId}>
          Item {i.orderItemId}: {i.quantity}
        </p>
      ))}
    </div>
  );
}
function ProofPhoto({ assetId }: { assetId: string }) {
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
        {busy ? 'Preparing proof…' : 'Prepare proof photo'}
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
          Open proof photo
        </a>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
function RevisionNotice({ version }: { version: number }) {
  const [openedVersion] = useState(version);
  return openedVersion !== version ? (
    <p role="alert">
      Trip revision changed from {openedVersion} to {version}. The progress
      below is refreshed; reload any open planning or handover form before
      acting.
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
      aria-label="Trip stop and cargo progress"
      className="space-y-4 rounded border p-4"
    >
      <h2 className="font-bold">Route, stop and consignment progress</h2>
      <Button
        variant="outline"
        disabled={query.isFetching}
        onClick={() => void query.refetch()}
      >
        Refresh trip progress
      </Button>
      {query.isPending && (
        <p role="status">Loading current route and cargo progress…</p>
      )}
      {query.isError && (
        <p role="alert">
          Current progress unavailable. {query.error.message} Refresh before
          relying on earlier route details.
        </p>
      )}
      {data && (
        <>
          <RevisionNotice version={data.tripVersion} />
          <p>
            Trip revision {data.tripVersion} · route revision{' '}
            {data.routeRevision} · {data.tripStatus}
          </p>
          <p className="text-sm">
            This view reloads saved progress every 15 seconds. After a route
            revision, refresh any open planning or handover form; older versions
            cannot authorize a different stop.
          </p>
          {data.waiting && (
            <p role="status">
              Current pickup is waiting for Seller readiness. No automatic
              skipping or delivery completion.
            </p>
          )}
          {data.exceptions.length > 0 && (
            <div aria-label="Trip exceptions">
              <h3 className="font-semibold">Exceptions</h3>
              {data.exceptions.map((e) => (
                <p key={e.id}>
                  {e.kind} · {e.status}: {e.description}
                </p>
              ))}
            </div>
          )}
          <h3 className="font-semibold">
            Planned route order and actual stop state
          </h3>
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
                      ? 'Completed'
                      : s.preparedAt
                        ? 'Prepared · receipt pending'
                        : 'Pending'}
                  </p>
                  <p>
                    Load:{' '}
                    {s.cargoIds
                      .map(
                        (id) =>
                          data.consignments.find((c) => c.id === id)
                            ?.publicRef ?? id,
                      )
                      .join(', ') || 'Transit waypoint'}
                  </p>
                  {drop && (
                    <>
                      <p>
                        Booked allocation: {drop.plannedWeightKg} kg ·{' '}
                        {drop.plannedPackageCount} packages ·{' '}
                        {drop.plannedVolumeM3} m³
                      </p>
                      {drop.items.map((i) => (
                        <p className="text-sm" key={i.orderItemId}>
                          Planned item {i.orderItemId}: {i.quantity}
                        </p>
                      ))}
                    </>
                  )}
                  <Quantities
                    label={
                      s.kind === 'PICKUP'
                        ? 'Measured loaded'
                        : 'Measured unloaded'
                    }
                    value={s.measurement}
                  />
                  {s.measurement && (
                    <p>
                      Measurement: {s.measurement.status}. Measurement evidence:{' '}
                      {s.measurement.evidenceId ?? 'Not recorded'}
                    </p>
                  )}
                  <p>
                    Proof:{' '}
                    {s.evidenceId
                      ? `Recorded (${s.evidenceId})`
                      : 'Not recorded'}{' '}
                    · Receiver receipt: {s.receiptVerifiedAt ?? 'Not confirmed'}
                  </p>
                  {s.proofMediaAssetId && (
                    <ProofPhoto
                      key={s.proofMediaAssetId}
                      assetId={s.proofMediaAssetId}
                    />
                  )}
                  {s.completed && (
                    <p>
                      Completion time:{' '}
                      {s.completedAt ??
                        'Historical evidence; timestamp unavailable'}
                    </p>
                  )}
                </li>
              );
            })}
          </ol>
          <details>
            <summary className="min-h-11 cursor-pointer">
              Actual evidenced completion order
            </summary>
            <ol>
              {data.actualOrder.map((s) => (
                <li key={s.stopId}>
                  {data.stops.find((stop) => stop.id === s.stopId)?.label ??
                    s.stopId}{' '}
                  ·{' '}
                  {s.completedAt ??
                    'Historical timestamp unavailable; exact chronology unknown'}
                </li>
              ))}
            </ol>
          </details>
          <h3 className="font-semibold">Each consignment</h3>
          {data.consignments.map((c) => (
            <article
              aria-label={`Progress ${c.publicRef}`}
              className="space-y-2 rounded border p-3"
              key={c.id}
            >
              <h4 className="font-semibold">
                {c.publicRef} · {c.status}
              </h4>
              <p>Pickup: {c.pickupState.replace(/_/g, ' ').toLowerCase()}</p>
              {c.reviewRequired && (
                <p role="alert">
                  Quantity review required. Recorded quantities are provisional
                  until resolved.
                </p>
              )}
              <Quantities label="Actual loaded" value={c.loaded} />
              <Quantities label="Physically unloaded" value={c.unloaded} />
              <Quantities
                label="Not yet physically unloaded"
                value={c.remaining}
              />
              {c.splitState && (
                <p>
                  Split receipt progress:{' '}
                  {c.splitState.drops.filter((d) => d.receipt).length} /{' '}
                  {c.splitState.drops.length}. Capacity remains conservatively
                  reserved through the final drop, independently of other
                  consignments.
                </p>
              )}
              {c.splitState?.reconciliation && (
                <p>
                  Accounted shortage: {c.splitState.reconciliation.weightKg} kg
                  · {c.splitState.reconciliation.packageCount} packages.{' '}
                  {c.splitState.reconciliation.reason}. This is not a physical
                  unload.
                </p>
              )}
            </article>
          ))}
          <details>
            <summary className="min-h-11 cursor-pointer">
              Cargo by booked leg
            </summary>
            <p>
              Planning reservation and recorded quantities are separate.
              Recorded remainders use current audited measurements at preceding
              drops; they are not historical GPS telemetry or proof of receipt.
              Future unmeasured drops do not reduce cargo.
            </p>
            {data.legs.map((l) => (
              <article className="rounded border p-3" key={l.id}>
                <h4>
                  Leg {l.sequence + 1}:{' '}
                  {data.stops.find((s) => s.id === l.fromStopId)?.label} →{' '}
                  {data.stops.find((s) => s.id === l.toStopId)?.label}
                </h4>
                <p>
                  Reserved: {l.plannedWeightKg} kg · {l.plannedVolumeM3} m³ ·{' '}
                  {l.plannedPackageCount ?? 'Unknown'} packages
                </p>
                {l.recordedCargo.map((c) => (
                  <div key={c.consignmentId}>
                    <p>
                      {data.consignments.find(
                        (item) => item.id === c.consignmentId,
                      )?.publicRef ?? c.consignmentId}
                      {c.reviewRequired
                        ? ' · Provisional / review required'
                        : ''}
                    </p>
                    <Quantities
                      label="Recorded remainder after preceding drops"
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
