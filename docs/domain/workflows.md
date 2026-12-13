# Core domain workflows

## Catalogue to order

**Actors:** Seller, buyer
**Authority:** Catalogue/order routes, `product_lots`, price/supply versions,
stock ledger, carts, orders

1. Seller creates a draft lot and publishes it when valid and entitled.
2. Every price/supply change records history and respects update limits.
3. Buyer reads only published supply, adds quantities to a business cart, and
   submits an idempotent order command.
4. API rechecks publication, current price/version, quantity, and stock inside
   the business transaction.
5. Order and item snapshots preserve accepted terms; stock ledger explains the
   resulting balance change.
6. Each seller/fulfilment grouping produces transport-facing consignment state.

## RFQ to order

1. Buyer drafts and opens an RFQ with response deadline and requested lines.
2. Sellers submit immutable bid snapshots; totals are server-calculated.
3. Seller may withdraw while allowed; buyer awards one valid bid.
4. An awarded bid converts only when its item references can be revalidated
   against published lots and stock.
5. Generic, non-lot RFQs remain commercially informative but non-orderable.

## Bilateral offer to order

1. Offer contains at most 20 distinct lots from one seller.
2. Parties alternate versioned counteroffers; history is immutable.
3. Accept/reject/withdraw targets the current permitted version and actor turn.
4. Sensitive acceptance may require a one-time email action confirmation.
5. Acceptance does not reserve stock; idempotent conversion performs atomic
   stock revalidation/reservation and order creation.

## Freight and transport request

1. Order consignments obtain an estimate or accepted freight decision.
2. Transport request can be visible before cargo is fully ready, but assignment
   and execution gates respect readiness and current state.
3. Eligible fleets read open requests; corridor notifications are optimization,
   not the only discovery mechanism.
4. Fleet accepts/plans and selects compatible resources.
5. API atomically reserves driver and vehicle to prevent concurrent assignment.

## Trip execution

1. Driver acknowledges the newest assignment within the allowed window.
2. Driver and fleet read canonical trip, consignment, stop, and vehicle data.
3. Pickup readiness/checklists and on-site controls gate load actions.
4. Item-level load/unload events record expected versus actual quantities.
5. Variance or exception enters explicit review; it cannot be hidden by a later step.
6. Location/evidence events are participant-scoped and retention-controlled.
7. Driver submits delivery; buyer performs final confirmation where required.

## Exception and reassignment

1. Authorized participant opens an exception with kind, details, and evidence.
2. Fleet proposes a compatible replacement resource set.
3. Affected buyer/seller approvals are recorded for live-trip changes.
4. New driver acknowledges; old assignment is replaced, not rewritten.
5. Audit/history preserves actors, reason, approvals, and resulting state.

## Notification and asynchronous effects

Business transaction writes an outbox event. A bounded worker creates recipient-
scoped notifications and optional provider deliveries. Clients use the linked
resource as truth and treat realtime/push/notification signals as invalidation.

## Current pooled pilot and completion

For the current end-to-end sequence, use [pooled freight](pooled-freight.md).
Initial dispatch reserves a Driver/vehicle; an on-route claim reuses that
assignment rather than starting another overlapping trip. VT prices each order
using cargo share and booked road distance. Fleet reviews feasibility, not an
arbitrary detour form. Seller code → inspection/load → departure is distinct
from unload quantities/photos → Buyer PIN → final receipt on successful assigned-Driver verification. Verified
receipts and completed orders must not prompt another upload or code.
