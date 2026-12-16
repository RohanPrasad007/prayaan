# VT technical requirements document

**Fleet vehicle selection — 14 December:** scoped Query reads retain same-business
drafts while suspending actions on errors. The available path passes exact vehicle
ID; travelling ADD keeps the current trip and assignment. Existing preview legs
reuse the road geometry/provenance model with no invented line or position.
Changed discovery facts invalidate review, parent failures suspend assignment and
wrong-trip claim responses require exact idempotent reconciliation. Limits come
from the server projection. [Verification](../testing/ux/fleet-vehicle-selection/verification.md).
No API/schema/env/dependency change.

**Fleet Request Details — 14 December:** actor/business/request-keyed Query reads
use the existing validated dispatch-state contract for NEW/RESUME/ASSIGNED/CLOSED/
BLOCKED presentation. No trip write is added; downstream versioned reconciliation
remains authoritative. Shared Dialog/Field, RHF/Zod and Query mutations require
exact decision identities, retain full source facts across partial responses and
require explicit readback after ambiguity. Foreign/denied content is withheld and
retired callbacks cannot confirm another scope. Queue/detail share physical facts
and India-time formatting. [Verification](../testing/ux/fleet-request-detail/verification.md).
No API/schema/env/dependency change.

**Fleet request queue — 14 December:** actor/business-keyed Query reads/mutations
require exact response identity, business and decision status before confirmed
cache updates. Foreign/late roster data is rejected and captured business is
rechecked before decision writes. Raw status/ownership/readiness preserves unknowns;
cargo tonnes retain source kg precision. Acceptance issues no implicit trips POST
or fallback timestamps. Shared Dialog/ToggleGroup/Field and RHF handle validation,
focus and readback. [Verification and scope](../testing/ux/fleet-request-queue/verification.md).
No API/schema/env/dependency change.

[Party-supplied e-way packet files](../architecture/party-eway-packet-files.md) now open/download as validated PDF, PNG or JPEG in Fleet and Driver, with exact packet identities, expiry and scoped offline handling. [Verification and independent QA](../testing/party-eway-packet-files-2026-12-13.md) distinguish local fixtures from hosted/native acceptance. No migration or environment changes.

[Fleet split and consignment progress](../architecture/fleet-split-progress.md) now joins planned/actual stop order, measured cargo by load/leg, proof, receipts, readiness delays and exceptions in Assignment Details. [Local verification and independent QA](../testing/fleet-split-progress-2026-12-13.md) preserve scope/version and hosted/native evidence boundaries. Migration198 adds a narrow owner-only stop-proof lookup; no environment changes.

[Fleet remaining-stop replanning](../architecture/pooled-route-replanning.md) now supports explicit outstanding-stop order, exact versioned preview/claim, completed/current-stop protection and renewed Fleet review. Passenger-car routing limitations are explicit. [Local verification and independent QA](../testing/pooled-route-replanning-2026-12-13.md) remain separate from hosted/native acceptance. No migration or environment changes.

[Explicit vehicle holds and booking conversion](../architecture/capacity-hold-booking.md) now provide a Fleet-owned 15-minute reservation, expiry/release/current-state recovery and atomic conversion to a vehicle-protected planned trip. Reading an invitation reserves nothing; Driver assignment and payment remain separate. Shared rollout and independent QA are recorded in the linked verification record.

[Final carrier receipt by Buyer PIN](../architecture/delivery-pin-final-receipt.md): successful assigned-Driver verification completes the exact delivery, with no extra Buyer email action, checkbox or confirmation button. Issuance alone never completes. Split gates, proof/quantity checks, independent payment and resource closure remain protected. Migration196 and paired client/API releases are required; historical pending/disputed receipts stay in reviewed reconciliation.

[Automatic travelling-truck invitations](../architecture/pool-match-invitations.md) add incremental worker qualification, actual road-approach ranking, Fleet-scoped expiring suggestions and deduplicated notifications. Unknown Seller waiting prevents automatic invitations; manual conditional planning remains available. Suggestions reserve no capacity and use the existing fresh preview, physical-fit review and locked claim. Migrations194–195 are applied to canonical vt-staging; matching API/worker/Fleet hosted revisions remain a separate release gate; see the linked verification record for rollout and independent QA.

[Pickup proximity discovery](../architecture/pooling-pickup-discovery.md) uses the approved 200 km straight-line range from a selected truck or remaining saved road route. GPS remains within 200 m accuracy and ten minutes; provider preview/locked claim still check actual roads, capacity, timing and accepted prices. See the linked verification record for current evidence and independent QA.

[Fleet interactive route map](../architecture/fleet-route-map.md) shows saved road legs with numbered booked stops, street tiles, zoom/pan and Fit route across Assignments, Requests and Operating Areas. Shared geometry budgets remain enforced for longer pooled routes; map navigation does not edit freight or dispatch. See the linked verification record for current checks and independent acceptance.

[Buyer-approved split delivery](../architecture/split-delivery.md) is implemented and locally verified for 2–4 same-Buyer gates approved before the advance, exact per-drop measurements/receipts, conservative capacity and final receipt through each verified Buyer PIN. [Evidence and release/QA gates](../testing/split-delivery-2026-12-12.md) distinguish local verification from shared rollout and hosted/device acceptance.

[Vendor taxonomy selection](../architecture/vendor-taxonomy-selection.md) retains the complete active reference response and product paths in existing Query metadata. A reusable combobox separates temporary search from committed selection and exposes active-descendant keyboard/scroll state. Parent-filter removal delegates to the same cascade as selection; reference errors fail visibly and retain existing submission guards. Source-derived test fixtures verify all canonical goods without adding runtime seeds. [Verification](../testing/vendor-taxonomy-selection-2026-12-12.md).

Vendor advance adapters share `AdvanceReviewDialog` and validated BigInt summaries; readiness fingerprints bind method, mode and exact order/quote terms. Checkout retains its booking attempt; existing-order actions never create an order. Frozen unknown attempts use existing persistent idempotency/readback; confirmed receipts allow refresh without repayment. API receipt method/purpose are validated and exact paise retained. [Architecture](../architecture/vendor-shared-advance.md), [verification](../testing/vendor-shared-advance-2026-12-12.md). No API/schema/env change.

[Repeated whole-consignment pooling](../architecture/remaining-route-pooling.md) extends the two-order pilot with saved-packing planning before readiness, remaining-leg capacity, repeated audited revisions and explicit Fleet recovery. Pickup authorization, fixed prices, physical history and individual Buyer receipts remain mandatory. See that document for current verification and rollout status.

