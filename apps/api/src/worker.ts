import { adminPool, adminTransaction } from './db.js';
import { processIntegrationOne } from './integration-worker.js';
import { processMarketRefreshOne } from './market-refresh.js';
import { config } from './config.js';
import { closeRevokedPushDeliveries, processPushOne } from './push-worker.js';
import { analyticsOnlyKinds, recordBusinessEvent } from './analytics.js';
import { reportUnexpected } from './observability.js';
import { contextualLogger } from './logging.js';
import { broadcastBusinessEvent } from './realtime-broadcast.js';
import {
  expireListingImageIntents,
  processListingDerivativeCleanupOne,
  processListingImageCleanupOne,
} from './listing-image-cleanup.js';
import { recordWorkerHeartbeat } from './worker-heartbeat.js';
import {
  enqueueMilestoneEmails,
  processMilestoneEmailOne,
} from './milestone-email.js';
import { createDeliveryProofDocument } from './delivery-proof-document.js';
import { ApiError } from './errors.js';
import { processPoolMatchOne } from './pool-match-worker.js';

const poolRouteNotificationVariants = {
  REMOVE: {
    title: 'Pickup released from your route',
    message:
      'Fleet released an unpicked load. Refresh the route; do not collect released cargo.',
  },
  REPLAN: {
    title: 'Remaining route updated',
    message:
      'Fleet recalculated your remaining route. Refresh before your next cargo action.',
  },
};

