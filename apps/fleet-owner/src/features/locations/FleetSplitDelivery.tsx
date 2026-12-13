import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Button } from '@vt/ui/components/button';
import { useAuth } from '@/context/AuthContext';
import { apiOwnerRepository } from '@/api/repositories/apiOwner.repository';
import { httpClient, generateIdempotencyKey } from '@/api/client/httpClient';
type Cargo = {
  id: string;
  public_ref: string;
  split_plan?: { id: string } | null;
};
type Measurement = {
  id: string;
  weightKg: string;
  packageCount: number;
  status: string;
  items: { orderItemId: string; quantity: string }[];
};
type State = {
  fingerprint: string;
  balanced: boolean;
  loaded: Measurement | null;
  remaining: {
    weightKg: string;
    packageCount: number;
    empty: boolean;
    items: { orderItemId: string; quantity: string }[];
  } | null;
  reconciliation: {
    weightKg: string;
    packageCount: number;
    reason: string;
  } | null;
  drops: {
    id: string;
    sequence: number;
    address: Record<string, unknown>;
    plannedWeightKg: string;
    plannedPackageCount: number;
    measurement: Measurement | null;
    receipt: { verifiedAt: string } | null;
  }[];
};
export function FleetSplitDelivery({ tripId }: { tripId: string }) {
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
      {...{ userId, businessId, tripId }}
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
  const trip = useQuery({
    queryKey: ['fleet', 'split-trip', userId, businessId, tripId],
    queryFn: async () => {
      const t = await httpClient.get<{
        owner_business_id: string;
        consignments: Cargo[];
      }>(`/api/v1/trips/${tripId}`);
      if (t.owner_business_id !== businessId)
        throw Error(
          'This trip does not belong to the selected Fleet business.',
        );
      return t;
    },
  });
  if (trip.isError)
    return (
      <p role="alert">
        Split delivery status unavailable for this Fleet business.
      </p>
    );
  const cargo = trip.data?.consignments.filter((c) => c.split_plan);
  if (!cargo?.length) return null;
  return (
    <section
      aria-label="Split delivery quantities"
      className="space-y-4 rounded border p-4"
    >
      <h2 className="font-bold">Split delivery · actual cargo and receipts</h2>
      <p>
        Capacity stays conservatively reserved through the last gate. A shortage
        record accounts for cargo; it never adds to physically unloaded totals.
      </p>
      {cargo.map((c) => (
        <SplitCargo key={c.id} {...{ tripId, userId, businessId }} cargo={c} />
      ))}
    </section>
  );
}
function SplitCargo({
  tripId,
  userId,
  businessId,
  cargo,
}: {
  tripId: string;
  userId: string;
  businessId: string;
  cargo: Cargo;
}) {
  const [note, setNote] = useState(''),
    [ack, setAck] = useState(false);
  const query = useQuery({
    queryKey: [
      'fleet',
      'split-execution',
      userId,
      businessId,
      tripId,
      cargo.id,
    ],
    queryFn: () =>
      httpClient.get<State>(
        `/api/v1/trips/${tripId}/consignments/${cargo.id}/split-execution`,
      ),
    refetchInterval: 15000,
  });
  const mutation = useMutation({
    mutationFn: async (eventId?: string) => {
      if (apiOwnerRepository.getActiveBusinessId() !== businessId)
        throw Error('Fleet business changed. Reopen this trip.');
      if (note.trim().length < 5)
        throw Error('Record a review explanation of at least five characters.');
      if (eventId)
        await httpClient.post(
          `/api/v1/trips/${tripId}/load-events/${eventId}/resolve`,
          { note: note.trim() },
        );
      else {
        if (!ack || !query.data)
          throw Error(
            'Explicitly acknowledge the complete displayed shortage.',
          );
        await httpClient.post(
          `/api/v1/trips/${tripId}/consignments/${cargo.id}/split-reconciliation`,
          {
            expectedFingerprint: query.data.fingerprint,
            reason: note.trim(),
            accountForShortage: true,
          },
          { idempotencyKey: generateIdempotencyKey('split-accounting') },
        );
      }
    },
    onSuccess: async () => {
      setAck(false);
      setNote('');
      await query.refetch();
    },
  });
  if (query.isError)
    return <p role="alert">Could not load current split measurements.</p>;
  const data = query.data;
  if (!data) return null;
  const lossReady =
    data.remaining &&
    !data.remaining.empty &&
    !data.reconciliation &&
    data.drops.every(
      (d) =>
        d.measurement &&
        ['RECORDED', 'RESOLVED'].includes(d.measurement.status),
    );
  return (
    <article className="space-y-3 rounded border p-3">
      <h3 className="font-bold">{cargo.public_ref}</h3>
      <p>
        Actual loaded: {data.loaded?.weightKg ?? 'Not recorded'} kg ·{' '}
        {data.loaded?.packageCount ?? 'Unknown'} packages.
      </p>
      <p>
        Not yet physically unloaded: {data.remaining?.weightKg ?? 'Unknown'} kg
        · {data.remaining?.packageCount ?? 'Unknown'} packages.
      </p>
      {data.remaining?.items.map((i) => (
        <p key={i.orderItemId}>
          Remaining {i.orderItemId}: {i.quantity}
        </p>
      ))}
      {data.drops.map((d) => (
        <div className="rounded border p-2" key={d.id}>
          <p>
            Drop {d.sequence + 1} ·{' '}
            {String(d.address.address ?? d.address.city)}
          </p>
          <p>
            Allocated {d.plannedWeightKg} kg / {d.plannedPackageCount} packages.
            Actual {d.measurement?.weightKg ?? 'Not recorded'} kg /{' '}
            {d.measurement?.packageCount ?? 'Unknown'} packages ·{' '}
            {d.measurement?.status ?? 'Not measured'}
          </p>
          {d.measurement?.items.map((i) => (
            <p key={i.orderItemId}>
              {i.orderItemId}: {i.quantity}
            </p>
          ))}
          <p>
            Receipt:{' '}
            {d.receipt ? `Receiver signed ${d.receipt.verifiedAt}` : 'Pending'}
          </p>
          {d.measurement?.status === 'REVIEW_REQUIRED' && (
            <Button
              disabled={
                mutation.isPending || query.isFetching || note.trim().length < 5
              }
              onClick={() => mutation.mutate(d.measurement!.id)}
            >
              Resolve drop {d.sequence + 1} variance with explanation
            </Button>
          )}
        </div>
      ))}
      <label className="block">
        Review / shortage explanation
        <textarea
          aria-label={`Split review explanation ${cargo.public_ref}`}
          value={note}
          onChange={(e) => {
            setNote(e.target.value);
            setAck(false);
          }}
          maxLength={1000}
          disabled={mutation.isPending}
          className="block w-full rounded border p-2"
        />
      </label>
      {lossReady && (
        <>
          <label className="block">
            <input
              type="checkbox"
              checked={ack}
              onChange={(e) => setAck(e.target.checked)}
            />{' '}
            I have reviewed every drop and explicitly account for the complete
            displayed physical remainder as shortage, separate from unloads.
          </label>
          <Button
            disabled={
              !ack ||
              note.trim().length < 5 ||
              mutation.isPending ||
              query.isFetching
            }
            onClick={() => mutation.mutate(undefined)}
          >
            Record exact remaining shortage
          </Button>
        </>
      )}
      {data.reconciliation && (
        <p>
          Accounted shortage: {data.reconciliation.weightKg} kg ·{' '}
          {data.reconciliation.packageCount} packages. Reason:{' '}
          {data.reconciliation.reason}
        </p>
      )}
      {mutation.isError && <p role="alert">{mutation.error.message}</p>}
      <Button
        variant="outline"
        disabled={mutation.isPending}
        onClick={() => void query.refetch()}
      >
        Refresh split progress
      </Button>
    </article>
  );
}