The [Vendor shared UI slice](../design/shared-ui.md) imports existing workspace Button/Input/Alert/Field primitives directly. Contact forms keep React Hook Form + Zod registration and expose invalid state/error IDs; existing actor/business/cargo query/mutation guards and API contracts remain unchanged. Pinned desktop/mobile baselines and [19 browser journeys](../testing/vendor-shared-ui-2026-12-12.md) verify presentation and recovery without introducing a new theme or dependency.

[ADR 0017](../decisions/0017-retire-vendor-freight-bidding-proposal.md) retires new Vendor picker/counter-offer UI while preserving current platform-pricing endpoints, authorized legacy quote APIs and accepted history. This decision requires no runtime/API/schema/env change; do not restore raw Fleet UUID entry as a booking prerequisite.

Profile contact summaries and editors share the existing actor/email/business/kind Query, timestamp-guarded writes and confirmed readback. Contact state is retired on scope changes; focus and account-name refresh do not reset a draft. No auth-phone substitution, API change or migration is required. [Contact architecture](../architecture/vendor-shipment-contacts.md) and [verification](../testing/vendor-profile-contacts-2026-12-12.md).

Seller pickup uses one scoped shared panel, with validated non-secret challenge metadata and server-anchored cooldown/expiry. Issuance requires one current operational trip with a live assignment; old links retain other fulfilment functions. See [architecture](../architecture/vendor-inline-pickup.md) and [verification](../testing/vendor-inline-pickup-2026-12-12.md).

Order journey assignment projection uses shared identity/status resolution and a narrow actor-authorized SQL display function, with explicit current/retired/ambiguous/unavailable states. See [assignment architecture](../architecture/order-assignment-visibility.md) and [verification](../testing/order-assignment-visibility-2026-12-12.md).

[Order freight visibility](../architecture/order-freight-visibility.md) now separates seller-withheld, unknown, estimated and accepted charges, including actual accepted zero. Shared quote/readiness policy and Vendor labels preserve historical totals while withholding an incomplete current landed total. [Verification and Rohan QA](../testing/order-freight-visibility-2026-12-12.md) remain separate from hosted acceptance. No migration or environment changes.

[Order financial scope](../architecture/order-financial-scope.md) separates seller goods receivables from buyer whole-order simulation records. Sellers receive no aggregate payment history or invented balance; buyers use exact server readback, and direct-bank records remain separate. [Verification and Rohan QA](../testing/order-financial-scope-2026-12-12.md) distinguish controlled checks from independent/hosted acceptance. No migration or environment changes.

[Buyer delivery selection](../architecture/buyer-delivery-selection.md) binds private receipt state to actor/business/order/cargo revision and exact trip resolution. The order action uses the shared fulfilment receipt controls; refresh/reorder cannot retarget it, changed identities require reselection, and expired or superseded operations cannot send final confirmation. [Verification and independent QA](../testing/buyer-delivery-selection-2026-12-12.md). No schema or environment changes.

[Exact consignment trip resolution](../architecture/consignment-trip-resolution.md) selects a unique current association and preserves separate history. Missing/ambiguous trips block receipt writes and buyer tracking instead of choosing an order-first trip. [Verification and independent acceptance](../testing/consignment-trip-resolution-2026-12-12.md) remain explicit; no database migration or environment changes.

[Vendor mode and cargo actions](../architecture/vendor-workspace-identity.md) use a single permitted Dashboard selection and actual order-party authority. Own-seller preparation/fulfilment works independently of a saved Buying preference; buyer freight/payment/receipt actions require the actual buyer business and capability. [Verification and independent QA](../testing/vendor-selling-pickup-2026-12-12.md) separate local coverage from hosted/Driver acceptance.

[Profile-confirmed cargo readiness](../architecture/profile-confirmed-readiness.md) derives saved physical totals after explicit Seller confirmation, with shipment-only edits, atomic assigned-capacity checks and separate Driver measurement provenance. Legacy measured readiness remains available; physical packages have no invented legacy-equivalent conversion. Migrations183–185 are applied; independent Rohan/hosted acceptance remains separate.

[Vendor contact completion](../testing/vendor-contact-completion-2026-12-12.md) validates and normalizes onboarding phone before writes, coalesces form submissions and resumes capability-scoped defaults with exact timestamps/readback. Current operation-contacts and version-pinned consignment-contact APIs remain unchanged; no migration/env update.

[Admin review queue contract](../architecture/admin-review-queue-navigation.md) applies bound literal search and deterministic timestamp/kind/ID ordering before pagination, exposes current required-document IDs/status only, and validates document deep links plus local queue-return context. No schema/env/dependency changes.

[Vendor action guidance](../architecture/vendor-action-guidance.md) derives shared accessible help from current action guards and passes parent cart/freight reasons explicitly. Read-only reconciliation retains unknown attempt keys; packing cannot mutate while order state is unresolved. Server contracts, schema/env, prices, business scopes and idempotency remain authoritative. [Verification](../testing/vendor-action-guidance-2026-12-12.md).

[Vendor operational gates](../architecture/vendor-operational-gates.md) uses stable actor/business/purpose identity, abortable 450ms search, bounded India results, dynamically imported Leaflet, versioned saved selections and exact create/confirm retry. Optional provider city survives cache validation. Migration 181 adds nullable RFQ bid pickup snapshots, with transactional resolution and stale-version checks at conversion. No new env keys; Leaflet/types are exact pinned and managed centrally. [Verification](../testing/vendor-operational-gates-2026-12-11.md).

[Shared API runtime cutover](../operations/shared-runtime-cutover.md) now rejects the old runtime login and checks actual restricted-role/document permissions before serving. Local/team configuration is verified; hosted activation and independent Rohan acceptance remain separate.

[Trade Chat messenger restoration](../architecture/trade-chat-messenger-layout.md) restores viewport-constrained conversations/messages, a visible composer/action area, scoped per-thread drafts and optional details while preserving current green styling, complete negotiated terms, revision safeguards and checkout rules. Independent hosted/device QA remains separate.

[Vendor focus revalidation](../testing/vendor-focus-refresh-2026-12-11.md) now preserves the current authorized view, drafts, Query cache and active request generation. Cold/selection/error recovery stays blocking; real actor/business/permission changes still clear private scope. Independent Rohan/hosted acceptance remains open.

[Unified KYC and vehicle review](../architecture/unified-review-workspace.md) reuses the guarded document form inside the entity workspace, retaining separate audited writes, revision checks and exact retry. Migration 179/180 supplies narrow actor-scoped final-decision feedback; runtime preflight checks its execute privilege. Fleet metadata-only Driver reads avoid Storage signing on status refresh. Driver background resolution preserves validated UI while checking actual session/profile identity. No new env or native dependency. [Verification boundaries](../testing/unified-review-workspace-2026-12-11.md).

