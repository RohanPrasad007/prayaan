import { ApiError } from './errors.js';
import { bookingLocation } from './booking-location-schema.js';

/** An assigned shipment's pickup is part of the booked route and quote. */
export function assertAssignedPickupUnchanged(
  booked: unknown,
  requested: unknown,
): void {
  if (requested === undefined) return;
  const original = bookingLocation.safeParse(booked);
  const next = bookingLocation.safeParse(requested);
  if (!original.success || !next.success) {
    throw new ApiError(409, 'PICKUP_LOCATION_CHANGED', 'Assigned pickup needs dispatch replanning');
  }
  const fields = [
    'city', 'locationName', 'address', 'state', 'pincode',
    'latitude', 'longitude', 'sourceLocationId', 'sourceLocationVersion',
  ] as const;
  const oldFields = original.data as Record<string, unknown>;
  const newFields = next.data as Record<string, unknown>;
  if (fields.some((field) => oldFields[field] !== newFields[field])) {
    throw new ApiError(409, 'PICKUP_LOCATION_CHANGED', 'Assigned pickup needs dispatch replanning');
  }
}
