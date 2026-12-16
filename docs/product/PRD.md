# VT product requirements document

**Fleet Select Vehicle / Pooling — 14 December:** Available truck and Add to
travelling truck are explicit paths. Roster eligibility, static fit, current
schedule/reservation, Seller readiness and physical review remain independent.
The existing preview presents returned road geometry, stops, extra travel, load
ETAs and capacity together; pickup-search distance is distinct from GPS quality.
Assignment requires the current versioned preview and explicit fit/access review.
[Behavior and acceptance boundaries](../testing/ux/fleet-vehicle-selection/verification.md).

**Fleet Request Details — 14 December:** early transport planning may proceed
before Seller readiness, subject to current approved freight and server checks.
Pickup remains separate. Existing plans resume through the existing planning flow;
recorded assignments open directly and closed/blocked states cannot restart.
Cargo/gates/freight precede contextual road, fit and bank details. Confirmations
retain failed drafts and unknowns never imply approval or permission.
[Behavior, screenshots and QA boundaries](../testing/ux/fleet-request-detail/verification.md).

**Fleet Transport Requests queue — 14 December:** actionable returned work comes
first, with separate Fleet/open-pool ownership, freight, readiness and decision
states. Acceptance reserves the request only; planning, assignment, dispatch and
pickup have their own checks. Decline records the existing validated reason;
unconfirmed actions retain drafts and require readback. Counts/search are bounded
to the existing 100-record API. [Behavior, evidence and independent QA](../testing/ux/fleet-request-queue/verification.md).

[Party-supplied e-way packet files](../architecture/party-eway-packet-files.md) now open/download as validated PDF, PNG or JPEG in Fleet and Driver, with exact packet identities, expiry and scoped offline handling. [Verification and independent QA](../testing/party-eway-packet-files-2026-12-13.md) distinguish local fixtures from hosted/native acceptance. No migration or environment changes.

[Fleet split and consignment progress](../architecture/fleet-split-progress.md) now joins planned/actual stop order, measured cargo by load/leg, proof, receipts, readiness delays and exceptions in Assignment Details. [Local verification and independent QA](../testing/fleet-split-progress-2026-12-13.md) preserve scope/version and hosted/native evidence boundaries. Migration198 adds a narrow owner-only stop-proof lookup; no environment changes.

[Fleet remaining-stop replanning](../architecture/pooled-route-replanning.md) now supports explicit outstanding-stop order, exact versioned preview/claim, completed/current-stop protection and renewed Fleet review. Passenger-car routing limitations are explicit. [Local verification and independent QA](../testing/pooled-route-replanning-2026-12-13.md) remain separate from hosted/native acceptance. No migration or environment changes.

[Explicit vehicle holds and booking conversion](../architecture/capacity-hold-booking.md) now provide a Fleet-owned 15-minute reservation, expiry/release/current-state recovery and atomic conversion to a vehicle-protected planned trip. Reading an invitation reserves nothing; Driver assignment and payment remain separate. Shared rollout and independent QA are recorded in the linked verification record.

[Final carrier receipt by Buyer PIN](../architecture/delivery-pin-final-receipt.md): successful assigned-Driver verification completes the exact delivery, with no extra Buyer email action, checkbox or confirmation button. Issuance alone never completes. Split gates, proof/quantity checks, independent payment and resource closure remain protected. Migration196 and paired client/API releases are required; historical pending/disputed receipts stay in reviewed reconciliation.

[Automatic travelling-truck invitations](../architecture/pool-match-invitations.md) add incremental worker qualification, actual road-approach ranking, Fleet-scoped expiring suggestions and deduplicated notifications. Unknown Seller waiting prevents automatic invitations; manual conditional planning remains available. Suggestions reserve no capacity and use the existing fresh preview, physical-fit review and locked claim. Migrations194–195 are applied to canonical vt-staging; matching API/worker/Fleet hosted revisions remain a separate release gate; see the linked verification record for rollout and independent QA.

[Pickup proximity discovery](../architecture/pooling-pickup-discovery.md) uses the approved 200 km straight-line range from a selected truck or remaining saved road route. GPS remains within 200 m accuracy and ten minutes; provider preview/locked claim still check actual roads, capacity, timing and accepted prices. See the linked verification record for current evidence and independent QA.

[Fleet route maps](../architecture/fleet-route-map.md) shows saved road legs with numbered booked stops, street tiles, zoom/pan and Fit route across Assignments, Requests and Operating Areas. Shared geometry budgets remain enforced for longer pooled routes; map navigation does not edit freight or dispatch. See the linked verification record for current checks and independent acceptance.

[Buyer-approved split delivery](../architecture/split-delivery.md) is implemented and locally verified for 2–4 same-Buyer gates approved before the advance, exact per-drop measurements/receipts, conservative capacity and final receipt through each verified Buyer PIN. [Evidence and release/QA gates](../testing/split-delivery-2026-12-12.md) distinguish local verification from shared rollout and hosted/device acceptance.

Vendor classification must expose every approved goods path with searchable Category → Subcategory → Product type controls, keyboard/scroll support and an explicit Other/custom fallback. Catalogue product choices follow selected parents; removing parent chips clears their descendants. Services remain excluded from new physical goods. Source workbook totals are distinct from the approved goods subset and referenced test entries. [Behavior](../architecture/vendor-taxonomy-selection.md) and [verification](../testing/vendor-taxonomy-selection-2026-12-12.md).

Checkout and Buyer Order Details must use one [simulated-advance review](../architecture/vendor-shared-advance.md), with explicit UPI/NEFT/RTGS selection and approval of authoritative current amounts. No write occurs on open/focus/close/method choice. Preserve historical schedules, require renewed consent after changed terms, prevent duplicate actions and distinguish confirmed/uncertain results. Direct bank remains a separate full-credit workflow. [Verification / independent QA](../testing/vendor-shared-advance-2026-12-12.md).

