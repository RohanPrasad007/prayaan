import { bookingLocation, type BookingLocation } from './booking-location.js';
import { ApiError } from './http.js';

type Stop = {
  kind: 'PICKUP' | 'DROP' | 'WAYPOINT';
  address: Record<string, unknown>;
};
type Cargo = { id: string; origin: unknown; destination: unknown };

function normalized(value: string | undefined): string | undefined {
  return value?.trim().replace(/\s+/g, ' ').toLocaleLowerCase('en-IN');
}

export function bookedLocationMatches(
  booked: BookingLocation,
  stop: BookingLocation,
): boolean {
  const bookedRecord = booked as Record<string, unknown>;
  const stopRecord = stop as Record<string, unknown>;
  for (const key of ['sourceLocationId', 'sourceLocationVersion'] as const) {
    if (bookedRecord[key] !== stopRecord[key]) return false;
  }
  for (const key of ['city', 'address', 'state', 'pincode'] as const) {
    if (
      booked[key] !== undefined &&
      normalized(booked[key]) !== normalized(stop[key])
    )
      return false;
  }
  if (booked.latitude !== undefined || booked.longitude !== undefined) {
    if (stop.latitude === undefined || stop.longitude === undefined)
      return false;
    if (
      Math.abs(booked.latitude! - stop.latitude) > 0.000001 ||
      Math.abs(booked.longitude! - stop.longitude) > 0.000001
    )
      return false;
  }
  return true;
}

/** Guard the booked pickup/drop identity before route cost or stop rows are persisted. */
export function validateRouteStopLinkage(
  cargo: readonly Cargo[],
  stops: readonly Stop[],
  legs: readonly { consignmentIds: readonly string[] }[],
): void {
  for (const shipment of cargo) {
    const origin = bookingLocation.safeParse(shipment.origin);
    const destination = bookingLocation.safeParse(shipment.destination);
    if (!origin.success || !destination.success) {
      throw new ApiError(
        409,
        'BOOKED_LOCATION_REQUIRED',
        'Consignment needs booked pickup and delivery locations',
      );
    }
    const occupied = legs.flatMap((leg, index) =>
      leg.consignmentIds.includes(shipment.id) ? [index] : [],
    );
    if (!occupied.length)
      throw new ApiError(
        400,
        'INVALID_CONSIGNMENT',
        'Every consignment needs route legs',
      );
    const first = stops[occupied[0]!]!;
    const last = stops[occupied.at(-1)! + 1]!;
    const pickup = bookingLocation.safeParse(first.address);
    const drop = bookingLocation.safeParse(last.address);
    if (!pickup.success || !drop.success) {
      throw new ApiError(
        400,
        'INVALID_ROUTE_LOCATION',
        'Route stops need a structured booked address',
      );
    }
    if (
      first.kind !== 'PICKUP' ||
      last.kind !== 'DROP' ||
      !bookedLocationMatches(origin.data, pickup.data) ||
      !bookedLocationMatches(destination.data, drop.data)
    ) {
      throw new ApiError(
        409,
        'ROUTE_BOOKING_MISMATCH',
        'Pickup and drop stops must match the booked consignment locations',
      );
    }
  }
}