**Admin remediation — 11 December:** [the remediation report](../operations/admin-remediation-2026-12-11.md) supersedes the earlier warning. Migration 177 preserves and disables the five extra grants and enforces the four-email/role invariant. The website now has session-safe recovery, exact uncertain retries, a Review Desk, linked records and bounded operations. Four active roster entries does not imply four enrolled verified identities: normal staff OTP and hosted acceptance remain independent.

[Prayaan infrastructure compatibility](../operations/prayaan-infra-cutover.md) is applied through 177: exact restricted-role grants and integrity guards, one physical ledger with old-name view, dual Realtime claims, renamed worker/Vault and verified private-object copy. Local runtime uses the new role; shared bucket writers/hosted env and final legacy retirement still require the coordinated release.

[Environment-driven product branding](../architecture/app-branding.md) uses configured Prayaan names with VT fallbacks, compatible app-local storage/QR changes and separate native/hosted acceptance. Live DB/Storage/Realtime identifiers remain on their coordinated cutover.

Vendor packing uses expected-version PUT for immutable profile revisions and
confirmed soft archive through the existing API. Listing links are explicitly
replaced with their own expected revision. Saved-plan Query reads validate
consignment identity/version; late mutation completions are retired on scope
replacement. [Current contract and evidence](../testing/vendor-packing-management-2026-12-11.md).

Dispatch road preview/commit OpenAPI bodies now derive from runtime Zod. The
commit requires affirmative road/physical consent and server actor/time, with
optional/max1000 notes. Migration174 preserves provenance and review pairing;
Fleet validates consent before trip creation and shows effective schedule values
with optional editing. [Contract](../architecture/dispatch-review-confirmation.md).

Current Driver/Vehicle verification is [Admin-only](../architecture/admin-entity-verification.md): current independent document reviews plus explicit entity approval, mandatory reason/audit, stale-revision guards and no Fleet/Driver self-approval. Applied migrations 172/173; matching hosted/device acceptance remains separate.

The Fleet request mapper retains canonical decimal-string paise and uses BigInt
for display. Explicit API status/top-level amount wins over old nested or
preformatted values; stale/unavailable prices and disagreeing/unsafe numeric
breakdowns are suppressed. See [Fleet freight display](../architecture/fleet-freight-display.md).

Driver scoped-session implementation uses `/api/auth/driver` and fixed
`X-VT-App: driver` on JSON/PDF transport. Session restore validates the real
Better Auth session dates/user against authorized ACTIVE Driver context and
matching dashboard; only explicit OTP login may bind. Generation checks retire
old transport/store/upload results, and queued mutations require their original
Driver at the POST boundary. Historical secure-storage/outbox keys are preserved
for installed-app compatibility, not trusted as authentication. See
[identity architecture](../architecture/app-identity-context.md) and
[dated verification](../testing/driver-identity-2026-12-11.md).

**Transport-request projection:** list/detail share a deterministic RLS-bound
freight subquery, with accepted carrier/platform priority, unsuperseded validity
and int8-to-text conversion before nested JSON construction. Platform snapshots
are checked against current gates, dimensions, packing and routing revision;
stale pool reads fail closed while an authorized Buyer can inspect stale/null.
Read-only status/amount/ID and cargo provenance fields are typed in the generated
contract. No new provider call, financial write or DDL. [Design](../architecture/transport-request-freight.md).

**Admin document review client:** Next.js queue/detail routes use the existing
staff-only platform API and verified actor context. Bounded kind-filtered reads,
runtime response/resource validation and abort/generation guards isolate pages.
Canonical private Storage downloads omit credentials/referrer, reject redirects,
validate MIME/size and use revoked temporary blob URLs. Manual decisions require
checks/reason/expiry/consent and preserve exact-body, actor/resource-scoped retry
keys across uncertain responses/reload without storing private narratives. A
fresh history preflight complements the API's independent-review and RLS rules.
No new dependency, env or DDL. [Design](../architecture/admin-document-reviews.md).

**Vendor bank integration:** [the client](../architecture/vendor-direct-bank.md) adds viewer/business/order/cargo Query scopes, RHF/Zod forms and exact paise handling. Beneficiary writes pin expectedVersion; dispute provenance pins the selected business. Shared Zod freight acceptance inputs expose optional expectedOrderVersion/expectedTotalMinor checked under the order lock. Upfront GOODS instruction creation requires accepted freight. Released-order carrier instruction creation requires current goods credit and pre-pickup cargo/evidence, with existing monetary/beneficiary/quote checks preserved. API schema/types are regenerated; no DDL or new env/dependency is introduced.

Fleet HTTP and operation feedback preserve recognized error codes, backend/request metadata and validated field maps before legacy message classification. Registration maps only the explicit duplicate domain envelope to a focused RHF plate error, clears it on correction, and ignores late old-scope failures. [Service boundary](../apps/fleet-owner/service-layer.md).

Vendor party e-way reads validate exact cargo/party identity and use viewer/business/cargo Query keys. Optional decision/upload revision guards run under existing row locks; canonical signed same-cargo Storage uploads/downloads reject redirects and omit session credentials. Intent/file state is scoped memory, uncertain outcomes require explicit refresh, and server gates/provenance remain authoritative. [Architecture and acceptance boundary](../architecture/vendor-party-eway.md).

Current Vendor contact forms pin exact microsecond default timestamps and consignment versions, validate explicit receiver payloads with Zod/RHF and require matching API readback. Top-level deliveryContact propagates through direct/offer/RFQ orders and booking idempotency; account/business scopes clear drafts and late callbacks. [Contract](../api/shipment-contacts.md) retains private snapshots and before-handover-only geographic changes.

Offer JSON versions now snapshot title/unitCode for every line; acceptance/conversion reject unknown or changed immutable units. Feed/detail selected snapshot IDs and locked expectedVersion responses prevent latest-version substitution. Applied migration 171 aligns withdrawal with the current proposer and preserves runtime guards. See [contract and rollout](../api/negotiated-products-handoff.md).

Vendor wholesale now uses authoritative sale units and nullable pack snapshots, explicit physical-unit comparison, pinned-version pack edits, separate estimated/accepted/unknown freight and original-Buyer atomic reorder with confirmation and cart readback. See [the implemented workflow](../architecture/vendor-wholesale.md).

RFQ/negotiation references reuse the scoped official mapped-price component. Linked-lot identity or explicit canonical selection supplies context; reference controls cannot submit the enclosing commercial form. Server-converted paise must match the trade mass unit and valid min/modal/max/freshness/provenance before rendering. Explicit50-row reads reuse the existing snapshot/cache page; no commercial write is coupled to a reference read. [Architecture](../architecture/trade-mandi-reference.md).