// The worker runs system jobs that legitimately span tenants (outbox fan-out,
// acknowledgement expiry), so it uses the owner connection — reviewed and
// justified under plan §6.8.4, unlike ordinary API requests.
async function processOne(
  options: { eventId?: string } = {},
): Promise<boolean> {
  const found = await adminTransaction(async (client) => {
    let completed: {
      kind: string;
      aggregateId: string;
      payload: Record<string, unknown>;
    } | null = null;
    const pending = await client.query(
      `select * from app.outbox_events where processed_at is null and dead_lettered_at is null and available_at<=now()
         and ($1::uuid is null or id=$1)
       order by created_at for update skip locked limit 1`,
      [options.eventId ?? null],
    );
    const event = pending.rows[0];
    if (!event) return { processed: false, completed };
    await client.query('savepoint deliver_event');
    try {
      let recipients: string[] = [];
      const fleetTargets = new Map<string, Set<string>>();
      const targetFleet = (
        userId: string,
        businessId: string | null | undefined,
      ) => {
        if (!businessId) return;
        const businesses = fleetTargets.get(userId) ?? new Set<string>();
        businesses.add(businessId);
        fleetTargets.set(userId, businesses);
      };
      if (event.kind === 'ORDER_PLACED') {
        const result = await client.query(
          `select distinct m.auth_user_id from app.order_items i join app.business_memberships m
           on m.business_id=i.seller_business_id and m.status='ACTIVE' where i.order_id=$1`,
          [event.aggregate_id],
        );
        recipients = result.rows.map((row) => row.auth_user_id);
      } else if (event.kind === 'ASSIGNMENT_CREATED') {
        const result = await client.query(
          `select d.auth_user_id from app.driver_assignments a join app.drivers d on d.id=a.driver_id where a.id=$1`,
          [event.aggregate_id],
        );
        recipients = result.rows.flatMap((row) =>
          row.auth_user_id ? [row.auth_user_id] : [],
        );
      } else if (event.kind === 'POOL_MATCH_INVITED') {
        const result = await client.query(
          `select distinct m.auth_user_id,i.fleet_business_id from app.pool_match_invitations i
           join app.vehicles v on v.id=i.vehicle_id and v.accepting_pool_loads and v.status='AVAILABLE' and v.archived_at is null
           join app.trips t on t.id=i.trip_id and t.status='IN_PROGRESS' and t.version=i.trip_version
           join app.driver_location_pings p on p.id=i.position_id and p.expires_at>now() and p.captured_at>=now()-interval '10 minutes'
           join app.transport_requests r on r.id=i.transport_request_id and r.status in ('OPEN','ACCEPTED')
             and (r.owner_business_id is null or r.owner_business_id=i.fleet_business_id)
           join app.consignments c on c.id=r.consignment_id and c.version=i.cargo_version and c.status in ('PENDING','READY')
           join app.business_memberships m on m.business_id=i.fleet_business_id and m.status='ACTIVE'
           where i.id=$1 and i.expires_at>now()
             and not exists(select 1 from app.driver_location_pings newer where newer.trip_id=i.trip_id and newer.driver_id=p.driver_id and newer.expires_at>now() and (newer.captured_at,newer.id)>(p.captured_at,p.id))
             and not exists(select 1 from app.pool_opportunity_dismissals h where h.fleet_business_id=i.fleet_business_id and h.transport_request_id=i.transport_request_id)`,
          [event.aggregate_id],
        );
        recipients = result.rows.map((row) => row.auth_user_id);
        for (const row of result.rows)
          targetFleet(row.auth_user_id, row.fleet_business_id);
      } else if (event.kind === 'POOL_ROUTE_UPDATED') {
        const result = await client.query(
          "select d.auth_user_id from app.driver_assignments a join app.drivers d on d.id=a.driver_id where a.trip_id=$1 and a.status in('ACKNOWLEDGED','COMPLETED') and ($2::uuid is null or a.driver_id=$2)",
          [event.aggregate_id, event.payload.driverId ?? null],
        );
        recipients = result.rows.flatMap((row) =>
          row.auth_user_id ? [row.auth_user_id] : [],
        );
      } else if (event.kind === 'CONSIGNMENT_DELIVERY_SUBMITTED') {
        const result = await client.query(
          "select distinct m.auth_user_id from app.consignments c join app.orders o on o.id=c.order_id join app.business_memberships m on m.business_id=o.buyer_business_id and m.status='ACTIVE' where c.id=$1",
          [event.aggregate_id],
        );
        recipients = result.rows.map((row) => row.auth_user_id);
      } else if (event.kind === 'TRANSPORT_REQUEST_CREATED') {
        const result = await client.query(
          `select distinct m.auth_user_id from app.business_memberships m
           where m.business_id=$1 and m.status='ACTIVE'`,
          [event.payload.ownerBusinessId],
        );
        recipients = result.rows.map((row) => row.auth_user_id);
        for (const userId of recipients)
          targetFleet(userId, event.payload.ownerBusinessId);
      } else if (event.kind === 'TRANSPORT_REQUEST_AVAILABLE') {
        const result = await client.query(
          `select distinct m.auth_user_id,b.id as fleet_business_id from app.transport_requests r
           join app.consignments c on c.id=r.consignment_id and c.status in ('PENDING','READY')
           join app.orders o on o.id=c.order_id and o.status='CONFIRMED'
           join app.fleet_service_corridors fc on (
             (fc.origin_city=lower(btrim(c.origin->>'city'))
              and fc.destination_city=lower(btrim(c.destination->>'city')))
             or (fc.origin_geog is not null and c.origin_geog is not null and c.destination_geog is not null
               and extensions.ST_DWithin(fc.origin_geog,c.origin_geog,fc.radius_m)
               and extensions.ST_DWithin(fc.destination_geog,c.destination_geog,fc.radius_m)))
           join app.businesses b on b.id=fc.fleet_business_id and b.status='ACTIVE'
           join app.business_capabilities cap on cap.business_id=b.id
             and cap.capability='FLEET_OPERATOR' and cap.status='ACTIVE'
           join app.business_memberships m on m.business_id=b.id and m.status='ACTIVE'
           where r.id=$1 and r.owner_business_id is null and r.status='OPEN'`,
          [event.aggregate_id],
        );
        recipients = result.rows.map((row) => row.auth_user_id);
        for (const row of result.rows)
          targetFleet(row.auth_user_id, row.fleet_business_id);
      } else if (
        event.kind === 'TRANSPORT_REQUEST_ACCEPTED' ||
        event.kind === 'TRANSPORT_REQUEST_CLAIMED'
      ) {
        const result = await client.query(
          `select distinct m.auth_user_id from app.transport_requests r
           join app.consignments c on c.id=r.consignment_id
           join app.orders o on o.id=c.order_id
           join app.business_memberships m on m.business_id in (o.buyer_business_id,c.seller_business_id)
             and m.status='ACTIVE' where r.id=$1`,
          [event.aggregate_id],
        );
        recipients = result.rows.map((row) => row.auth_user_id);
      } else if (event.kind === 'CONSIGNMENT_READY_FOR_PICKUP') {
        const result = await client.query(
          `select distinct d.auth_user_id from app.trip_consignments tc
           join app.driver_assignments a on a.trip_id=tc.trip_id and a.status in ('PENDING_ACK','ACKNOWLEDGED')
           join app.drivers d on d.id=a.driver_id where tc.consignment_id=$1 and d.auth_user_id is not null`,
          [event.aggregate_id],
        );
        recipients = result.rows.map((row) => row.auth_user_id);
      } else if (event.kind === 'CONSIGNMENT_DELIVERED') {
        const result = await client.query(
          `select distinct m.auth_user_id from app.consignments c
           join app.orders o on o.id=c.order_id
           join app.business_memberships m on m.business_id in (o.buyer_business_id,c.seller_business_id)
             and m.status='ACTIVE' where c.id=$1`,
          [event.aggregate_id],
        );
        recipients = result.rows.map((row) => row.auth_user_id);
      } else if (
        [
          'SELLER_SELF_DISPATCHED',
          'SELLER_DELIVERY_SUBMITTED',
          'SELLER_CONSIGNMENT_DELIVERED',
        ].includes(event.kind)
      ) {
        const result = await client.query(
          `select distinct m.auth_user_id from app.seller_dispatches sd
           join app.orders o on o.id=sd.order_id
           join app.business_memberships m on m.status='ACTIVE'
             and m.business_id in (o.buyer_business_id,sd.seller_business_id)
           where sd.consignment_id=$1`,
          [event.aggregate_id],
        );
        recipients = result.rows.map((row) => row.auth_user_id);
      } else if (
        event.kind === 'DRIVER_KYC_SUBMITTED' ||
        event.kind === 'DRIVER_KYC_DEMO_APPROVED'
      ) {
        const result = await client.query(
          `select distinct m.auth_user_id,d.owner_business_id from app.drivers d join app.business_memberships m
           on m.business_id=d.owner_business_id and m.status='ACTIVE' and m.role='OWNER'
           where d.id=$1`,
          [event.aggregate_id],
        );
        recipients = result.rows.map((row) => row.auth_user_id);
        for (const row of result.rows)
          targetFleet(row.auth_user_id, row.owner_business_id);
      } else if (event.kind === 'OFFER_MESSAGE_SENT') {
        const result = await client.query(
          `select distinct m.auth_user_id from app.offers o join app.business_memberships m
           on m.business_id=case when o.seller_business_id=$2 then o.buyer_business_id else o.seller_business_id end
           and m.status='ACTIVE' where o.id=$1 and o.status<>'DRAFT' and m.auth_user_id<>$3`,
          [
            event.aggregate_id,
            event.payload.senderBusinessId,
            event.payload.senderUserId,
          ],
        );
        recipients = result.rows.map((row) => row.auth_user_id);
      } else if (
        event.kind === 'TRIP_EXCEPTION_REPORTED' ||
        event.kind === 'TRIP_EXCEPTION_RESOLVED'
      ) {
        const result = await client.query(
          `select distinct auth_user_id,fleet_business_id from (
             select m.auth_user_id,t.owner_business_id as fleet_business_id from app.trips t join app.business_memberships m
               on m.business_id=t.owner_business_id and m.status='ACTIVE' where t.id=$1
             union
             select d.auth_user_id,null::uuid as fleet_business_id from app.trip_exceptions e join app.drivers d on d.id=e.driver_id
               where e.id=($2::jsonb->>'exceptionId')::uuid and d.auth_user_id is not null
           ) recipients`,
          [event.aggregate_id, JSON.stringify(event.payload)],
        );
        recipients = result.rows.map((row) => row.auth_user_id);
        for (const row of result.rows)
          targetFleet(row.auth_user_id, row.fleet_business_id);
      } else if (
        event.kind === 'DESTINATION_CHANGE_REQUESTED' ||
        event.kind === 'DESTINATION_CHANGE_UPDATED'
      ) {
        const result = await client.query(
          `select distinct m.auth_user_id,case when m.business_id=t.owner_business_id then m.business_id else null end as fleet_business_id
           from app.destination_change_requests r join app.business_memberships m
             on m.business_id=any(r.participant_business_ids) and m.status='ACTIVE' and m.role='OWNER'
           left join app.trips t on t.id=r.trip_id where r.id=$1`,
          [event.aggregate_id],
        );
        recipients = result.rows.map((row) => row.auth_user_id);
        for (const row of result.rows)
          targetFleet(row.auth_user_id, row.fleet_business_id);
      } else if (
        event.kind === 'SPLIT_DELIVERY_PLAN_APPROVED' ||
        event.kind === 'SPLIT_DELIVERY_PLAN_REMOVED'
      ) {
        const result = await client.query(
          `select distinct m.auth_user_id from app.consignments c join app.orders o on o.id=c.order_id
          join app.business_memberships m on m.business_id in(o.buyer_business_id,c.seller_business_id) and m.status='ACTIVE' where c.id=$1`,
          [event.aggregate_id],
        );
        recipients = result.rows.map((row) => row.auth_user_id);
      } else if (event.kind === 'TRIP_CHANGE_REAPPROVAL_REQUIRED') {
        const result = await client.query(
          `select distinct m.auth_user_id,
             case when a.business_id=t.owner_business_id then a.business_id else null end as fleet_business_id
           from app.trip_change_approvals a
           join app.trips t on t.id=a.trip_id
           join app.business_memberships m on m.business_id=a.business_id
             and m.status='ACTIVE' and m.role='OWNER'
           where a.trip_id=$1 and a.assignment_id=$2 and a.status='PENDING'`,
          [event.aggregate_id, event.payload.assignmentId],
        );
        recipients = result.rows.map((row) => row.auth_user_id);
        for (const row of result.rows)
          targetFleet(row.auth_user_id, row.fleet_business_id);
      } else if (
        event.kind === 'TRIP_CHANGE_APPROVED' ||
        event.kind === 'TRIP_CHANGE_REJECTED'
      ) {
        const result = await client.query(
          `select distinct m.auth_user_id,t.owner_business_id as fleet_business_id from app.trips t
           join app.business_memberships m on m.business_id=t.owner_business_id
             and m.status='ACTIVE' where t.id=$1`,
          [event.aggregate_id],
        );
        recipients = result.rows.map((row) => row.auth_user_id);
        for (const row of result.rows)
          targetFleet(row.auth_user_id, row.fleet_business_id);
      } else if (
        event.kind === 'TRIP_DELIVERED' ||
        event.kind === 'PREDEPARTURE_ROUTE_RESET' ||
        event.kind === 'DELIVERY_SUBMITTED' ||
        event.kind === 'LOAD_VARIANCE_RESOLVED'
      ) {
        const result = await client.query(
          `select distinct m.auth_user_id,
             case when m.business_id=t.owner_business_id then t.owner_business_id else null end as fleet_business_id
           from app.trip_consignments tc join app.trips t on t.id=tc.trip_id
           join app.consignments c on c.id=tc.consignment_id
           join app.orders o on o.id=c.order_id join app.business_memberships m
           on m.business_id in (o.buyer_business_id,c.seller_business_id,t.owner_business_id)
             and m.status='ACTIVE' where tc.trip_id=$1`,
          [event.aggregate_id],
        );
        recipients = result.rows.map((row) => row.auth_user_id);
        for (const row of result.rows)
          targetFleet(row.auth_user_id, row.fleet_business_id);
      } else if (
        event.kind === 'CONSIGNMENT_CANCELLED' ||
        event.kind === 'ORDER_CANCELLED'
      ) {
        const cancelledConsignment = event.kind === 'CONSIGNMENT_CANCELLED';
        const result = await client.query(
          `select distinct m.auth_user_id,
             case when m.business_id=r.owner_business_id then r.owner_business_id else null end as fleet_business_id
           from app.consignments c
           join app.orders o on o.id=c.order_id
           left join app.transport_requests r on r.consignment_id=c.id
           join app.business_memberships m on m.status='ACTIVE'
             and m.business_id in (o.buyer_business_id,c.seller_business_id,r.owner_business_id)
           where ${cancelledConsignment ? 'c.id=$1' : 'o.id=$1'}`,
          [
            cancelledConsignment
              ? event.payload.consignmentId
              : event.aggregate_id,
          ],
        );
        recipients = result.rows.map((row) => row.auth_user_id);
        for (const row of result.rows)
          targetFleet(row.auth_user_id, row.fleet_business_id);
      } else if (
        analyticsOnlyKinds.has(event.kind) ||
        [
          'LOAD_RECORDED',
          'CONSIGNMENT_IN_TRANSIT',
          'E_POD_AVAILABLE',
          'E_POD_GENERATION_REQUESTED',
        ].includes(event.kind)
      ) {
        // Analytics-only events have no inbox recipients. The committed outbox
        // record remains the durable source for the optional observer.
      } else {
        throw new Error(`Unsupported outbox event kind: ${event.kind}`);
      }
      const content: Record<
        string,
        { title: string; message: string; actionUrl: string }
      > = {
        POOL_MATCH_INVITED: {
          title: 'A road-checked pickup matches your truck',
          message:
            'Review the suggested truck and load. Capacity is not reserved; obtain a fresh preview and confirm physical fit before assigning.',
          actionUrl: '/transport-requests',
        },
        ORDER_PLACED: {
          title: 'Order placed',
          message: 'A new order needs your attention.',
          actionUrl: `/orders/${event.aggregate_id}`,
        },
        POOL_ROUTE_UPDATED: {
          title: 'New pickup added to your route',
          message:
            'Fleet added a compatible load. Refresh the route before your next cargo action.',
          actionUrl: `/trips/${event.aggregate_id}`,
        },
        CONSIGNMENT_DELIVERY_SUBMITTED: {
          title: 'Your delivery is ready for its receipt PIN',
          message:
            'Inspect the goods and saved proof. Share this delivery’s PIN only after receipt; successful Driver verification completes it.',
          actionUrl: `/orders/${event.payload.orderId}`,
        },
        TRANSPORT_REQUEST_CREATED: {
          title: 'New transport request',
          message: 'A confirmed consignment needs advance dispatch planning.',
          actionUrl: `/transport-requests/${event.aggregate_id}`,
        },
        TRANSPORT_REQUEST_AVAILABLE: {
          title: 'New open transport request',
          message:
            'A confirmed consignment matches your fleet corridor and is available to claim.',
          actionUrl: `/transport-requests/${event.aggregate_id}`,
        },
        CONSIGNMENT_READY_FOR_PICKUP: {
          title: 'Cargo ready for pickup',
          message: 'The seller confirmed cargo packaging at the loading bay.',
          actionUrl: `/trips/${event.payload.tripId}`,
        },
        CONSIGNMENT_DELIVERED: {
          title: 'Consignment delivered',
          message:
            'This consignment was completed by verified Buyer PIN receipt.',
          actionUrl: `/trips/${event.payload.tripId}`,
        },
        SELLER_SELF_DISPATCHED: {
          title: 'Seller dispatched consignment',
          message:
            'The seller declared a vehicle and driver for this consignment.',
          actionUrl: `/orders/${event.payload.orderId}`,
        },
        SELLER_DELIVERY_SUBMITTED: {
          title: 'Seller submitted delivery',
          message: "Review the seller's delivery proof and confirm receipt.",
          actionUrl: `/orders/${event.payload.orderId}`,
        },
        SELLER_CONSIGNMENT_DELIVERED: {
          title: 'Seller consignment delivered',
          message: 'The buyer confirmed this seller-dispatched consignment.',
          actionUrl: `/orders/${event.payload.orderId}`,
        },
        TRANSPORT_REQUEST_ACCEPTED: {
          title: 'Transport request accepted',
          message:
            'A fleet operator reserved the consignment for advance trip planning.',
          actionUrl: `/transport-requests/${event.aggregate_id}`,
        },
        TRANSPORT_REQUEST_CLAIMED: {
          title: 'Transport request planned',
          message: 'A fleet operator added the consignment to a trip.',
          actionUrl: `/transport-requests/${event.aggregate_id}`,
        },
        OFFER_MESSAGE_SENT: {
          title: 'New offer message',
          message: 'A business sent a message in an offer conversation.',
          actionUrl: `/offers/${event.aggregate_id}`,
        },
        ORDER_CANCELLED: {
          title: 'Order cancelled',
          message: 'An order was cancelled before loading.',
          actionUrl: `/orders/${event.aggregate_id}`,
        },
        DRIVER_KYC_SUBMITTED: {
          title: 'Driver documents submitted',
          message: 'A driver submitted demo KYC documents for review.',
          actionUrl: `/drivers/${event.aggregate_id}`,
        },
        DRIVER_KYC_DEMO_APPROVED: {
          title: 'Driver demo KYC self-approved',
          message:
            'A driver completed simulated KYC without official verification.',
          actionUrl: `/drivers/${event.aggregate_id}`,
        },
        CONSIGNMENT_CANCELLED: {
          title: 'Consignment cancelled',
          message: 'A consignment was cancelled before loading.',
          actionUrl: `/orders/${event.aggregate_id}`,
        },
        ASSIGNMENT_CREATED: {
          title: 'Trip assigned',
          message: 'A new driver assignment is ready.',
          actionUrl: `/assignments/${event.aggregate_id}`,
        },
        TRIP_DELIVERED: {
          title: 'Trip delivered',
          message: 'A trip was confirmed delivered.',
          actionUrl: `/trips/${event.aggregate_id}`,
        },
        DELIVERY_SUBMITTED: {
          title: 'Delivery submitted',
          message: 'Delivery evidence is ready for review.',
          actionUrl: `/trips/${event.aggregate_id}`,
        },
        LOAD_VARIANCE_RESOLVED: {
          title: 'Load variance resolved',
          message: 'A load variance was resolved.',
          actionUrl: `/trips/${event.aggregate_id}`,
        },
        TRIP_EXCEPTION_REPORTED: {
          title: 'Trip exception reported',
          message: 'A driver reported an in-progress trip issue.',
          actionUrl: `/trips/${event.aggregate_id}`,
        },
        TRIP_EXCEPTION_RESOLVED: {
          title: 'Trip exception resolved',
          message: 'The fleet resolved a reported trip issue.',
          actionUrl: `/trips/${event.aggregate_id}`,
        },
        PREDEPARTURE_ROUTE_RESET: {
          title: 'Predeparture route reset',
          message:
            'The Fleet archived the old route. Fresh freight acceptance and road planning are required before dispatch.',
          actionUrl: '/operations/address-changes',
        },
        SPLIT_DELIVERY_PLAN_REMOVED: {
          title: 'Split delivery plan removed',
          message:
            'The Buyer restored the original single gate before the advance. Recalculate and approve freight before payment.',
          actionUrl: '/orders',
        },
        SPLIT_DELIVERY_PLAN_APPROVED: {
          title: 'Split delivery plan approved',
          message:
            'The Buyer approved all delivery allocations before the advance. Refresh the full route and freight before payment.',
          actionUrl: '/orders',
        },
        DESTINATION_CHANGE_REQUESTED: {
          title: 'Delivery gate change needs review',
          message:
            'Review the proposed gate. All affected businesses must approve before the booking changes.',
          actionUrl: '/operations/address-changes',
        },
        DESTINATION_CHANGE_UPDATED: {
          title: 'Delivery gate review updated',
          message:
            'Refresh the approval record. An applied change requires fresh freight acceptance and route planning.',
          actionUrl: '/operations/address-changes',
        },
        TRIP_CHANGE_REAPPROVAL_REQUIRED: {
          title: 'Trip change needs approval',
          message:
            'A driver or truck was changed during this trip. Review the replacement before delivery.',
          actionUrl: `/trips/${event.aggregate_id}`,
        },
        TRIP_CHANGE_APPROVED: {
          title: 'Trip change approved',
          message: 'Affected businesses approved the replacement assignment.',
          actionUrl: `/trips/${event.aggregate_id}`,
        },
        TRIP_CHANGE_REJECTED: {
          title: 'Trip change rejected',
          message:
            'An affected business rejected the replacement. Arrange another assignment before delivery.',
          actionUrl: `/trips/${event.aggregate_id}`,
        },
      };
      const poolVariant =
        event.kind === 'POOL_ROUTE_UPDATED'
          ? poolRouteNotificationVariants[
              event.payload
                .operation as keyof typeof poolRouteNotificationVariants
            ]
          : undefined;
      for (const userId of new Set(recipients)) {
        const notice = await client.query(
          'insert into app.notifications (auth_user_id,kind,payload) values ($1,$2,$3) returning id',
          [
            userId,
            event.kind,
            JSON.stringify({
              aggregateId: event.aggregate_id,
              ...event.payload,
              ...content[event.kind],
              ...(poolVariant
                ? { title: poolVariant.title, message: poolVariant.message }
                : {}),
            }),
          ],
        );
        for (const businessId of fleetTargets.get(userId) ?? []) {
          await client.query(
            `insert into app.fleet_notification_inbox (notification_id,fleet_business_id)
             values ($1,$2) on conflict do nothing`,
            [notice.rows[0].id, businessId],
          );
        }
        if (
          config.EXPO_PUSH_ENABLED === 'true' &&
          [
            'ASSIGNMENT_CREATED',
            'POOL_ROUTE_UPDATED',
            'CONSIGNMENT_READY_FOR_PICKUP',
            'TRIP_EXCEPTION_REPORTED',
            'TRIP_CHANGE_REAPPROVAL_REQUIRED',
          ].includes(event.kind)
        ) {
          await client.query(
            `insert into app.driver_push_deliveries(notification_id,token_id)
             select $1,t.id from app.driver_push_tokens t join app.drivers d on d.id=t.driver_id
             where d.auth_user_id=$2 and t.revoked_at is null on conflict do nothing`,
            [notice.rows[0].id, userId],
          );
        }
      }
      if (event.kind === 'E_POD_GENERATION_REQUESTED') {
        const tripId = event.payload.tripId;
        if (typeof tripId !== 'string')
          throw new ApiError(
            409,
            'E_POD_TRIP_ID_MISSING',
            'Proof job has no trip',
          );
        const signoff = await client.query<{ actor_user_id: string }>(
          `select actor_user_id from app.trip_events where trip_id=$1
           and kind='CONSIGNMENT_DELIVERY_CONFIRMED'
           and details->>'consignmentId'=$2 order by created_at desc limit 1`,
          [tripId, event.aggregate_id],
        );
        if (!signoff.rows[0])
          throw new ApiError(
            409,
            'E_POD_BUYER_SIGNOFF_MISSING',
            'Buyer sign-off is missing',
          );
        await createDeliveryProofDocument(
          client,
          tripId,
          event.aggregate_id,
          signoff.rows[0].actor_user_id,
        );
      }
      await enqueueMilestoneEmails(client, event);
      await client.query(
        'update app.outbox_events set processed_at=now(),attempts=attempts+1 where id=$1',
        [event.id],
      );
      completed = {
        kind: event.kind,
        aggregateId: event.aggregate_id,
        payload: event.payload,
      };
    } catch (error) {
      await client.query('rollback to savepoint deliver_event');
      await client.query(
        `update app.outbox_events set attempts=attempts+1,
         available_at=case when kind='E_POD_GENERATION_REQUESTED'
           then now()+least(360,power(2,least(attempts,8))::int)*interval '1 minute'
           else now()+interval '1 minute' end,
         last_error=$2,dead_lettered_at=case
           when kind='E_POD_GENERATION_REQUESTED' and attempts>=19 then now()
           when kind<>'E_POD_GENERATION_REQUESTED' and attempts>=9 then now()
           else null end where id=$1`,
        [
          event.id,
          typeof error === 'object' && error !== null && 'code' in error
            ? String(error.code).slice(0, 40)
            : error instanceof Error
              ? error.name
              : 'UnknownError',
        ],
      );
      contextualLogger().error(
        {
          eventId: event.id,
          eventKind: event.kind,
          errorType: error instanceof Error ? error.name : 'UnknownError',
        },
        'Outbox delivery failed',
      );
      reportUnexpected(error, { worker: 'outbox', eventKind: event.kind });
    }
    return { processed: true, completed };
  });
  if (found.completed) {
    await recordBusinessEvent(
      found.completed.kind,
      found.completed.aggregateId,
      found.completed.payload,
    );
    await broadcastBusinessEvent(
      found.completed.kind,
      found.completed.aggregateId,
      found.completed.payload,
    );
  }
  return found.processed;
}

