'use client';
import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { Button } from '@vt/ui/components/button';
import { useAuth } from '@/context/AuthContext';
import { apiOwnerRepository } from '@/api/repositories/apiOwner.repository';
import { httpClient, generateIdempotencyKey } from '@/api/client/httpClient';
import {
  useWorkflowError,
  useWorkflowMessages,
} from '@/i18n/workflow-messages';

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
  const vt = useWorkflowMessages();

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
  if (trip.isError) return <p role="alert">{vt('mb29f10dab416')}</p>;
  const cargo = trip.data?.consignments.filter((c) => c.split_plan);
  if (!cargo?.length) return null;
  return (
    <section
      aria-label={vt('m77094d09701f')}
      className="space-y-4 rounded border p-4"
    >
      <h2 className="font-bold">{vt('m6a4d00eec8e5')}</h2>
      <p>{vt('m365a610a4bd7')}</p>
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
  const workflowError = useWorkflowError();

  const vt = useWorkflowMessages();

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
  if (query.isError) return <p role="alert">{vt('m89bc64c5829a')}</p>;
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
        {vt('m41dd276b9ef6')} {data.loaded?.weightKg ?? vt('mb37c7879f6c3')}{' '}
        {vt('m3fb505e73c76')} {data.loaded?.packageCount ?? vt('mb764cdc0eab7')}{' '}
        {vt('m4b2249b3ad8a')}
      </p>
      <p>
        {vt('mbbf233049516')} {data.remaining?.weightKg ?? vt('mb764cdc0eab7')}{' '}
        {vt('m3fb505e73c76')}{' '}
        {data.remaining?.packageCount ?? vt('mb764cdc0eab7')}{' '}
        {vt('m4b2249b3ad8a')}
      </p>
      {data.remaining?.items.map((i) => (
        <p key={i.orderItemId}>
          {vt('mf3e4352a5df6')} {i.orderItemId}: {i.quantity}
        </p>
      ))}
      {data.drops.map((d) => (
        <div className="rounded border p-2" key={d.id}>
          <p>
            {vt('mc8af9ae37a48')} {d.sequence + 1} ·{' '}
            {String(d.address.address ?? d.address.city)}
          </p>
          <p>
            {vt('m52d26f44d33f')} {d.plannedWeightKg} kg /{' '}
            {d.plannedPackageCount} {vt('m8831a54dd41c')}{' '}
            {d.measurement?.weightKg ?? vt('mb37c7879f6c3')} kg /{' '}
            {d.measurement?.packageCount ?? vt('mb764cdc0eab7')}{' '}
            {vt('m704d628f4466')} {d.measurement?.status ?? vt('m040f7884d3b5')}
          </p>
          {d.measurement?.items.map((i) => (
            <p key={i.orderItemId}>
              {i.orderItemId}: {i.quantity}
            </p>
          ))}
          <p>
            {vt('m3783bafb5235')}{' '}
            {d.receipt
              ? vt('m256e058a6592', { v0: d.receipt.verifiedAt })
              : vt('m331551b0de41')}
          </p>
          {d.measurement?.status === 'REVIEW_REQUIRED' && (
            <Button
              disabled={
                mutation.isPending || query.isFetching || note.trim().length < 5
              }
              onClick={() => mutation.mutate(d.measurement!.id)}
            >
              {vt('m95b4d80d3a27')} {d.sequence + 1} {vt('mf4a4999055d3')}
            </Button>
          )}
        </div>
      ))}
      <label className="block">
        {vt('m798b89c5b8de')}
        <textarea
          aria-label={vt('mf4947ec80712', { v0: cargo.public_ref })}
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
            {vt('m35ae34e68a8b')}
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
            {vt('m50b1412d324d')}
          </Button>
        </>
      )}
      {data.reconciliation && (
        <p>
          {vt('ma88df31af066')} {data.reconciliation.weightKg}{' '}
          {vt('m3fb505e73c76')} {data.reconciliation.packageCount}{' '}
          {vt('mb88299f42553')} {data.reconciliation.reason}
        </p>
      )}
      {mutation.isError && (
        <p role="alert">{workflowError(mutation.error.message)}</p>
      )}
      <Button
        variant="outline"
        disabled={mutation.isPending}
        onClick={() => void query.refetch()}
      >
        {vt('md12727ebf265')}
      </Button>
    </article>
  );
}