[Repeated whole-consignment pooling](../architecture/remaining-route-pooling.md) extends the two-order pilot with saved-packing planning before readiness, remaining-leg capacity, repeated audited revisions and explicit Fleet recovery. Pickup authorization, fixed prices, physical history and individual Buyer receipts remain mandatory. See that document for current verification and rollout status.

Vendor contact, freight and fulfilment controls reuse [shared UI](../design/shared-ui.md) while retaining explicit commercial consent, exact cargo/actor authority and snapshot semantics. Validation errors must be programmatically associated with their fields; keyboard/pointer recovery and mobile action reachability are covered by the [controlled verification](../testing/vendor-shared-ui-2026-12-12.md), separate from independent QA.

The optional Vendor Fleet-picker, freight quote broadcast, target-rate and counter-offer proposal is [retired by approved decision](../decisions/0017-retire-vendor-freight-bidding-proposal.md). Keep Buyer-approved VT fixed platform pricing and Fleet job claims. Goods offers/RFQ negotiations and existing accepted carrier history remain separate; no new carrier bidding UI is required.

Vendor Profile must show the selected business's saved operational pickup/delivery contacts separately from account/login phone, including an explicit email-login empty state. Distinct contact purposes, owner-only editing, honest read failures and unchanged booked snapshots are required. [Architecture](../architecture/vendor-shipment-contacts.md) and [verification / independent QA](../testing/vendor-profile-contacts-2026-12-12.md).

Each Seller consignment has one Prepare & hand over cargo panel on Order Details: saved packing review, explicit readiness and Driver pickup PIN. Completed steps stay visible; assignment, freight and cargo blockers stay separate. Reload cannot recover or automatically replace a secret. See [inline pickup](../architecture/vendor-inline-pickup.md).

Vendor order transport details show the exact consignment/current-trip assignment, including pending acknowledgement and missing display details. Names/plate never establish assignment state, and assignment never proves pickup. Fleet-private phone/roster data remain withheld; seller-managed declarations stay separate. See [assignment policy](../architecture/order-assignment-visibility.md).

[Order freight visibility](../architecture/order-freight-visibility.md) now separates seller-withheld, unknown, estimated and accepted charges, including actual accepted zero. Shared quote/readiness policy and Vendor labels preserve historical totals while withholding an incomplete current landed total. [Verification and Rohan QA](../testing/order-freight-visibility-2026-12-12.md) remain separate from hosted acceptance. No migration or environment changes.

[Order financial scope](../architecture/order-financial-scope.md) separates seller goods receivables from buyer whole-order simulation records. Sellers receive no aggregate payment history or invented balance; buyers use exact server readback, and direct-bank records remain separate. [Verification and Rohan QA](../testing/order-financial-scope-2026-12-12.md) distinguish controlled checks from independent/hosted acceptance. No migration or environment changes.

[Buyer delivery selection](../architecture/buyer-delivery-selection.md) now makes pending cargo explicit and freezes each receipt flow across reorder/refresh. Changed identity closes the old form without selecting another delivery; expiry and late-response guards remain shared with fulfilment. [Local evidence and Rohan QA](../testing/buyer-delivery-selection-2026-12-12.md) are separate from hosted acceptance. No migration or environment changes.

[Exact consignment trip resolution](../architecture/consignment-trip-resolution.md) selects a unique current association and preserves separate history. Missing/ambiguous trips block receipt writes and buyer tracking instead of choosing an order-first trip. [Verification and independent acceptance](../testing/consignment-trip-resolution-2026-12-12.md) remain explicit; no database migration or environment changes.

[Vendor mode and cargo actions](../architecture/vendor-workspace-identity.md) use a single permitted Dashboard selection and actual order-party authority. Own-seller preparation/fulfilment works independently of a saved Buying preference; buyer freight/payment/receipt actions require the actual buyer business and capability. [Verification and independent QA](../testing/vendor-selling-pickup-2026-12-12.md) separate local coverage from hosted/Driver acceptance.

[Profile-confirmed cargo readiness](../architecture/profile-confirmed-readiness.md) derives saved physical totals after explicit Seller confirmation, with shipment-only edits, atomic assigned-capacity checks and separate Driver measurement provenance. Legacy measured readiness remains available; physical packages have no invented legacy-equivalent conversion. Migrations183–185 are applied; independent Rohan/hosted acceptance remains separate.

[Vendor contact completion](../testing/vendor-contact-completion-2026-12-12.md) requires an Indian mobile for new/resumed setup, initializes private operational defaults and preserves separate Profile, explicitly confirmed booking receiver and existing-shipment correction flows. Per-booking phone remains optional; account/login phone and operational contact verification remain distinct.

[Admin review queue navigation](../architecture/admin-review-queue-navigation.md) requires newest registrations first, searchable Driver/vehicle queues, prominent whole-subject review and named document shortcuts. Current progress guides the next action; final independent approval remains explicit.

[Vendor action guidance](../architecture/vendor-action-guidance.md) requires visible nearby reasons for unavailable checkout/staging/pickup/dispatch actions, identifying the responsible party and recovery. Invalid measurements may still submit to expose field errors; missing server permission cannot be inferred locally. Explicit price/receiver consent, exact agreement terms and independent receipt remain mandatory.

[Vendor operational gate selection](../architecture/vendor-operational-gates.md) now spans saved gates, debounced place suggestions, interactive click/drag map with manual fallback, listing edits, RFQs/quotes, checkout and booked corrections. Selecting a provider result never confirms a gate; owners explicitly confirm actual entrances. Legal/billing addresses and booked snapshots remain separate. Quote gates are retained and revalidated before booking; existing booked changes require the established approvals and freight reapproval.

[Trade Chat messenger restoration](../architecture/trade-chat-messenger-layout.md) restores viewport-constrained conversations/messages, a visible composer/action area, scoped per-thread drafts and optional details while preserving current green styling, complete negotiated terms, revision safeguards and checkout rules. Independent hosted/device QA remains separate.

