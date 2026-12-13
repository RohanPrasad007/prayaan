import { createHash } from 'node:crypto';
import { PostHog } from 'posthog-node';
import { config } from './config.js';
import { adminPool } from './db.js';

const client = config.POSTHOG_PROJECT_KEY
  ? new PostHog(config.POSTHOG_PROJECT_KEY, {
      host: config.POSTHOG_HOST,
      disableGeoip: true,
      requestTimeout: 1500,
      fetchRetryCount: 0,
    })
  : null;
const eventNames: Record<string, string> = {
  BUSINESS_ONBOARDED: 'business_onboarded',
  LISTING_PUBLISHED: 'listing_published',
  OFFER_ACCEPTED: 'offer_accepted',
  ORDER_PLACED: 'order_placed',
  ORDER_ADVANCE_PAID: 'order_advance_demo_recorded',
  OFFER_MESSAGE_SENT: 'negotiation_message_sent',
  TRANSPORT_REQUEST_ACCEPTED: 'transport_request_accepted',
  ASSIGNMENT_CREATED: 'driver_assignment_created',
  TRIP_DELIVERED: 'trip_delivered',
  CONSIGNMENT_DELIVERED: 'consignment_delivered',
  CONSIGNMENT_READY_FOR_PICKUP: 'consignment_ready_for_pickup',
  ORDER_DISPUTE_REPORTED: 'order_dispute_reported',
  ORDER_DISPUTE_REPLY_SENT: 'order_dispute_reply_sent',
};

export const analyticsOnlyKinds = new Set([
  'BUSINESS_ONBOARDED',
  'LISTING_PUBLISHED',
  'OFFER_ACCEPTED',
  'ORDER_ADVANCE_PAID',
  'ORDER_DISPUTE_REPORTED',
  'ORDER_DISPUTE_REPLY_SENT',
]);

async function businessIdForEvent(
  kind: string,
  aggregateId: string,
  payload: Record<string, unknown>,
): Promise<string | null> {
  const provided =
    payload.businessId ??
    payload.buyerBusinessId ??
    payload.fleetBusinessId ??
    payload.senderBusinessId ??
    payload.ownerBusinessId;
  if (typeof provided === 'string' && /^[0-9a-f-]{36}$/i.test(provided))
    return provided;
  if (kind === 'ASSIGNMENT_CREATED') {
    const result = await adminPool.query<{ business_id: string }>(
      `select t.owner_business_id as business_id from app.driver_assignments a
       join app.trips t on t.id=a.trip_id where a.id=$1`,
      [aggregateId],
    );
    return result.rows[0]?.business_id ?? null;
  }
  if (kind === 'TRIP_DELIVERED') {
    const result = await adminPool.query<{ business_id: string }>(
      'select owner_business_id as business_id from app.trips where id=$1',
      [aggregateId],
    );
    return result.rows[0]?.business_id ?? null;
  }
  if (
    kind === 'CONSIGNMENT_DELIVERED' ||
    kind === 'CONSIGNMENT_READY_FOR_PICKUP'
  ) {
    const result = await adminPool.query<{ business_id: string }>(
      kind === 'CONSIGNMENT_READY_FOR_PICKUP'
        ? 'select seller_business_id as business_id from app.consignments where id=$1'
        : `select o.buyer_business_id as business_id from app.consignments c
           join app.orders o on o.id=c.order_id where c.id=$1`,
      [aggregateId],
    );
    return result.rows[0]?.business_id ?? null;
  }
  return null;
}

export async function recordBusinessEvent(
  kind: string,
  aggregateId: string,
  payload: Record<string, unknown> = {},
): Promise<void> {
  const event = eventNames[kind];
  if (!client || !event) return;
  try {
    const businessId = await businessIdForEvent(kind, aggregateId, payload);
    if (!businessId) return;
    // One stable pseudonymous business key connects its stages. Never send
    // names, raw IDs, messages, money, route, documents, or location data.
    await client.captureImmediate({
      distinctId: createHash('sha256').update(businessId).digest('hex'),
      event: `prayaan_${event}`,
      properties: {
        $process_person_profile: false,
        environment: config.NODE_ENV,
        aggregate_hash: createHash('sha256').update(aggregateId).digest('hex'),
      },
    });
  } catch {
    /* Analytics never changes a completed business event. */
  }
}
