# Vendor web API integration

RFQ detail/bid reads now preserve all items; bid POST maps every current
`rfqItemId` exactly once with bounded quantity and integer `unitPriceMinor`.
The adapter requires a returned bid ID, retains unchanged uncertain retry
key/validity in memory and rejects inconsistent readback totals. The existing
API contract supports these arrays without a migration. See
[multi-item RFQ workflow](../../architecture/vendor-multi-item-rfqs.md).

The [direct-bank client](../../architecture/vendor-direct-bank.md) uses owner-only beneficiary GET/PUT with expectedVersion, selected-business instruction GET with consignmentId validation, explicit pinned freight acceptance, party-scoped state actions and private signed receipt APIs. Only an exact server release receipt clears the original booking attempt. Unknown outcomes retain body/account/business-bound opaque keys; unmount/scope changes stop digest-delayed writes and old-scope readback.

**Trade mandi comparisons:** actual linked `lot_id` is preserved in the RFQ client projection; free-text items require explicit canonical reference selection. Existing mapped market reads use the exact commodity/state/trade mass unit with `limit=50` to reuse worker snapshot/cache pages; only five returned observations are shown explicitly. Runtime provenance/unit/freshness validation, state-specific errors and manual retry never write a listing/offer price. [Context and policy](../../architecture/trade-mandi-reference.md).

**Document packets:** selected-party order detail and fulfilment read the narrow trip/consignment manifest, validate its complete four-kind revision and render status/history. Downloads accept only constructed matching-order/cargo paths; the new narrow packet PDF prevents printing other pooled cargo. Private blobs are revoked on scope/revision changes and errors never become document links. Party evidence signed Storage downloads omit session credentials. [Contract, UI and security boundary](../../architecture/vendor-consignment-documents.md).

**Weight decisions:** scoped Query reads `weight-policies` plus `activePolicyId`, `load-events` and `weight-adjustments` for the exact consignment. Runtime schemas reject incomplete/mixed responses instead of inferring no history. RHF/Zod sends explicit basis points, selected business, immutable policy/agreement IDs and signed string paise; counterpart approvals require explicit consent. Error/conflict refresh never claims success. Existing routes and ownership checks are unchanged. [Client contract and limitations](../../architecture/vendor-weight-variance.md).

**Ratings:** the order review form reads server-owned eligibility for the selected business, submits one completed-transaction review, and PATCHes edits with the originally loaded version. A background version change blocks save until explicit reload. `existingReview` and `canEdit` recover the owner's actual hidden/pending/current record; no duplicate or fabricated public entry is supplied if this projection is unavailable. Public profile calls preserve the full `data/metrics/offset/limit` envelope and show zero/limited/observed counts honestly. History remains private and no Vendor moderation action exists. See [the handoff](../../api/verified-ratings-handoff.md).

**Listing packing:** Create Listing submits required `packingProfiles`; Edit Listing reads the authoritative lot and replaces links with `PATCH /lots/:id` and the originally edited `expectedVersion`. The business-scoped library is queried only in Listings. Inline profile creation sends explicit mm/cm/m and g/kg decimal declarations to `/packing/profiles`; API conversion remains authoritative. Orders select from each item's authorized linked projection with its default pre-selected, never from the whole private library. Save consignment packing and measured staging remain separate. [Contract and client evidence](../../api/listing-packing-handoff.md) describe stale revision, missing profile and rollout guards.

The vendor Next.js app uses Better Auth for email sessions and a server-side
`/api/*` proxy for same-origin browser requests to the single VT API.
All runtime services use the VT API. The server-only upstream is
`VT_API_BASE_URL`. Use the [environment matrix](../../getting-started/environment.md)
for deployment variables.

