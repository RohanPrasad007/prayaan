import { mobileApi } from './apiClient';
/** Explicit online action; never queued or automatically retried. */
export async function recheckSavedPickup(tripId: string, eventId: string) {
  const result = await mobileApi.post<{
    eventId: string;
    status: string;
    rechecked: boolean;
  }>(
    `/api/v1/driver/trips/${encodeURIComponent(tripId)}/load-events/${encodeURIComponent(eventId)}/recheck`,
    {},
  );
  if (
    result?.eventId !== eventId ||
    result.status !== 'RECORDED' ||
    typeof result.rechecked !== 'boolean'
  )
    throw new Error(
      'Pickup reassessment could not be confirmed. Refresh the saved pickup before retrying.',
    );
  return result;
}