The Vendor document panel validates exact trip/cargo and all four manifest kinds before preparing files. `GET /trips/:tripId/consignments/:consignmentId/document-packet/pdf` narrows the existing authenticated PDF renderer; matching manifest-derived paths, MIME checks, redirect rejection and scope-bound/revoked blob URLs protect download/print state. [Architecture](../architecture/vendor-consignment-documents.md) and [verification](../testing/vendor-documents-2026-12-11.md).

The Vendor weight panel uses viewer/business/consignment-scoped Query reads with runtime Zod record validation, RHF/Zod explicit proposal forms and version-specific unchecked approval consent. Signed money remains string paise with BigInt display; measurements preserve decimal strings and historical assessment policy versions. Read/write conflicts fail visibly; no finance mutation is introduced. [Architecture](../architecture/vendor-weight-variance.md) and [evidence](../testing/vendor-weight-variance-2026-12-11.md).

Migration 165 adds versioned booked-gate approvals and immutable predeparture
route archives, with participant RLS, function-only writes and atomic invalidation
of stale route/freight/e-way state. See the
[lock/access/data contract](../architecture/booked-gate-corrections.md).

Current changes and release limits are tracked in [project status](../status.md). The API session boundary and all three scoped clients are implemented with local checks; actual signed-in cross-app acceptance remains open. Vendor uses the canonical person/business projection, explicit ambiguity/denied/retry states, permitted modes and private cache/logout boundaries; see [Vendor identity](../architecture/vendor-workspace-identity.md). Fleet enforces its auth base path, JSON/PDF scope header, exact proxy cookie filter and transport generation, with immediate private logout cleanup and explicit failed-revocation retry. See [the Fleet session design](../architecture/fleet-scoped-sessions.md). Official OGD mandi reads work locally for one reviewed mapping; hosted setup is deferred to 13 December. Milestone/e-POD delivery evidence is in the [dated acceptance report](../testing/milestone-email-epod-acceptance-2026-12-10.md). Lakshay implements across all apps; Rohan performs independent QA.

**Status:** Living engineering baseline; pooling baseline through `d046959` and app-session API through merged PR #432 on 10 December 2026. Client adoption and hosted acceptance remain open.

**Audience:** Engineering, QA, DevOps, security, technical product

**Companion:** [Product requirements](../product/PRD.md)

Detailed quality attributes are in the
[non-functional requirements](non-functional-requirements.md).

Applied canonical migration 167 adds versioned Fleet corridor snapshots with same-business/version foreign keys and distinct directed gate-pair uniqueness. The Fleet rollout includes explicit booked stop/leg editing, provider-only road reads, exact partial-dispatch recovery and private printable provenance. See [the technical workflow](../architecture/fleet-operating-corridors.md).

## 1. System objective

Implement the VT product as a typed npm monorepo with three customer clients
and one internal platform client, one Express API, PostgreSQL as the
transactional authority, private
object storage, and bounded asynchronous processing. The architecture must
prioritize correctness, tenant isolation, auditability, recoverability, and
clear simulation boundaries over premature distribution.

## 2. Technology baseline

| Layer        | Required baseline                                                                                                                 |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------- |
| Workspace    | Node 26, npm 11, one root lockfile                                                                                                |
| Vendor web   | Next.js 16 App Router, React 19, TypeScript, Tailwind 4                                                                           |
| Fleet web    | Next.js 16 App Router, React 19, TypeScript, Tailwind 4                                                                           |
| Admin web    | Next.js 16 App Router, React 19, TypeScript, Tailwind 4; four-email staff policy, with audited live roster drift                  |
| Driver       | Expo 58, React Native 0.88, Expo Router, TypeScript                                                                               |
| API          | Express 5, TypeScript, Zod, Better Auth                                                                                           |
| Data         | PostgreSQL 17/PostGIS-compatible environment, SQL migrations, `pg`, RLS                                                           |
| Storage      | Private object buckets with signed upload/read URLs                                                                               |
| Verification | Root and affected-workspace commands recorded on PRs; GitHub Actions workflows are disabled while the account budget is exhausted |

The deployable units are `apps/api`, `apps/vendor-web`, `apps/fleet-owner`,
`apps/admin-web`, and `apps/driver`; `packages/api-contract` and `packages/ui` supply shared contract
and web UI code. Dependency versions resolve from the root workspace lockfile.
The active package manifests pin Next.js 16.4.6, React 19.3.1, Express 5.1.0,
Better Auth 1.7.14, Expo ~58.1.1, and React Native 0.88.1. TypeScript is not
one version across all units: API/contract use 5.9.3, web/UI use 7.0.2, and
Expo uses ~6.0.3. Check manifests and lockfile for future changes.

Version changes require compatibility verification across every workspace; this
document describes architecture, not permission to upgrade blindly.

## 3. Component requirements

### Clients

- TR-CLI-01: Clients call the API through platform-local adapters.
- TR-CLI-02: Web requests use credentialed cookies; native retains the signed
  Better Auth session through its session abstraction.
- TR-CLI-03: Clients do not embed server secrets or connect to owner databases.
- TR-CLI-04: Query/cache state, UI state, and persisted offline state remain
  separate and have explicit invalidation/reconciliation behavior.
- TR-CLI-05: Unknown server enum values degrade safely and remain observable.
- TR-CLI-06: Vendor Trade Chat may use a private Supabase Realtime topic only
  after API authorization; event payloads invalidate queries and cannot become
  a second message or authorization source.
- TR-CLI-07: Fleet inbox queries and cache keys include the selected business;
  switching businesses cannot reuse unread counts or read state.
- TR-CLI-08: The Android outbox persists only eligible commands. The UI
  distinguishes local persistence, server confirmation, and server rejection.
- TR-CLI-09: Vendor packing libraries are keyed by seller business; selections are scoped to business and sale unit. Listing replacements pin the revision first edited and require reload after a background revision change. Order-item adapters preserve authorized linked versions; order packing never falls back to private libraries or invents physical data. Explicit-unit profile declarations are converted and bounded by the API.
- TR-CLI-10: Checkout previews are scoped by authenticated user, business, exact cart and pinned gate. Explicit current total/version/quote consent is invalidated when its displayed fingerprint changes. Unknown booking/payment outcomes retain their request keys; successful checkout releases the booking attempt for intentional reordering. Async work must not proceed to payment after its business scope unmounts. Int8 minor totals remain exact when displayed. Accepted agreements use their server terms, not standard-price previews.

### API

The rating eligibility API returns the authorized reviewer's current record and server-owned edit permission, including a hidden record excluded from public metrics. It authorizes the owner before reading participants/own reviews and supplies no other reviewer's private projection. Vendor forms pin the loaded review version, require explicit valid scores and reset across viewer/business/consignment scopes; profile transport errors never become `NO_RATINGS`. [Client architecture](../architecture/verified-vendor-reviews.md) records the exact query/form boundaries.

