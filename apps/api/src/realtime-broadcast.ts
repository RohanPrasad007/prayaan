import { config } from './config.js';
import { reportUnexpected } from './observability.js';
import { contextualLogger } from './logging.js';

const tripKinds = new Set([
  'POOL_ROUTE_UPDATED',
  'TRIP_DELIVERED',
  'DELIVERY_SUBMITTED',
  'TRIP_EXCEPTION_REPORTED',
  'TRIP_EXCEPTION_RESOLVED',
  'TRIP_CHANGE_REAPPROVAL_REQUIRED',
  'TRIP_CHANGE_APPROVED',
  'TRIP_CHANGE_REJECTED',
]);

export async function broadcastBusinessEvent(
  kind: string,
  aggregateId: string,
  payload: Record<string, unknown> = {},
): Promise<'SENT' | 'UNAVAILABLE' | 'SKIPPED'> {
  if (!config.SUPABASE_URL || !config.SUPABASE_SERVICE_ROLE_KEY)
    return 'SKIPPED';
  const readyTripId =
    kind === 'CONSIGNMENT_READY_FOR_PICKUP' &&
    typeof payload.tripId === 'string' &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
      payload.tripId,
    )
      ? payload.tripId
      : null;
  const topic =
    kind === 'OFFER_MESSAGE_SENT'
      ? `offer:${aggregateId}`
      : tripKinds.has(kind)
        ? `trip:${aggregateId}`
        : readyTripId
          ? `trip:${readyTripId}`
          : null;
  if (!topic) return 'SKIPPED';
  try {
    const response = await fetch(
      `${config.SUPABASE_URL.replace(/\/$/, '')}/realtime/v1/api/broadcast/${encodeURIComponent(topic)}/events/changed?private=true`,
      {
        method: 'POST',
        headers: {
          apikey: config.SUPABASE_SERVICE_ROLE_KEY,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ kind }),
        signal: AbortSignal.timeout(1_500),
      },
    );
    if (!response.ok) {
      contextualLogger().warn(
        { kind, status: response.status },
        'Realtime broadcast rejected',
      );
      reportUnexpected(new Error('Realtime broadcast rejected'), {
        provider: 'supabase_realtime',
        kind,
        status: String(response.status),
      });
      return 'UNAVAILABLE';
    }
    return 'SENT';
  } catch (error) {
    contextualLogger().warn(
      { kind, errorType: error instanceof Error ? error.name : 'UnknownError' },
      'Realtime broadcast unavailable',
    );
    reportUnexpected(error, { provider: 'supabase_realtime', kind });
    return 'UNAVAILABLE';
  }
}
