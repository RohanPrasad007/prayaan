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
      aria-label={`${party} independent review`}
    >
      <h3 className="font-bold">{party} document review</h3>
      <p>{message}</p>
      {detail && ['reviewed', 'required', 'stale'].includes(state) && (
        <p>
          Server checked:{' '}
          <time dateTime={detail.manualReviewCheckedAt}>
            {detail.manualReviewCheckedAt}
          </time>
        </p>
      )}
      {detail && state === 'required' && (
        <>
          <p>
            Submit current required documents and request an independent
            platform review. Replacement, rejection or expiry can revoke a
            previous approval.
          </p>
          <a
            className="inline-flex min-h-11 items-center underline"
            href={`/${party === 'Driver' ? 'drivers' : 'vehicles'}/${encodeURIComponent(detail.id)}`}
          >
            View {party.toLowerCase()} documents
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
      aria-label="E-way dispatch readiness"
      className="space-y-3 rounded-card border border-line bg-white p-5"
    >
      <h2 className="text-lg font-bold">
        E-way evidence and document readiness
      </h2>
      <p>
        Party-supplied evidence and manual review are not government
        verification. Changing a vehicle requires the issuing party to update
        its bill in the official portal and submit replacement evidence.
      </p>
      <p>
        Legacy VERIFIED / APPROVED and simulated DEMO statuses do not establish
        independent review. These checks are a snapshot; the server rechecks
        before departure.
      </p>
      {query.isFetching ? (
        <p role="status">Refreshing current evidence…</p>
      ) : query.isError ? (
        <p role="alert">
          Could not refresh e-way evidence and document readiness. Reconnect and
          retry; previous evidence is not confirmed current.
        </p>
      ) : query.data ? (
        <>
          <ReviewStatus detail={query.data.driver} party="Driver" now={now} />
          <ReviewStatus detail={query.data.vehicle} party="Vehicle" now={now} />
          <p>
            Selected vehicle:{' '}
            {query.data.vehicle?.registration_number || 'Unavailable'}
          </p>
          {!query.data.consignments.length && (
            <p>No consignments on this trip.</p>
          )}
          {query.data.consignments.map((c) => {
            const bill = c.evidence.bills.find(
              (b) => b.decision_version === c.evidence.decision.version,
            );
            return (
              <article key={c.id} className="rounded border border-line p-3">
                <h3>Consignment {c.public_ref || c.id}</h3>
                <p>
                  {evidenceStatus(
                    c.evidence,
                    query.data.vehicle?.registration_number,
                    query.data.checkedAt,
                  )}
                </p>
                {bill && (
                  <p>
                    Bill {bill.bill_number} · {bill.vehicle_number} · Valid
                    until {bill.valid_until}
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
        Refresh e-way readiness
      </Button>
    </section>
  );
}
