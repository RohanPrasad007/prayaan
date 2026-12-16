# Tooling implementation plan

**Fleet Select Vehicle / Pooling follow-up (14 December):** scoped Query reads and
shared ToggleGroup reuse the current stack; geometry/provenance and exact cargo
facts reuse existing components. Existing idempotent preview/claim behavior gains
current discovery/response-identity guards. [Evidence and QA boundaries](../testing/ux/fleet-vehicle-selection/verification.md).
This closes this page’s conversion, not unrelated workflow migrations.

**Fleet Request Details follow-up (14 December):** actor/business/request-keyed
Query recovery/mutations and shared shadcn Dialog/Field with RHF/Zod replace the
old decision modals. Current dispatch state, explicit failure readback, partial
response retention and scope retirement protect the existing planning flow.
Queue/detail reuse physical facts. [Evidence and independent QA](../testing/ux/fleet-request-detail/verification.md).
This closes the Request Details page card, not unrelated workflow migrations.

**Fleet request queue follow-up (14 December):** Query mutations with explicit
readback, RHF/Zod decline validation and shared Dialog/ToggleGroup/Field primitives
replace inert showcase dialogs. Scope/response checks, exact cargo units and
separate acceptance/planning preserve server authority. [Verification and QA](../testing/ux/fleet-request-queue/verification.md).
This closes the queue card; Request Details remains its own task.

**Fleet Drivers follow-up (14 December):** the existing Query/RHF/Field stack now presents independent activation/KYC/duty/assignment evidence and scopes all profile/registration drafts to actor/business. Registration and activation adopt the existing shared shadcn Dialog for focus/scroll behavior; code-copy outcomes are confirmed, with no new dependency. [Evidence and independent QA](../testing/ux/fleet-drivers/verification.md). This closes this page card, not unrelated workflow migrations.

**Fleet vehicle form follow-up (14 December):** Add/Edit retains the existing RHF/Zod and Query/service boundaries, adds grouped physical declarations and safe assigned-completion feedback, and removes the hidden optional-metadata validation blocker. Shared fields, numeric validation, failure retention, mobile/keyboard/axe and scope guards are covered by [focused verification and independent Rohan QA](../testing/ux/fleet-vehicle-forms/verification.md). This closes this page card, not every unrelated Fleet workflow.

**Full taxonomy UI verification (12 December):** Vendor listing selectors and catalogue filters now support full-reference search/keyboard/scroll, parent-dependent product options and consistent chip clearing. Existing Query/service boundaries are retained; [full-source tests, read-only database evidence and independent QA](../testing/vendor-taxonomy-selection-2026-12-12.md) cover this slice without new packages.

**Shared advance adoption (12 December):** Checkout and Order Details now reuse one existing-primitives dialog with explicit methods and bound price approval. Full Vendor/component/service tests and controlled production-browser mobile/keyboard/retry journeys verify this slice. [Architecture](../architecture/vendor-shared-advance.md) and [evidence / Rohan QA](../testing/vendor-shared-advance-2026-12-12.md); no new package or API policy.

**Admin review adoption (11 December):** the document-review queue/detail uses
existing `@vt/ui` controls/fields/alerts/badges/empty state. Controlled production
browser journeys exercise the existing platform contract, private evidence,
idempotent decisions, denial/error recovery and mobile/axe alongside Admin
regressions. This is a bounded local-state client, not a claim that the separate
Vendor/Fleet Query/form backlog is complete. [Workflow](../architecture/admin-document-reviews.md).

**Runtime boundary:** References below to explicit Vendor/Fleet mock mode describe isolated tests and earlier migration stages. Current shipped web apps use connected repositories and do not expose a local demo mode. Driver runtime also binds API adapters, with a separate local SQLite outbox and Help draft recovery.

**Current execution (10 December 2026):** Lakshay implements all app and API slices; Rohan tests matching builds. Original owner tables below are historical planning assignments. Installation and merged slices do not establish hosted/device acceptance; use [current status](../status.md) and the separate QA cards.

## Outcome and scope

**12 December Vendor shared-controls follow-up:** the selected contact, freight and consignment-fulfilment slices now use direct @vt/ui Button/Input/Alert and accessible contact Field groups. Controlled Buyer/Seller error, business-switch, keyboard/pointer and pinned desktop/mobile visual coverage is recorded in the [adoption inventory](../design/shared-ui.md) and [verification](../testing/vendor-shared-ui-2026-12-12.md). This closes the selected-slices card, not all legacy-control adoption or independent QA.

**12 December Vendor Query follow-up:** freight/payment-readiness records and
direct order/agreement lookups now use scoped Query reads. Profile, shared
catalogue/product cart additions, agreement conversion, freight, conversation
and bank/e-way/weight decisions use scoped non-retrying mutations. Last confirmed
freight survives refresh failure with stale writes blocked; actor retirement
suppresses old completions. Transaction/upload controllers retain confirmation
and uncertain-outcome guards. See the [migration inventory and independent QA](../testing/vendor-query-migration-2026-12-12.md).

Adopt the tools in the [agreed roadmap](tooling-roadmap.md) where they replace maintained VT code, improve a real development workflow, or verify a real user journey. Keep npm workspaces, the single root lockfile, the existing API and database boundaries, and all maintained documentation under `docs/`. This is an implementation backlog, not a claim that every item is installed.

The shared shadcn package is the starting point: the full CLI component set is merged in `packages/ui`, and all three Next.js web apps use it. The remaining work includes adopting useful components in app screens; merely having source files in the package does not complete that migration.

Use local tools and existing free-tier accounts; check quotas before enabling high-volume provider events. Keep Android as the native test target. Preserve the existing mock/real separation, authorization checks, tenant isolation, and simulation labels.

## How to execute this plan

Each numbered row below is a workstream. Deliver it through focused pull requests; split different apps and contract slices into separate PRs. Workstream 0 is an exception to the usual small-diff target because the user requested the complete generated component set. Current delivery uses Lakshay for implementation and Rohan for independent QA; historical app-owner rows below are planning context. Lakshay coordinates any root `package.json`, `package-lock.json`, `config/`, CI, API contract, or database change. Do not run two lockfile-changing PRs in parallel. Owners can work on app-only changes while a shared tooling PR is in review, but rebase before merging. Follow the [Git handoff](../team/git-handbook.md) and [ownership map](../team/ownership-and-review.md).

