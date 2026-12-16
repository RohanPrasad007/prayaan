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
import {
  useWorkflowError,
  useWorkflowMessages,
} from '@/i18n/workflow-messages';

export default function AddressChangesPage() {
  const vt = useWorkflowMessages();

  return (
    <Suspense fallback={<p>{vt('m902bea2b583f')}</p>}>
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
  const workflowError = useWorkflowError();

  const vt = useWorkflowMessages();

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
      <h1 className="text-2xl font-bold">{vt('m6da7cf9b0de1')}</h1>
      <p>{vt('m2b264209bf8b')}</p>
      <Button variant="outline" onClick={() => void refresh()}>
        {vt('md7467d67176d')}
      </Button>
      {error && (
        <p role="alert">
          {error instanceof Error ? workflowError(error) : vt('m19dd6e935aab')}
        </p>
      )}
      {reset.isSuccess && audit.data?.stops.length === 0 && (
        <p role="status">{vt('m1b05e62f6f66')}</p>
      )}
      {audit.data && (
        <section className="space-y-3 rounded-lg border p-4">
          <h2 className="font-semibold">{vt('m644c7346369d')}</h2>
          <p>
            {vt('m4905a9a15afb')} {audit.data.trip.version} ·{' '}
            {audit.data.linkage.status} {audit.data.linkage.code}
          </p>
          {audit.data.cargo.map((c) => (
            <p key={c.id} className="text-sm">
              {c.id}: {addressLabel(c.origin)} → {addressLabel(c.destination)}.{' '}
              {c.coordinatesUnverified
                ? vt('mc2dae851f8d4')
                : vt('m83a8bf31bdbd')}
            </p>
          ))}
          <details>
            <summary>{vt('m20087602cce9')}</summary>
            {audit.data.stops.map((s) => (
              <p key={s.id}>
                {s.sequence + 1}. {s.kind}: {addressLabel(s.address)} ·{' '}
                {String(s.address.latitude ?? vt('me72cf3e616b4'))},{' '}
                {String(s.address.longitude ?? vt('me4991e37d81c'))}
              </p>
            ))}
          </details>
          <p>
            {vt('m7de481e23979')} {audit.data.revisions.length}
            {vt('m3117dc22b33d')}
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
                  {vt('mf96404674470')}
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
                  {vt('m3c4a64399ae0')}
                </label>
                <Button
                  variant="destructive"
                  disabled={
                    reset.isPending ||
                    !acknowledged ||
                    reason.trim().length < 20
                  }
                >
                  {vt('m92984ce72ab6')}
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
                <h2 className="font-semibold">{vt('ma7bc7044861c')}</h2>
                <p>
                  {vt('m70e62be5b115')} {audit.data.trip.planned_start_at} →{' '}
                  {audit.data.trip.planned_end_at}
                  {vt('mb7df6f11c5e4')}
                </p>
                <label className="block">
                  {vt('mc293737927a1')}
                  <input
                    className="block rounded border p-2"
                    type="datetime-local"
                    required
                    value={windowStart}
                    onChange={(e) => setWindowStart(e.target.value)}
                  />
                </label>
                <label className="block">
                  {vt('m43b47cdb7a9e')}
                  <input
                    className="block rounded border p-2"
                    type="datetime-local"
                    required
                    value={windowEnd}
                    onChange={(e) => setWindowEnd(e.target.value)}
                  />
                </label>
                <label className="block">
                  {vt('ma37577e69f23')}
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
                  {vt('mad45a4b7ee3b')}
                </label>
                <Button
                  disabled={
                    rewindow.isPending ||
                    !windowAcknowledged ||
                    windowReason.trim().length < 20
                  }
                >
                  {vt('m126c3bd705a5')}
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
      {reviews.isPending && <p>{vt('m3ee707a2455b')}</p>}
      {reviews.data?.length === 0 && <p>{vt('m8b628d49da94')}</p>}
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
