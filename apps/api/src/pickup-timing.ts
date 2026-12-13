import { ApiError } from './errors.js';
export type PickupTimingSource =
  'LEGACY_UNSPECIFIED' | 'UNSCHEDULED' | 'LISTING_LEAD_TIME' | 'AGREED_WINDOW';
/** Unknown historical targets stay binding; only explicitly unscheduled cargo has no earliest time. */
export function pickupNotBefore(cargo: {
  target_pickup_at?: string | Date | null;
  pickup_timing_source?: string | null;
}): number | null {
  if (cargo.pickup_timing_source === 'UNSCHEDULED') {
    if (cargo.target_pickup_at != null)
      throw new ApiError(
        409,
        'PICKUP_WINDOW_INVALID',
        'Unscheduled pickup has a conflicting saved target. Review its timing before planning.',
      );
    return null;
  }
  if (cargo.target_pickup_at == null) {
    if (
      ['LISTING_LEAD_TIME', 'AGREED_WINDOW'].includes(
        cargo.pickup_timing_source ?? '',
      )
    )
      throw new ApiError(
        409,
        'PICKUP_WINDOW_INVALID',
        'The pickup restriction is missing its saved time. Review its timing before planning.',
      );
    return null;
  }
  const at = new Date(cargo.target_pickup_at).getTime();
  if (!Number.isFinite(at))
    throw new ApiError(
      409,
      'PICKUP_WINDOW_INVALID',
      'The saved pickup time is invalid. Review its timing before planning.',
    );
  return at;
}
export function scheduleTime(at: number) {
  return (
    new Date(at).toLocaleString('en-IN', {
      timeZone: 'Asia/Kolkata',
      hour12: true,
    }) + ' IST'
  );
}