For every PR: state the custom code being removed, the replacement's boundary, the tests run, and any remaining migration work. Update the central docs in the same PR. Do not turn on a global gate over existing unrelated findings; establish a baseline, fix the affected area, then raise the gate.

## Delivery order

Workstreams 0–6 and both T3 Env and Better Auth client slices of workstream 7
are merged. The vendor trade chat's polling scheduler now passes the Rules of
Hooks lint gate. The unused fleet global feedback provider was removed and the
notification read action now uses the shared Sonner toaster; other local
operation banners still need migration where transient feedback is suitable.
Connected sign-in, refresh, expiry, sign-out, and tenant-switch
journeys still need live verification. Workstream 8 has vehicle creation and
edit forms, driver registration, fleet business onboarding, sign-in email,
dispatch assignment (driver, schedule, and pooling), and an OTP duplicate-request
guard; the OTP's six-slot control remains custom;
the reassignment form now uses React Hook Form and Zod, requires an explicit
replacement pair and reason, and reports retryable connected load errors.
The request rejection dialog uses the same 3–500 character reason rule as the
API, keeps the dialog open on server failure, and guards duplicate submits.
The fleet demo checkout no longer ships hidden test controls or invents a
transaction reference after a failed request; tests inject outcomes at the
service boundary with an expired subscription fixture.
The vehicle document upload no longer preselects a fake file in tests or
ships a hidden reviewer control; tests record reviewer decisions through the
document service, and invalid files clear any prior selection.
Other high-change forms remain. Workstream 10 has Pino logging for HTTP,
notification-stream/database/idempotency failures, SMTP OTP delivery, integration
adapters, image cleanup, and Realtime broadcasts, plus Zod OpenAPI
vehicle-create/update and consignment-readiness slices; other route groups remain.
Driver incident report and participant update requests now share Zod schemas
with OpenAPI. All route schema contract tests now run through the root API unit
command and Backend verify when CI is available. The incident evidence
link migration, atomic API write, and driver request are implemented in a
separate review slice. Migration replay and tenant isolation passed against a
disposable PostgreSQL 17/PostGIS database. Authenticated Android photo upload
and hosted verification remain required before deployment. The Realtime token
query now shares its topic Zod schema with OpenAPI, closing
the previous mismatch where the published pattern allowed malformed UUIDs.
The cart item quantity request now also shares one Zod schema between runtime
validation and OpenAPI, with a contract test for UUID and quantity boundaries.
Driver media upload intent and evidence creation requests now share Zod schemas
with OpenAPI. The contract tests cover MIME, byte-size, kind, and media ID
boundaries; the signed-in database journey still checks upload and retry behavior.
Business creation and self-dispatch settings requests now also share Zod schemas
with OpenAPI. Business kind and capability compatibility remain route-level
rules, checked after the request shape is parsed.
Trip exception report/resolution and trip-change rejection requests now share
Zod schemas with OpenAPI. Their state and authorization checks remain in the
routes; the contract tests cover request shape and trimmed text boundaries.
Driver location batch uploads now also share a Zod request schema with OpenAPI.
The contract test checks batch and coordinate boundaries; event uniqueness,
assignment access, and capture-time windows remain route-level checks.
The private driver KYC upload-intent and submission requests now use shared
Zod/OpenAPI schemas. The upload extends the media intent schema; consent and
document count are schema checks, while distinct assets and ready document
types remain route-level checks. This does not verify identity or a licence.
Workstream 11 has vendor catalogue and order-dispute MSW handler groups, seeded Faker fixtures,
and reference tests that derive vendor categories/commodities from one API
response and prevent fixture success in connected mode. The large mock
taxonomy seed now loads on demand; other handler groups and duplicate mock
paths remain. The driver app now binds auth, trip, shipment, evidence, incident,
and notification directly to the API, removes the seeded mock repositories,
and keeps supported offline mutations in the SQLite outbox. The e-way bill
screen now states that no official document is available; Driver Help reads and
submits support requests through the connected API while guidance stays locally
available if request history is offline. The test KYC flow is still
explicitly simulated. Workstream 12
has a controlled Playwright fleet sign-in, read, and create journey plus an axe
sign-in scan, a reviewed desktop sign-in visual snapshot, and a local Android
Maestro sign-in validation flow. A fresh same-commit EAS development APK passed
the Android sign-in validation flow on `Medium_Phone` on 4 December; it checks
invalid-email feedback and the disabled OTP request without sending an OTP.
More stable visual states and connected Android trip automation remain.
Workstream 13 has a
baseline from Next.js bundle analysis. Low-volume dispute report and reply
milestones now use the API's durable PostHog outbox path; other provider
signals remain planned.