[Vendor focus revalidation](../testing/vendor-focus-refresh-2026-12-11.md) now preserves the current authorized view, drafts, Query cache and active request generation. Cold/selection/error recovery stays blocking; real actor/business/permission changes still clear private scope. Independent Rohan/hosted acceptance remains open.

[Unified KYC and vehicle review](../architecture/unified-review-workspace.md) implements a shared Driver/vehicle queue and in-place document review followed by explicit final approval. One Admin independent of submission can perform both steps. Document completion alone is not approval. Fleet/Driver show one current overall status, remaining action and final rejection reason; detail is secondary. Missing, expired or replaced evidence blocks approval. [Verification and independent acceptance](../testing/unified-review-workspace-2026-12-11.md) remain separate from hosted release.

**Admin remediation — 11 December:** [the remediation report](../operations/admin-remediation-2026-12-11.md) supersedes the earlier warning. Migration 177 preserves and disables the five extra grants and enforces the four-email/role invariant. The website now has session-safe recovery, exact uncertain retries, a Review Desk, linked records and bounded operations. Four active roster entries does not imply four enrolled verified identities: normal staff OTP and hosted acceptance remain independent.

[Prayaan infrastructure compatibility](../operations/prayaan-infra-cutover.md) is applied through 177: exact restricted-role grants and integrity guards, one physical ledger with old-name view, dual Realtime claims, renamed worker/Vault and verified private-object copy. Local runtime uses the new role; shared bucket writers/hosted env and final legacy retirement still require the coordinated release.

[Environment-driven product branding](../architecture/app-branding.md) uses configured Prayaan names with VT fallbacks, compatible app-local storage/QR changes and separate native/hosted acceptance. Live DB/Storage/Realtime identifiers remain on their coordinated cutover.

Seller packing management supports reusable profile revisions and confirmed
archive in Listings. Adopting a new profile version requires explicit relinking;
booked snapshots remain historical. Orders displays pinned planning package,
weight and volume totals separately from final measurements and staging.
[Implementation and acceptance](../testing/vendor-packing-management-2026-12-11.md).

Dispatch requires explicit road-access/physical-fit confirmation and booked
stop-order review. Human review notes are optional; planning dates stay visible
and editable without becoming a guaranteed ETA or reservation. [Implemented flow](../architecture/dispatch-review-confirmation.md).

Current Driver/Vehicle verification is [Admin-only](../architecture/admin-entity-verification.md): current independent document reviews plus explicit entity approval, mandatory reason/audit, stale-revision guards and no Fleet/Driver self-approval. Applied migrations 172/173; matching hosted/device acceptance remains separate.

**Fleet freight visibility:** request detail identifies accepted versus indicative
prices and stale/missing data, preserves exact paise and links to the published
VT pricing rule. The fixed-price pilot supersedes the historical required
carrier bid form; accepted freight never means bank settlement. See
[the client contract](../architecture/fleet-freight-display.md).

**Driver identity:** Driver is a dedicated enrolled-person app, independent of
Vendor/Fleet business selection. Login and restoration require a real ACTIVE
enrollment, authorized employing Fleet and currently bound Driver-scoped session.
Only a deliberate Driver login may replace an older Driver binding. Missing or
suspended enrollment offers explicit Fleet-contact/sign-in guidance; no invented
Driver identity is allowed. Logout hides old work immediately and preserves
owner-scoped offline actions without replay under a replacement account. See
[the implemented contract](../architecture/app-identity-context.md) and
[acceptance boundary](../testing/driver-identity-2026-12-11.md).

**Freight visibility:** transport-request list/detail distinguish accepted
commitments, unaccepted indicative references, physically stale prices and missing
prices. Stale/missing amounts are not shown as zero or substituted defaults.
Initial cargo estimates come from saved packing declarations, not invented
density; physical readiness remains separate. The approved pilot does not require
new carrier bidding/target rates. [Read behavior](../architecture/transport-request-freight.md).

**Admin evidence review:** active members of the fixed four-person staff roster
can inspect submitted Driver KYC/vehicle evidence, see private history and record
independent manual approval, rejection or suspected forgery. Passing reviews need
an expiry; submitters cannot self-review and another admin resolves a forgery
concern. Human inspection is not government/issuer verification. Queue, private
preview, explicit confirmation and safe retry behavior are implemented in the
[Admin review client](../architecture/admin-document-reviews.md); demo flows
remain separately labelled, and independent/hosted acceptance remains separate.

**Direct-bank Vendor workflow:** business owners configure versioned private beneficiaries; buyers open an unpaid bank-record order, explicitly accept current freight prices, independently verify beneficiaries and report transfers. Seller credit confirmation, disputes, reversals and API-controlled full-credit release are separate actions. Each Seller and bound carrier has its own instruction. A carrier chosen after open-pool release can receive a pre-pickup freight instruction; unbound freight never invents a payee. A UTR/receipt is not settlement, and no VT custody/provider bank integration is claimed. [Implemented workflow](../architecture/vendor-direct-bank.md).

Fleet vehicle registration identifies a globally duplicated plate at its input with actionable privacy-safe copy. Drafts remain editable; an unrelated conflict must not invent a duplicate or disclose another fleet's vehicle. [Implemented form behavior](../development/fleet-forms.md).

Vendor Seller owners can explicitly decide e-way applicability, name an authorized participating generator and record privately supplied portal evidence. Buyers read and can supply only when named; independent platform manual review, expiry/replacement/vehicle mismatch and reported cancellation stay distinct from government authenticity. [Implemented workflow](../architecture/vendor-party-eway.md) does not issue bills or establish readiness from a number alone.

Operational shipment contacts are now explicitly confirmed: private business Pickup/Delivery defaults, alternate receiver/account suggestions, missing/unverified labels and immutable booked snapshots with authorized active correction. Account login phones and public catalogue do not become shipment contacts automatically. [Workflow](../architecture/vendor-shipment-contacts.md) separates geographic gates from named operational contacts.