- TR-API-01: Validate all external inputs before domain or database work.
- TR-API-02: Protected routes resolve a verified identity plus business/driver
  authorization before querying protected data.
- TR-API-03: Request-path queries use the restricted runtime role and actor-scoped
  transaction where RLS applies.
- TR-API-04: Important multi-table state changes and outbox events commit atomically.
- TR-API-05: Retriable mutations require idempotency and body-fingerprint checks.
- TR-API-06: Errors use stable machine codes and safe user-facing messages.
- TR-API-07: Request IDs cross logs, errors, worker records, and operator probes.
- TR-API-08: Freight acceptance authorizes the exact buyer, cargo and price
  version. The pilot persists VT tariff/cargo/road provenance and fixes accepted
  amounts; legacy carrier quotes retain their own versioned acceptance checks.
- TR-API-09: Seller cargo readiness and pickup-code issuance require active
  seller membership. Initial departure checks its initial cargo; a later on-route pickup requires its own current-driver handover before that cargo is loaded, rather than before the original trip start.
- TR-API-10: Fleet notification reads and mutations require both current user
  membership and explicit fleet business scope. Vendor/driver inboxes retain
  their account scope.
- TR-API-11: Auth creates server-recorded Vendor, Fleet or Driver session scope
  with separate cookie names and app sign-out. The API checks scope, active
  membership/capability or enrolled Driver binding on each protected action.
  A client header is routing information, not authority. Legacy sessions remain
  only for a controlled client transition.

### Database

- TR-DB-01: Ordered SQL migrations are the only schema authority.
- TR-DB-02: Applied migrations are immutable and checksum-verified.
- TR-DB-03: RLS provides defense in depth for tenant/participant tables.
- TR-DB-04: Monetary values use integer minor units; quantities use reviewed
  numeric precision and unit semantics.
- TR-DB-05: History, ledger, version, audit, and outbox records are append-oriented.
- TR-DB-06: Constraints prevent invalid uniqueness, active-resource conflicts,
  and impossible references even if route validation regresses.
- TR-DB-07: Consignment origin/destination, readiness, provisional/final cargo
  source, carrier quote history, and payment snapshots remain independently
  auditable. Quote changes never retroactively change a recorded advance.
- TR-DB-08: Fleet notification RLS and query predicates enforce business
  isolation even when one user belongs to two fleet businesses.
- TR-DB-09: Migration 169 versions `orders.advance_schedule`: existing rows retain `LEGACY_GOODS_20_FREIGHT_FULL`; only transactionally priced new bookings use `UPFRONT_20_TOTAL`. Provider work occurs before write locks; actual booked gates/pinned packing are rechecked before attaching a price. Advance consent binds order version, exact total and one unexpired/current quote per active cargo. Quote acceptance, simulated receipt and OPEN request release commit together. See [the complete contract](../architecture/upfront-checkout-freight.md); actual bank credit remains a separate payee-confirmed workflow.

### Workers and providers

- TR-WRK-01: Worker stages are bounded, leased, retryable, and safe under overlap.
- TR-WRK-02: Exactly one production scheduling mechanism is active per job class.
- TR-WRK-03: Provider adapters translate protocols but do not own domain decisions.
- TR-WRK-04: Reference feeds never mutate agreed price, stock, or proof state.
- TR-WRK-05: Provider timeouts, retries, circuit/failure behavior, and audit records
  are explicit.
- TR-WRK-06: The protected worker tick is scheduled by Supabase Cron for the
  one VT target; do not start a competing scheduler for the same jobs. A
  best-effort immediate Realtime broadcast supplements, but never replaces,
  the committed offer message and outbox event.

## 4. Critical data and event flows

### Commercial agreement

Order writes revalidate stock, actor and selected location versions. The current
pilot accepts server-priced freight with immutable tariff/cargo/road snapshots;
its monetary calculation uses exact share arithmetic and integer paise. Fleet
claim rechecks price/cargo/GPS/vehicle/trip versions and atomically adds one
ready consignment to an existing travelling assignment. Preview does not reserve
capacity. Booked deadlines and buffered ETAs replace arbitrary owner detour input.

Legacy carrier quotes and direct-bank records retain separate contracts. A
bank-credit attestation is not settlement verified by VT. Neither a provider
route nor a configured pilot tariff is a surveyed market quote.

### Physical handover and recovery

Seller code precedes load recording; buyer receipt code follows confirmed unload
quantities and both READY photos. Receipt readiness is rechecked at issuance and
consumption through a boolean-only, authorized security-definer projection;
evidence/media RLS is not widened. Successful assigned-Driver PIN verification atomically completes exact receipt through migration196's guarded function and immutable witness. No additional carrier email sign-off exists; historical verified-pending rows require reviewed reconciliation.

The actual-loaded baseline includes item counts, weight and packages. Applied migration 170 permits a retained pickup `LOAD/REVIEW_REQUIRED` in the boolean receipt projection, while UNLOAD must be present and recorded/resolved with complete lines and both READY photos. `prepareDelivery` and receipt consumption enforce UNLOAD review independently; neither auto-resolves the original pickup assessment or reprices goods. See [the regression evidence](../testing/unload-variance-2026-12-11.md).

Driver restores the authenticated profile before operational KYC decisions;
network errors are retryable, and a late old-account response cannot restore that
identity. Ordinary eligible mutations may use the scoped SQLite outbox, but OTP,
media upload and audited corrections require online confirmation. A correction
increments a revision and captures the previous event/items/assessment in the
same transaction; child updates outside that audited transaction are blocked.
Driver correction rights do not grant Fleet variance-resolution rights.

See [current workflow](../domain/pooled-freight.md) and the endpoint reference for
exact pilot bounds, guards and legacy contracts.

### Trade Chat and notifications

After the API commits an offer message and `OFFER_MESSAGE_SENT` outbox record,
it sends a best-effort `changed` broadcast to a private `offer:<uuid>` topic.
The API grants a five-minute token only to an offer participant. The vendor
client authenticates its Realtime socket, refetches canonical API data on a
signal, reconciles every 30 seconds while subscribed, and falls back to faster
polling if the subscription fails. The worker processes the durable outbox and
may broadcast again; duplicate invalidations are harmless. Message text is
never placed in the broadcast. The API requires Supabase URL, publishable key,
service role key, and JWT signing secret outside tests; server secrets stay
outside client bundles. See [Trade Chat operations](../operations/realtime-trade-chat.md).