The completed targeted migration slice uses React Hook Form, Zod, and shared
shadcn Field controls for fleet vehicle-document metadata and the vendor
profile display-name form. The vendor profile now saves through the actual
`PATCH /me/profile` API and shows only server-backed identity and business
membership; it does not present invented tax, licence, or subscription data.
Connected vendor onboarding now requires a confirmed active buyer/seller
business membership from `/me` before navigating to the workspace. A failed
create cannot fabricate a business, verification, subscription, tax ID, or
location. A lost create response is recovered only when `/me` shows a new
matching membership. The connected form collects only the contact and business
names supported by the current API; the extra local-demo fields stay in
explicit mock mode until backend contracts persist them.
The vendor listings page uses business-scoped Query keys for subscription and
price-edit allowance reads. Quota API failures remain visible and cannot
become a fabricated two-edit allowance. Seven mock service files no longer
carry redundant connected-service switches; the service index remains the
single selection point. Connected catalogue cards no longer invent a verified
seller, origin, packaging, or demo image. Driver push-device registration and
profile updates share Zod request schemas with the generated OpenAPI document. A mobile
Playwright catalogue test covers a failed connected read and retry.
Connected owned-listing reads now preserve draft and paused status at zero stock,
omit invented seller, origin, packaging, and images, and reject malformed list
responses. A failed post-create detail read reports an uncertain outcome instead
of an invented published listing. Connected editing exposes only the supported
stock adjustment endpoint with Zod validation; unsupported bulk edits reject
explicitly. Mock-mode listing detail editing remains separate.
Connected listing creation now asks for the actual pickup city and location
name, sends those as structured origin fields, and leaves state, PIN, and
address unset unless the seller provides them in a later supported flow.
The previous city/region heuristics and connected demo field defaults are gone.
Connected listing units now preserve the selected API unit code; unsupported
units fail explicitly instead of silently becoming tonnes or pieces.
Vendor catalogue, listing, order, payment, and freight request types now live
outside mock service modules. The connected freight adapter rejects local demo
estimates. Connected checkout can record the simulated goods advance before a
carrier quote; the seller pickup code requires accepted freight.
RFQ creation and bid submission now also use the same Zod schemas at the API
boundary and in generated OpenAPI types. The vendor bid form uses React Hook
Form, Zod, and shared Field controls, requires an entered price, bounds the
quantity and validity, uses the selected seller business, and invalidates
business-scoped RFQ queries after a confirmed submission. A signed-in browser
journey with a controlled RFQ fixture remains to be tested.
The vendor RFQ creation form now uses the same form stack and selected buyer
business, validates quantity and dates, and reports success only after the
create-and-publish API operation succeeds.
Both vendor RFQ service modes now share typed create and quotation inputs; the
connected adapter no longer substitutes a generic buyer name. Contract-boundary
tests cover the draft-to-published sequence and a rejected publication.
The RFQ creation form also enforces the API's 90-day response limit.
Connected catalogue cards no longer display a verification shield without
seller verification data. A controlled Playwright journey now covers a loaded
lot, missing seller/origin details, and a search that returns no results.
The connected catalogue adapter now validates stock, MOQ, price, and status
from API lots, preserving a zero-stock draft as a draft. Malformed catalogue
and reference responses surface errors instead of empty lists or invented
numeric values.
The connected vendor issue-report form now uses React Hook Form, Zod, and
shared Field controls for its six inputs. It validates order and consignment
selection, title, and description before calling the existing API mutation;
the selected consignment must belong to the loaded order. Component tests
cover a confirmed report and blocked invalid input.
The connected fleet freight quote form now uses React Hook Form, Zod, and
shared Field controls. It validates the API's minor-unit amount limit without
floating-point conversion, requires a future expiry and a revision reason for
an accepted quote, and sends normalized values. A successful submission is
reported even if the subsequent invitation refresh fails. Component tests
cover invalid input, accepted-quote revision, and exact amount conversion.
The carrier quote POST request now shares its runtime Zod schema with the
published OpenAPI request body. Contract tests cover the minor-unit ceiling,
required offset timestamp, and bounded revision reason. The expiry window
and whether a reason is required for an accepted quote remain business-state
checks in the route and are not represented by the static request schema.
Transport-request creation, pool acceptance, and rejection now also share
runtime Zod schemas with their OpenAPI request bodies. Contract tests cover
UUIDs, optional fleet selection on pool acceptance, and trimmed rejection
reason limits. Claim eligibility, subscriptions, and state transitions remain
route-level checks.
Fleet corridor creation now also shares its runtime Zod schema with OpenAPI.
The published request body includes optional coordinate pairs and radius;
tests cover city normalization, coordinate bounds, paired coordinates, and
radius limits. Business authorization and database geometry remain route-level.
Trip creation, consignment attachment, assignment, and reassignment now share
their runtime Zod request schemas with OpenAPI. The contract includes optional
fleet selection and reassignment reason, plus offset timestamps for scheduling.
Window order, eligibility, and authorization remain route-level checks.
The fleet freight quote request list and submission now use TanStack Query.
The list cache is scoped by authenticated user and fleet business, a successful
submission invalidates only that scope, and load/refresh errors are visible
without showing the empty state. Page tests cover an unavailable list, a
successful quote followed by refresh failure, and a business switch.
Fleet vehicle availability now also uses a user- and business-scoped Query read
and confirmed mutation. It shows retryable read failures, retains the last
confirmed status on rejected writes, and invalidates only the mutation's
starting scope. The page uses the shared shadcn Button and no longer displays
hardcoded vehicle IDs, conflict dates, or an invented availability history.
An availability-audit endpoint is needed before a real history can return.
Other forms, Query mutations, API route groups, mock paths, web journeys, and
connected Android trip flows remain incremental work.

The 4 December [verification audit](../operations/verification-audit-2026-12-04.md)
fixed the stale driver environment check after removal of runtime mock mode,
removed unused driver code, the unreferenced swipe control, and a duplicate
vendor Tabs component. The optional driver lint baseline still has existing
app errors, and Knip findings
outside this safe cleanup need app-owner review before deletion. The next
code slices should tackle those lint errors, a business-scoped Query mutation,
and additional Zod/OpenAPI route groups separately. The Fleet notification
business-scope change adds a Zod request schema and generated OpenAPI contract
for its new read routes; it does not complete the other route groups.
The splash route now uses a ref to prevent repeated navigation without setting
state inside an effect. Three driver screen labels also avoid JSX quote lint
errors. The optional Expo lint baseline is reduced from 19 to 14 errors;
remaining data-load and KYC effect errors still need behavior-preserving fixes.
The KYC screen now reads document image URIs directly from the auth store,
which is updated by successful uploads, rather than copying them through an
effect. The simulated countdown is keyed to the submission timestamp and
resets on a new submission. Its transition callback is declared before use.
After the KYC cleanup, the driver lint baseline had 11 errors, all in
data-load effects.
The remaining eleven screens now start their initial asynchronous load through
`useInitialLoad`, which schedules work after commit and cancels the scheduled
start if the screen unmounts. Retry buttons still call their loaders directly.
The driver workspace now has Expo's flat ESLint config and a root-visible lint
script. Expo lint has zero errors; its 187 existing warnings remain advisory
until the affected files are cleaned up in app-owned slices.

The connected driver notification repository now uses the API's durable
single-read and read-all endpoints and reports feed/mutation failures. The
alerts screen updates read state only after server acknowledgement; the
explicit mock repository retains local state.