Negotiated offers retain every intended product, immutable sale units, exact accepted version and per-line prices/quantities. Counteroffers cannot silently drop non-anchor products; refreshed revisions need renewed consent. Simulation receipts never imply escrow custody or bank settlement. [Implemented workflow](../architecture/vendor-negotiated-products.md) records legacy-unit reapproval and applied withdrawal schema and separate deployment acceptance.

Vendor wholesale now uses authoritative sale units and nullable pack snapshots, explicit physical-unit comparison, pinned-version pack edits, separate estimated/accepted/unknown freight and original-Buyer atomic reorder with confirmation and cart readback. See [the implemented workflow](../architecture/vendor-wholesale.md).

Government mandi comparison is now available beside RFQs, quotations and negotiation products. Canonical commodity/state selection and explicit source/unit/freshness preserve the user's negotiated price. No name-based auto-mapping, pack-to-mass guess, automatic discount or official-modal min/max substitution is permitted. [Implemented workflow](../architecture/trade-mandi-reference.md) keeps independent acceptance separate.

Vendor order and fulfilment screens expose the authorized per-consignment document manifest, historical versions, private download and open-to-print actions. Missing LR, invoice drafts, unverified party e-way evidence and delayed e-POD stay truthful; no document is synthesized as officially issued. [Implemented workflow](../architecture/vendor-consignment-documents.md) separates this client release from independent browser/printing acceptance.

Vendor consignment weight review now displays separate pickup and transit baselines, historical policy/classification and evidence references. Buyer/Seller owners explicitly propose/approve tolerance versions and signed commercial adjustments or dispute an agreement. No default tolerance or automatic amount/payment change is introduced. [Implemented workflow](../architecture/vendor-weight-variance.md); independent two-owner browser acceptance remains open.

Booked pickup/delivery gate corrections require explicit affected-business
reapproval before handover; live rerouting is blocked. See
[ADR 0016](../decisions/0016-pre-handover-booked-gate-corrections.md) and the
[complete workflow](../architecture/booked-gate-corrections.md).

Current changes and release limits are tracked in [project status](../status.md). The API session boundary and all three scoped clients are implemented with local checks; actual signed-in cross-app acceptance remains open. Vendor uses the canonical person/business projection, explicit ambiguity/denied/retry states, permitted modes and private cache/logout boundaries; see [Vendor identity](../architecture/vendor-workspace-identity.md). Official OGD mandi reads work locally for one reviewed mapping; hosted setup is deferred to 13 December. Milestone/e-POD delivery evidence is in the [dated acceptance report](../testing/milestone-email-epod-acceptance-2026-12-10.md). Lakshay implements across all apps; Rohan performs independent QA.

**Status:** Living product baseline; pooling baseline reconciled through `d046959`; current deltas reviewed against `275a0a86` on 10 December 2026

**Audience:** Product, design, engineering, QA, operations, security

**Scope:** Vendor marketplace, fleet operations, Driver execution, internal Admin and shared API

See the [requirements traceability matrix](requirements-traceability.md) for
implementation and verification ownership.

Fleet operating areas now distinguish confirmed operating bases, directed straight-line coverage and immutable booked pickup/delivery gates. Owners explicitly review pooled stop order; the server calculates road legs and capacity. Request/trip/document views disclose provenance and missing data. No invented distance, price, gate pin or truck-access certification is permitted. See [the user workflow and limits](../architecture/fleet-operating-corridors.md).

## 1. Product summary

VT is a B2B marketplace and transport-execution platform. It connects buyers
and sellers of goods with fleet operators and drivers in one auditable workflow:
discover supply, negotiate or request a quote, create an order, arrange freight,
assign compliant resources, execute pickup and delivery, record evidence, and
resolve exceptions.

The product is delivered through three customer clients and one internal Admin client backed by one API
and one PostgreSQL data model. VT currently supports controlled demo operations;
payments, subscriptions, compliance verification, and e-way records are not
official production services until their real providers and regulatory flows are
implemented and approved.

## 2. Problem statement

B2B trade and transport coordination are commonly split across catalogues,
messages, spreadsheets, phone calls, and fleet tools. This causes ambiguous
commercial terms, stale stock, manual dispatch, weak accountability, duplicated
updates, and poor visibility across buyer, seller, fleet, and driver.

VT must make the commercial and physical workflows explicit without pretending
that demo data or simulated integrations are authoritative.

## 3. Product goals

1. Give buyers and sellers a reliable shared record of catalogue, price, stock,
   RFQ, offer, order, and fulfilment state.
2. Give fleet owners a constrained dispatch workflow based on vehicle, driver,
   corridor, duty, compliance, and assignment availability.
3. Give drivers a focused, offline-tolerant execution flow with stable commands,
   evidence, and recoverable synchronization.
4. Preserve tenant and participant isolation at both API and database layers.
5. Make important mutations idempotent, auditable, and safe to retry.
6. Clearly label simulations and prevent demo behavior from being represented as
   payment, identity, compliance, or government verification.

## 4. Delivery status and boundaries

The connected vendor, fleet, and Android clients and API implement the workflows
below, but a working route or local test is not evidence of a completed hosted,
signed-in, cross-client release. The [release checklist](../operations/README.md)
and [verification matrix](requirements-traceability.md) define the remaining
evidence. Synthetic accounts and records must be distinguishable from real use.

The current single VT release target uses the `vt-staging` database in the
`tester` Supabase organization and the `vt-*` deployments. Git `staging` and
Vercel Preview are release mechanisms, not separate product environments.
Payments, subscriptions, official identity/vehicle verification, and official
e-way bill issuance are simulated or unavailable. A recorded payment action is
not proof of transferred funds. Provider estimates are not carrier commitments.

## 5. Non-goals for the current baseline

- Real payment settlement, escrow, reconciliation, refunds, or tax filing
- Official Aadhaar, driving-licence, RC, insurance, fitness, or KYC verification
- Official e-way bill generation or government transport authorization
- Truck-certified routing, live telematics hardware, or guaranteed ETA
- Automated pricing based on market reference feeds
- A public marketplace search engine or multi-region high-availability promise
- Replacing Better Auth with Supabase Auth
- Using AI to make dispatch, pricing, compliance, identity, or safety decisions