async function expireAcknowledgements(): Promise<void> {
  await adminTransaction(async (client) => {
    const expired = await client.query(
      `select id,trip_id from app.driver_assignments where status='PENDING_ACK'
       and acknowledgement_due_at<=now() for update skip locked limit 50`,
    );
    for (const row of expired.rows) {
      await client.query(
        "update app.driver_assignments set status='REJECTED' where id=$1",
        [row.id],
      );
      await client.query(
        'update app.resource_reservations set active=false where assignment_id=$1',
        [row.id],
      );
      await client.query(
        "update app.trips set status='PLANNED',version=version+1 where id=$1 and status='AWAITING_ACK'",
        [row.trip_id],
      );
      await client.query(
        "insert into app.trip_events (trip_id,actor_user_id,kind) values ($1,'SYSTEM','ACKNOWLEDGEMENT_EXPIRED')",
        [row.trip_id],
      );
    }
  });
}

export async function closeExpiredRfqs(): Promise<void> {
  const due = await adminPool.query<{ id: string }>(
    `select id from app.rfqs where status='OPEN' and response_due_at<=now()
     order by response_due_at,id limit 50`,
  );
  for (const row of due.rows) {
    await adminTransaction(async (client) => {
      // Bid/award commands use the same lock, so a deadline close cannot race
      // a bid that was accepted immediately before the boundary.
      await client.query(
        'select pg_advisory_xact_lock(hashtextextended($1,0))',
        [`rfq:${row.id}`],
      );
      await client.query(
        `update app.rfqs set status='CLOSED',updated_at=now(),version=version+1
         where id=$1 and status='OPEN' and response_due_at<=now()`,
        [row.id],
      );
    });
  }
}