Workstream 9 has owned-listings, catalogue, buyer order-list, notifications, subscription, cart, and checkout/freight Query reads, a price-edit
mutation, and the workspace preference migration.
The vendor cart now runs quantity changes, removals, price review, max-stock
adjustment, and clearing through one Query mutation. Successful writes
invalidate the starting user/business cart and checkout caches; failed single
writes leave the last confirmed cart visible. A failed multi-delete clear also
refetches that scope because earlier deletes may have succeeded. Cart reads and connected writes carry the
selected business explicitly so a workspace switch cannot retarget a pending
mutation. The accepted-offer cart draft and direct checkout still need a
signed-in multi-business test against the live API.
The cart service selector now typechecks the connected implementation against
the mock service contract without an `any` cast; other service selectors still
need the same contract review as their mock paths are replaced.
The vendor service selector now also chooses its catalogue, listing, order,
payment, negotiation, notification, auth, freight, and subscription services
without `any` casts. TypeScript can check both implementations at call sites.
Unused mock RFQ bid-name aliases were removed, and mock quote mutations now
return the same no-payload result as the connected API path.
The fleet vehicle list now uses user- and business-scoped Query reads for
vehicles and subscription entitlement. Vehicle counts derive from the same
confirmed list. A failed vehicle read has a retry state instead of appearing
as an empty fleet; a failed subscription read leaves the vehicle list visible
while withholding the add action. Tests cover both failures and a workspace
switch. Remaining fleet reads and mutations should follow the same pattern.
The fleet assignments list now also reads through a scoped Query key and
derives its filter counts from the same confirmed rows. A failed load is
retryable instead of appearing empty, a workspace switch cannot show the
previous business rows, and a missing last-update time is left unknown rather
than displayed as a made-up clock value.
The fleet dashboard now uses scoped Query reads for subscription entitlement
and operational aggregates instead of an effect with page-owned loading flags.
An invalid business still redirects before API fan-out, an inactive
subscription still redirects before aggregate loads, and a failed entitlement
read withholds the dashboard. Operational sections now settle independently:
a first failed section is unknown, while a failed refresh retains its scoped prior
section with explicit recovery. Business-identity failure still withholds a first
load and leaves an existing snapshot explicitly stale. Local tests cover loading, failed read,
failed refresh, and account isolation; a hosted multi-business journey remains.
The fleet driver roster now uses scoped Query reads as well. Roster failures
are retryable, subscription failures do not hide confirmed drivers, and local
registration remains disabled until entitlement is known. Counts derive from
the confirmed roster. Tests cover both failures and workspace switching.
Fleet subscription and billing screens now use scoped Query reads. An API
failure cannot be displayed as a payment-due status or an empty transaction
history. Billing shows workspace, subscription, and history failures
independently with retry actions. Hardcoded transaction date and amount
fallbacks were removed; missing values are marked unavailable.
The fleet notification inbox now also uses a user- and business-scoped Query
read with visible-only polling. Read-one and read-all actions use Query
mutations and invalidate only the starting scope. An initial feed failure has
a retry action; a refresh failure retains the last confirmed inbox. An
initial read paused offline shows an offline state rather than an empty inbox.
A failed read-one write keeps the alert unread and does not navigate. A confirmed
read-all result remains visible if its follow-up refresh fails. Local UI tests
cover these failures and recovery; connected tenant switching still needs a
signed-in journey.
The fleet transport-request list now uses the same scoped Query pattern.
Counts derive from the confirmed list, an initial read failure has a retry
action without an empty-state claim, and a failed refresh retains the last
confirmed rows. The list's own missing pickup, weight, readiness, and estimate
fallbacks no longer invent values. The connected request mapper now requires
the API's identifiers and creation time, uses consignment cities, and leaves
missing schedules, cargo names, distance, and deadlines unavailable rather
than inserting sample data. The connected detail screen now uses only a
recorded freight estimate or amount; the local sample rate-card calculation is
limited to test mode. Partial nested estimates do not gain made-up charges or
line items, and recorded minor units format without an extra division by 100.
Mapper and connected-detail tests cover these paths; a signed-in
multi-business journey remains to be verified.
The transport-request detail now uses a user- and business-scoped Query key.
Accepted or rejected requests update only that detail key and invalidate the
matching list after a confirmed write. A failed refresh keeps the last
confirmed detail visible with a retry action; local tests cover refresh and
business switching. Signed-in hosted acceptance remains open.
The fleet subscription result page now verifies a URL reference against the
recorded demo transaction and current active subscription before showing a
confirmed outcome. Missing, mismatched, inactive, and unreadable records show
an unverified or retry state. The page no longer calls the simulated outcome
an official payment receipt or invents a default reference.
The connected transaction mapper now rejects missing payment ID, subscription
ID, amount, method, status, or timestamp instead of inventing a successful
₹899 transaction. The API's `SUCCEEDED_DEMO` status still maps to an explicitly
simulated confirmation.
Catalogue category and
commodity choices come from one reference response. The catalogue adapter
resolves category selections to reference UUIDs. `/api/v1/lots` accepts
`categoryId` and `commodityId` for exact selection. The vendor adapter sends
`commodityName` so a shared display name includes all matching commodities,
including within one category. The connected order list now surfaces fetch
failures instead of showing an empty list and refreshes on page return after
detail mutations. The vendor order detail now uses a business-scoped Query read
and shows a retryable API failure instead of misreporting it as “not found.”
The order fulfilment page now shares that scoped order key, retains confirmed
delivery progress on a failed refresh, and offers a retry after initial read
failure. Local tests cover a business switch and both error paths.
RFQ detail reads and award/conversion actions now use a business-scoped Query
key and mutations with invalidation and inline errors. Catalogue lot detail
reads use a scoped Query key, with distinct API error and 404 states. Other vendor API
reads and mutations remain on their existing service paths and should move
in small slices.
Connected offer reads and key mutations no longer fall back to browser-only
success after an API failure; the trade messenger shows a retryable load error.
Connected counter terms, acceptance, withdrawal, and cart conversion now also
surface API failures without presenting local success or navigating to the cart.
Connected message sends also use only the API response and no longer persist a
parallel browser thread.
Its list and order-status read now uses a user- and business-scoped Query cache.
The selected connected trade thread now requests a short-lived, private offer
Realtime grant. A `changed` signal refetches the API; a subscribed channel
reconciles every 30 seconds, while unavailable or disconnected Realtime keeps
the 3.5-second poll. Live channel authorization and delivery still need a
signed-in test against the configured Supabase project before the backend flag
can be enabled.
The connected subscription slice uses the API's single ₹899 demo plan and
transaction ledger, propagates read and checkout failures, and hides mock-only
payment and entitlement controls. The connected order advance and balance
adapters now require a confirmed API receipt and use its amount and reference;
in-page advance retries reuse the created order for the same checkout inputs.
As of 3 December, connected checkout no longer displays a client-generated
freight price. It creates an unpaid order, invites a fleet to submit its fixed
quote, and requires the buyer to accept each current quote before the demo
advance can proceed. Earlier illustrative estimates remain test-only.
Order detail receipts and trade-chat advance status now require confirmed API
data rather than browser escrow flags; list cards may infer paid status from
the backend order state without inventing a receipt.
The connected RFQ adapter uses the API's open/mine/detail/bid routes, sends
complete bid lines in minor units, and publishes created RFQs
before reporting success. The detail page scopes seller and buyer actions and
shows read failures. A business-scoped Query list is reachable from Trade Chat
and links to RFQ detail; creation accepts a free item title instead of a stale
mock commodity list. The [12 December multi-item follow-up](../architecture/vendor-multi-item-rfqs.md)
adds every requested/quoted line, RHF/Zod supplier forms, scoped Query mutation,
exact per-line paise totals, partial/expiry comparison and controlled Buyer/Seller
browser acceptance. Generic RFQs without every item linked to a listing cannot
be converted to an order through the existing API. Listing-linked conversions
require the buyer to enter a real delivery city; display placeholders never
become booking data. Bid reads return the visible seller business name for
buyer comparison, with an identifier fallback if a name is unavailable.
Connected order cancellation and self-dispatch now propagate API failures;
order detail ignores browser dispatch and readiness flags. Connected pickup
codes now come only from the API, while explicit mock mode has its own demo
provider. Sellers now enter cargo measurements at the loading bay instead of
submitting guessed values; the API uses the booked pickup origin. Other
browser-derived order fields remain to migrate.
Connected fulfilment now displays API order progress rather than mock
checklists, evidence, or verification. Those mutations need server endpoints
before the connected page can offer them.
Connected negotiated checkout now propagates conversion errors rather than
falling through to an ordinary cart order; mixed carts require a separate
backend workflow.
The temporary accepted-offer cart draft is scoped to user and buyer business;
the old global browser draft is ignored. Server conversion remains authoritative.
The connected cart now reads seller name, pickup origin, available stock, and
minimum order quantity from the API instead of invented placeholders. Listing
changes produce actionable notices, and checkout cannot proceed while a lot
has an unresolved stock or status issue. The cart no longer claims supplier
verification, a specific truck, or corridor consolidation without evidence.
The mock cart remains an explicit local-demo path. A signed-in checkout journey
passed against a disposable local PostgreSQL database; hosted VT verification
still remains.
Connected vendor dispute screens use the business-scoped order-dispute API for
consignment reports, issue lists, detail, and buyer/seller replies. The mock
case and settlement path remains available only in explicit mock mode.
Evidence upload, status resolution, settlement policy, and money effects
remain open product decisions and need separate backend contracts.
Connected payment and trade paths no longer write browser escrow-paid flags;
the API payment receipt and refreshed offer state are authoritative.
The integrated buyer payment journey still needs live verification, including
recovery after a reload or ambiguous network timeout.
Fleet vehicle document reads, uploads, and demo review now stay on the API path
in connected mode. Storage upload and completion must both succeed before the
client reports a document as uploaded; failed reads and reviews surface errors.
The vehicle detail page no longer auto-verifies connected documents or invents
a verified status after a failed demo review. Driver and business document
flows still need dedicated API contracts before connected screens can offer
them. A hosted fleet document upload/review journey remains to be verified.
Fleet connected subscription checkout now requires a confirmed API demo receipt;
payment failures and duplicate-active responses cannot create a local success.
The checkout explicitly labels the transaction as simulated and does not claim
a bank gateway or tax invoice. Unsupported pending and per-driver subscription
paths remain local-demo-only until the API exposes matching contracts. Hosted
subscription checkout and ambiguous-network retry still need live verification.
Fleet connected trip details no longer offer local milestone progression. The
API has no `/trips/:id/milestones` mutation; driver trip events and backend
status remain authoritative. Manual milestone buttons remain in explicit local
demo mode only. A connected trip timeline should be tested after its read
contract exposes actual events.
Fleet connected vehicle edits now return only confirmed API records. Failed
specification or availability writes cannot be replaced by local cache data;
immutable registration changes and unsupported direct driver association are
reported as errors. Driver assignment remains the API workflow for linking a
vehicle and driver. A hosted edit and conflict journey still needs UI testing.
Fleet connected transport-request acceptance and rejection now require the
matching API response; a failed claim or missing reject endpoint cannot produce
a local accepted/rejected record. Generic transport-request editing has no API
route and is rejected in connected mode. A signed-in fleet claim/reject journey
is still a hosted UI check.
The connected driver incident adapter now requires a server ID before it
reports an incident as submitted. A failed or malformed incident-list response
returns a retryable error instead of a successful empty list. Active and
historical trip screens now consume `getIncidentsByTrip` via
`TripIncidentHistory`, rendering loading, empty, error/retry, and detail
navigation states.
Fleet connected driver profile edits now require a matching API PATCH response;
unsupported operational or KYC status writes cannot be stored locally as if
confirmed. Driver detail and KYC document read failures surface errors, and
the KYC document adapter reads the API's actual `{driverId, documents}` response.
Fleet/Driver self-approval controls and adapters are retired. [Admin entity verification](../architecture/admin-entity-verification.md) now requires independent, reasoned final approval after document reviews and retains stale/replay guards. Matching hosted and installed Android acceptance remain independent.
The fleet owner workspace and account profile now read the authenticated API
responses without legacy `/owners/*` fallbacks. Connected business editing is
disabled until a backend route exists; display-name edits require a confirmed
profile PATCH. Fleet metrics read failures no longer become zero counts. The
connected profile page shows only data returned by the API, with retry on load
failure; the local demo keeps its reset controls. A hosted profile and metrics
journey remains to be verified.
The profile page now reads business, account, and subscription through a
user- and business-scoped Query key instead of a page-owned effect. A failed
refresh keeps the last confirmed profile visible with an error and retry;
connected initial failures do not show fabricated workspace data. Component
tests cover initial failure/recovery, failed refresh, and a local business
switch. A signed-in hosted profile journey remains to be verified.
Fleet transport-request detail and notification reads now distinguish API
outages from empty or missing records. The notification detail lookup uses the
business-scoped feed because the API has no notification-detail route. Both
screens show a retry action when their reads fail. Hosted signed-in read-error
recovery remains to be verified.
Connected assignment mapping no longer invents assignment, acknowledgement,
or last-update times. Detail and creation views show unavailable values if
the API omits them; the overdue message no longer claims a fixed window. The
API currently sets 30 minutes for new assignments. The explicit mock
repository retains its local timing fixture.
Fleet assignment reads now use the business-scoped `/assignments` list and a
new business-authorized `/assignments/:assignmentId` detail route for UUIDs.
The old trip-row synthesis is removed; list and detail failures appear as
retryable errors. Public-reference lookup still searches the 100-row list;
long-term public-reference history needs its own backend query.