## 6. Users and jobs to be done

| Persona     | Primary job                                             | Success signal                                                             |
| ----------- | ------------------------------------------------------- | -------------------------------------------------------------------------- |
| Buyer       | Source suitable goods and receive them at agreed terms  | Order reflects agreed items, price, freight, and confirmed delivery        |
| Seller      | Publish supply and convert demand into fulfilled orders | Stock and commercial history stay consistent through fulfilment            |
| Fleet owner | Match transport demand to available compliant capacity  | Assignment is conflict-free and execution remains visible                  |
| Driver      | Complete assigned work safely with minimal ambiguity    | Correct trip, steps, evidence, exceptions, and delivery state sync         |
| Operator    | Configure and monitor the platform safely               | Migrations, workers, providers, and releases are controlled and observable |
| Support/QA  | Reproduce and explain a user-visible state              | Request IDs, audit records, and deterministic state transitions exist      |

## 7. End-to-end journeys

Verified reviews belong to completed consignments: each participating business owner can review a different participant once, with explicit 1–5 overall/communication/timeliness scores and optional comment. Vendor order detail supplies submission and audited edit controls; Buyer/Seller profile summaries expose only published sample counts and means, with no positive rating inferred from missing history. Reviews publish immediately, can be edited for 14 days while published, and may be hidden by platform moderation with retained private history. The UI shows pending moderation only if that actual server state exists; it does not invent a review queue or imply certification. See [the implemented workflow](../architecture/verified-vendor-reviews.md).

### 7.1 Marketplace order

1. Seller creates or updates a lot with unit, quantity, price, and availability. The coordinated packing release requires one or more measured matching-unit packing profiles with one default. Profile creation and listing attachment happen in Listings; Orders select only those linked versions. Physical declarations and final staging measurements are separate.
2. Buyer discovers the lot and adds valid quantities to a cart.
3. API rechecks price, publication state, and stock during order creation.
4. Order snapshots preserve the accepted commercial state.
5. Each seller's consignment snapshots pickup and destination. A pickup city on
   the listing and a destination city on the order are required. Dates are
   provisional until the carrier plans an operational window.
6. A simulated advance confirms the order and opens or targets a transport
   request. A simulated balance action can record the remainder after delivery;
   neither action establishes that money moved.

For the coordinated new listing/checkout release, [upfront freight](../architecture/upfront-checkout-freight.md) requires explicit listing packing and real pinned gates. The API previews standard-price Goods + Freight, attaches a platform planning price at booking/conversion, and accepts that exact current price atomically with a simulated 20%-of-total advance. Historical orders retain their earlier schedule. Actual seller readiness and loading measurements remain separate, and post-payment cargo changes require explicit price reapproval. Matching Vendor UI and shared migration deployment are independent release gates; see [status](../status.md).

### 7.2 RFQ and bid

The Vendor upfront client previews authoritative standard-order goods, freight, total and advance after a confirmed real delivery gate. Accepted-offer/awarded-RFQ conversion preserves agreed server prices and opens the priced order directly after Buyer gate confirmation; it never silently chooses a gate for a Seller. The user approves the exact current price for one simulated 20%-of-total advance. A changed price requires renewed consent. No stock/vehicle reservation is implied by a preview or real payment/settlement implied by a demo receipt. See [the client workflow](../architecture/upfront-checkout-freight.md).

1. Buyer creates an RFQ with items and a response deadline.
2. Eligible sellers submit server-calculated bids.
3. Buyer awards one valid bid before closure.
4. Only lot-linked, stock-valid awards can convert to orders.

### 7.3 Versioned offer

1. Buyer or seller starts an offer for up to 20 lots from one seller.
2. Parties counter using immutable versions and alternating turns.
3. Acceptance targets the exact current version and may require email action
   confirmation.
4. Order conversion rechecks and atomically reserves every line.

### 7.4 Fleet assignment and trip

1. Fleet sees an eligible transport request.
2. Fleet selects compatible vehicle and active driver resources.
3. API atomically reserves resources and creates assignment/trip state.
4. Opening an active trip in the connected Android app currently acknowledges a
   pending assignment; trip history remains a read-only query. The driver then
   executes checkpoints, uploads evidence, and reports
   exceptions or variances.
5. Mid-trip replacement requires guarded acknowledgements/approvals.
6. Driver submits delivery and buyer confirms completion.

### 7.5 Freight agreement and pooling

The current [pooled-freight pilot](../domain/pooled-freight.md) uses a published,
configurable VT rule: the greater of cargo weight/volume share multiplied by its
own road distance and the applicable rate, subject to the tier minimum. Buyer
acceptance fixes each order's amount. Pool insertion updates ETAs, not accepted
prices. Fleet reviews route/physical fit and claims work; it does not enter a
bid to complete this pilot. Missing route geometry or qualified cargo blocks
calculation/claim rather than inventing a price.

Legacy carrier invitation, fixed quote, revision and buyer-acceptance APIs remain
available under their own contract. Their cutoff is the seller pickup-code
window, not an assumed universal post-advance or post-planning prohibition.
See [legacy quotes and outbox](../technical/carrier-quotes-and-driver-sync.md).

### 7.6 Booking, seller handover and buyer receipt

1. Initial booking/planning can precede physical readiness. Seller packing,
   confirmed gates, payment/freight and resource checks still apply at their
   execution gates; an unqualified open request is not a reserved truck.
2. The Driver completes seller pickup code, inspection, measured item counts,
   weight/packages and uploaded loading evidence, then departure. Later pickup
   B uses the same assignment and its own handover; it is not another trip start.