**Scoped sessions:** This client uses `/api/auth/vendor` and forces
`X-VT-App: vendor` on SDK/JSON/protected API document requests. The proxy relays
only Vendor cookies and rejects other auth scopes. Canonical Vendor projection
is required before private workspace use; failed reads cannot authenticate local
cache. [Design](../../architecture/vendor-workspace-identity.md) and
[local evidence](../../testing/vendor-workspace-identity-2026-12-11.md) separate
implementation from [real cross-app QA](https://trello.com/c/cumHmAg1).

## Authority and boundaries

The [OpenAPI contract](../../api/openapi.yaml),
[endpoint reference](../../api/endpoint-reference.md), and
`apps/api/src/routes/` define current routes and authorization. The vendor
service adapters in `apps/vendor-web/src/services/api/` map that contract
into app models. They cover identity, catalogue, listings, cart, orders,
negotiations, freight, payments, disputes, notifications, and subscriptions.
A connected failure must surface as an error, never a mock success.

The app's buyer/seller workspace preference is client state, not an
authorization claim. The API enforces active business membership and
capabilities; PostgreSQL RLS supplies another tenant boundary. Money and
server-calculated totals remain authoritative on the API. Demo payments and
freight quotes must keep their simulation labels.

## Negotiated checkout

Accepted negotiation and awarded RFQ actions confirm the actual saved delivery gate and convert the accepted server terms directly into a priced `/orders/[id]`. Existing conversions are reused, with no cart mutation or payment at conversion. A legacy `/checkout?offerId=...` link offers the same gate-confirmation handoff rather than pricing the agreement at standard catalogue rates. Ordinary items use `/checkout?mode=standard`; an unscoped mixed checkout remains blocked. Standard checkout previews Goods + Freight and the 20%-of-total advance from the API once the actual saved gate is confirmed. Missing packing and provider/schema failures block payment. The initial platform price is accepted atomically with the simulated advance; a separate initial manual freight acceptance is not required. Post-advance repricing still requires explicit reapproval, and historical schedules remain unchanged.

The connected demo advance keeps one idempotency key per buyer business,
order, payment method and exact upfront-consent fingerprint until the API confirms a receipt. If a payment
response is lost, the client reads the authorized order and accepts only a
recorded successful advance with the same method and a valid amount/reference.
If the readback is unavailable or unconfirmed, the attempt remains retryable
with the original key; the UI does not infer success from an error or from
local state. This is synthetic payment bookkeeping, not bank settlement.

## Query and test coverage

Business-scoped TanStack Query keys now cover owned listings, catalogue
product detail, orders and order detail, RFQs, notifications, subscription,
cart, checkout/freight, and selected mutations. Other service paths still
need migration. See the [query and preference guide](../../development/vendor-query-and-preferences.md)
and the [tooling plan](../../development/tooling-implementation-plan.md).
Controlled MSW and Faker fixtures cover selected catalogue and dispute tests,
not every connected flow.

From the repository root:

```sh
npm run typecheck --workspace=@vt/vendor-web
npm run lint --workspace=@vt/vendor-web
npm run test --workspace=@vt/vendor-web
npm run build:vendor
npm run openapi:check
```

A full signed-in vendor browser journey on the current protected preview
remains a release gate. The [project status](../../status.md) records what has
actually passed; the [release rehearsal](../../operations/release-rehearsal.md)
records dated hosted API evidence.

## Current packing, freight and receipt UI

Listing creation and checkout use the shared operational-pin selector for exact
user-confirmed saved gates. Server snapshots retain versioned provenance. Follow
[pooled freight](../../domain/pooled-freight.md) for Seller packing/readiness and
Buyer calculation/acceptance; listing price and goods quantities are not a packed
weight/volume declaration. Taxonomy selection uses one active commodity row;
[canonical goods](../../api/b2b-product-catalogue-handoff.md) supersedes old seeds.

Order receipt state comes from `delivery_receipt_ready` and
`delivery_receipt_verified_at`. **Get Receipt Code** stays disabled until saved
quantities and both READY photos pass the server checks. The code confirms
receipt after unloading; it does not authorize cargo release. A generated code
is bound to its consignment. **Refresh receipt status** reconciles Driver
verification and persisted completed status after reload, without another receiver PIN or email action. Historical verified-pending rows show reviewed-reconciliation guidance. Accepted price and monetary history remain
server-owned; changing ETAs does not reprice accepted freight.

## Operational fulfilment

The implemented [upfront freight client](../../architecture/upfront-checkout-freight.md) previews standard listing prices only, renders booked authoritative totals, obtains `payment-readiness`, and submits the approved `expectedOrderVersion`, `expectedTotalMinor`, and `freightEstimateIds`. Reuse the same key for the same unknown outcome; a changed total must be shown and explicitly approved again. No catalogue price is substituted for negotiated terms. Subsequent cargo changes require reprice and buyer reapproval; physical readiness remains distinct. [Client verification](../../testing/vendor-upfront-checkout-2026-12-11.md) does not establish shared schema/deployment or device acceptance.

[Seller fulfilment](../../architecture/vendor-seller-fulfilment.md) binds the existing ready/readiness/code, business-setting, self-dispatch/proof and buyer action-confirmation APIs to the operational screen. Measured cold-chain/hazard/body requirements are preserved. Carrier receipt uses the per-consignment trip endpoint; seller proof uses the seller-dispatch endpoint. The self-dispatch credit gate also supports the approved payee-confirmed direct-bank goods ledger, with explicit legacy advance compatibility. A selected-business change invalidates multi-step writes and ephemeral codes; retries read authoritative state.

## Listing physical packing contract rollout

The [listing/profile editor](../../api/listing-packing-handoff.md) implements required `packingProfiles`, versioned link replacement and select-only linked order plans. The upfront freight client uses the matching booking/consent contract. Coordinated schema/API/client deployment and independent acceptance remain pending; generated types alone are not acceptance evidence.