async function purgeExpiredLocations(): Promise<number> {
  await adminPool.query(`with expired as (select id from app.pool_route_previews where created_at<now()-interval '24 hours' order by created_at limit 500)
    delete from app.pool_route_previews p using expired e where p.id=e.id`);
  const result = await adminPool.query(
    `with expired as (
       select id from app.driver_location_pings where expires_at<=now()
       order by expires_at,id limit 500
     )
     delete from app.driver_location_pings p using expired e where p.id=e.id`,
  );
  return result.rowCount ?? 0;
}

async function run(): Promise<void> {
  contextualLogger().info(`${config.APP_NAME} worker started`);
  for (;;) {
    try {
      await processWorkerTick(100, 20);
    } catch (error) {
      contextualLogger().error(
        { errorType: error instanceof Error ? error.name : 'UnknownError' },
        'Worker poll failed',
      );
      reportUnexpected(error, { worker: 'poll' });
    }
    await new Promise((resolve) => setTimeout(resolve, 3000));
  }
}

// A bounded invocation can run from a protected scheduler on serverless hosts.
// Database claims and row locks keep it safe alongside the continuous worker.
export async function processWorkerTick(
  outboxLimit = 20,
  integrationLimit = 5,
): Promise<{
  outbox: number;
  integrations: number;
  push: number;
  milestoneEmails: number;
  locationsPurged: number;
  marketRefreshes: number;
  imagesExpired: number;
  imagesCleaned: number;
  derivativesCleaned: number;
}> {
  const failures: string[] = [];
  async function stage<T>(
    name: string,
    fallback: T,
    work: () => Promise<T>,
  ): Promise<T> {
    try {
      return await work();
    } catch (error) {
      failures.push(name);
      contextualLogger().error(
        {
          stage: name,
          errorType: error instanceof Error ? error.name : 'UnknownError',
        },
        'Worker stage failed',
      );
      reportUnexpected(error, { worker: name });
      return fallback;
    }
  }
  await stage('acknowledgements', undefined, expireAcknowledgements);
  await stage('rfq-expiry', undefined, closeExpiredRfqs);
  const locationsPurged = await stage(
    'location-retention',
    0,
    purgeExpiredLocations,
  );
  const imagesExpired = await stage(
    'image-intents',
    0,
    expireListingImageIntents,
  );
  const imagesCleaned = await stage('image-cleanup', 0, async () => {
    let cleaned = 0;
    for (let attempts = 0; attempts < 5; attempts += 1) {
      const result = await processListingImageCleanupOne();
      if (result === null) break;
      if (result === 'cleaned') cleaned += 1;
    }
    return cleaned;
  });
  const derivativesCleaned = await stage('derivative-cleanup', 0, async () => {
    let cleaned = 0;
    for (let attempts = 0; attempts < 3; attempts += 1) {
      const result = await processListingDerivativeCleanupOne();
      if (result === null) break;
      if (result === 'cleaned') cleaned += 1;
    }
    return cleaned;
  });
  const outbox = await stage('outbox', 0, async () => {
    let count = 0;
    while (count < outboxLimit && (await processOne())) count += 1;
    return count;
  });
  const milestoneEmails = await stage('milestone-email', 0, async () => {
    let count = 0;
    while (count < 2 && (await processMilestoneEmailOne())) count += 1;
    return count;
  });
  const integrations = await stage('integrations', 0, async () => {
    let count = 0;
    while (count < integrationLimit && (await processIntegrationOne()))
      count += 1;
    return count;
  });
  const push = await stage('expo-push', 0, async () => {
    if (config.EXPO_PUSH_ENABLED !== 'true') return 0;
    await closeRevokedPushDeliveries();
    let count = 0;
    while (count < 10 && (await processPushOne())) count += 1;
    return count;
  });
  const marketRefreshes = await stage('market-refresh', 0, async () =>
    (await processMarketRefreshOne()) ? 1 : 0,
  );
  await stage('pool-matching', false, () => processPoolMatchOne());
  // Keep processing independent queues after a failure, but do not mark a
  // partial tick healthy or acknowledge it to the scheduler as successful.
  if (failures.length)
    throw new Error(`WORKER_STAGES_FAILED:${failures.join(',')}`);
  await recordWorkerHeartbeat();
  return {
    outbox,
    integrations,
    push,
    milestoneEmails,
    locationsPurged,
    marketRefreshes,
    imagesExpired,
    imagesCleaned,
    derivativesCleaned,
  };
}

if (
  process.argv[1]?.endsWith('worker.js') ||
  process.argv[1]?.endsWith('worker.ts')
)
  run().catch((error) => {
    contextualLogger().fatal(
      { errorType: error instanceof Error ? error.name : 'UnknownError' },
      'Worker stopped',
    );
  });
export { processOne };
