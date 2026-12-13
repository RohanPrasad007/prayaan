# Exact consignment trip resolution

Implemented for [receipt trip targeting](https://trello.com/c/MSt6cTNw).
The shared policy is `@vt/api-contract/consignment-trip`, used by API projections
and Vendor normalization/receipt controls. It is a read policy; no association,
shipment, historical trip or authorization record is repaired or rewritten.

## Current versus history

An authorized order read returns one `journey` row per visible consignment.
Each row carries the exact order/consignment IDs and a `tripResolution`:

| State          | Meaning                                                                             | Current trip        |
| -------------- | ----------------------------------------------------------------------------------- | ------------------- |
| RESOLVED       | One distinct operational trip; or one completed trip when cargo itself is DELIVERED | Exact matching trip |
| MISSING        | No operational association and no eligible delivered history                        | null                |
| AMBIGUOUS      | Multiple eligible distinct trips                                                    | null                |
| INVALID        | Invalid/mismatched identity, unknown status or inconsistent projection              | null                |
| SELLER_MANAGED | Separate seller-managed dispatch contract                                           | null                |

Operational statuses are PLANNED, AWAITING_ACK, ACKNOWLEDGED, IN_PROGRESS,
IN_TRANSIT (legacy projection) and DELIVERY_PENDING_CONFIRMATION. CANCELLED
never wins. DELIVERED/COMPLETED remain history until the cargo is actually
DELIVERED; multiple eligible terminal links are ambiguous. Row order, timestamps
and missing display names do not establish operational authority. Duplicate join
rows for the same trip do not create a second association.

`tripHistory` and `transportRequestHistory` retain visible recorded associations.
The current request must be unique and non-cancelled and, where a current Fleet
trip exists, match its Fleet business. Ambiguous requests remain unselected.
Existing assignment projection semantics remain unchanged and have a separate
assignment-display task. Milestones and load evidence are bound to their own
trip and consignment, so a replacement trip never inherits another trip's loads.

Buyer tracking applies the same selection and reads approximate location only
for resolved trip IDs through the existing protected sampling function. It does
not fetch historical GPS to choose a trip. Missing/ambiguous cases return null
trip/location plus resolution, with the existing poll/precision/privacy contract.

## Vendor receipt flow

The adapter resolves links by exact cargo, validates order identity when present,
and stores the explicit resolution and current trip status. It ignores a stale
flattened trip ID when authoritative journey links are absent/ambiguous. Legacy
journey responses without explicit resolution still use the same uniqueness and
status policy. History arrays are never a fallback. Already-normalized legacy
records may use their own valid exact cargo trip ID; an order-first trip is never
substituted. Real backend payloads always pass through the stricter adapter.

Order detail and fulfilment share BuyerReceipt from PR510. Carrier receipt needs
a resolved exact trip, current readback, appropriate delivery state and all
existing proof/measurement/handoff/email prerequisites. Missing or ambiguous
assignment shows **Refresh this delivery's assignment** with no receipt-code,
challenge or confirmation write. Seller-managed receipt retains its independent
endpoint. Returned handoff identity, if supplied, must match the requested cargo
and trip before the code is displayed.

Receipt state is keyed by actor/business/cargo/trip/resolution/version. A trip
change retires a pending operation even if cargo version is unchanged. Late old
codes cannot appear in the new scope or trigger its readback. Mutations do not
automatically retry; uncertain outcomes require current server reconciliation.
The backend still validates membership, linked cargo, versions and operational
prerequisites at every write. This client policy cannot grant authorization.

[Explicit pending-delivery selection](buyer-delivery-selection.md) now delegates to these same exact-trip receipt controls and has separate independent QA.
No database migration, new dependency, environment variable or handoff is needed.
See [verification and independent QA](../testing/consignment-trip-resolution-2026-12-12.md).
