import {
  resolveTripAssignment,
  type AssignmentResolution,
  type TripResolution,
} from '@vt/api-contract/consignment-trip';

export type AssignmentView =
  AssignmentResolution | { state: 'SELLER_MANAGED'; assignment: null };
/** Only the previously validated exact-cargo/current-trip projection may supply display data. */
export function assignmentView(
  resolution: TripResolution,
  links: any[],
  trip: any,
  cargoStatus: string,
  sellerManaged: boolean,
): AssignmentView {
  if (sellerManaged) return { state: 'SELLER_MANAGED', assignment: null };
  if (String(cargoStatus).toUpperCase() === 'CANCELLED')
    return { state: 'CANCELLED', assignment: null };
  if (resolution.state === 'AMBIGUOUS')
    return { state: 'AMBIGUOUS', assignment: null };
  if (
    resolution.state === 'RESOLVED' &&
    new Set(
      links
        .filter((l) => l.trip?.id === resolution.tripId)
        .map((l) =>
          JSON.stringify({
            assignment: l.trip.assignment,
            history: l.trip.assignmentHistory,
            state: l.trip.assignmentResolution,
          }),
        ),
    ).size > 1
  )
    return { state: 'UNAVAILABLE', assignment: null };
  if (resolution.state !== 'RESOLVED' || !trip) {
    const cancelled =
      links.length > 0 &&
      links.every(
        (l) =>
          l.tripHistory?.length > 0 &&
          l.tripHistory.every((t: any) => t.status === 'CANCELLED'),
      );
    return {
      state: cancelled
        ? 'CANCELLED'
        : resolution.state === 'MISSING' &&
            links.length > 0 &&
            links.every(
              (l) => Array.isArray(l.tripHistory) && l.tripHistory.length === 0,
            )
          ? 'UNASSIGNED'
          : 'UNAVAILABLE',
      assignment: null,
    };
  }
  if (
    trip.id !== resolution.tripId ||
    ['UNAVAILABLE', 'AMBIGUOUS'].includes(trip.assignmentResolution)
  )
    return {
      state:
        trip.assignmentResolution === 'AMBIGUOUS' ? 'AMBIGUOUS' : 'UNAVAILABLE',
      assignment: null,
    };
  const result = resolveTripAssignment(
    trip.id,
    trip.status,
    trip.assignmentHistory ??
      (trip.assignment
        ? [trip.assignment]
        : trip.assignment === null
          ? []
          : undefined),
  );
  if (trip.assignmentResolution && result.state !== trip.assignmentResolution)
    return { state: 'UNAVAILABLE', assignment: null };
  if (result.state === 'AMBIGUOUS') return result;
  if (trip.assignment && result.assignment?.id !== trip.assignment.id)
    return { state: 'UNAVAILABLE', assignment: null };
  if (result.assignment && trip.assignment?.id !== result.assignment.id)
    return { state: 'UNAVAILABLE', assignment: null };
  if (
    result.assignment &&
    ['trip_id', 'driver_id', 'vehicle_id', 'status'].some(
      (key) => trip.assignment[key] !== (result.assignment as any)[key],
    )
  )
    return { state: 'UNAVAILABLE', assignment: null };
  return result;
}
export function assignmentLabel(view: AssignmentView | undefined): string {
  if (!view) return 'Assignment details unavailable';
  switch (view.state) {
    case 'SELLER_MANAGED':
      return 'Seller-managed delivery · declared details';
    case 'PENDING_ACK':
      return 'Assignment recorded · awaiting Driver acknowledgement';
    case 'ACKNOWLEDGED':
      return 'Assignment acknowledged';
    case 'COMPLETED':
      return 'Assignment completed';
    case 'CANCELLED':
      return 'Assignment cancelled or retired · no current assignment';
    case 'UNASSIGNED':
      return 'Awaiting assignment';
    case 'AMBIGUOUS':
      return 'Assignment unclear · refresh or contact support';
    default:
      return 'Assignment details unavailable';
  }
}
