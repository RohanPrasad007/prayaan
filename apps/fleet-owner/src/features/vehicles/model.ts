import type { DriverAssignment, Vehicle, FleetDocument } from '@/models';
export function matchingAssignments(
  vehicle: Vehicle,
  assignments: DriverAssignment[] | null,
) {
  return (
    assignments?.filter(
      (a) =>
        !['COMPLETED', 'CANCELLED', 'REASSIGNED'].includes(a.status) &&
        (a.vehicleId === vehicle.id ||
          (a.vehicleRegistration &&
            a.vehicleRegistration.replace(/[^a-z0-9]/gi, '').toUpperCase() ===
              vehicle.registrationNumber
                .replace(/[^a-z0-9]/gi, '')
                .toUpperCase())),
    ) ?? []
  );
}
export function effectiveAvailability(
  vehicle: Vehicle,
  assignments: DriverAssignment[] | null,
) {
  if (vehicle.status !== 'AVAILABLE') return vehicle.status;
  if (assignments === null) return null;
  if (matchingAssignments(vehicle, assignments).length) return 'ON_ASSIGNMENT';
  // The existing endpoint is capped at100; absence at that boundary is unknown.
  return assignments.length >= 100 ? null : 'AVAILABLE';
}
export function newestVehicles(vehicles: Vehicle[]) {
  const time = (v: Vehicle) =>
    Number.isFinite(Date.parse(v.createdAt))
      ? Date.parse(v.createdAt)
      : Number.NEGATIVE_INFINITY;
  return [...vehicles].sort(
    (a, b) =>
      time(b) - time(a) ||
      a.registrationNumber.localeCompare(b.registrationNumber) ||
      a.id.localeCompare(b.id),
  );
}
export function documentExpired(doc: FleetDocument, now = new Date()) {
  if (
    doc.verificationStatus === 'EXPIRED' ||
    doc.reviewState?.manualReview?.expired
  )
    return true;
  const expiry = doc.reviewState?.manualReview?.expiresOn ?? doc.expiresAt;
  if (!expiry) return false;
  const today = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
  return /^\d{4}-\d{2}-\d{2}$/.test(expiry)
    ? expiry < today
    : Number.isFinite(Date.parse(expiry)) && Date.parse(expiry) < now.getTime();
}
