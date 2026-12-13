import { mobileApi } from './api/apiClient';

export interface PartyBill {
  id: string;
  decision_version: number;
  bill_number: string;
  invoice_reference: string;
  issued_at: string;
  valid_until: string;
  vehicle_number: string;
  status: string;
}
export interface PartyEway {
  decision: {
    applicability: 'UNDECIDED' | 'REQUIRED' | 'NOT_REQUIRED';
    version?: number;
    reason?: string;
  };
  bills: PartyBill[];
}
export interface TripEway {
  tripId: string;
  vehicleNumber?: string;
  manualReviewReady: boolean;
  consignments: { id: string; ref: string; evidence: PartyEway }[];
}
const validId = (id: string) =>
  /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(id);
export function ewayStatus(
  evidence: PartyEway,
  vehicleNumber?: string,
  now = Date.now(),
) {
  if (evidence.decision.applicability === 'NOT_REQUIRED')
    return `Not required: ${evidence.decision.reason || 'Seller recorded exemption'}`;
  if (evidence.decision.applicability !== 'REQUIRED')
    return 'EWAY_UNDECIDED — Ask the seller to record applicability.';
  const bill = evidence.bills.find(
    (b) => b.decision_version === evidence.decision.version,
  );
  if (!bill)
    return 'EWAY_REQUIRED — Ask the responsible party to supply current evidence.';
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
    vehicleNumber &&
    bill.vehicle_number.replace(/[^a-z0-9]/gi, '').toUpperCase() !==
      vehicleNumber.replace(/[^a-z0-9]/gi, '').toUpperCase()
  )
    return 'EWAY_VEHICLE_MISMATCH — Ask the issuing party for a bill matching the assigned vehicle.';
  if (bill.status !== 'MANUALLY_REVIEWED')
    return `EWAY_REQUIRED — ${bill.status.replace(/_/g, ' ')}; independent manual review required.`;
  return vehicleNumber
    ? 'Manually reviewed party evidence — server rechecks before pickup and departure.'
    : 'Manually reviewed party evidence — assigned vehicle match has not been checked here.';
}
export async function loadTripEway(tripId: string): Promise<TripEway> {
  if (!validId(tripId))
    throw new Error('Open e-way evidence from an assigned trip.');
  const assignments = await mobileApi.get<
    { trip_id: string; status: string }[]
  >('/api/v1/driver/assignments');
  if (
    !assignments.some(
      (a) =>
        a.trip_id === tripId &&
        ['PENDING_ACK', 'ACKNOWLEDGED', 'COMPLETED'].includes(a.status),
    )
  )
    throw new Error(
      'This trip is not assigned to your driver account. Refresh Shipments.',
    );
  const [trip, dash] = await Promise.all([
    mobileApi.get<{
      id: string;
      consignments: { id: string; public_ref?: string }[];
    }>(`/api/v1/trips/${tripId}`),
    mobileApi.get<{
      driver: { manualReviewReady: boolean };
      activeAssignment?: { trip_id: string };
      displayVehicle?: { registrationNumber: string };
    }>('/api/v1/driver/dashboard'),
  ]);
  if (trip.id !== tripId || !Array.isArray(trip.consignments))
    throw new Error('Trip evidence is unavailable. Refresh Shipments.');
  const consignments = await Promise.all(
    trip.consignments.map(async (c) => ({
      id: c.id,
      ref: c.public_ref || c.id,
      evidence: await mobileApi.get<PartyEway>(
        `/api/v1/consignments/${encodeURIComponent(c.id)}/eway`,
      ),
    })),
  );
  return {
    tripId,
    manualReviewReady: dash.driver.manualReviewReady === true,
    vehicleNumber:
      dash.activeAssignment?.trip_id === tripId
        ? dash.displayVehicle?.registrationNumber
        : undefined,
    consignments,
  };
}
export async function partyEvidenceUrl(
  tripId: string,
  consignmentId: string,
  billId: string,
) {
  // Reauthorize the assignment and re-fetch status on every open; never reuse signed URLs offline.
  const trip = await loadTripEway(tripId);
  const record = trip.consignments.find(
    (c) => c.id === consignmentId,
  )?.evidence;
  const bill = record?.bills.find(
    (b) => b.id === billId && b.decision_version === record.decision.version,
  );
  if (
    !bill ||
    !['PARTY_SUPPLIED', 'MANUALLY_REVIEWED'].includes(bill.status) ||
    Date.parse(bill.valid_until) <= Date.now() ||
    !Number.isFinite(Date.parse(bill.valid_until))
  )
    throw new Error(
      'Evidence changed, expired or is unavailable. Refresh this trip.',
    );
  const result = await mobileApi.get<{ signedReadUrl: string }>(
    `/api/v1/consignments/${encodeURIComponent(consignmentId)}/eway/${encodeURIComponent(billId)}/download`,
  );
  if (!result.signedReadUrl.startsWith('https://'))
    throw new Error('Private evidence link is unavailable. Retry.');
  return result.signedReadUrl;
}