| Workstream                        | Owner                           | Deliverable                                                                                                                                                                                                                              | Must pass before merge                                                                                                                               |
| --------------------------------- | ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0. Shared UI baseline             | Lakshay with Umra and Shivendra | Commit and verify the existing `packages/ui` component set, hook export, CSS tokens, and lockfile. Defer visual review of unused components to the Storybook and app-adoption workstream.                                                | Clean `npm ci`, UI typecheck, both web typechecks and production builds, `deps:check`, and docs check.                                               |
| 1. Local formatting               | Lakshay                         | Add Prettier and its Tailwind plugin, `lint-staged`, and Husky at the root. Format staged supported files only; publish one formatter command and ignore generated output.                                                               | A sample staged edit formats on commit; unchanged files stay untouched; `npm ci` and affected local checks pass while Actions is disabled.           |
| 2. Lint and secrets               | Lakshay with app owners         | Give fleet and vendor one shared ESLint base with app-specific exceptions. Add Gitleaks CLI to local and PR checks with a documented false-positive process.                                                                             | Both web lint commands pass on changed files; a synthetic test secret is detected without committing a real secret.                                  |
| 3. Workspace analysis             | Lakshay                         | Add Knip and Turborepo. Configure Next, Expo Router, scripts, generated contract, and test entrypoints before enforcing unused-code findings. Start Turbo with typecheck/test/build tasks and local cache only.                          | Existing root commands still work; a second unchanged run gets expected cache hits; no env-dependent or secret-bearing result is incorrectly reused. |
| 4. Shared UI adoption             | Umra and Shivendra              | Add Storybook for `packages/ui` with fleet and vendor theme wrappers. Replace one duplicated component in each web app. Mount the shared Sonner toaster and migrate one transient feedback path while keeping form errors beside fields. | Stories render keyboard and mobile states; both builds pass; affected feedback tests and manual flows pass.                                          |
| 5. Web diagnostics and formatting | Umra and Shivendra              | Add TanStack Query Devtools to fleet development mode. Add shared `Intl` helpers in `packages/ui/src/lib/` for INR, quantities, dates, and times; migrate a small set of fleet and vendor screens.                                       | No devtools in production output; formatting tests cover invalid inputs, Indian grouping, and explicit `Asia/Kolkata` display where needed.          |
| 6. Component test foundations     | Shivendra and Rohan             | Separate vendor Vitest/React Testing Library and driver jest-expo/React Native Testing Library PRs. Port the driver's custom auth/KYC script only after equivalent assertions exist.                                                     | Tests run from root commands; auth, one read, one mutation, offline/error state, and accessibility labels have meaningful assertions.                |
| 7. Web environment and auth       | Lakshay with Umra and Shivendra | Separate T3 Env PRs for each Next app, then separate Better Auth client PRs for fleet and vendor. Keep business membership and capability mapping in app code.                                                                           | Missing required env fails clearly; each migrated app passes sign-in, refresh, expiry, sign-out, and tenant switch; mock mode remains explicit.      |
| 8. Fleet forms                    | Umra                            | Migrate one real fleet form to React Hook Form plus Zod, then repeat for other high-change forms. Use the shared shadcn Field/Form controls where appropriate.                                                                           | Client and API validation agree; field errors, keyboard submission, loading, and duplicate-submit behavior pass.                                     |
| 9. Vendor data and preference     | Shivendra                       | Add a vendor QueryClient provider and migrate one API-backed read and mutation with business-scoped keys. Use Zustand persist only for selected workspace preference; remove its hand-written storage path.                              | Cache is cleared or scoped on sign-out/business switch; failed mutations surface errors; preference rehydrates without an SSR mismatch.              |
| 10. API logs and contract         | Lakshay                         | First add Pino and pino-http with request IDs and redaction. In a separate PR, pilot Zod-based OpenAPI for one route group. Move other route groups in later slices.                                                                     | No OTP, token, cookie, or password appears in logs; each contract slice passes `openapi:check`, generated types, API tests, and client typechecks.   |
| 11. Mocks and generated fixtures  | Lakshay with app owners         | Add one MSW handler group, then add Faker as a development dependency in another PR with a fixed seed and reference date. Retain curated logistics edge-case fixtures. Remove one duplicate mock-service path per later app PR.          | Tests run without live services; mock handlers match contract shapes; no Faker code or test-only handler is shipped in production bundles.           |
| 12. Journey tests                 | Lakshay with app owners         | Establish `tests/e2e/web` with one Playwright journey, then add axe and visual snapshots in follow-ups. Add Maestro Android flows in a separate PR after a reproducible development build is available.                                  | Each added web or Android journey passes against controlled test data; screenshots use a pinned browser/viewport.                                    |
| 13. Observability and performance | Lakshay with app owners         | Extend Sentry, PostHog, and selective Supabase Realtime per app and journey in separate PRs. Add Next.js bundle analyzer and record before/after route sizes.                                                                            | Each added signal is verified; no secrets or sensitive payloads captured; realtime channel authorization verified; bundle regressions explained.     |

