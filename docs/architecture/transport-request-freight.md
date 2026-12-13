# Transport request freight projection

The [API residual-audit card](https://trello.com/c/xxVrkNau) is implemented against
the approved pooled-freight pilot, rather than the older carrier-bidding proposal.
`GET /transport-requests?businessId=...` and `GET /transport-requests/:requestId`
now use one deterministic selection/projection and return private, uncached data.

## Read contract

Both reads include `freight_estimate`, `freight_estimate_id`, exact string-paise
`freight_amount_minor`, and `freight_status`:

| Status        | Meaning                                                                                                                                                                               |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ACCEPTED`    | Current unsuperseded accepted freight; not a payment/settlement claim.                                                                                                                |
| `INDICATIVE`  | Current unaccepted reference. It does not authorize a Fleet claim, carrier payment or departure.                                                                                      |
| `STALE`       | Selected platform snapshot no longer matches the cargo/gates/packing/routing revision. Amount, ID and nested estimate are null. Refresh/reprice and obtain explicit Buyer reapproval. |
| `UNAVAILABLE` | No usable current record. Amount, ID and nested estimate are null; no zero/default distance/rate is invented.                                                                         |

Selection excludes superseded records and expired **unaccepted** records. An
accepted commitment does not disappear merely because its original offer expiry
passed. Accepted carrier quotes outrank accepted platform tariffs; accepted
records always outrank newer unaccepted references. Remaining candidates use
acceptance/creation time and UUID as deterministic tie breakers. The selected
platform fingerprint must match the exact returned cargo snapshot. A stale
accepted platform price is not replaced with an unaccepted amount to conceal the
need for Buyer reapproval.

The SQL projection casts int8 `amount_minor` to text **before** JSON construction.
Top-level and nested amounts therefore retain values above JavaScript's safe
integer range, such as `9007199254740993`. Use BigInt/decimal-safe formatting in
clients; converting it to a JS number can still round it. The existing Fleet
formatter/model migration remains a separate UI concern.

List and detail also carry `order_id`, `packing_version`, `routing_revision`,
`is_cargo_ready`, `cargo_measurement_source`, weight, volume and package metadata.
These are current cargo fields, not newly invented measurements. In particular,
`SELLER_DECLARED_PLANNING` with `is_cargo_ready:false` is a planning upper bound;
it is not final packed weight or a completed load.

## Authorization and availability

The list still requires membership and active `FLEET_OPERATOR` capability for the
selected business. Targeted requests remain scoped to that business. Open-pool
availability still requires a current accepted price and the existing request /
RLS eligibility rules; indicative references never advertise a new pool job.
Stale pool cargo is omitted from the list and returns 404 through a retained
Fleet detail URL. The authorized Buyer can inspect the request's `STALE` state;
a targeted owner can inspect its own request without receiving an old amount.
An unrelated account cannot read either financial projection.

All reads use the restricted runtime connection and existing RLS. They never
write a new estimate, change an accepted amount, call a routing provider, mark
payment, reserve capacity or change a role. Dispatch claim/assignment and pickup
continue to enforce their own current authoritative rules.

## Booking and deliberate scope

The [Fleet display follow-up](fleet-freight-display.md) now retains this status
and exact string paise in the mapper/detail summary, with stale suppression and
the approved `/quotes` pricing link. It does not restore mandatory pilot bidding.

The [upfront booking workflow](upfront-checkout-freight.md) already derives
consignment planning weight/volume from actual ordered quantities and explicitly
linked listing packing declarations. Standard checkout, negotiated-order and RFQ
conversion attach road-provider/platform prices before seller final readiness.
Missing physical declarations or provider routes fail visibly; quantity alone
never supplies density or package dimensions. Final seller packing/measurement
and Driver loading are later, distinct operations. No second auto-estimator or
read-triggered paid provider call was added.

The card's current 10 December decision explicitly supersedes the historical
corridor-discovery/broadcast and Buyer target-rate/counter-offer proposal for the
pilot. This change does not add bidding to the fixed Buyer-accepted tariff flow.
The [12 December decision](../decisions/0017-retire-vendor-freight-bidding-proposal.md)
now retires the optional Vendor Fleet-picker/quote-broadcast/counter-offer
proposal entirely. Existing legacy APIs and accepted history remain; general
matching keeps its own scope. None is a missing prerequisite for this API slice.

No dependency, environment variable, migration, index or policy change is needed.
Use matching API/generated types against only `vt-staging` in `tester` under
`akshaytester5280@gmail.com` (`aqziacloliklfqxvtzjj`). Hosted checks remain
13 December 2026. [Verification](../testing/transport-request-freight-2026-12-11.md)
separates controlled HTTP/RLS evidence from independent Rohan/hosted acceptance.
