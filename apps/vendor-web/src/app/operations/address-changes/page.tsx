'use client';
import { Suspense, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AddressChangeReview,
  addressLabel,
  type AddressChangeRequest,
  type AddressChangeDecision,
} from '@vt/ui/components/address-change-review';
import { Button } from '@vt/ui/components/button';
import { useWorkspace } from '@/features/workspace/workspace-context';
import { useAuth } from '@/features/auth/auth-context';
import { vtFetch } from '@/lib/api-client';
import {
  OperationalPin,
  type ConfirmedPin,
} from '@/features/locations/operational-pin';

export default function AddressChangesPage() {
  return (
    <Suspense fallback={<p>Loading address reviews…</p>}>
      <Workspace />
    </Suspense>
  );
}
function Workspace() {
  const { activeBusinessId, currentUser } = useWorkspace();
  const { user } = useAuth();
  const consignmentId = useSearchParams().get('consignmentId') ?? '';
  return (
    <ReviewWorkspace
      key={`${user?.id}:${activeBusinessId}:${consignmentId}`}
      businessId={activeBusinessId}
      userId={user?.id ?? ''}
      consignmentId={consignmentId}
      canDecide={currentUser.membership?.role === 'OWNER'}
    />
  );
}
function ReviewWorkspace({
  businessId,
  userId,
  consignmentId,
  canDecide,
}: {
  businessId: string;
  userId: string;
  consignmentId: string;
  canDecide: boolean;
}) {
  const client = useQueryClient();
  const [reason, setReason] = useState(''),
    [city, setCity] = useState(''),
    [address, setAddress] = useState('');
  const [pin, setPin] = useState<ConfirmedPin>();
  const [side, setSide] = useState<'ORIGIN' | 'DESTINATION'>('DESTINATION');
  const key = ['vendor', 'address-changes', userId, businessId];
  const proposals = useQuery({
    queryKey: key,
    enabled: Boolean(userId && businessId),
    refetchInterval: 30000,
    queryFn: async () =>
      (
        await vtFetch<AddressChangeRequest[]>(
          `/api/v1/businesses/${businessId}/destination-changes`,
        )
      ).data,
  });
  const context = useQuery({
    queryKey: [...key, 'context', consignmentId],
    enabled: Boolean(userId && businessId && consignmentId),
    queryFn: async () =>
      (
        await vtFetch<{
          id: string;
          version: number;
          status: string;
          buyer_business_id: string;
          seller_business_id: string;
          origin: Record<string, unknown>;
          destination: Record<string, unknown>;
        }>(
          `/api/v1/consignments/${encodeURIComponent(consignmentId)}/address-context`,
          { params: { businessId } },
        )
      ).data,
  });
  const locationSide =
    context.data?.seller_business_id === businessId &&
    context.data?.buyer_business_id !== businessId
      ? 'ORIGIN'
      : side;
  const refresh = async () => {
    await Promise.all([
      client.invalidateQueries({ queryKey: key }),
      client.invalidateQueries({
        queryKey: ['vendor', 'orders', userId, businessId],
      }),
      client.invalidateQueries({
        queryKey: ['vendor', 'order', userId, businessId],
      }),
    ]);
  };
  const decision = useMutation({
    mutationFn: ({ id, input }: { id: string; input: AddressChangeDecision }) =>
      vtFetch(`/api/v1/destination-changes/${id}/decisions`, {
        method: 'POST',
        body: JSON.stringify(input),
      }),
    onSuccess: refresh,
    onError: refresh,
  });
  const proposal = useMutation({
    mutationFn: () => {
      const destination = pin;
      if (!destination || !context.data)
        throw new Error(
          'Choose a confirmed delivery gate and reload the booking.',
        );
      return vtFetch(
        `/api/v1/consignments/${consignmentId}/${locationSide === 'ORIGIN' ? 'origin-changes' : 'destination-changes'}`,
        {
          method: 'POST',
          body: JSON.stringify({
            expectedConsignmentVersion: context.data.version,
            [locationSide === 'ORIGIN' ? 'origin' : 'destination']: destination,
            reason: reason.trim(),
          }),
        },
      );
    },
    onSuccess: async () => {
      setReason('');
      setPin(undefined);
      await refresh();
    },
    onError: refresh,
  });
  const error =
    decision.error ?? proposal.error ?? proposals.error ?? context.error;
  return (
    <main className="mx-auto max-w-4xl space-y-5 p-6">
      <h1 className="text-2xl font-bold">Booked gate changes</h1>
      <p>
        Reviews belong to the selected business. Saved-location edits never move
        an existing booking. Cancel any predeparture Driver assignment first;
        changes after handover or loading are blocked.
      </p>
      <Button variant="outline" onClick={() => void refresh()}>
        Refresh reviews
      </Button>
      {error && (
        <p role="alert">
          {error instanceof Error
            ? error.message
            : 'Could not update address reviews. Refresh and try again.'}
        </p>
      )}
      {context.data &&
        (context.data.buyer_business_id === businessId ||
          context.data.seller_business_id === businessId) &&
        canDecide &&
        ['PENDING', 'READY', 'ASSIGNED'].includes(context.data.status) && (
          <form
            className="space-y-3 rounded-lg border p-4"
            onSubmit={(e) => {
              e.preventDefault();
              proposal.mutate();
            }}
          >
            <h2 className="font-semibold">Propose a different booked gate</h2>
            <label className="block">
              Gate to correct
              <select
                className="block rounded border p-2"
                value={locationSide}
                onChange={(e) => {
                  setSide(e.target.value as 'ORIGIN' | 'DESTINATION');
                  setPin(undefined);
                }}
              >
                {context.data.buyer_business_id === businessId && (
                  <option value="DESTINATION">Delivery gate (buyer)</option>
                )}
                {context.data.seller_business_id === businessId && (
                  <option value="ORIGIN">Pickup gate (seller)</option>
                )}
              </select>
            </label>
            <p>
              Current:{' '}
              {addressLabel(
                locationSide === 'ORIGIN'
                  ? context.data.origin
                  : context.data.destination,
              )}
            </p>
            <label className="block">
              City
              <input
                className="block rounded border p-2"
                value={city}
                onChange={(e) => {
                  setCity(e.target.value);
                  setPin(undefined);
                }}
              />
            </label>
            <label className="block">
              Gate address
              <input
                className="block w-full rounded border p-2"
                value={address}
                onChange={(e) => {
                  setAddress(e.target.value);
                  setPin(undefined);
                }}
              />
            </label>
            {
              <OperationalPin
                key={locationSide}
                city={city}
                address={address}
                kind={
                  locationSide === 'ORIGIN' ? 'PICKUP_GATE' : 'DELIVERY_GATE'
                }
                value={pin}
                onChange={setPin}
                onAddressChange={(gate) => {
                  setCity(gate.city);
                  setAddress(gate.address);
                  setPin(gate.pin);
                }}
              />
            }
            <label className="block">
              Reason (20–1,000 characters)
              <textarea
                className="block w-full rounded border p-2"
                required
                minLength={20}
                maxLength={1000}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
            </label>
            <p>
              This starts approval. Applying it withdraws affected freight
              quotes, clears the route and ETA, revokes unused pickup codes and
              requires e-way review again. Existing bank records remain history.
            </p>
            <Button
              disabled={proposal.isPending || !pin || reason.trim().length < 20}
            >
              Submit for business approvals
            </Button>
          </form>
        )}
      {proposals.isPending && <p>Loading selected business reviews…</p>}
      {proposals.data?.length === 0 && (
        <p>No delivery gate change requests for this business.</p>
      )}
      {proposals.data?.map((request) => (
        <AddressChangeReview
          key={`${request.id}:${request.version}`}
          request={request}
          businessId={businessId}
          canDecide={canDecide}
          busy={decision.isPending}
          onDecision={(id, input) => decision.mutate({ id, input })}
        />
      ))}
    </main>
  );
}