Workstreams 1–3 establish the shared developer workflow. Workstreams 4–6 put UI and test foundations in place before the app migrations in 7–9. Workstreams 10–11 create the contract and mock foundation for 12. Observability follows the journeys it measures. The sequence may be adjusted when a pilot reveals a concrete dependency.

## Migration details and guardrails

### Shared UI and frontend state

- Import shared components through `@vt/ui/components/*`; keep app brand tokens in each app. Storybook is a component review surface, not a second documentation tree.
- Sonner handles short success/error notifications. Keep field-specific validation, confirmations, and persistent operation state in the relevant form or screen.
- TanStack Query owns server data. Query keys include the authenticated user and business where data is tenant-specific. Invalidate after mutations and remove stale data on sign-out. Devtools run only in development.
- Zustand persist owns small browser preferences only. Do not persist business records, session secrets, or payment state in it. Validate or migrate old storage values.
- For display formatting, use `Intl.NumberFormat` and `Intl.DateTimeFormat` in shared helpers. Decide whether a timestamp is an instant or a date-only value before formatting it; use an explicit locale and time zone where the product requires one.

### API, mock data, and contracts

- Keep SQL migrations and the database outbox worker on their existing path. Do not replace either as part of a logging or OpenAPI PR.
- Pino logging must redact `authorization`, `cookie`, `set-cookie`, OTPs, and other credentials. Preserve request ID correlation across HTTP and worker logs. Test redaction with synthetic values.
- Zod route schemas should drive input validation and the generated OpenAPI document. Migrate route groups incrementally and compare the generated contract and clients after each slice; do not replace the existing generator in one unreviewable change.
- MSW is for controlled development and tests. Real integration tests still call the API. The app must not silently fall back to mock success after a real API failure.
- Faker-generated data uses a fixed seed and fixed reference date for reproducibility. It supplies varied names, amounts, and dates around explicit domain fixtures; it must not invent valid business transitions or replace named regression cases. [Faker's reproducibility guidance](https://fakerjs.dev/guide/usage) explains the reference-date requirement.

### Tests and signals

- Put Playwright in `tests/e2e/web`, outside app source. Axe and visual checks run on selected stable pages after behavior assertions. Review snapshots on deliberate design changes.
- Maestro targets Android only. Native tests must use an installed development build and controlled test accounts/data; a web export is not a substitute.
- Sentry, PostHog, and Realtime are opt-in per journey. Document event names and payloads under `docs/` and verify tenant boundaries and privacy before enabling them.
- Bundle analysis is diagnostic. Record route and shared-chunk sizes before introducing a budget so the team can distinguish actual regressions from existing weight.

## Completion criteria

The plan is complete when the agreed tools are configured where their matching VT code is used, the obsolete custom paths are removed, and the tests exercise real behavior. Root `npm ci`, `deps:check`, typecheck, lint, deterministic tests, OpenAPI check, both web builds, database integration checks, docs check, web journeys, and Android journeys must pass in their appropriate environments. The [testing matrix](../testing/README.md) remains the source for release checks.

Record skipped or deferred work in this plan with a reason and owner. Do not mark a PR complete just because the dependency appears in `package.json`.

## 10 December Fleet canonical-road rollout

The [Fleet rollout](../architecture/fleet-operating-corridors.md) adds actor/business-scoped Query reads for operating areas and request/trip road provenance, React Hook Form + Zod for operating-base and corridor forms, shared shadcn Button/AlertDialog controls, Zod-derived canonical corridor create/update inputs, generated road-preview/packet contracts, and separate Playwright owner/member + axe acceptance. It also removes connected client demo-route payloads and synthetic assignment/resource-state writes. This is evidence for this targeted slice, not completion of unrelated conversion or device/hosted QA cards.

## 11 December seller fulfilment slice

Vendor fulfilment now adopts React Hook Form/Zod for measured staging, actual seller transport/proof and buyer receipt; server reads are Query-scoped and OTP state remains ephemeral. Component regression, controlled Chromium/axe and rollback-only HTTP/RLS checks cover the [workflow](../architecture/vendor-seller-fulfilment.md). This completes this operational screen slice, not every remaining form/Query migration or real-device acceptance.

## Merged listing packing contract

The dependent [upfront freight API](../architecture/upfront-checkout-freight.md) now uses shared Zod preview/payment inputs, provider planning outside write locks, transactional packing/road-price attachment and versioned 20%-of-total release. Focused unit and real rollback HTTP/RLS cases cover consent, stale prices, actual Fleet discovery and independent-account rejection. Matching Vendor listing/checkout adoption remains separate; this API work is not evidence that the tooling/client backlog or hosted acceptance is finished. See [current test evidence](../testing/upfront-checkout-freight-2026-12-11.md).

The listing API now shares one Zod create schema with OpenAPI generation and introduces an optimistic packing-link PATCH contract. Explicit mm/cm/m and g/kg inputs normalize exactly to the existing physical planner. Runtime RLS HTTP tests cover standard/offer/RFQ booking and seller adjustments. Generated types do not complete the separate Vendor listing editor or P0 checkout preview/release cards. See [handoff/release gates](../api/listing-packing-handoff.md).

## Vendor direct-bank slice — 11December

The [direct-bank workflow](../architecture/vendor-direct-bank.md) uses scoped Query reads, shared shadcn primitives, RHF/Zod beneficiary/financial actions and shared Zod-derived version/total acceptance inputs. MSW/component, canonical runtime-RLS/private Storage and separate Chromium/axe coverage verify the slice. No new dependency or hand-built bank verification service is introduced. Real bank/provider and independent acceptance remain explicit external gates.

## Driver localization guard — 12 December

[Full-app Driver localization](../architecture/driver-app-localization.md) extends the existing typed catalogs/store without adding a provider or package. One catalog backs both semantic guidance and explicit UI copy; typed parameters, source/metadata/server-template drift checks and native Hindi route regressions guard presentation while preserving machine codes and business data. The [coverage/evidence record](../testing/driver-app-localization-2026-12-12.md) separates this implementation from Rohan's device/font/TalkBack and hosted acceptance. Run the new local guard alongside Driver tests, typecheck and lint; no GitHub Actions activation is required.

## 14December isolated API gate completion

All40 shared legacy race guarantees have mapped current HTTP/SQL replacements in the [migration inventory](../testing/api-race-migration.md). The complete isolated integration project passes196 tests across99 passing files,with one intentional browser-harness file/two existing skipped tests. All755 API unit tests,build,OpenAPI/generated-contract checks and373-document checks pass. The obsolete SMS/simulated-approval fixture is retired after full mapping,not hidden by a skip. Controlled providers and downstream state remain explicit; independent hosted/native/provider/bank acceptance stays on its separate QA work.

### Admin localization regression enforcement (14 December)

The [project localization guard](../architecture/project-localization.md) now
checks all Admin source with exact reviewed technical/fallback exceptions, typed
catalogue parity and injected-copy regressions. Run `npm run admin:localization:check`
and `npm run test:admin:localization`; root tests and the lightweight pre-commit
check include enforcement without GitHub Actions. Runtime, source/remote data,
fluent review and other app rollout remain distinct. See the [local evidence](../testing/project-localization-2026-12-14.md).

Fleet auth now adopts the shared typed localization provider and native selector without replacing its existing RHF/Zod, Query or session architecture. The focused `npm run test:e2e:fleet-auth` gate builds only Fleet and preserves independent identity/focus/accessibility regressions. Other Fleet workflows and cross-app localization remain incremental work in the [rollout contract](../architecture/project-localization.md).

Fleet shared-locale adoption now includes access/identity guards and cold restore. The focused Fleet browser gate retains original account/business/focus regressions while testing language changes under blocked and ambiguous states. Normal Fleet workflow conversion remains on the same In Progress rollout; a passing guard slice does not finish the parent.

Fleet onboarding now extends the shared locale/RHF/Zod path through validation, raw state preservation, creation recovery and exact actor/business-bound navigation. Tests retain backend contracts and exercise known save/unknown identity outcomes; other portal content and unknown-write replay remain separate; root metadata is now localized. The [localization evidence](../testing/project-localization-2026-12-14.md) keeps local and independent acceptance distinct.

Fleet shell adoption extends typed shared locale resources into persistent navigation,
route breadcrumbs, mobile controls, Footer and current SOS titles. Six component/
catalogue regressions and additional actual-transport browser cases cover draft,
route and state preservation without locale-triggered requests. Normal page content,
full cross-app source enforcement remains separate; global metadata is now localized.

### Fleet Dashboard localization continuation

Fleet shared localization now reaches the complete Dashboard view and its actual Query loading/error/stale/attention states. Tests exercise retained originals, independent Query scope, bounded failures, retry and document truthfulness. This remains an incremental rollout; other page workflows/full source enforcement and fluent/device acceptance remain on the parent; root metadata is now localized.

### Fleet Dashboard localization regression gate

The strict shared AST inspector and exact occurrence matcher now enforce the
converted Dashboard directory plus its registered catalogue through
`fleet:dashboard:localization:check` and five dedicated regression cases. Husky and
the root test chain run it locally. Only seven exact technical occurrences are
allowed; file/text/kind/count or stale allowance drift fails. Coverage is explicitly
bounded to Dashboard; other Fleet workflows and full cross-app coverage remain.

### Shared web document presentation

Fleet root document language/title/description now use the shared i18n provider.
Admin's streamed metadata observer is reused through VtDocumentMetadata instead
of duplicated per app. Nested Fleet document-language effects are removed; mixed
page regions remain explicit. DOM and both production-browser app gates cover
ownership, client navigation, streamed fallback, cleanup and unchanged originals.
This completes the Fleet global metadata slice, not remaining app localization.

### Converted Fleet localization enforcement

The local Fleet source gate now registers converted auth, access, onboarding,
navigation, root locale, Dashboard, Profile and notification surfaces:
31current files/26exact technical
occurrences, four new policy tests plus existing five Dashboard and12 Admin/
inventory regressions. Husky and root tests promote the broader gate; the focused
Dashboard command remains available. Unconverted routes/imported builders/other
apps and runtime/fluent acceptance are explicitly outside this bounded coverage.

### Fleet notification adoption

Inbox controls now use the shared typed locale provider and exact original
records, with unchanged business/user/cursor Query scope and polling interval.
Source enforcement adds the actual notification route and namespace; exact
diagnostic allowances stay narrow. Local checks include locale/pagination
preservation, stale recovery, one explicit pending read action, old-scope late
responses, keyboard opening and320px source text. The full localization parent
and recipient-template/fluent/hosted/native work remain open.

### Fleet Profile adoption

Read-only Profile and its independent ratings summary now use typed locale
resources without changing actor/business Query keys. Unknown error prose is
bounded; stale details and uncertain logout remain explicit. The unreachable
mock branch is removed and the summary no longer bundles trip review forms.
Shared scope hook/public compatibility export retain existing form behavior.
Converted-Fleet source enforcement expands to31files/26technical occurrences;
other page forms, trip review language and cross-app/fluent acceptance remain.

### Fleet Dashboard consolidation — 14 December 2026

[Implementation and evidence](../testing/ux/fleet-dashboard/verification.md)
adds decisions/exceptions hierarchy, setup, bounded trip/next-stop/GPS reads,
explicit unknown/stale sections and actual-status summary buckets. One shared
assignment read feeds overview/acknowledgement/conflict summaries; no auto-polling,
new dependency, env or migration is introduced. EN/HI/KN and source guards remain
required. Independent Rohan QA is Review, not a passed local gate.

### Fleet Vehicles list/detail — 14 December 2026

Fleet Vehicles list/detail now shares physical-capacity and assignment/expiry helpers, typed EN/HI/KN presentation, scoped Query reads, bounded private previews and complete recovery states. Existing length/reference/edit/approval consumers remain covered. One feature PR includes both views and their verification; independent Rohan QA is separate.
[Implementation contract, local evidence and independent QA](../testing/ux/fleet-vehicles/verification.md).