Fleet notification list/unread/read-one/mark-all-read are keyed to the chosen
fleet business and checked against its membership. Driver and vendor inboxes
remain account-wide. SOS creates a server-confirmed fleet alert and native
dialer shortcut; neither means emergency services were contacted or a human
read the alert. Expo push is optional additional delivery, not the canonical
record.

### Connected Android synchronization

`expo-sqlite` persists trip start, text incidents, and load/unload quantity
events whose photo evidence has already uploaded. Each item retains a stable
idempotency key, driver/trip identity, payload, attempts, and state. Foreground
replay is ordered and stops on a failed item. It runs immediately, on app
activation, periodically while active, and on manual request. Replay verifies
the current driver session. A network failure stays local; a 4xx becomes an
explicit conflict. The next physical step waits for server confirmation of a
quantity event. OTP, SOS, payment, e-way, and media upload cannot queue.
Background sync after the app is killed is not promised. Trip history reads
must remain side-effect free; opening an active trip currently autoacknowledges
a pending assignment. See [driver sync](carrier-quotes-and-driver-sync.md).

## 5. API contract requirements

- `/health` proves process liveness; `/ready` proves traffic readiness.
- New Better Auth routes live under `/api/auth/vendor`, `/api/auth/fleet` and
  `/api/auth/driver`; `/api/auth` remains temporarily for legacy clients.
  Business routes live under `/api/v1`. See the
  [session contract](../architecture/app-identity-context.md).
- Application success is `{data: ...}` and failure is
  `{error:{code,message,...}}` unless a documented media/empty response applies.
- The checked-in OpenAPI contract must be deterministic and verified with
  `npm run openapi:check` for every contract change.
- Actor, permission, state, idempotency, and money semantics live in the endpoint
  reference even when OpenAPI cannot express them completely.
- Breaking changes require compatibility or coordinated client changes.

## 6. Security requirements

- Secrets are server-side, environment-managed, rotated, and never committed.
- Production disables console OTP and requires SMTP plus a stable auth secret.
- CORS and Better Auth trust exact configured browser origins.
- Runtime DB credentials cannot access Better Auth tables or bypass RLS.
- Storage remains private; signed URLs are short-lived and authorized before issue.
- Rate limiting protects authentication and abuse-prone public flows.
- Logs and telemetry exclude OTPs, cookies, secrets, full evidence, and unnecessary PII.
- Simulation modes cannot be enabled silently or presented as official behavior.

## 7. Reliability and performance requirements

Initial targets require measurement in preview before becoming an SLA:

| Concern        | Engineering target                                                                  |
| -------------- | ----------------------------------------------------------------------------------- |
| Availability   | Health/readiness separation and previous-artifact rollback                          |
| API latency    | Establish per-route p50/p95/p99; optimize measured bottlenecks                      |
| Database       | Bounded pools, indexed access paths, transaction timeouts, saturation alerts        |
| Idempotency    | Same key/body replays; key/body mismatch rejects; in-flight ambiguity is reconciled |
| Workers        | Leases prevent duplicate ownership; retries are bounded; backlog age is visible     |
| Offline driver | Stable event IDs, ordered replay, conflict reporting, no silent loss                |
| Media          | Type/size validation, private storage, expiring intents/URLs, cleanup jobs          |

## 8. Observability requirements

- Structured logs include timestamp, environment, release, request/job ID, route
  or job kind, duration, outcome, and safe error code.
- Metrics cover request rate/errors/latency, pool utilization, auth throttling,
  outbox backlog, worker heartbeat, provider attempts, and storage failures.
- Alerts distinguish user impact from optional provider degradation.
- Production diagnostics must be possible without direct database owner access.

## 9. Test requirements

- Pure domain and adapter behavior has deterministic unit coverage.
- Route/auth behavior has HTTP-level coverage.
- Database and RLS behavior runs against a fresh isolated PostgreSQL service.
- Every migration set replays from zero and verifies checksum history.
- Web apps typecheck, lint where configured, test critical adapters/components,
  and production-build.
- Driver typechecks, runs its auth/KYC suite, passes Expo Doctor, and exports web;
  native-sensitive changes also require a device/signed-build smoke.
- Preview release testing covers one complete cross-client journey.
- Freight integration tests cover version conflict, pre/post-advance
  acceptance, quote author and invitation boundaries, and estimated-price
  rejection. Seller pickup tests cover seller-only authority, expiry,
  reassignment, pooled verification, and readiness/capacity conflicts.
- Notification tests use one dispatcher in two fleet businesses and a second
  account, checking list, count, read-one, mark-all-read, and cross-account
  denial. Realtime tests cover two participants, outsider denial, live
  invalidation, canonical refetch, and fallback.
- Offline tests cover SQLite persistence, ordered replay, duplicate keys,
  changed driver session, 4xx conflict, and non-queueable actions. Device
  evidence is required before claiming native or push delivery works.

## 10. Deployment requirements

- All projects are provisioned fresh under `vt-*` names using Node 26.
- Builds install from the root lockfile and target one deployable unit.
- Database migrations run separately from application builds.
- The accepted [single-target decision](../decisions/0007-one-vt-release-target.md)
  uses Supabase `vt-staging` (`aqziacloliklfqxvtzjj`) in `tester` and the
  `vt-api`, `vt-fleet-owner`, and `vt-vendor-web` Vercel projects. Preview and
  Production scopes must point to that same deliberate VT target when used;
  they are not separate databases. Verify target identity before migration.
- Release metadata identifies Git revision and environment.
- Rollback promotes the previous artifact; schema changes use forward-compatible
  rollout and recovery planning.

## 11. Documentation and decision requirements

- `docs/` is the authoritative knowledge base.
- PRD, TRD, architecture, database, contract, security, testing, operations, and
  AI guidance change with the system.
- Material architecture decisions receive an ADR with context, decision,
  consequences, and supersession status.
- Historical claims remain archived and cannot be used as current deployment truth.

## 12. Technical risks

| Risk                                 | Required control                                                                             |
| ------------------------------------ | -------------------------------------------------------------------------------------------- |
| Cross-site cookie behavior           | Shared-site domains or same-origin proxy plus Safari/Chrome verification                     |
| Workspace dependency drift           | Root lockfile, clean `npm ci`, `npm run deps:check`, and affected app builds                 |
| RLS/route mismatch                   | Actor-scoped transaction helper plus isolated abuse tests                                    |
| Worker duplication                   | Database leases, idempotent stages, one scheduler                                            |
| Offline replay conflict              | Stable IDs, server versions, explicit reconciliation UI                                      |
| Schema/client drift                  | Generated contract check and coordinated adapter tests                                       |
| Simulation mistaken as real          | Configuration guard, visible labels, documented non-goals                                    |
| Provider outage                      | Bounded timeout/retry, degraded behavior, no domain authority leakage                        |
| Realtime token or socket failure     | Participant-only short grants, polling fallback, outbox reconciliation, live two-party check |
| Cross-business notification leak     | Business-qualified query/cache keys, API membership guard, RLS, two-business regression      |
| Payment record mistaken for transfer | Visible simulation labels and no settlement claim until a real, reviewed flow exists         |
| Native API protection                | Device-accessible API boundary without a client-embedded Vercel bypass secret                |

