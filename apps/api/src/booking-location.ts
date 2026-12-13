import { ApiError } from './http.js';
import { bookingLocation } from './booking-location-schema.js';
export { bookingLocation } from './booking-location-schema.js';
export type { BookingLocation } from './booking-location-schema.js';

export function bookingDetails(
  lots: Array<{ origin_location: unknown; lead_time_days?: number | null }>,
  destinationInput: unknown,
) {
  const destination = bookingLocation.safeParse(destinationInput);
  if (!destination.success)
    throw new ApiError(
      400,
      'DESTINATION_REQUIRED',
      'Delivery destination needs a city and optional location name and address',
    );
  const origins = lots.map((lot) =>
    bookingLocation.safeParse(lot.origin_location),
  );
  if (origins.some((result) => !result.success)) {
    throw new ApiError(
      409,
      'PICKUP_LOCATION_REQUIRED',
      'Seller must set a pickup location on every listing before checkout',
    );
  }
  const origin = origins[0]!.data!;
  if (
    origins.some((result) =>
      (
        [
          'city',
          'locationName',
          'address',
          'state',
          'pincode',
          'latitude',
          'longitude',
          'sourceLocationId',
          'sourceLocationVersion',
        ] as const
      ).some(
        (key) =>
          (result.data as Record<string, unknown> | undefined)?.[key] !==
          (origin as Record<string, unknown>)[key],
      ),
    )
  ) {
    throw new ApiError(
      409,
      'MIXED_PICKUP_LOCATIONS',
      'Listings in one consignment must share a pickup location',
    );
  }
  const destinationValue = destination.data;
  const leads = lots.map((lot) => Number(lot.lead_time_days ?? 0));
  if (leads.some((days) => !Number.isSafeInteger(days) || days < 0))
    throw new ApiError(
      409,
      'PICKUP_LEAD_TIME_INVALID',
      'Listing pickup lead time must be a nonnegative whole number of days.',
    );
  const leadDays = Math.max(0, ...leads);
  const targetPickupAt =
    leadDays > 0 ? new Date(Date.now() + leadDays * 86_400_000) : null;
  const pickupTimingSource =
    leadDays > 0 ? ('LISTING_LEAD_TIME' as const) : ('UNSCHEDULED' as const);
  // A location pair alone is neither a road route nor an agreed delivery window.
  return {
    origin,
    destination: destinationValue,
    targetPickupAt,
    pickupTimingSource,
    scheduledDeliveryAt: null,
  };
}