3. At each drop, the Driver saves actual unloading quantities, cargo-at-dock
   photo and signed proof before the buyer can issue a receipt code. Both
   issuance and verification recheck readiness and measurement review.
   Transit accounting uses actual loaded counts/weight/packages. A retained
   pickup-shortage report does not itself prevent receipt of all actual cargo;
   a new unload/transit discrepancy still requires review. Receipt does not
   resolve the pickup report or accept a commercial adjustment; final receipt occurs through successful Buyer PIN verification. See [ADR 0013](../decisions/0013-weight-tolerance-and-assessment.md).
4. Successful assigned-Driver verification of the exact Buyer PIN is final receipt. Issuance/display alone does not complete. No additional carrier email action, receipt checkbox or confirmation button. Every Buyer/drop completes independently before shared trip/resource closure; historical verified-pending rows need reviewed reconciliation.
5. A typing correction before delivery handover preparation requires a reason,
   old/new confirmation and an audited revision. It retains original evidence
   and rechecks variance; a genuine shortage is not silently approved.

### 7.7 Trade Chat, alerts, and disconnected driving

Offer participants receive a private Realtime invalidation and refetch the
canonical offer. Durable notification processing and polling reconciliation
cover missed signals. Fleet notifications belong to the selected fleet
business: reading or clearing business A cannot clear business B or expose it
to another account. Driver and vendor inboxes remain account-wide.

Driver SOS records a server-confirmed fleet notification and offers native
emergency dialer shortcuts; it does not claim a call, dispatch, or recipient
acknowledgement. Eligible trip-start, text-incident, and quantity events are
saved in a device queue and replayed in order. A queued action is labelled
"saved on this device" until the API confirms it. Pickup OTP, SOS, payment,
e-way issuance, and media upload require connectivity.

## 8. Functional requirements

### Identity and tenancy

- FR-ID-01: A user can sign in with email OTP and retain a signed session.
- FR-ID-02: A user can belong to businesses with explicit capabilities.
- FR-ID-03: Vendor and fleet data is scoped by active membership and capability.
- FR-ID-04: A fleet owner can create and activate a driver identity.
- FR-ID-05: Only the newest bound driver session can use protected driver APIs.
- FR-ID-06: The same person can use Vendor, Fleet and Driver concurrently with
  separate app sessions; ordinary sign-out ends only the current app and clears
  its private client state. The API contract is merged, but client migration
  and simultaneous signed-in acceptance remain pending.

### Marketplace

- FR-MKT-01: Sellers can create, publish, pause, edit, and archive lots subject
  to validation and entitlement rules.
- FR-MKT-02: Buyers can search/filter published supply and maintain a cart.
- FR-MKT-03: Order creation revalidates price, version, quantity, and stock.
- FR-MKT-04: Stock changes produce an append-only ledger reason.
- FR-MKT-05: Buyers and sellers can use RFQs, bids, and versioned offers with
  actor-specific visibility and state transitions.
- FR-MKT-06: Only offer participants can obtain a short-lived private Trade
  Chat grant; a signal reveals no message text and causes a canonical refetch.
- FR-MKT-07: Each consignment has an explicitly accepted current freight
  agreement. The pilot uses VT's published cargo-share/road rule; legacy carrier
  quotes remain separate. Accepted amounts and payment snapshots are preserved.
- FR-MKT-08: Simulated payment/subscription actions are visibly labelled and
  cannot be treated as bank settlement, collection, or proof of service.

### Fleet and execution

- FR-FLT-01: Fleet owners can manage vehicles, drivers, standing vehicle
  assignments, corridors, and explicitly simulated documents.
- FR-FLT-02: The API rejects incompatible or concurrently reserved resources.
- FR-FLT-03: Drivers can manage duty state without changing account state.
- FR-FLT-04: Trip commands and location batches use stable event/idempotency IDs.
- FR-FLT-05: Pickup, load/unload, variance, exception, reassignment, and delivery
  actions enforce current state and participant permissions.
- FR-FLT-06: Evidence remains private and is associated only after verified upload.
- FR-FLT-07: Booking and trip planning may precede seller readiness; loading
  and trip start require seller-confirmed cargo and per-consignment pickup-code
  verification by the current driver. A travelling insertion uses its own
  pickup stop on the same assignment, not a second overlapping assignment.
- FR-FLT-08: An SOS event notifies the active fleet in VT and exposes emergency
  dialer shortcuts without implying emergency dispatch or delivery guarantees.
- FR-FLT-09: Eligible offline mutations persist with stable idempotency keys,
  ordered foreground replay, server-confirmed status, and visible conflicts.

### Notifications and integrations

- FR-INT-01: State changes can produce durable outbox events and notifications.
- FR-INT-02: Worker jobs are leased, bounded, retryable, and observable.
- FR-INT-03: Provider reference data cannot change agreed commercial terms.
- FR-INT-04: Connected Trade Chat uses a private Realtime channel with durable
  outbox and polling reconciliation; push is an additional delivery channel.
- FR-INT-05: Fleet notification list, unread count, read-one, and mark-all-read
  are scoped to the selected fleet business. Vendor and driver inboxes are
  account-wide. Cross-account access is denied.

## 9. Experience requirements

- Each client must expose loading, empty, error, unauthorized, conflict, and
  offline/retry states relevant to its platform.
- Server state wins after every mutation; optimistic UI must reconcile.
- Simulation status must be visible wherever a user could infer official or
  financial meaning.
- Critical driver actions must be usable in bright outdoor conditions, with
  large targets, clear sequence, and recoverable network failure.
- Web applications must support keyboard navigation, visible focus, semantic
  structure, sufficient contrast, and responsive layouts.

## 10. Success metrics

The team should instrument these only after privacy review and baseline data:

- Successful sign-in rate and OTP completion latency
- Catalogue-to-cart and cart-to-order conversion
- RFQ response and award rate
- Offer acceptance and conversion rate
- Assignment time and resource-conflict rejection rate
- Driver acknowledgement and trip-step completion latency
- Offline replay success/conflict rate
- Delivery confirmation cycle time
- Worker backlog age, retry rate, and dead/failed job count
- Carrier quote invitation, acceptance, revision, and unpriced-consignment rate
- Seller-ready to pickup-code verification time; cross-business notification
  isolation defects; Trade Chat delivery and fallback rate