## 13. Definition of done

A technical change is complete when implementation, tests, migration/contract
artifacts, environment templates, observability, security review, documentation,
preview verification, and rollback implications are addressed in proportion to
risk. Passing compilation alone is not completion.

## Seller fulfilment client and transaction boundary

The [fulfilment contract](../architecture/vendor-seller-fulfilment.md) uses RHF/Zod measured forms, business-scoped Query reads and no invented success. Order/consignment locks coordinate self-dispatch with buyer confirmation; current full seller GOODS credit or explicitly legacy advance evidence is required. Active sibling cargo may progress independently after aggregate transit. No schema change is needed; runtime RLS and action-challenge version binding remain authoritative.

## Listing packing version boundary

Applied migration 168 provides composite seller/unit and profile-version foreign keys, scoped reads/writes and a narrow buyer-authorized initial-plan function. Input unit conversion uses integer decimal arithmetic to canonical millimetres/grams, with no rounding and no mixed unit/canonical declaration. Standard/offer/RFQ initialization and stock reservation share a transaction. Linked/default edits do not mutate booked snapshots; seller adjustment retains exact-item quantity and pre-staging guards. See [wire/error/release contract](../api/listing-packing-handoff.md).

## Fleet pending email OTP continuity

Pending Fleet email OTP must survive mailbox tab/app switches and unauthenticated focus/restore/reload. Preserve only the pending email hint; never retain private authenticated data on that basis. Explicit logout clears it. See the [scoped session contract](../architecture/fleet-scoped-sessions.md) and [regression checks](../testing/fleet-pending-otp-2026-12-11.md).

## Shared project localization contract

The [project localization contract](../architecture/project-localization.md) covers
bundled English/Hindi/Kannada namespaces in all websites, shared UI and Driver.
Public presentation preferences remain independent of authentication, business
selection, Query keys, form drafts and mutation/idempotency protocols. Typed
resources enforce exact key/interpolation parity; reviewed helper outputs and
reference labels translate at display boundaries without changing source records.

Validated `X-VT-Language` travels through clients/Admin proxy and request-local API
context for OTP/export presentation. Explicit actor-only `PATCH /me/language`
saves the recipient language separately; milestone email and Expo push use that
preference with English fallback. Migration 201 adds its constrained profile
column under unchanged RLS and is applied to the canonical `vt-staging` in `tester`.
No new environment key, paid provider or runtime translation service is needed.

Invoice/proof/packet/HTML labels use requested export language while snapshots,
canonical packet revisions, evidence provenance and exact money remain unchanged.
Local script-capable fonts and positioned shaped glyphs avoid silent replacement.
[Verification](../testing/project-localization-2026-12-14.md) separates local checks
and controlled rendering from fluent review, hosted release and physical Android QA.

## Driver localization presentation contract

[Driver localization](../architecture/driver-app-localization.md) retains the existing
Zustand/AsyncStorage store and `vt_driver_language` key, extending its typed catalogue
to English/Hindi/Kannada. Native alerts/share titles, system notifications, map
controls and accessibility language follow the same public preference. Request,
queue, identity, input and idempotency contracts stay unchanged. Explicit recipient
preference is separate from device language. Standard system fonts supply Indic
fallback. Source guards cover native alerts/share copy, metadata, template drift
and translated machine comparisons; fluent/device acceptance remains independent.

## Explicit listing packing corrections

A library revision stays separate from its listing binding. Review linked/current versions and dimensions, choose **Use version N for this listing**, then **Save listing packing** with the expected listing revision. New/revised links require current active profiles; valid unchanged historical links may remain pinned. Accepted commercial units and booked snapshots are never rewritten. Offer acceptance and checkout preflight reject oversized physical loads before route calls, with version-bound metrics and seller recovery.

For a controlled example use KG, 50 KG/pack, 80 × 50 × 25 cm, 51 kg gross/pack: 1000 KG reserves 20 packages, 2 m³ and 1020 kg gross allowance. KG and BAG are distinct; changed trade terms need participant consent. See [current contract, tests and remaining acceptance](../testing/packing-version-correction-2026-12-12.md).

## Concurrent-account session verification

Read-only session checks use bounded per-app/IP budgets while retaining shared sign-in/OTP abuse protection. Vendor/Fleet coalesce completed focus bursts, honor throttling deadlines and keep private drafts hidden/inert during temporary verification failure. Fresh same-identity confirmation can restore the view; genuine changed/revoked authority clears it. No cached session bypass authorizes work. See [current lifecycle and evidence](../architecture/session-read-budgets.md); actual hosted acceptance remains separate.

Admin root document presentation uses the stable language provider and pathname-aware locale effect for title/description plus document lang. It retains server English fallback and robots restrictions. Neither route metadata nor locale becomes an auth, private query or mutation identity. The bounded Admin AST source guard runs locally and before commit, using exact path/kind/text/count/reason exceptions plus scoped typed presenters; catalogue parity is separate. Computed/imported builders and cross-app coverage still need review.

Fleet adds the existing managed @vt/i18n workspace around stable QueryClient/AuthProvider instances. Its stable root language provider owns selected document language and localized metadata; auth/onboarding no longer mount competing document-language effects. RHF/Zod keep stable validation identities, and actual service failures preserve original messages while exposing bounded protocol codes to localized UI recovery. Locale never enters account/query/request/storage/idempotency identities or auth/timer effects. See the project localization contract and focused Fleet browser gate.

Fleet ProtectedRoute presentation uses the composed vtFleetAccess namespace while retaining AuthContext and all actor/context/redirect/hidden-content predicates. Guard errors use stable local diagnostic identities rather than backend prose. A known signOutError disables identity retry while explicit signOut retries revocation. The existing loader receives explicit translated copy/language and a named progressbar; no parallel engine or auth effect is introduced.

Fleet onboarding adds a typed namespace and stable Zod error identities without changing normalization/schema constraints. A synchronous confirmed-create ref and readonly state prevent repeat creation while explicit recovery only refreshes identity. An in-memory boundary records the created business/actor for navigation; ProtectedRoute still validates authoritative context and uses Dashboard unless that exact READY pair matches. Blank contact is omitted rather than replacing an existing display name. The business POST/profile PATCH contracts and persistence limits remain explicit; this client guard does not establish replay safety after an unknown network outcome.

### Fleet navigation localization continuation

