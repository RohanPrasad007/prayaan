import { ApiError } from './errors.js';
import { bookingLocation } from './booking-location.js';
import { bookedLocationMatches } from './route-stop-linkage.js';
import type { SplitPlan } from './split-delivery-store.js';

/** Allocation identity and approved gate sequence survive every route revision. */
export function validateSplitRouteBindings(
  plans: readonly SplitPlan[],
  stops: readonly {
    kind: string;
    address: Record<string, unknown>;
    splitDropId?: string | null;
    split_drop_id?: string | null;
  }[],
  legs: readonly { consignmentIds: readonly string[] }[],
) {
  const approved = new Set(plans.flatMap((p) => p.drops.map((d) => d.id)));
  const boundIds = stops.flatMap((s) =>
    s.splitDropId || s.split_drop_id ? [s.splitDropId ?? s.split_drop_id!] : [],
  );
  if (
    new Set(boundIds).size !== boundIds.length ||
    boundIds.some((id) => !approved.has(id))
  )
    throw new ApiError(
      409,
      'SPLIT_ROUTE_MISMATCH',
      'Route allocation identities must belong to the current approved cargo',
    );
  for (const plan of plans) {
    let previous = -1;
    for (const drop of plan.drops) {
      const index = stops.findIndex(
          (s) => (s.splitDropId ?? s.split_drop_id) === drop.id,
        ),
        stop = stops[index];
      const booked = bookingLocation.safeParse(drop.address),
        actual = bookingLocation.safeParse(stop?.address);
      if (
        index <= previous ||
        !stop ||
        stop.kind !== 'DROP' ||
        !booked.success ||
        !actual.success ||
        !bookedLocationMatches(booked.data, actual.data) ||
        !legs[index - 1]?.consignmentIds.includes(plan.consignmentId)
      )
        throw new ApiError(
          409,
          'SPLIT_ROUTE_MISMATCH',
          'Every approved split gate must appear once, in order, while its cargo is onboard',
        );
      if (
        drop.sequence < plan.drops.length - 1 &&
        !legs[index]?.consignmentIds.includes(plan.consignmentId)
      )
        throw new ApiError(
          409,
          'SPLIT_ROUTE_MISMATCH',
          'The parent consignment stays onboard through its final allocated drop',
        );
      if (
        drop.sequence === plan.drops.length - 1 &&
        legs[index]?.consignmentIds.includes(plan.consignmentId)
      )
        throw new ApiError(
          409,
          'SPLIT_ROUTE_MISMATCH',
          'The approved final allocation must be the parent consignment’s final route drop',
        );
      previous = index;
    }
  }
}
