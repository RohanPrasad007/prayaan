/** Stable API event metadata. Preserve custom business notices verbatim. */
export const notificationCopy = {
  POOL_MATCH_INVITED: {
    title: 'A road-checked pickup matches your truck',
    body: 'Review the suggested truck and load. Capacity is not reserved; obtain a fresh preview and confirm physical fit before assigning.',
  },
  SPLIT_DELIVERY_PLAN_REMOVED: {
    title: 'Split delivery plan removed',
    body: 'The Buyer restored the original single gate before the advance. Recalculate and approve freight before payment.',
  },
  SPLIT_DELIVERY_PLAN_APPROVED: {
    title: 'Split delivery plan approved',
    body: 'The Buyer approved all delivery allocations before the advance. Refresh the full route and freight before payment.',
  },
  ORDER_PLACED: {
    title: 'Order placed',
    body: 'A new order needs your attention.',
  },
  POOL_ROUTE_UPDATED: {
    title: 'New pickup added to your route',
    body: 'Fleet added a compatible load. Refresh the route before your next cargo action.',
  },
  CONSIGNMENT_DELIVERY_SUBMITTED: {
    title: 'Your delivery is ready for its receipt PIN',
    body: 'Inspect the goods and saved proof. Share this delivery’s PIN only after receipt; successful Driver verification completes it.',
  },
  TRANSPORT_REQUEST_CREATED: {
    title: 'New transport request',
    body: 'A confirmed consignment needs advance dispatch planning.',
  },
  TRANSPORT_REQUEST_AVAILABLE: {
    title: 'New open transport request',
    body: 'A confirmed consignment matches your fleet corridor and is available to claim.',
  },
  CONSIGNMENT_READY_FOR_PICKUP: {
    title: 'Cargo ready for pickup',
    body: 'The seller confirmed cargo packaging at the loading bay.',
  },
  CONSIGNMENT_DELIVERED: {
    title: 'Consignment delivered',
    body: 'This consignment was completed by verified Buyer PIN receipt.',
  },
  SELLER_SELF_DISPATCHED: {
    title: 'Seller dispatched consignment',
    body: 'The seller declared a vehicle and driver for this consignment.',
  },
  SELLER_DELIVERY_SUBMITTED: {
    title: 'Seller submitted delivery',
    body: "Review the seller's delivery proof and confirm receipt.",
  },
  SELLER_CONSIGNMENT_DELIVERED: {
    title: 'Seller consignment delivered',
    body: 'The buyer confirmed this seller-dispatched consignment.',
  },
  TRANSPORT_REQUEST_ACCEPTED: {
    title: 'Transport request accepted',
    body: 'A fleet operator reserved the consignment for advance trip planning.',
  },
  TRANSPORT_REQUEST_CLAIMED: {
    title: 'Transport request planned',
    body: 'A fleet operator added the consignment to a trip.',
  },
  OFFER_MESSAGE_SENT: {
    title: 'New offer message',
    body: 'A business sent a message in an offer conversation.',
  },
  ORDER_CANCELLED: {
    title: 'Order cancelled',
    body: 'An order was cancelled before loading.',
  },
  DRIVER_KYC_SUBMITTED: {
    title: 'Driver documents submitted',
    body: 'A driver submitted demo KYC documents for review.',
  },
  DRIVER_KYC_DEMO_APPROVED: {
    title: 'Driver demo KYC self-approved',
    body: 'A driver completed simulated KYC without official verification.',
  },
  CONSIGNMENT_CANCELLED: {
    title: 'Consignment cancelled',
    body: 'A consignment was cancelled before loading.',
  },
  ASSIGNMENT_CREATED: {
    title: 'Trip assigned',
    body: 'A new driver assignment is ready.',
  },
  TRIP_DELIVERED: {
    title: 'Trip delivered',
    body: 'A trip was confirmed delivered.',
  },
  DELIVERY_SUBMITTED: {
    title: 'Delivery submitted',
    body: 'Delivery evidence is ready for review.',
  },
  LOAD_VARIANCE_RESOLVED: {
    title: 'Load variance resolved',
    body: 'A load variance was resolved.',
  },
  TRIP_EXCEPTION_REPORTED: {
    title: 'Trip exception reported',
    body: 'A driver reported an in-progress trip issue.',
  },
  TRIP_EXCEPTION_RESOLVED: {
    title: 'Trip exception resolved',
    body: 'The fleet resolved a reported trip issue.',
  },
  PREDEPARTURE_ROUTE_RESET: {
    title: 'Predeparture route reset',
    body: 'The Fleet archived the old route. Fresh freight acceptance and road planning are required before dispatch.',
  },
  DESTINATION_CHANGE_REQUESTED: {
    title: 'Delivery gate change needs review',
    body: 'Review the proposed gate. All affected businesses must approve before the booking changes.',
  },
  DESTINATION_CHANGE_UPDATED: {
    title: 'Delivery gate review updated',
    body: 'Refresh the approval record. An applied change requires fresh freight acceptance and route planning.',
  },
  TRIP_CHANGE_REAPPROVAL_REQUIRED: {
    title: 'Trip change needs approval',
    body: 'A driver or truck was changed during this trip. Review the replacement before delivery.',
  },
  TRIP_CHANGE_APPROVED: {
    title: 'Trip change approved',
    body: 'Affected businesses approved the replacement assignment.',
  },
  TRIP_CHANGE_REJECTED: {
    title: 'Trip change rejected',
    body: 'An affected business rejected the replacement. Arrange another assignment before delivery.',
  },
} as const;

/** Exact system variants; custom business messages remain verbatim. */
export const poolRouteNotificationVariants = {
  REMOVE: {
    title: 'Pickup released from your route',
    body: 'Fleet released an unpicked load. Refresh the route; do not collect released cargo.',
  },
  REPLAN: {
    title: 'Remaining route updated',
    body: 'Fleet recalculated your remaining route. Refresh before your next cargo action.',
  },
} as const;