Fleet vtFleetNavigation composes into the existing per-tree language provider. Region lang boundaries distinguish translated shell from English page content. SOS title updates through a ref without changing the notification effect dependencies; identity/subscription/poll calls and URL/record values stay independent of locale. Portal Suspense reuses the translated access loader. Global title/description are now localized at the stable root; page-owned overrides still require their own translation.

### Fleet Dashboard localization continuation

Fleet vtFleetDashboard translates presentation without changing actor/business Query keys or enabled gates. Bounded error codes replace arbitrary server prose; failed refresh retains the prior snapshot with explicit stale recovery. Known review/availability codes map to localized labels; unknown states cannot imply approval. Selected Indian number/Asia-Kolkata date display does not modify source values. Shared Button/ErrorState accept optional loading text with legacy defaults retained.

### Dashboard static copy contract

`check-fleet-dashboard-localization.mjs` reuses the existing strict inventory and
exact occurrence matcher with Fleet-specific scope and explicit exceptions. All
Dashboard source modules are walked automatically; only its exact typed namespace
has catalogue-object treatment. Presenter implementations remain scanned. Current
scope is three files/seven technical occurrences. Five policy regressions and the
existing Admin/inventory gates verify fail-closed behavior; root tests and Husky
include the check. No app runtime/authorization/Query behavior changes.

### Shared web metadata and document ownership

VtDocumentMetadata extracts Admin's existing guarded metadata observer into
@vt/i18n/react. Admin retains its route reset key; Fleet uses translated static
app metadata at its stable root. Only one Fleet VtDocumentLanguage owner remains;
auth/onboarding retain region language without nested document effects. Head/body
streamed descriptions, robots and original records retain their existing handling;
cleanup disconnects and restores initial title/description. Query/Auth/session and
pending operations are independent of presentation. Server metadata is an English
fallback before hydration; unconverted Fleet content stays explicitly English.

### Converted Fleet static copy contract

`check-fleet-localization.mjs` combines explicit converted surface directories,
root/access components and seven registered catalogues with the existing strict
inspector/exact matcher and Dashboard policy. Additional exceptions cover only
stable field/error/catalogue identities, guard diagnostics and GSTIN. Context and
occurrence drift fails; original records stay opaque. Current31files/26technical
occurrences are local scoped enforcement, not an import-graph or full-app proof.
The root/Husky gate uses the broader command; focused Dashboard checks remain.

### Fleet notification locale boundary

`vtFleetNotifications` adds typed EN/HI/KN inbox controls while preserving exact
source titles/messages and user/business/page Query keys. Locale changes do not
restart the10s foreground poll or invoke read mutations. Read-one/read-all retain
the starting business. Pending action locks suppress rapid duplicates; old-scope
completion cannot navigate or toast into the current scope. Translated error
identities replace raw service prose. Explicit stale retry, truthful page-empty
copy, locale/Asia-Kolkata dates and semantic wrapped row buttons are covered by
unit and controlled HTTP browser checks. Server recipient-template localization
and upstream timestamp normalization remain outside this client slice.

### Fleet Profile locale boundary

vtFleetProfile covers connected account/business/subscription/ratings and logout
presentation. Profile and ratings retain existing actor/business Query keys, no
locale dependency and independent fetch/retry behavior. Known status labels map
without granting authority; unknown status stays unavailable. Server errors use
bounded diagnostics, stale data is labeled and logout uses a synchronous pending
lock without raw revocation logging. The independent summary preserves original
decimal scores and the API's current fixed completed-consignment policy. A pure
useRatingScope helper is shared with unchanged trip review mutations; the original
public FleetReliability export remains. Source guard now covers31files/26technical
occurrences. No server contract/schema/env/dependency change.

### Vendor Catalogue browsing and procurement

Catalogue URL state sanitizes supported filters/sort/page and retains an internal
return path from Product Details. Origin/stock filtering and unit-grouped sorting
apply to the disclosed up-to50loaded records; this is not global server paging or
cross-unit price equivalence. Product cards/details retain original source records
and versioned packing/pickup facts without inferring fit/readiness/verification.
Procurement keeps the existing cart PUT quantity-replacement contract, locks
duplicate pending submits and requires matching listing/Seller/unit/quantity
readback before success. Ambiguous outcomes retain input and direct the Buyer to
inspect the current cart. Existing permission, price, packing and checkout gates
remain authoritative. [Verification](../testing/ux/catalogue/verification.md)
separates controlled local gates from authenticated/device acceptance.

### Fleet Dashboard operational overview — 14 December 2026

Fleet Dashboard shares one assignment read for disjoint status summaries, acknowledgement attention and vehicle conflicts. Operational sections settle independently with same-scope stale retention; entitlement/context remain gated. Four trip cards maximum use existing authorized detail/GPS endpoints, response identity guards and local age timers with no polling. Conservative stop evidence never authorizes execution. No API/env/schema/dependency change.
[Contract, controlled verification and independent QA](../testing/ux/fleet-dashboard/verification.md).

### Fleet Vehicles list/detail — 14 December 2026

Vehicles uses actor/business Query keys, independent assignment reads, conservative capped-response handling and cached-denial withholding. Detail requires the existing authoritative server edit-state read. Private document previews validate the existing signed ticket, scope, URL, bounded stream and MIME/signatures before creating revocable local Blob URLs. No API/env/schema/dependency change.
[Implementation contract, local evidence and independent QA](../testing/ux/fleet-vehicles/verification.md).

### Fleet Add/Edit Vehicle — 14 December 2026

Fleet Add/Edit reuses React Hook Form/Zod, actor/business-keyed form instances and existing service/API permissions. Shared fieldset and payload-conversion presentation never infer physical capacity. Authoritative detail flags guard idle vs completion actions; completion retains the narrow endpoint, audit note and transaction-level fit checks, adds consent invalidation on changed length and confirmed outcome after identity/value readback. Optional model metadata cannot invisibly block idle saving. [Evidence and acceptance boundaries](../testing/ux/fleet-vehicle-forms/verification.md). No API/schema/env/dependency change.

### Fleet Drivers list/detail — 14 December 2026

Fleet Drivers retains raw account/KYC status alongside operational mapping, validates roster/detail scope, and keys drafts/actions to actor/business. Independent reads allow vehicle/assignment failures without hiding the primary profile; exact non-terminal assignments and the existing100-record cap bound availability claims. Shared Dialog/Field primitives handle registration focus/scroll; activation conflicts never synthesize ACTIVE, clipboard feedback follows write resolution, and partial email responses merge only the confirmed email. The shared Driver approval heading uses valid live-region semantics. [Verification and boundaries](../testing/ux/fleet-drivers/verification.md). No API/schema/env/dependency change.
