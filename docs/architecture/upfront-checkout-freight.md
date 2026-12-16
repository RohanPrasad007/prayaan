# Upfront checkout freight

**Shared review update, 12 December:** both Checkout and Buyer Order Details use the [same advance dialog](vendor-shared-advance.md), explicit UPI/NEFT/RTGS selection and bound amount/method approval. Existing order creation, historical schedules, exact consent, idempotency and direct-bank terms remain preserved. [Current local evidence and independent QA](../testing/vendor-shared-advance-2026-12-12.md).

Implementation card: https://trello.com/c/veZB19VL. API [PR #444](https://github.com/LaKsHaY5280/vt/pull/444) is merged at `4c3628977edc61d12f441c3587f742fc3faf8005`. This is the contract for the coordinated listing/checkout release; check [status](../status.md) and [dated evidence](../testing/upfront-checkout-freight-2026-12-11.md) for deployment/acceptance state. Matching Vendor clients are separate implementation cards. Hosted verification remains deferred to 13 December 2026.

## Vendor client

The matching [Vendor card](https://trello.com/c/kvrbllcH) implements the standard preview and single-advance client. Checkout requires an explicitly confirmed saved delivery gate; the business/user/cart/gate-scoped Query calls the preview only when inputs are valid, with no repeated background provider polling. It shows authoritative Goods + Freight = Total and the server's rounded 20% advance. Missing listing packing or provider/schema failures block payment visibly. Expired previews require refresh. Int8 minor amounts are formatted with BigInt rather than lossy floating-point conversion.

The payment dialog requires explicit approval of the displayed price, then creates/recovers one standard order and reads its current readiness. A changed total/advance or later saved-price revision requires a new approval. It submits the exact order version, total and current quote IDs, never the legacy default-Fleet target for this new OPEN release. Unknown payment outcomes retain the same body/idempotency key and authorized receipt readback; an explicitly changed consent gets a different fingerprint. Standard booking retries also retain their creation key until successful checkout; clearing it after confirmation permits an intentional new order. A stale/unmounted business scope cannot continue from an asynchronous booking into another payment.

Accepted negotiation and awarded RFQ actions ask the Buyer to confirm the actual saved delivery gate, then convert accepted server terms directly into `/orders/[id]` with attached freight. Seller acceptance cannot invent that gate. For an awarded RFQ with a confirmed Seller pickup override, preflight road pricing
and booked cargo use the same accepted bid gate; stale gates fail before provider
work and are rechecked in conversion. A bid without an override keeps listing
origin. Existing converted orders are reused. No cart round trip or standard-price preview is substituted for negotiated prices, and conversion records no payment. The order panel shows the exact goods/freight/total and one **Pay 20% Advance (Demo)** action with current-price approval; initial freight acceptance happens atomically with payment. Post-advance repricing still requires the separate explicit reapproval action, and historical orders retain their old schedule. [Client evidence and limitations](../testing/vendor-upfront-checkout-2026-12-11.md) remain separate from shared rollout and independent QA.

## Preview and booking

Transport-request list/detail now project these saved prices consistently with
exact string paise, accepted/indicative/stale/unavailable state and the same cargo
provenance. No second estimator is run on GET. [Read contract](transport-request-freight.md)
describes deterministic selection and stale pool-detail denial.

`POST /api/v1/checkout/freight-preview` authorizes the selected active Buyer, loads published listings from active sellers, resolves an owned saved delivery-gate version (or preserves unconfirmed manual-pin provenance), and computes conservative cargo from each listing's active, explicitly linked default packing declaration. One seller's lots must share one pickup gate. Every local declaration is validated before any provider request. Missing packing, invalid quantities and absent real gate coordinates fail rather than inventing dimensions, distance or a price.

The short database read finishes before provider routing. Road distance/time must come from OpenRouteService or Geoapify; these driving profiles are not truck certification. The existing published VT pilot tariff is explicitly demo pricing and excludes tolls/special services. The preview is private/no-store, nonbinding, expires in 300 seconds, reserves neither stock nor a vehicle, and uses **standard listing prices only**. Negotiated prices continue to come from accepted server-owned offer/RFQ terms, never the preview or a client unit price.

Standard booking and offer/RFQ conversion prepare provider plans before the write transaction. The existing transaction then rechecks authoritative price/agreement terms and stock, reserves stock, creates seller consignments and derives immutable packing v1. Before attaching each unaccepted platform estimate it compares actual booked gates, pinned profile IDs/versions, quantities and packing totals with the prepared plan. A changed default, gate or declaration causes the complete booking to roll back. Saved gate versions are resolved again in the write transaction. Contact snapshots are added without changing the physical gate binding. No provider wait holds stock/order/profile locks.

Each new order stores `advance_schedule = UPFRONT_20_TOTAL`, its platform freight, goods-plus-freight-plus-charges total, and the rounded 20% advance. Migration 169 gives existing orders the explicit default `LEGACY_GOODS_20_FREIGHT_FULL`; their original 20%-goods plus full-freight/charges calculation remains unchanged. Recorded payment amounts are never recomputed retrospectively.

Offer acceptance also validates the listing default before accepting commercial terms. Acceptance alone cannot invent the buyer's delivery gate: its existing conversion endpoint takes the destination and creates the priced order. Repeated conversion returns the existing order without another provider request, stock reservation or consignment.

## Single advance and release

`GET /api/v1/orders/:orderId/payment-readiness` returns the version, schedule, goods/freight/total, advance due and one current quote ID per active consignment. New orders may pay with an estimated, unaccepted platform price; missing, expired or physically stale prices make `canPayAdvance` false. A seller packing or booked-gate change invalidates the fingerprint even if the old estimate has not yet been replaced.

For a new schedule, `POST /api/v1/orders/:orderId/payments/demo` with `purpose: ADVANCE` requires explicit consent fields in addition to the existing simulated method:

```json
{
  "purpose": "ADVANCE",
  "method": "NEFT_SIMULATED",
  "expectedOrderVersion": 1,
  "expectedTotalMinor": "31250",
  "freightEstimateIds": ["00000000-0000-4000-8000-000000000001"]
}
```

Use actual IDs and values from the current response; the example UUID is illustrative. The transaction locks order, cargo in stable ID order, then quote rows. It requires exactly one current platform price for each active cargo, unchanged order version/total, expiry and physical fingerprint, and no conflicting accepted price. Only then does it accept the estimates, record 20% of the full total, confirm the order and create OPEN transport requests in the same transaction. Errors roll back all these writes. Retrying after an unknown outcome uses the existing idempotency key/readback; a distinct duplicate payment fails.

This endpoint **remains simulated** and returns `SUCCEEDED_DEMO` / `DEMO — NO REAL MONEY MOVED`. It cannot verify bank credit. Existing non-void direct-bank instructions block mixing a simulated advance into that flow. The separate approved direct-bank release still requires the payee's actual full goods credit and applicable carrier credit; it does not create a simulated receipt or claim automatic settlement. See [direct-bank payments](../api/direct-bank-payment-handoff.md).

## Fleet visibility and subsequent packing

An active authorized Fleet can immediately discover the OPEN request with its accepted platform price, while cargo still has `SELLER_DECLARED_PLANNING` provenance and `is_cargo_ready = false`. The list exposes packing version/provenance/readiness and filters platform prices whose fingerprint differs from current cargo. Another account without Fleet membership cannot use that business's query. Discovery is planning, not permission to load or proof of capacity, carrier assignment, actual weight or handover; existing physical pickup/loading gates remain in force.

Before readiness/Fleet acceptance the seller may still adjust the existing packing plan using an active profile version linked to that order-item listing. It locks request before cargo, matching Fleet claim ordering. Changing cargo invalidates the old price. The Buyer may recalculate platform freight from the updated declared plan without falsely marking it measured/ready. After an advance, a changed accepted price is retained as superseded history; the replacement remains unaccepted and the Buyer explicitly reapproves it with the existing `accept-freight` action. The recorded advance stays unchanged and the revised total determines the later balance. No silent post-payment price acceptance occurs. Assigned/ready cargo retains its existing replan guards. Gate changes remain before handover only.

## Release boundary

**Later 11 December read-only finding:** the shared ledger also contains an external applied listing-default migration absent from git; the known canonical prefix below remains 166, but the ledger is not clean. Both required function/column are still missing. See [migration recovery](../operations/migration-gap-2026-12-11.md); status/503 diagnostics do not complete that recovery.

Migration169 is now applied with canonical167–171 on the approved VT database. Historical orders retain the legacy schedule; new priced orders use UPFRONT_20_TOTAL. Matching API/Vendor/Fleet artifacts are required, and hosted verification remains deferred to13December. See [the shared rollout](../operations/migration-rollout-2026-12-11.md).
