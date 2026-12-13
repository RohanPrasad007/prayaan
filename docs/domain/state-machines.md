# Domain state machines

This document summarizes principal lifecycles. SQL checks/triggers and API route
guards are authoritative. Client display states may be projections and must not
be written back as server states without an explicit adapter.

## Listing

```text
DRAFT -> PUBLISHED <-> PAUSED -> ARCHIVED
  └──────────────────────────> ARCHIVED
```

Only published lots are buyer-visible/orderable. A state change does not erase
price, supply, or stock history.

## RFQ

```text
DRAFT -> OPEN -> CLOSED -> AWARDED
  │       │  └──────────> AWARDED
  └───────┴──────────────> CANCELLED
```

Bid lifecycle: `SUBMITTED -> WITHDRAWN | ACCEPTED | REJECTED`. Award authority
belongs to the buyer; deadline/closure rules are server-enforced.

## Offer

```text
DRAFT -> OPEN <-> COUNTERED -> ACCEPTED
  │       │          ├──────> REJECTED
  └───────┴──────────┴──────> WITHDRAWN
                     └──────> EXPIRED
```

Versions are immutable. Acceptance is for an exact current version. Conversion
to order is a separate stock-validating transaction.

## Order and consignment

Representative order progression:

```text
PLACED -> CONFIRMED -> IN_TRANSIT -> DELIVERY_PENDING_CONFIRMATION -> DELIVERED
   └──────── permitted pre-loading paths ─────────────────────────> CANCELLED
```

Consignments progress independently through pending/readiness/assignment/transit
and delivery states, allowing one aggregate order to contain multiple sellers.
Cancellation is rejected when any affected consignment has crossed the safe
physical-execution boundary.

## Transport request

```text
OPEN -> ACCEPTED -> ASSIGNED
  ├──> REJECTED
  └──> CANCELLED
```

Client labels such as `NEW` or `REVIEWING` are view projections. They must map
to documented API states rather than create parallel server semantics.

## Trip and assignment

Trip:

```text
PLANNED -> AWAITING_ACK -> ACKNOWLEDGED -> IN_PROGRESS
                                      -> DELIVERY_PENDING_CONFIRMATION -> DELIVERED
any permitted pre-completion state -> CANCELLED
```

Assignment:

```text
PENDING_ACK -> ACKNOWLEDGED -> COMPLETED
     ├──────> REJECTED
     ├──────> CANCELLED
     └──────> REPLACED
```

Only one active assignment may own a trip. Driver duty (`off_duty`, `on_duty`,
`break`, `on_trip`) is separate from driver account state.

## Vehicle and driver verification

- Vehicle availability: `AVAILABLE | UNAVAILABLE | MAINTENANCE | SUSPENDED`
- Vehicle verification: `UNVERIFIED | PENDING | VERIFIED | DEMO | MANUAL_REVIEW`
- Driver account: `PENDING_ACTIVATION | ACTIVE | SUSPENDED | DEACTIVATED`
- Driver KYC: `NOT_STARTED | PENDING | SUBMITTED | APPROVED | REJECTED | DEMO | MANUAL_REVIEW`

`DEMO` is valid only under explicitly simulated configuration and is never
equivalent to official verification.

## Load and exception review

Load events begin `RECORDED` or `REVIEW_REQUIRED`; reviewed discrepancy can move
to `RESOLVED`. Trip exceptions are append-oriented and progress `OPEN -> RESOLVED`.
Resolution records an operational decision; it does not erase original evidence.

## Integration job

```text
PENDING -> RUNNING -> SUCCEEDED
   ^          ├────> RETRY_WAIT ──┘
   │          ├────> FAILED
   │          └────> UNAVAILABLE
   └──────────────── bounded retry
```

`DEMO` results are explicitly labelled. Lease expiry permits safe recovery of a
stalled worker but does not permit duplicate external effects without idempotency.

## Stop, receipt and correction projections

On a pooled trip, `POOL_STOP_PREPARED` means delivery quantities and proof were
submitted; `POOL_STOP_COMPLETED` follows that consignment's receiver code.
`DELIVERY_PENDING_CONFIRMATION` awaits the exact Buyer PIN, or represents an older verified receipt needing reviewed reconciliation. New successful assigned-Driver verification atomically makes that consignment `DELIVERED`; no subsequent email sign-off. Read status and `receiptVerifiedAt`; historical verified-pending rows must not request another PIN. All cargo/drop obligations must finish before shared trip/resource closure.

An audited Driver UNLOAD correction increments `correction_revision`, saves the
previous event/items/assessment in `load_event_corrections`, and recalculates
`RECORDED` versus `REVIEW_REQUIRED`. It is not Fleet `RESOLVED`, an edit to the
original LOAD, or authorization to change a completed handover. See
[pooled freight](pooled-freight.md) for gates and scope.
