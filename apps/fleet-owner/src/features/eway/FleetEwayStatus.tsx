'use client';
import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import type { FleetDriverDetail, FleetVehicleDetail } from '@vt/api-contract';
import { Button } from '@vt/ui/components/button';
import { useAuth } from '@/context/AuthContext';
import { apiOwnerRepository } from '@/api/repositories/apiOwner.repository';
import { httpClient } from '@/api/client/httpClient';
import {
  assertReviewIdentity,
  reviewState,
  type ReviewDetail,
} from './documentReadiness';
import {
  useWorkflowMessages,
  useWorkflowPresentation,
} from '@/i18n/workflow-messages';

interface Bill {
  id: string;
  decision_version: number;
  bill_number: string;
  vehicle_number: string;
  status: string;
  issued_at: string;
  valid_until: string;
}
interface Evidence {
  decision: { applicability: string; version?: number; reason?: string };
  bills: Bill[];
}
interface Trip {
  id: string;
  owner_business_id: string;
  planned_vehicle_id?: string;
  consignments: { id: string; public_ref?: string }[];
  assignments: { status: string; driver_id: string; vehicle_id: string }[];
}
function assignedResources(trip: Trip) {
  const current = trip.assignments.filter((a) =>
    ['PENDING_ACK', 'ACKNOWLEDGED'].includes(a.status),
  );
  if (current.length > 1)
    throw new Error('Multiple current assignments. Refresh before dispatch.');
  return {
    driverId: current[0]?.driver_id || null,
    vehicleId: current[0]?.vehicle_id || trip.planned_vehicle_id || null,
  };
}