- API error rate by code, p95 latency, and database saturation

Metrics must distinguish demo/synthetic data from real user behavior.

## 11. Acceptance baseline

A release candidate is acceptable only when:

- A clean root install and every applicable local verification gate pass for
  the exact release revision, with recorded evidence and explicit decisions
  for any skipped check while GitHub Actions is disabled.
- The API contract is current and affected clients compile against their adapters.
- A fresh isolated migration replay and DB integration suite pass.
- Preview smoke covers sign-in, one read, and one mutation for each client.
- One cross-client order-to-delivery journey and one worker event pass.
- Two accounts and one dispatcher in two fleet businesses prove inbox isolation:
  clearing business A leaves B untouched and the other account sees neither.
- Carrier quote tests cover pre/post-advance acceptance, revision, and refusal
  to use illustrative estimates as accepted freight.
- Android device tests cover connected trip actions, foreground queue replay,
  conflict handling, seller pickup verification, and SOS server confirmation.
- Two offer parties prove private Trade Chat delivery and outsider denial on
  the exact deployed revision; configuration presence alone is insufficient.
- Security, accessibility, simulation labels, and rollback are reviewed.
- No legacy deployment, hostname, or secret is required.

## 12. Open product decisions

- Internal platform-admin scope is implemented locally as a fourth client:
  [dashboard scope](admin-dashboard-proposal.md) and
  [implementation guide](../apps/admin-web/overview.md). First team login,
  hosting and signed-in acceptance remain release decisions.

- Production payment and subscription provider and liability model
- Official identity/compliance verification providers and manual-review policy
- Direct large-value buyer-to-seller/carrier payment and automatic VT record
  model, evidence, reconciliation, liability, and dispute ownership
- Tax, invoice, cancellation, refund, and dispute policies
- Multi-staff invitations and business administration
- Production SLA, support model, retention, and data-residency requirements
- Whether push, telematics, and AI capabilities are product necessities beyond
  the implemented Trade Chat Realtime path

Decision owners and outcomes belong in ADRs or product decision records; they
must not be silently inferred in implementation.

## Seller fulfilment acceptance

The [Vendor fulfilment workflow](../architecture/vendor-seller-fulfilment.md) provides selected-business staging, actual cargo requirements, on-site carrier codes and seller-managed delivery with actual transport/proof. Buyer receipt remains independent and consignment-specific, with email action confirmation and carrier handoff verification when applicable. A payee-confirmed direct-bank record is an assertion of credit, not a bank integration. This implementation does not remove the separate hosted/Driver QA gates.

## Listing packing and upfront-checkout prerequisites

The [listing packing contract](../api/listing-packing-handoff.md) requires explicit physical declarations on new listings and derives initial packing from a selected default, preserving units and immutable booking versions. A seller can offer multiple physical pack options; changes to a reusable profile cannot silently rewrite booked cargo. Missing/archived/foreign-unit declarations block new booking. These requirements supersede the earlier ad-hoc per-order profile workflow with migrations 168/169 now applied on shared VT. Matching upfront freight/20% simulated advance clients are merged; independent QA and hosted acceptance remain separate. No bank settlement is implied.

## Fleet pending email OTP continuity

Pending Fleet email OTP must survive mailbox tab/app switches and unauthenticated focus/restore/reload. Preserve only the pending email hint; never retain private authenticated data on that basis. Explicit logout clears it. See the [scoped session contract](../architecture/fleet-scoped-sessions.md) and [regression checks](../testing/fleet-pending-otp-2026-12-11.md).

## Project language rollout

The [English/Hindi/Kannada rollout](../architecture/project-localization.md)
covers Admin, Fleet, Vendor/Buyer, Driver and shared controls with a public
presentation preference. Changing language preserves identity, authorization,
private drafts, selected business, pending requests and offline mutations. Original
names, addresses, identifiers, human statements and uploaded records stay original;
curated app-owned reference labels and exact system messages translate for display.
An explicit Profile action separately saves recipient email/push language. OTPs and
exports follow the requested language without changing financial or evidence records.

The consolidated implementation passes local automated verification. Hindi/Kannada
safety wording still requires fluent review and Rohan's independent Android/full
journey acceptance; local browser checks do not establish hosted/device readiness.

## Driver language support

Driver supports English, Hindi and Kannada throughout sign-in/activation, KYC, dashboard/duty, assigned work, pickup/load/delivery, pooled stops, documents/history, notifications, help/support, permissions/incidents, SOS and offline recovery. App language is available before login and persists as device UI preference. Names, addresses, commodity text, plates, references, supplied documents and human-authored statements remain verbatim; language must not change account identity or operational authorization. [Implementation boundaries and acceptance](../architecture/driver-app-localization.md) distinguish controlled verification from independent device/font/TalkBack QA.

## Explicit listing packing corrections

A library revision stays separate from its listing binding. Review linked/current versions and dimensions, choose **Use version N for this listing**, then **Save listing packing** with the expected listing revision. New/revised links require current active profiles; valid unchanged historical links may remain pinned. Accepted commercial units and booked snapshots are never rewritten. Offer acceptance and checkout preflight reject oversized physical loads before route calls, with version-bound metrics and seller recovery.

For a controlled example use KG, 50 KG/pack, 80 × 50 × 25 cm, 51 kg gross/pack: 1000 KG reserves 20 packages, 2 m³ and 1020 kg gross allowance. KG and BAG are distinct; changed trade terms need participant consent. See [current contract, tests and remaining acceptance](../testing/packing-version-correction-2026-12-12.md).

## Concurrent-account session verification

Read-only session checks use bounded per-app/IP budgets while retaining shared sign-in/OTP abuse protection. Vendor/Fleet coalesce completed focus bursts, honor throttling deadlines and keep private drafts hidden/inert during temporary verification failure. Fresh same-identity confirmation can restore the view; genuine changed/revoked authority clears it. No cached session bypass authorizes work. See [current lifecycle and evidence](../architecture/session-read-budgets.md); actual hosted acceptance remains separate.

