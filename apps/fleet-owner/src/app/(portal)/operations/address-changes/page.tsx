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
import { useAuth } from '@/context/AuthContext';
import { apiOwnerRepository } from '@/api/repositories/apiOwner.repository';
import { httpClient } from '@/api/client/httpClient';
import { CorrectedTripPlanner } from '@/features/locations/CorrectedTripPlanner';

export default function AddressChangesPage() {
  return (
    <Suspense fallback={<p>Loading gate reviews…</p>}>
      <Workspace />
    </Suspense>
  );
}
function Workspace() {
  const { session } = useAuth();
  const businessId = apiOwnerRepository.getActiveBusinessId() ?? '';
  const userId = session?.user?.userId ?? session?.userId ?? '';
  const tripId = useSearchParams().get('tripId') ?? '';
  return (
    <Reviews
      key={`${userId}:${businessId}:${tripId}`}
      businessId={businessId}
      userId={userId}
      tripId={tripId}
    />
  );
}
interface RouteAudit {
  trip: {
    id: string;
    version: number;
    status: string;
    planned_vehicle_id: string | null;
    planned_start_at: string;
    planned_end_at: string;
  };
  linkage: { status: string; code?: string };
  cargo: {
    id: string;
    origin: Record<string, unknown>;
    destination: Record<string, unknown>;
    coordinatesUnverified: boolean;
  }[];
  revisions: { id: string; previous_trip_version: number; reason: string }[];
  stops: {
    id: string;
    sequence: number;
    kind: string;
    address: Record<string, unknown>;
  }[];
}
function Reviews({
  businessId,
  userId,
  tripId,
}: {
  businessId: string;
  userId: string;
  tripId: string;
}) {
  const client = useQueryClient();
  const [reason, setReason] = useState(''),
    [acknowledged, setAcknowledged] = useState(false);
  const [windowStart, setWindowStart] = useState(''),
    [windowEnd, setWindowEnd] = useState(''),
    [windowReason, setWindowReason] = useState(''),
    [windowAcknowledged, setWindowAcknowledged] = useState(false);
  const key = ['fleet', 'address-changes', userId, businessId];
  const reviews = useQuery({
    queryKey: key,
    enabled: Boolean(userId && businessId),
    refetchInterval: 30000,
    queryFn: () =>
      httpClient.get<AddressChangeRequest[]>(
        `/api/v1/businesses/${businessId}/destination-changes`,
      ),
  });
  const audit = useQuery({
    queryKey: [...key, 'route-audit', tripId],
    enabled: Boolean(userId && businessId && tripId),
    queryFn: () =>
      httpClient.get<RouteAudit>(
        `/api/v1/trips/${encodeURIComponent(tripId)}/route/address-audit`,
        { params: { businessId } },
      ),
  });
  const refresh = () => client.invalidateQueries({ queryKey: key });
  const decision = useMutation({
    mutationFn: ({ id, input }: { id: string; input: AddressChangeDecision }) =>
      httpClient.post(`/api/v1/destination-changes/${id}/decisions`, input),
    onSuccess: refresh,
    onError: refresh,
  });
  const reset = useMutation({
    mutationFn: () =>
      httpClient.post(`/api/v1/trips/${tripId}/route/remediate`, {
        expectedTripVersion: audit.data?.trip.version,
        businessId,
        reason: reason.trim(),
        acknowledgeInvalidation: acknowledged,
      }),
    onSuccess: refresh,
    onError: refresh,
  });
  const rewindow = useMutation({
    mutationFn: () =>
      httpClient.post(`/api/v1/trips/${tripId}/route/correction-window`, {
        expectedTripVersion: audit.data?.trip.version,
        businessId,
        plannedStartAt: new Date(windowStart).toISOString(),
        plannedEndAt: new Date(windowEnd).toISOString(),
        reason: windowReason.trim(),
        acknowledgeInvalidation: windowAcknowledged,
      }),
    onSuccess: refresh,
    onError: refresh,
  });
  const error =
    reviews.error ??
    audit.error ??
    decision.error ??
    reset.error ??
    rewindow.error;
  return (
    <main className="mx-auto max-w-4xl space-y-5 p-6">
      <h1 className="text-2xl font-bold">Gate reviews and route correction</h1>
      <p>
        Only the selected business owner can approve. Cancel a predeparture
        assignment first. Loaded cargo, completed history and live trips cannot
        be corrected here.
      </p>
      <Button variant="outline" onClick={() => void refresh()}>
        Refresh reviews
      </Button>
      {error && (
        <p role="alert">
          {error instanceof Error ? error.message : 'Could not update reviews.'}
        </p>
      )}
      {reset.isSuccess && audit.data?.stops.length === 0 && (
        <p role="status">
          Route archived and cleared. Recalculate and accept freight, then
          create and review a fresh road route before assigning.
        </p>
      )}
      {audit.data && (
        <section className="space-y-3 rounded-lg border p-4">
          <h2 className="font-semibold">Exact booking and route audit</h2>
          <p>
            Trip version {audit.data.trip.version} · {audit.data.linkage.status}{' '}
            {audit.data.linkage.code}
          </p>
          {audit.data.cargo.map((c) => (
            <p key={c.id} className="text-sm">
              {c.id}: {addressLabel(c.origin)} → {addressLabel(c.destination)}.{' '}
              {c.coordinatesUnverified
                ? 'Unverified coordinates: no pin will be inferred.'
                : 'User-confirmed booked gates.'}
            </p>
          ))}
          <details>
            <summary>Saved route stops</summary>
            {audit.data.stops.map((s) => (
              <p key={s.id}>
                {s.sequence + 1}. {s.kind}: {addressLabel(s.address)} ·{' '}
                {String(s.address.latitude ?? 'no latitude')},{' '}
                {String(s.address.longitude ?? 'no longitude')}
              </p>
            ))}
          </details>
          <p>
            Prior correction revisions: {audit.data.revisions.length}. Reset
            preserves old stops, provider geometry, memberships and measurements
            in the audit; it does not move booked gates.
          </p>
          {audit.data.trip.status === 'PLANNED' &&
            audit.data.stops.length > 0 && (
              <form
                className="space-y-3"
                onSubmit={(e) => {
                  e.preventDefault();
                  reset.mutate();
                }}
              >
                <label className="block">
                  Correction reason
                  <textarea
                    className="block w-full rounded border p-2"
                    required
                    minLength={20}
                    maxLength={1000}
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                  />
                </label>
                <label className="flex gap-2">
                  <input
                    type="checkbox"
                    checked={acknowledged}
                    onChange={(e) => setAcknowledged(e.target.checked)}
                  />
                  I acknowledge route, ETA, freight and unused pickup-code
                  invalidation. Booked locations and payment history remain
                  unchanged.
                </label>
                <Button
                  variant="destructive"
                  disabled={
                    reset.isPending ||
                    !acknowledged ||
                    reason.trim().length < 20
                  }
                >
                  Archive and reset predeparture route
                </Button>
              </form>
            )}
        </section>
      )}
      {audit.data?.trip.status === 'PLANNED' &&
        audit.data.revisions.length > 0 && (
          <>
            {audit.data.stops.length === 0 && (
              <form
                className="space-y-3 rounded-lg border p-4"
                onSubmit={(e) => {
                  e.preventDefault();
                  rewindow.mutate();
                }}
              >
                <h2 className="font-semibold">
                  Review the corrected trip window
                </h2>
                <p>
                  Current window: {audit.data.trip.planned_start_at} →{' '}
                  {audit.data.trip.planned_end_at}. Keep it if sufficient, or
                  set a future window before saving the new route.
                </p>
                <label className="block">
                  New departure
                  <input
                    className="block rounded border p-2"
                    type="datetime-local"
                    required
                    value={windowStart}
                    onChange={(e) => setWindowStart(e.target.value)}
                  />
                </label>
                <label className="block">
                  New arrival limit
                  <input
                    className="block rounded border p-2"
                    type="datetime-local"
                    required
                    value={windowEnd}
                    onChange={(e) => setWindowEnd(e.target.value)}
                  />
                </label>
                <label className="block">
                  Window review reason
                  <textarea
                    className="block w-full rounded border p-2"
                    required
                    minLength={20}
                    maxLength={1000}
                    value={windowReason}
                    onChange={(e) => setWindowReason(e.target.value)}
                  />
                </label>
                <label className="flex gap-2">
                  <input
                    type="checkbox"
                    checked={windowAcknowledged}
                    onChange={(e) => setWindowAcknowledged(e.target.checked)}
                  />
                  I reviewed the new window for the corrected shipment. This
                  does not alter booked contacts, payment or measurement
                  history.
                </label>
                <Button
                  disabled={
                    rewindow.isPending ||
                    !windowAcknowledged ||
                    windowReason.trim().length < 20
                  }
                >
                  Save reviewed trip window
                </Button>
              </form>
            )}
            <CorrectedTripPlanner
              key={`${audit.data.trip.id}:${audit.data.trip.version}`}
              businessId={businessId}
              userId={userId}
              audit={audit.data}
              refresh={refresh}
            />
          </>
        )}
      {reviews.isPending && <p>Loading selected business reviews…</p>}
      {reviews.data?.length === 0 && (
        <p>No delivery gate change requests for this business.</p>
      )}
      {reviews.data?.map((request) => (
        <AddressChangeReview
          key={`${request.id}:${request.version}`}
          request={request}
          businessId={businessId}
          busy={decision.isPending}
          onDecision={(id, input) => decision.mutate({ id, input })}
        />
      ))}
    </main>
  );
}