function ReviewStatus({
  detail,
  party,
  now,
}: {
  detail: ReviewDetail | null;
  party: 'Driver' | 'Vehicle';
  now: number;
}) {
  const workflowText = useWorkflowPresentation();

  const vt = useWorkflowMessages();

  const state = reviewState(detail, now);
  const message =
    state === 'reviewed'
      ? `${party}: independently reviewed as of the server check below.`
      : state === 'required'
        ? `MANUAL_DOCUMENT_REVIEW_REQUIRED — ${party} documents need current independent review.`
        : state === 'missing'
          ? `${party} not assigned. Assign ${party === 'Driver' ? 'a driver' : 'a vehicle'} before dispatch.`
          : state === 'stale'
            ? `${party} review check is out of date. Refresh before dispatch.`
            : `${party} review status unavailable. Refresh or ask platform support; do not infer approval from legacy or simulated status.`;
  return (
    <article
      className="rounded border border-line p-3"
      aria-label={vt('mc7894aa768ec', { v0: party })}
    >
      <h3 className="font-bold">
        {party} {vt('m4a7333bb9aba')}
      </h3>
      <p>{workflowText(message)}</p>
      {detail && ['reviewed', 'required', 'stale'].includes(state) && (
        <p>
          {vt('m716dfaa86f19')}{' '}
          <time dateTime={detail.manualReviewCheckedAt}>
            {detail.manualReviewCheckedAt}
          </time>
        </p>
      )}
      {detail && state === 'required' && (
        <>
          <p>{vt('m70b99915a70f')}</p>
          <a
            className="inline-flex min-h-11 items-center underline"
            href={`/${party === 'Driver' ? 'drivers' : 'vehicles'}/${encodeURIComponent(detail.id)}`}
          >
            {vt('mdcc839a4015c')} {party.toLowerCase()} {vt('m9b16b44d0e0a')}
          </a>
        </>
      )}
    </article>
  );
}
export function evidenceStatus(
  e: Evidence,
  vehicle?: string,
  now = Date.now(),
) {
  if (e.decision.applicability === 'NOT_REQUIRED')
    return `Not required: ${e.decision.reason || 'Seller exemption recorded'}`;
  if (e.decision.applicability !== 'REQUIRED')
    return 'EWAY_UNDECIDED — Seller must record applicability.';
  const bill = e.bills.find((b) => b.decision_version === e.decision.version);
  if (!bill)
    return 'EWAY_REQUIRED — Issuing party must supply current evidence.';
  if (bill.status === 'CANCELLED')
    return 'EWAY_REQUIRED — Bill cancelled; replacement required.';
  if (
    !Number.isFinite(Date.parse(bill.valid_until)) ||
    Date.parse(bill.valid_until) <= now
  )
    return 'EWAY_REQUIRED — Evidence expired; replacement required.';
  if (
    !Number.isFinite(Date.parse(bill.issued_at)) ||
    Date.parse(bill.issued_at) > now
  )
    return 'EWAY_REQUIRED — Evidence is not valid yet.';
  if (
    vehicle &&
    bill.vehicle_number.replace(/[^a-z0-9]/gi, '').toUpperCase() !==
      vehicle.replace(/[^a-z0-9]/gi, '').toUpperCase()
  )
    return 'EWAY_VEHICLE_MISMATCH — Ask the issuing party to update the bill in the official portal and supply a new record.';
  if (bill.status !== 'MANUALLY_REVIEWED')
    return `EWAY_REQUIRED — ${bill.status.replace(/_/g, ' ')}; independent manual review required.`;
  return vehicle
    ? 'Manually reviewed party evidence; server rechecks before departure.'
    : 'Manually reviewed party evidence; assigned vehicle match unavailable.';
}
export function FleetEwayStatus({ tripId }: { tripId: string }) {
  const { session } = useAuth();
  const userId = session?.user?.userId ?? session?.userId ?? '';
  const businessId = apiOwnerRepository.getActiveBusinessId() || '';
  return userId &&
    businessId &&
    /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(tripId) ? (
    <ScopedStatus
      key={`${userId}:${businessId}:${tripId}`}
      {...{ userId, businessId, tripId }}
    />
  ) : null;
}
function ScopedStatus({
  userId,
  businessId,
  tripId,
}: {
  userId: string;
  businessId: string;
  tripId: string;
}) {
  const workflowText = useWorkflowPresentation();

  const vt = useWorkflowMessages();

  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  const query = useQuery({
    queryKey: ['fleet', 'eway', userId, businessId, tripId],
    queryFn: async () => {
      const readTrip = () =>
        httpClient.get<Trip>(`/api/v1/trips/${encodeURIComponent(tripId)}`, {
          cache: 'no-store',
        });
      const trip = await readTrip();
      if (trip.id !== tripId || trip.owner_business_id !== businessId)
        throw new Error('Trip is not in this fleet workspace.');
      const { vehicleId, driverId } = assignedResources(trip);
      const [vehicle, driver, consignments] = await Promise.all([
        vehicleId
          ? httpClient.get<FleetVehicleDetail>(
              `/api/v1/vehicles/${encodeURIComponent(vehicleId)}`,
              { cache: 'no-store' },
            )
          : null,
        driverId
          ? httpClient.get<FleetDriverDetail>(
              `/api/v1/drivers/${encodeURIComponent(driverId)}`,
              { cache: 'no-store' },
            )
          : null,
        Promise.all(
          trip.consignments.map(async (c) => ({
            ...c,
            evidence: await httpClient.get<Evidence>(
              `/api/v1/consignments/${encodeURIComponent(c.id)}/eway`,
              { cache: 'no-store' },
            ),
          })),
        ),
      ]);
      if (vehicle && vehicleId)
        assertReviewIdentity(vehicle, vehicleId, businessId);
      if (driver && driverId)
        assertReviewIdentity(driver, driverId, businessId);
      // Do not publish a readiness snapshot for resources replaced during these reads.
      const latestTrip = await readTrip();
      if (
        latestTrip.id !== tripId ||
        latestTrip.owner_business_id !== businessId ||
        JSON.stringify(assignedResources(latestTrip)) !==
          JSON.stringify({ driverId, vehicleId }) ||
        JSON.stringify(latestTrip.consignments.map((c) => c.id).sort()) !==
          JSON.stringify(trip.consignments.map((c) => c.id).sort())
      )
        throw new Error(
          'Assignment changed during refresh. Refresh before dispatch.',
        );
      if (apiOwnerRepository.getActiveBusinessId() !== businessId)
        throw new Error('Fleet workspace changed. Reopen this trip.');
      return { vehicle, driver, consignments, checkedAt: Date.now() };
    },
    retry: false,
    gcTime: 0,
    staleTime: 0,
    refetchOnMount: 'always',
    refetchInterval: 60000,
  });
  return (
    <section
      aria-label={vt('m66159892482d')}
      className="space-y-3 rounded-card border border-line bg-white p-5"
    >
      <h2 className="text-lg font-bold">{vt('m62034884b802')}</h2>
      <p>{vt('m0be6d7a7e8e4')}</p>
      <p>{vt('m9646227e02c8')}</p>
      {query.isFetching ? (
        <p role="status">{vt('me9763102bf82')}</p>
      ) : query.isError ? (
        <p role="alert">{vt('m7abc93b53313')}</p>
      ) : query.data ? (
        <>
          <ReviewStatus detail={query.data.driver} party="Driver" now={now} />
          <ReviewStatus detail={query.data.vehicle} party="Vehicle" now={now} />
          <p>
            {vt('m704cb5294e1c')}{' '}
            {query.data.vehicle?.registration_number || vt('mca1844969742')}
          </p>
          {!query.data.consignments.length && <p>{vt('m6ea5c2e26449')}</p>}
          {query.data.consignments.map((c) => {
            const bill = c.evidence.bills.find(
              (b) => b.decision_version === c.evidence.decision.version,
            );
            return (
              <article key={c.id} className="rounded border border-line p-3">
                <h3>
                  {vt('mb7b3ed2060cd')} {c.public_ref || c.id}
                </h3>
                <p>
                  {workflowText(
                    evidenceStatus(
                      c.evidence,
                      query.data.vehicle?.registration_number,
                      query.data.checkedAt,
                    ),
                  )}
                </p>
                {bill && (
                  <p>
                    {vt('me51783b4d768')} {bill.bill_number} ·{' '}
                    {bill.vehicle_number} {vt('mfaec34af1234')}{' '}
                    {bill.valid_until}
                  </p>
                )}
              </article>
            );
          })}
        </>
      ) : null}
      <Button
        variant="outline"
        disabled={query.isFetching}
        onClick={() => void query.refetch()}
      >
        {vt('md78481330c3b')}
      </Button>
    </section>
  );
}