Admin invalid-reference guidance and client document language/title/description follow the selected language, including navigation. Original business records and external services retain their source language; server metadata has an English fallback and robots remain noindex/nofollow.

New Admin presentation literals are checked locally before commit against a narrow, occurrence-bound technical policy; catalogue parity and workflow tests remain required. This bounded static check does not establish full-product coverage or fluent/hosted acceptance. Admin loading and case-filter hints follow the selected language without changing protocol values.

Fleet pre-authentication now supports draft English/Hindi/Kannada with a persistent public selector. Email/OTP drafts, cooldowns, requests and authoritative session/context gates survive locale changes. Other Fleet page workflows remain English with an explicit partial-coverage notice; document language/title/description now follow the root selection. Resend availability is distinct from server OTP expiry; independent inbox/device/fluent acceptance remains required.

Fleet workspace-access recovery and explicit business choice support draft English/Hindi/Kannada without changing authority, membership or selected-business values. Public locale controls remain available when private content is hidden; failed sign-out requires explicit revocation retry and cannot restore the old session. Other normal portal workflows remain outside this slice; global metadata is covered by the later root presentation below; onboarding form evidence follows below.

Fleet onboarding now supports draft English/Hindi/Kannada, translated state labels with original stored values, associated validation, explicit confirmed-save recovery and actor/business-bound service-area navigation. Blank optional contact preserves the original profile; phone/city/state/GSTIN are not persisted by this form and its notice says so. Known activation evidence is distinct from a generic403. Unknown creation outcomes, other normal portal content and independent acceptance remain separate work.

### Fleet navigation localization continuation

Fleet navigation, route breadcrumbs, mobile controls, Footer and SOS titles now support draft English/Hindi/Kannada with a persistent language selector and explicit partial-coverage disclosure. Original records and incident messages remain unchanged; other normal page content remains English; global title/description follow the selection. The shell does not claim live connection health. Full-project localization and fluent/device acceptance remain pending.

### Fleet Dashboard localization continuation

Fleet Dashboard now uses the selected draft English/Hindi/Kannada for counts, recovery, subscription cues and operational attention states. Original business and shipment records remain verbatim. Document attention distinguishes actual review states; no returned attention items is not a certificate of compliance. Existing demo subscription price/disclosure and authorization gates remain.

### Dashboard localization regression prevention

New static English copy in the converted Fleet Dashboard is blocked by a local
source check, including the previously missed background-refresh retry action.
This is a bounded safeguard for that workflow. Full Fleet/cross-app coverage and
fluent/physical-device acceptance remain requirements, not claimed completion.

### Fleet document presentation

Fleet browser language and app title/description follow the selected public locale
across authentication, onboarding and portal navigation. Original user records
stay original and untranslated page regions keep explicit English semantics.
Global metadata translation does not complete the remaining page workflows or
fluent/physical-device acceptance.

### Converted Fleet copy regression prevention

The local source guard now also covers translated Fleet sign-in/OTP, onboarding,
access recovery, navigation and root locale alongside Dashboard. New static prose
cannot hide behind a technical code or catalogue helper. This remains bounded
regression prevention; remaining routes/apps and fluent/device QA are unfinished.

### Fleet Profile localization

Connected Fleet Profile, account/workspace/subscription states, independent rating
summary and explicit logout support draft English/Hindi/Kannada. Names, contacts,
references and score precision remain original. Missing/stale/failed data cannot
pretend to be a current verified workspace or positive unrated history. Read-only
billing/operating-area links and authorization remain; no profile-editing feature
is introduced or removed. Other Fleet flows and fluent/device/hosted acceptance
remain on the full localization rollout.

### Fleet notification localization

Fleet inbox controls support draft English/Hindi/Kannada, including unread
counts, paging, read actions and recovery. Original notification titles and
messages are explicitly retained as source records. Language selection cannot
mark read, reset page, replay a read request or cross the selected business.
Empty pages cannot claim the whole inbox is caught up. Keyboard opening and
read failure recovery preserve the original authorized internal target. Recipient
notification/email translation and fluent/native acceptance remain unfinished.

### Fleet Dashboard operational overview — 14 December 2026

The Fleet overview prioritizes decisions and exceptions, clearly bounds counts to returned business records, separates availability from dispatch eligibility, and provides setup and evidence-based trip/GPS guidance. Unknown and stale sections cannot imply zero, approval or a clear inbox. Original data and dispatch policy remain unchanged.
[Contract, controlled verification and independent QA](../testing/ux/fleet-dashboard/verification.md).

### Fleet Vehicles list/detail — 14 December 2026

Fleet Vehicles shows registration first, separates recorded approval/operational availability/assignment, presents exact physical limits, and puts missing details, expiry and rejected reasons beside their next actions. Unknown checks do not imply availability, approval or confirmed missing documents. Previewing an original file does not verify authenticity.
[Implementation contract, local evidence and independent QA](../testing/ux/fleet-vehicles/verification.md).

### Fleet Add/Edit Vehicle — 14 December 2026

Fleet vehicle forms separate actual measured cargo limits from advisory model references. Idle edits and assigned missing-length completion remain mutually exclusive; missing permission facts never authorize editing. Failed saves retain drafts, measured consent resets when length changes, and completion is not dispatch approval. [Behavior, local evidence and independent acceptance](../testing/ux/fleet-vehicle-forms/verification.md).

### Fleet Drivers list/detail — 14 December 2026

Drivers must distinguish account activation, recorded KYC, duty and exact current assignment evidence. The roster next action opens the actual blocking assignment or the relevant profile workflow; missing facts, bounded checks and recorded approval cannot imply dispatch readiness. Missing contacts remain unknown; code generation is not activation, and clipboard success requires confirmation. [Contract, evidence and independent QA](../testing/ux/fleet-drivers/verification.md).
