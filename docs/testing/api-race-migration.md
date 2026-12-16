# Current-flow API concurrency migration

Tracking: [isolated integration gate](https://trello.com/c/WUORghEW).

**Final local verification — 14 December:** the complete named integration
project passes: **100 files,99 passed and one intentional browser-harness skip;
196 tests passed,two existing browser-harness tests skipped,no failures**.
API units pass755 tests across129 files; API build,OpenAPI/generated-contract
checks and373-document link checks pass. Provider,hosted and device acceptance
remain separate.

All 40 original legacy declarations now have mapped current HTTP/SQL replacements.
The obsolete shared phone-OTP/simulated-approval setup and its explicit discovery
entry are retired only after the final mapped replacement passes. The current
complete-project verification is recorded below; historical red-gate results
remain dated evidence rather than current status.

## Replacement boundary

`order-concurrency-http-db.test.ts` uses the real Express application, captured
test SMTP OTPs, app-scoped Vendor cookies and the restricted runtime SQL role.
Each case creates its own Seller and two independent Buyer identities, confirmed
versioned gates, linked packing and committed stock. Provider barriers hold real
overlapping HTTP requests before their separate booking transactions; sleeps and
a single shared fixture transaction do not stand in for concurrency.

The booking response, saved order, platform freight, reservation ledger and stock
are checked together. These are controlled local fixtures, not live SMTP, road,
bank, Admin approval or hosted acceptance. Vendor booking does not itself exercise
Fleet/Driver final approval; those workflows use separate independent review
fixtures. `current-reviewed-driver-http-fixture.ts` supplies the
Driver prerequisite through actual email activation, controlled private image
uploads, submission, an independent closed-roster Admin session, manual document
reviews and explicit final approval. Its focused cases check work eligibility,
persisted approval/reviewer state, exact approval replay, incomplete-document
refusal and owned cleanup after a downstream failure. Storage and SMTP remain
controlled; these are not real identity or issuer checks.
`current-reviewed-vehicle-http-fixture.ts` adds current owned upload/completion,
private Fleet/Vendor access checks, four independent manual reviews, explicit
final approval and exact replay. A pending replacement invalidates that approval.
Standing assignment and private/incomplete vehicle-document guarantees now have
mapped cases; all original legacy guarantees now have mapped current coverage.
Production approval is never switched to simulated mode.

`current-assigned-trip-http-fixture.ts` deliberately seeds only a downstream trip
and acknowledged assignment after the actual current identity/document approvals.
Its location case exercises real HTTP/RLS execution, replay, privacy, retention and
delivery-cutoff rules. It does not establish trip creation, dispatch, assignment
concurrency, acknowledgement or an actual delivery. Those remain separate mapped
guarantees; only owned downstream rows are cleaned up.

The current pickup-readiness suite combines that isolated assignment with actual
separate scoped Seller/Buyer sessions. Its order/cargo/carrier estimates are
explicit historical compatibility states used to exercise the supported handover
read/write guards. It does not recreate carrier bidding for new orders: current
fixed-freight booking remains covered by the current-order suites. Buyer-only
quote-history reads and Seller-only handover actions use their actual distinct
accounts; issued code plaintext and hashes remain absent from Driver readiness.

`current-trip-cargo-http-fixture.ts` seeds a consistent downstream order, Seller
order line, consignment and trip link after current identity/approval setup. Its
tenant/incident cases use distinct eligible Vendor and Fleet sessions, positive
owner reads and a real unconsumed private activation-code row before asserting
the original HTTP/SQL/anonymous denials. Fleet, Seller, Buyer and Driver incident
reads and the Seller response run through actual APIs. Missing fixture order
lines must be fixed rather than broadening Seller RLS to make an incomplete saved
order visible. This is authorization/read-write evidence, not booking/dispatch or
incident-report creation acceptance.

## Legacy guarantee inventory

This inventory records the guarantee to retain, rather than preserving obsolete
new-order pricing behavior. “Candidate” names are migration destinations to
inspect and extend, **not** evidence that an old assertion is already replaced.
Only declarations whose concrete assertions have been accounted for in verified
current HTTP/SQL cases are retired. All40 replaced rows are marked below;
no original declaration remains in the retired shared fixture.

| Legacy case                          | Required current guarantee / destination                                                                                                                                                                                                                                                                                                |
| ------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Standing truck before trip           | **Replaced:** driver-standing-vehicle-http-db: actual Fleet vehicle/Driver creation, independently reviewed Driver, owner-only assignment, pre-trip dashboard/duty and saved uniqueness/outsider denial.                                                                                                                                |
| Duplicate order submission           | **Replaced:** New order concurrency suite: overlap, one saved order/reservation/freight effect and exact replay.                                                                                                                                                                                                                        |
| Same key, changed payload            | **Replaced:** New order concurrency suite: reject changed terms both during execution and after response persistence; no extra stock effect.                                                                                                                                                                                            |
| Concurrent pre-loading cancellation  | **Replaced:** Order concurrency: two observed runtime lock waiters, one cancellation/adjustment/restock, CANCELLED cargo/order and zero total/advance.                                                                                                                                                                                  |
| Concurrent assignments               | **Replaced:** assignment-current-http-db: actual approved identities,on-duty/subscription APIs; zero seed assignments before two real trip-lock transactions; one enriched201/one409,exact request identities/list/detail,Vendor403,one saved assignment,AWAITING_ACK,two reservations and one outbox event.                            |
| Activation attempt exhaustion        | **Replaced:** driver-activation-http-db: six concurrent email challenges stop at five recorded attempts; later correct code stays rejected, with no activated identity.                                                                                                                                                                 |
| Seller stock adjustment              | **Replaced:** commerce-ownership-http-db: exact +1 ledger/11 balance and actor, outsider mutation denial; current independent Seller fixture.                                                                                                                                                                                           |
| Listing opening stock and price      | **Replaced:** commerce-ownership-http-db: current linked-packing/canonical-gate creation; exact LOT_CREATED 12/12 and price version 1 at 12500.                                                                                                                                                                                         |
| Profile update/restriction           | **Replaced:** commerce-ownership-http-db: persisted name/readback, restricted identity 403 and independent account still usable.                                                                                                                                                                                                        |
| Participant incident read/respond    | **Replaced:** tenant-resources-current-http-db: independent scoped Fleet/Seller/Buyer/Driver incident reads, Seller response and persisted status/update readback, unrelated Vendor/Fleet denial.                                                                                                                                       |
| Reference/cart/listing ownership     | **Replaced:** commerce-ownership-http-db: units, owned listing, cart put/read/delete/empty readback, foreign business cart and stock denial.                                                                                                                                                                                            |
| Fleet trip detail                    | **Replaced:** fleet-trip-detail-current-http-db: actual scoped Fleet session reads two saved stops, exact positive allocation, matching cargo, acknowledged assignment, event collection and pickup/delivery contacts; unrelated eligible Fleet denied.                                                                                 |
| Unrelated tenant resources           | **Replaced:** tenant-resources-current-http-db: six eligible-scope HTTP denials, unchanged stock, four restricted SQL denials, three anonymous zero-row counts, positive owned reads and an existing active private activation code.                                                                                                    |
| Separate Buyer reservation           | **Replaced:** order-financial-readback-http-db: independent Buyer reservation/reorder/public-ref/list reads, foreign denial and Seller goods-only views with payment history withheld.                                                                                                                                                  |
| Simulated pickup-code flow           | **Replaced:** pickup-readiness-current-http-db: actual current document approvals and Seller ready/issuance, unrelated/Buyer denial with unchanged readiness/no code, exact Seller issuer, code secrecy and pickup-started freight lock; retired quote write409 PLATFORM_PRICING_REQUIRED.                                              |
| Driver SOS recipients                | **Replaced:** driver-sos-http-db: real creation, exact replay/one fanout, active-member filtering, cross-account denial and selected-business read isolation.                                                                                                                                                                           |
| Private RFQ bids/award               | **Replaced:** rfq-current-http-db: private/immutable Seller bids, enriched Buyer read, owned deadline closure, exclusive award and cancellation guards.                                                                                                                                                                                 |
| Awarded RFQ conversion               | **Replaced:** rfq-current-http-db: negotiated price, exact award/bid-item IDs, pack/contact snapshots, current gate freight and one conversion/reservation.                                                                                                                                                                             |
| Offer proposal alternation/version   | **Replaced:** order-financial-readback-http-db: private draft, counter/accepted-version binding, immutable terms, pack/contact/reorder/readback, controlled payment projection and single conversion.                                                                                                                                   |
| Private Fleet documents/partial set  | **Replaced:** vehicle-reviewed-identity-http-db: real owned upload/list/detail and Fleet/Vendor privacy, incomplete evidence refusal, four independent manual reviews/final approval/replay, retired self-review410 and pending replacement invalidation.                                                                               |
| Buyer-initiated offer                | **Replaced:** offer-negotiation-current-http-db: Buyer initiation, enriched offer lists, message replay/privacy, incoming/detail projections and Seller counter.                                                                                                                                                                        |
| Multi-lot countered offer            | **Replaced:** offer-negotiation-current-http-db: exact countered lines/prices, stale acceptance denial, accepted-version binding and one order/reservation per lot.                                                                                                                                                                     |
| Dual-party acting business           | **Replaced:** dual-party-offer-http-db: explicit acting business, ambiguous/wrong response denial, exact Seller rejection and HTTP/SQL self-trade guards.                                                                                                                                                                               |
| Driver arrival before handover       | **Replaced:** driver-arrival-current-http-db: saved arrival/replay/conflict/foreign-stop and Vendor denial, aged replay/new-event guards; PR420 active on-route observations retained, terminal new arrival refused with replay preserved.                                                                                              |
| Pickup readiness and secret code     | **Replaced:** pickup-readiness-current-http-db: current separate Seller/Buyer/Fleet/Driver sessions; historical saved order/quotes; order-wide blockers, code/hash secrecy and actual issuance/verification, revoked freight blocks LOAD/start.                                                                                         |
| Shipment contact snapshots           | **Replaced:** commerce-declarations-http-db: real booking defaults/override, normalized phones, immutable snapshots, one audited change and independent-account denial.                                                                                                                                                                 |
| Driver location batch                | **Replaced:** driver-location-current-http-db: current reviewed identities; seeded downstream assignment; exact GPS replay/conflict, Driver/Fleet read and Vendor denial, old retries versus new writes, seven-day capture retention and delivery cutoff.                                                                               |
| Seller pack conversions              | **Replaced:** commerce-declarations-http-db: create 25, clear null, update 12.5, zero/foreign denial, unknown default and stale-version guard.                                                                                                                                                                                          |
| Mixed-Seller reorder                 | **Replaced:** commerce-reorder-http-db: actual two-Seller booking with 25/10 snapshots, exact cart lines, atomic rejection for changed price/pack/stock/archive and foreign Buyer denial.                                                                                                                                               |
| Pay before carrier quote             | **Replaced:** legacy-freight-current-http-db: explicit saved legacy4000 advance/50000→60000 accepted freight/80000 total/76000 balance; actual planning and attachment preserve one link but now reject unaccepted price atomically. New checkout separately requires fixed-price consent and20%-total.                                 |
| Revised carrier quote                | **Replaced:** legacy-freight-current-http-db: illustrative DEMO rejection, saved carrier revision requires Buyer acceptance, legacy4000 advance remains supported, three-row superseded history, exact accepted totals and late estimate guards; new carrier bids stay retired409.                                                      |
| Breakdown and replacement ACK        | **Replaced:** trip-exception-current-http-db: current Driver report/replay, delivery block, missing/pending/same-truck refusal, acknowledged different saved truck resolution/replay, Fleet list and exact persisted actor/note/events.                                                                                                 |
| Mid-trip replacement approval        | **Replaced:** midtrip-replacement-current-http-db: real current approval for two Drivers/three vehicles; reassign/ACK,rejection/new replacement,former-Driver denial,distinct Seller/Buyer decisions,cross-business denial,stale decision and replay; blocked until both approve.                                                       |
| Loading item variance                | **Replaced:** quantity-dock-current-http-db: actual current approved identities; Seller code/Driver verification, exact persisted short-load items, independent Fleet/Seller/Buyer reads, unload actual loaded quantities with pickup review still open and exact unload baselines.                                                     |
| Dock loading/departure/unload        | **Replaced:** quantity-dock-current-http-db: actual scoped pickup verification, upload intent/evidence creation and pre-departure LOAD; saved ACKNOWLEDGED trip, rejected UNLOAD with no extra row, then downstream in-progress transition and accepted unloading evidence/UNLOAD.                                                      |
| Whole-order cancellation             | **Replaced:** order-financial-readback-http-db: paid controlled two-Seller cancellation, both cargo/order states, exact restocks/ledgers and simulated-refund history.                                                                                                                                                                  |
| Unit/subscription/notification reads | **Replaced:** account-read-contracts-http-db: MT/QUINTAL factors, current subscription/quota, account-wide Vendor read-one/read-all and separate-account isolation.                                                                                                                                                                     |
| Corridor-free pool discovery         | **Replaced:** initial-request-current-http-db: current scoped subscribed Fleets with zero corridors read unready request list/detail; two real transactions meet a barrier before exclusive planning; one saved owner/trip/link and retained winner read.                                                                               |
| Targeted request before cargo ready  | **Replaced:** initial-request-current-http-db: actual current fixed-freight booking/advance, targeted accept/replay and planning before readiness, exact accepting actor/time; physical PROFILE readiness remains blocked without assigned vehicle fit. Legacy measured assigned readiness remains in pickup-readiness-current-http-db. |
| Pooled request acceptance            | **Replaced:** initial-request-current-http-db: two matching subscribed Fleets, actual Seller PROFILE ready, transaction-barrier acceptance produces one saved owner/actor/time and zero trips before winner creates one planned trip/link.                                                                                              |

## Historical migration checkpoints

The first current-order overlap run exposed a real reservation deadlock: both
Buyers inserted order items (taking FK `KEY SHARE` locks), then both upgraded the
same listing to `FOR UPDATE`. PostgreSQL aborted one transaction with `40P01`,
which surfaced as HTTP 500. Booking now uses `FOR NO KEY UPDATE` for its stock
lock: reservations still serialize, while independent FK checks remain compatible.
The regression fixture holds a compatible owner lock and observes **both** runtime
transactions waiting before release, so it does not depend on lucky timing.
It checks one 201, one `409 LOT_CHANGED`, one saved order/reservation and exact
remaining stock. No primary/foreign key is modified by this booking update.

All 200 migrations replayed successfully on a new loopback cluster on 13 December.
The five focused current-order cases passed after the fixture cleanup and lock
correction, including platform-freight acceptance, exact acceptance replay and
the 20%-of-total advance before payment. The complete-project result must be recorded separately; this focused
pass does not establish that the legacy journey is repaired.

PR 550 complete-project rerun: **75 files passed, one legacy suite failed setup,
one browser-harness file skipped; 149 tests passed and 42 skipped** across 77
files. The 40 legacy declarations are masked by `SMS_NOT_CONFIGURED`, not
intentionally excluded. There were no failing replacement/fixture assertions.
The complete integration gate is still red and the implementation card remains
unfinished. API types, 755 unit tests, OpenAPI/generated contracts and the
369-document link check passed separately.

The fresh run also exposed three fixture defects that a previously populated
database concealed: the split suite required an operator-specific database prefix,
the route-constraint fixture omitted migration 200's `distance_m`, and entity
feedback selected an arbitrary existing vehicle. Split tests now require both
owner/runtime URLs to satisfy the common loopback/test-name boundary. Constraint
fixtures include positive and stationary distance/time combinations. Feedback
creates its own owner, outsider, independent approved-roster reviewer and vehicle,
checks the actual restricted role, and rolls everything back. It never borrows
another suite's shipment or grants arbitrary production staff.

Use a fresh disposable PostgreSQL/PostGIS cluster with both URLs on loopback and
a database name containing the `test` token. Replay every installed migration;
an already-provisioned cluster with a different database is not equivalent because
the restricted role is cluster-global. Never weaken that migration guard.

Run the focused replacement and then the **entire** project:

```sh
npm exec --workspace=@vt/api -- vitest run --project integration src/order-concurrency-http-db.test.ts
npm exec --workspace=@vt/api -- vitest run --project integration
npm run typecheck --workspace=@vt/api
```

Default private storage is the isolated in-memory adapter; provider tests require
separate explicit authorization. Do not use shared VT credentials for mutating
fixtures. A passing focused replacement does not close the integration gate or
the implementation card. Record the complete-project failures and next concrete
fixture change in the card/checkpoint until the full gate passes.

## Independent commerce fixtures

`testing/current-commerce-http-fixture.ts` is shared by the order-concurrency and
commerce-ownership HTTP suites. Every case obtains fresh scoped email sessions
and commits only its own UUID-bound businesses/gates/packing/listings. The helper
requires both SQL URLs and the HTTP server to be loopback test targets, and checks
that the actual runtime role is a non-superuser, cannot bypass RLS, cannot access
the auth schema and uses `vt_api` or its supported forward-compatibility login.
HTTP requests remain outside the owner setup/cleanup transaction.

`commerce-ownership-http-db.test.ts` replaces four additional legacy guarantees:
Seller adjustment ledger/balance, listing opening stock/price history, persisted
profile edits/restriction and cart/reference/listing ownership. A fifth case
proves cleanup after a rejected callback: the original error survives and no
owned users, businesses, carts or listings remain. Cleanup covers additional
listings, their version history and carts created during a case; unrelated
fixtures and accounts are not selected or deleted. If cleanup itself fails,
report both the case and cleanup errors rather than hiding the original failure.

At this stage the old declarations were still retained. This shared fixture and focused coverage
do not establish completion of the remaining Driver/Fleet/legacy-history migration.

After this extraction, the complete named project selected 78 files: **76 passed,
one legacy setup failure and one intentional browser-harness skip; 154 tests
passed and 42 skipped**. All ten focused commerce/concurrency cases passed;
the unchanged `SMS_NOT_CONFIGURED` legacy setup still masks its 40 declarations.
API types, documentation links and scoped secret checks passed separately. No
runtime feature, migration or environment key changed in this fixture extraction.

## Scoped Driver activation

`driver-activation-http-db.test.ts` creates its own Fleet through a real scoped
email session, provisions a Driver with email and obtains an activation code
through the owning Fleet API. Six concurrent public email challenges with a
wrong code all fail, the counter stops at five, and the correct code afterward
still fails without consuming it or binding an identity. This preserves the
unique activation-exhaustion guarantee from the legacy global race fixture.

A separate case proves the valid path: public email challenge, captured SMTP
OTP, independent Driver app cookie and one successful activation. The Fleet app
cookie is rejected, the code cannot activate a second time, and exactly one
active Driver session is saved. Linking the identity changes KYC to `PENDING`
under the current identity-revision trigger; going on duty remains blocked by
`KYC_REQUIRED`. No simulated approval, SMS adapter or real email delivery is used.
Each case cleans its own committed business, Driver, sessions, codes and users.

The focused two cases and API types pass. These tests do not replace independent
Admin approval, standing-vehicle/assignment, SOS, location-batch or device evidence.
The complete gate still has the retained legacy setup failure recorded above.

The complete project after adding these cases selected 79 files: **77 passed,
one legacy setup failure, one intentional browser-harness skip; 156 tests
passed and 42 skipped**. No current activation or replacement assertion failed;
the old suite remains blocked at its unchanged SMS setup. These are local
controlled integration results, not native-device or hosted acceptance.

## SOS and declaration retirement

`driver-sos-http-db.test.ts` exercises the actual emergency endpoint after scoped
email activation, while KYC remains pending. Its cases verify exact keyed replay
and one persisted fanout, active versus suspended/non-member recipients, rejection
of Fleet app credentials, and the selected Fleet business inbox. One dispatcher in
Fleet A and B can read/clear A while B's separate controlled notice remains unread;
B cannot read-one A's SOS and a separate account cannot read either business.
Fresh reported GPS is retained; stale or future reports persist no invented location.
These are controlled HTTP/SQL checks, with no real push, device or GPS acceptance.

The Driver fixture is shared with the activation suite and validates the same
restricted HTTP/SQL boundary as commerce. It tracks every created Fleet, account,
Driver, code/session and notice; cleanup includes Fleet read-state rows and owned
outbox records, and preserves case failures if cleanup also fails.

Nine reviewed legacy declarations now have current replacements: duplicate order,
changed-key payload, pre-loading cancellation, activation exhaustion, Seller stock
adjustment, listing opening stock/price, profile restriction, reference/cart/listing
ownership and SOS recipients/replay. Their declarations are removed only after
matching the original state, ledger, scope and replay assertions to executed
current cases. Cancellation includes an explicit persisted cargo-status check.
All 31 other declarations remain selected. No test-project exclusion, skipped
replacement, simulated production approval or migration-history edit was added.

The remaining legacy file also retains its pre-existing simulated-flow conditional
pickup-code case. It is unexecuted alongside the setup-blocked cases and still
needs a strict independent-review replacement. No new conditional skips were added.

The complete named project after this retirement selected **80 files: 78 passed,
one legacy setup failure and one intentional browser-harness skip; 159 tests
passed and 33 skipped**. The skipped total includes the 31 remaining legacy cases
and two browser-harness cases. Every current replacement assertion passed; the
gate remains red at the original `SMS_NOT_CONFIGURED` prerequisite. All fifteen
focused current cases, API types, docs369 and scoped secret checks passed too.

## Current contact and pack declarations

`commerce-declarations-http-db.test.ts` replaces two further legacy declarations
using separate scoped Seller/Buyer email sessions, current canonical gates,
linked packing, fixed freight and the restricted runtime role. Pack size is
persisted as 25, explicitly cleared, then changed to 12.5; zero, a foreign
account and stale versions cannot overwrite it. An undeclared value stays null.

Real order booking snapshots normalized Seller dispatch defaults and the Buyer
booking override. Invalid phone inputs fail validation. Untrusted contact keys on
a saved-location selection are rejected by the current strict canonical-address
contract; this replaces the old free-form destination input. Historical contact
keys on the listing cannot override the business default. Repeated normalized
updates create no second audit row, stale/foreign updates fail, and later business
default edits leave the existing shipment snapshot unchanged. Controlled cancelled
and delivered cargo states reject history edits; these owner-prepared states do
not establish actual trip or delivery acceptance. Cleanup deletes only these
fixtures' contact audits and business defaults before their parent rows.

Both focused cases pass. Eleven original guarantees now have executed replacements;
29 declarations remain in the selected legacy file. No skipped replacements or
integration exclusions were introduced. The complete named project selected **81 files: 79 passed, one legacy setup
failure and one intentional browser-harness skip; 161 tests passed and 31
skipped** (29 remaining legacy declarations plus two browser-harness cases).
Every replacement assertion passed; the gate remains red at the original
`SMS_NOT_CONFIGURED` prerequisite. API types and docs369 passed separately.
Earlier results above describe their matching revisions.

## Vendor account read contracts

`account-read-contracts-http-db.test.ts` replaces the legacy combined unit,
subscription and notification read declaration. Real separate Vendor email
sessions verify MT-to-base 1000 and QUINTAL-to-base 100, the unsubscribed current
contract and price quota (limit 2), plus rejection of another account's business
subscription read. Owned controlled notices exercise inbox contents, unread count,
read-one replay retaining its timestamp, exact read-all count and repeated no-op.
Neither foreign read-one nor one account's read-all can touch another inbox.
Vendor notifications remain account-wide; the separate selected-business Fleet
policy is unchanged. Notification rows, inbox links and owned outbox rows are
removed during fixture cleanup before the users. No provider delivery is claimed.

The focused current case passes. Twelve original declarations now have verified
replacements; 28 remain selected in the legacy file. The complete project selected **82 files: 80 passed, one legacy setup failure
and one intentional browser-harness skip; 162 tests passed and 30 skipped**
(28 legacy plus two browser). Every current assertion passed. The retained
`SMS_NOT_CONFIGURED` setup failure leaves the complete gate unfinished. API
types, documentation links and a scoped secret scan pass separately.

## Current mixed-Seller reorder

`commerce-reorder-http-db.test.ts` books two real order lines from distinct Seller
businesses using canonical pickup gates and linked packing. The owner fixture
provides those listings and gates; independent scoped Buyer requests perform the
booking and reorder through runtime RLS. The saved order retains Seller-declared
pack snapshots 25 and 10, and the successful cart contains exactly quantities 2
and 3. After clearing it, changed price, pack conversion, insufficient stock and
an archived listing each return `REORDER_CHANGED`. Both HTTP and raw SQL confirm
no partial cart rows after each failure. Another Buyer cannot reorder that order.
The helper tracks both owned Sellers' lots/profiles for complete cleanup.

This focused case passes and replaces exactly its mapped original declaration;
13 original guarantees are migrated and 27 remain selected. The complete named
project selected **83 files: 81 passed, one retained legacy SMS setup failure and
one intentional browser-harness skip; 163 tests passed and 29 skipped**
(27 legacy plus two browser). Every current assertion passed. Types, docs369
and scoped secret checks pass separately. This is local controlled HTTP/SQL
evidence, not provider, hosted or native acceptance.

## Dual-party offer ownership and self-trade guards

`dual-party-offer-http-db.test.ts` uses a real scoped Vendor session whose actor
belongs to both offer parties. Ambiguous creation and response require an explicit
business; the proposing Buyer cannot reject its own offer, while the explicit
Seller can reject it. HTTP response and saved offer agree on the rejection and
original proposer. Same-business cart and booking commands return `SELF_TRADE`;
raw owner SQL also cannot bypass the cart-item and order-item check constraints
(`23514`). Those deliberately rejected SQL transactions are rolled back. This
case covers acting-business selection and self-trade safety, not negotiation
conversion, delivery, freight or payment acceptance.

Cleanup selects only offers linked to these owned fixture businesses, includes
their outbox rows and removes the offers before their listings/users. The focused
case passes; only its exact mapped original declaration was retired. Fourteen
original guarantees now have current replacements and 26 remain selected. The
complete project selected **84 files: 82 passed, one retained legacy SMS setup
failure and one intentional browser-harness skip; 164 tests passed and 28
skipped** (26 legacy plus two browser). Every current assertion passed. API
types, docs369 and scoped secret checks pass. The full gate remains unfinished.

## Current Buyer offers and multi-lot conversion

`offer-negotiation-current-http-db.test.ts` replaces two further legacy cases.
Independent scoped Seller/Buyer sessions exercise Buyer initiation, enriched list
aliases and incoming offers, private ordered chat with exact message replay, detail
projections and Seller counters. The multi-lot case preserves countered prices
8500/18000 and quantities 2/3, rejects stale acceptance, binds both order lines to
the accepted version, and saves one reservation per lot with stock 98/97.

Conversion uses confirmed canonical gates, linked packing and platform freight.
Repeating conversion with a new key returns the existing order and
`conversionReused: true` under the current contract; it does not reserve stock
again. These two mapped original cases do not cover the separate legacy payment
and carrier-quote assertions, which remain selected for their own migration.
Both focused replacements pass. Sixteen original declarations now have verified
current replacements and 24 remain selected. Complete integration selected
**85 files: 83 passed, one retained legacy SMS setup failure and one intentional
browser-harness skip; 166 tests passed and 26 skipped** (24 legacy plus two
browser). Every current assertion passed. Types/docs369 pass. No new exclusions
or skipped replacements were introduced; the complete gate remains unfinished.

## Accepted-offer stock contention regression

The current offer fixture exposed another real foreign-key lock-upgrade deadlock.
Two independent Buyers each negotiated and accepted seven units from a committed
lot containing ten units. A compatible owner lock held both actual restricted
conversion transactions at their stock-lock requests before release. The old
`FOR UPDATE` conversion lock deadlocked after both inserted order items, producing
HTTP 201 plus HTTP 500. The PostgreSQL log confirmed the cycle between those two
stock-lock upgrades; this was not a simulated database exception.

Offer conversion now uses `FOR NO KEY UPDATE`, preserving serialization between
stock writers while allowing their independent order-item FK `KEY SHARE` locks.
It changes no key, privilege, stock validation or reservation accounting. The
same observed-overlap fixture now returns 201 and `409 LOT_CHANGED`, saves one
order and one reservation, and leaves three units. All eight focused current
order/offer cases pass. This additional regression does not retire another old
case: the remaining 24 legacy declarations still need their own replacements.

Complete integration after the lock correction selected **85 files: 83 passed,
one retained legacy SMS setup failure and one intentional browser-harness skip;
167 tests passed and 26 skipped** (24 legacy plus two browser). No current
assertion failed. All 755 API unit tests, API build, docs369 and scoped secret
checks pass. The complete migration gate remains red at its legacy setup.

## Current RFQ conversion, pickup pricing and private bids

`rfq-current-http-db.test.ts` provides five current scoped-email HTTP/SQL cases.
Actual conversion preserves negotiated goods price, RFQ/bid/bid-item identity,
pack/contact snapshots and exact stock/reservation effects. Repeated conversion
returns the existing order under the current contract. A separate case verifies
private Seller bids, immutable prices, enriched Buyer reads, deadline closure,
exclusive award and cancellation rules. Before invoking the global expiry worker,
the isolated fixture asserts that the only due RFQ is its own UUID. Cleanup breaks
only owned synthetic award references, then removes owned RFQ children/parents,
orders and outbox rows without disabling constraints or runtime policies.

The first conversion exposed a real pickup-pricing mismatch: preflight routed
from listing origin, while booking used the awarded bid's confirmed pickup gate.
A distinct controlled Panvel gate reproduced `CHECKOUT_FREIGHT_CHANGED` even
without concurrent edits. Preflight now resolves the server-held accepted bid
under the selected Buyer and runtime RLS, validates its current gate, and routes
from that same snapshot. The provider mock's actual origin argument and saved
cargo are both checked. Foreign access stays hidden, stale gates fail before
provider work/reservation, and a bid without an override still uses listing origin.
The existing locked conversion checks remain in place; no stale-price guard is
removed and no client origin override is introduced.

Two independent awarded RFQs competing for seven units each from a ten-unit lot
also reproduced a PostgreSQL FK lock-upgrade deadlock. RFQ conversion now uses
`FOR NO KEY UPDATE`, as direct/offer booking already do. Observed overlapping
runtime transactions now produce one 201 and one `409 LOT_CHANGED`, one order,
one reservation and stock three. The fresh isolated logs distinguish the real
deadlock and pickup mismatch from two corrected fixture expectations: city names
are normalized and an unrelated Buyer receives 404 under RFQ RLS.

Both original RFQ declarations are retired only after matching their concrete
assertions. Eighteen original guarantees now have executed replacements; 22
remain selected. Five RFQ cases and seventeen combined focused commerce cases
pass, as do all 755 API unit tests and the API build. Complete-project results
selected **86 files: 84 passed, one retained legacy SMS setup failure and one
intentional browser-harness skip; 172 tests passed and 24 skipped** (22 legacy
plus two browser). No current assertion failed. No new skips, exclusions, simulated approval,
shared database writes or provider/hosted acceptance claims are introduced.

## Controlled order payment readback and cancellation compatibility

`order-financial-readback-http-db.test.ts` replaces three additional original
cases using separate real scoped Vendor sessions, current canonical gates,
linked packing and fixed platform freight. Buyer order lookup/list/reorder work
across accounts, while Seller goods-only order reads withhold whole-order payment
history even after a payment record exists. A two-Seller cancellation returns
both consignments to cancelled, restores both stock balances exactly, records
one restock per Seller and retains the supported simulated-refund adjustment.

The private-offer case covers draft/chat privacy, counter/version binding and
immutable accepted terms, negotiated goods/pack/contact snapshots, rejected
standard-price reorder, Seller order links and before/after payment projections.
The controlled 17000 goods + 15000 freight order pays a 6400 advance under the
current 20%-of-total contract, replacing the old goods-only 3400 expectation.
Repeated conversion reuses the order and creates no second reservation.

These tests explicitly invoke the existing simulation endpoint with current
version/total/quote consent and `NEFT_SIMULATED`; they neither enable a new
simulation mode nor move money. `SUCCEEDED_DEMO` and `SIMULATED_REFUND` assert
local compatibility records only, not actual bank settlement/refund acceptance.
Direct-bank and historical carrier-quote accounting remain separate guarantees.
Cleanup includes only owned transport requests, outbox and payment rows before
parent cargo/order deletion; callback failure cleanup checks continue passing.

All three focused cases plus five commerce-ownership cases pass. The API runtime
is unchanged from the preceding verified RFQ revision. Only the three mapped old
declarations are retired: 21 original guarantees now have current replacements,
with 19 still selected. The complete project selected **87 files: 85 passed,
one retained legacy SMS setup failure and one intentional browser-harness skip;
175 tests passed and 21 skipped** (19 legacy plus two browser). No current
assertion failed. Final cleanup deletes adjustments before payment records to
respect their FK; the eight focused cases passed again after that ordering change.
No new skips, exclusions, simulated KYC approval or shared database writes are added.

## Current Fleet trip detail — 14 December

The independent owning Fleet session reads two saved stops and one leg with an exact positive 12300 minor-unit allocation to its cargo. The response includes the acknowledged Driver/vehicle assignment and event collection; stop contact candidates bind the exact cargo and the distinct Seller pickup / Buyer delivery names, phones and roles. A separate eligible Fleet business receives 404. Only owned route allocation/leg/stop rows are removed before fixture cleanup. This uses actual current identity and document approval, but explicitly saved downstream route/cargo state; it does not prove trip creation, dispatch, road calculation or live contact verification. The mapped legacy detail declaration is retired after its focused replacement passes:29 of40 guarantees replaced,11 remain.

Full integration after this replacement:95 files,93 passed,one retained legacy SMS_NOT_CONFIGURED setup failure and one intentional browser-harness skip;185 tests passed and13 skipped (11 legacy plus2 browser),150.69 seconds. No current assertions failed and the legacy gate remains selected/red.

## Current breakdown-resolution guard — 14 December

A current approved Driver reports a breakdown through HTTP and exact replay creates one exception. Delivery stays blocked. Fleet resolution refuses the original assignment, a pending replacement and an acknowledged assignment that still uses the same truck. An explicitly saved acknowledged different truck then permits one resolution; replay, Fleet list, saved actor/note/time and one report/resolution event each are checked. Only owned exception rows are removed before assignment/trip cleanup. Replacement assignment state is deliberately seeded: this tests the resolution guard, not replacement dispatch, resource reservation, document approval or the ACK endpoint. No live truck transfer is claimed. The exact mapped legacy declaration is retired after the focused case passes:30 of40 replaced,10 remain.

Full integration after breakdown replacement:96 files,94 passed,one retained legacy SMS_NOT_CONFIGURED setup failure and one intentional browser-harness skip;186 tests passed and12 skipped (10 legacy+2 browser),151.87 seconds. Current assertions passed and the full legacy gate remains selected/red.

## Seller-only readiness and pickup issuance — 14 December

The current independent Seller now confirms measured historical cargo through the actual ready endpoint instead of a SQL ready flag. Buyer and unrelated eligible Vendor ready/code writes are rejected; saved readiness stays false and no challenge is created by rejected writes. The Seller's response and saved measurement source are checked, then its six-digit code is bound to its exact persisted issuer. Existing Driver views still exclude plaintext/hash and actual verification remains covered. Freight acceptance after issuance returns PICKUP_STARTED. The original late carrier-bid assertion maps to the approved ADR0017 policy: all new carrier quote writes are retired with409 PLATFORM_PRICING_REQUIRED, including after issuance; the old INVALID_ORDER_STATE branch is not resurrected. Current identity/document approval APIs are genuine fixture prerequisites, but downstream order/assignment/historical freight remain explicitly seeded. A saved pickup location is supplied before assignment so confirmation does not bypass the assigned-pickup invariant. Only this fully mapped conditional declaration is retired after focused passing evidence:31 of40 replaced,9 remain.

Full integration after Seller authorization replacement:96 files,94 passed,one retained legacy SMS_NOT_CONFIGURED setup failure and one intentional browser-harness skip;186 tests passed and11 skipped (9 legacy+2 browser),151.02 seconds. Current assertions pass; the complete gate remains selected/red.

## Current initial request discovery and claims — 14 December

Three independent cases use actual scoped Fleet/Vendor email login, actual subscription simulation, current canonical-gate/linked-packing checkout, accepted fixed platform freight and version/total/quote-bound advance simulation. Road responses and all money remain controlled; no live routing or settlement is claimed. Fleet/Driver fixture creation is not Driver approval or assignment acceptance, neither required for these request-only actions.

Two subscribed Fleets without corridors both discover unready cargo in list/detail with correct order and Buyer identities. Their planning transactions meet an explicit test barrier immediately before both real SELECT FOR UPDATE statements; the real restricted-role SQL and commit/rollback are retained. Exactly one201 and one404/409 lead to one saved owner,trip and cargo link. The matching-corridor case confirms Seller PROFILE cargo first, then synchronizes two acceptance transactions:one owner/actor/time,zero trips until the winner actually plans one. The targeted case accepts/replays before readiness,plans an actual PLANNED trip and checks saved acceptance identity/time.

Planning is not physical release. Current PROFILE confirmation after planning correctly returns CARGO_FIT_REVIEW_REQUIRED with no assigned reviewed vehicle and keeps saved readiness false; pickup code is also blocked. This preserves the approved physical-package/Fleet fit policy rather than inventing legacy package equivalents or changing priced weight/volume to fit a test. The original historical measured ready-after-assignment positive remains covered through actual HTTP in pickup-readiness-current-http-db. New carrier bidding is not restored. Only owned trip/link/event/outbox,corridor and subscription rows are removed before parent fixture cleanup. The three exact legacy declarations are replaced after three focused passes:34 of40 original guarantees migrated,6 remain.

Complete integration after initial-request replacements:97 files,95 passed,one retained legacy SMS_NOT_CONFIGURED setup failure and one browser-harness skip;189 tests passed and8 skipped (6 legacy+2 browser),153.66 seconds. Current assertions pass; the remaining legacy gate remains selected/red.

## Current quantities and dock custody — 14 December

Two cases preserve every original quantity/dock assertion through independent current Seller,Buyer,Fleet and approved Driver sessions. Their measured orders,cargo,acknowledged assignments,accepted historical carrier estimates and READY media records are explicitly saved downstream fixtures,not new booking/dispatch/camera/upload acceptance. Seller pickup-code issuance and Driver verification are actual HTTP. The quantity case checks exact persisted planned2/4 versus actual2/0 order lines,REVIEW_REQUIRED status and matching Fleet/Seller/independent Buyer readbacks. Unloading those actual loaded quantities succeeds with exact unload baselines while the pickup report stays REVIEW_REQUIRED.

The dock case creates an upload intent and loading evidence through the current scoped API using a controlled READY asset,records LOAD before departure and confirms the trip remains ACKNOWLEDGED. Rejected UNLOAD creates no second event. An explicit downstream transition to IN_PROGRESS then allows unloading evidence and UNLOAD. This tests custody guards across states,not the departure endpoint itself. Cleanup removes only owned weight assessments,item rows,load/evidence/media records,codes,assignment/events/links/trips before commerce and identity cleanup. No production guard or shared database changes. Focused cases pass:36 of40 mapped,4 remain.

Complete integration after quantity/dock replacements:98 files,96 passed,one retained legacy SMS_NOT_CONFIGURED setup failure and one intentional browser-harness skip;191 tests passed and6 skipped (4 legacy+2 browser),156.32 seconds. No current assertion failure or new exclusion; complete legacy gate stays selected/red.

## Current assignment concurrency — 14 December

The assignment case uses current independent manual Driver/vehicle approval plus actual Fleet subscription and Driver duty APIs. The shared read fixture's seeded assignment is removed,zero rows asserted,and the trip reset to a controlled planned state before duty/assignment. The successful assignment must have a new ID. Canonical saved gates,route stops/leg/cargo allocation and transport-request identity are explicit downstream fixture state; road calculation and request creation are not re-proven here.

Two separate HTTP requests/transactions meet a barrier before their real restricted-role trip SELECT FOR UPDATE queries. Actual SQL and commit/rollback then yield one201 and one409 INVALID_TRIP_STATE. Enriched name/registration and exact request ID/reference are checked in creation,list and detail; Vendor access is403. Saved state has one active assignment,AWAITING_ACK trip,one active Driver/vehicle reservation pair and exactly one ASSIGNMENT_CREATED outbox event. Cleanup removes only owned reservations,outbox,route/cargo allocations and subscription rows before parent fixture cleanup. This proves actual assignment creation/concurrency,not the helper's earlier seeded ACK or the ACK endpoint. Focused case passes;37 of40 mapped,3 remain.

Full integration after assignment replacement:99 files,97 passed,one retained legacy SMS_NOT_CONFIGURED setup failure and one browser-harness skip;192 tests passed and5 skipped (3 legacy+2 browser),158.99 seconds. No current assertion failure or new exclusion; the retained legacy setup still keeps the complete gate red.

## Legacy freight accounting with current fixed-price boundaries — 14 December

Saved historical orders explicitly retain LEGACY_GOODS_20_FREIGHT_FULL. Scoped Buyer HTTP pays a4000 goods advance before a saved carrier estimate,accepts50000 freight into70000 total,then accepts an explicitly seeded historical60000 revision into80000 while retaining the paid4000 advance. Controlled delivery state permits the76000 balance; exact advance/balance ledger totals match80000. Planning and a second-order attachment now correctly reject unaccepted freight with zero cargo links,then each creates one link after actual Buyer acceptance. This intentionally replaces the old loose unknown-price planning/attachment201 expectation with the current approved accepted-freight guard.

The other mapped case creates an illustrative DEMO estimate through HTTP and rejects its acceptance,checks actual Buyer acceptance of saved carrier history,keeps legacy advance payment available while a saved revision awaits acceptance,verifies three history rows including superseded prior price,and rejects late DEMO/road estimates after payment. New carrier bids remain uniformly retired409 PLATFORM_PRICING_REQUIRED; no synthetic201 quote-write response is invented. Separate current canonical checkout proves UPFRONT_20_TOTAL requires exact version/total/platform-price consent and charges20% of the complete total. It does not inherit the legacy4000 schedule.

Legacy order/quote/revision/delivery states are explicit downstream historical fixtures. Actual scoped subscription,advance/acceptance,claim/planning/attachment/history/balance APIs are exercised; money/provider responses remain controlled and no real transfer or delivery is claimed. Only owned trips/rates/subscriptions and commerce rows are cleaned. Three focused cases pass;39 of40 mapped,one mid-trip replacement guarantee remains.

Complete integration after legacy freight replacements:100 files,98 passed,one retained legacy SMS_NOT_CONFIGURED setup failure and one browser-harness skip;195 tests passed and3 skipped (one legacy+two browser),160.83 seconds. Current assertions pass; the single remaining legacy setup still leaves the full gate selected/red.

## Final replacement and complete gate — 14 December

The final mid-trip case now runs actual current approval for two Drivers and three vehicles,actual reassignments and Driver ACKs,former-Driver access denial and separate Seller/Buyer decisions. Both businesses are genuinely distinct and both approvals must be saved before the delivery path advances to its evidence guard. Rejection keeps it blocked; an alternative truck creates a new approval cycle. Seller approval replay is exact,cross-business approval is denied and the old rejected decision cannot be reused. No fake delivery success is asserted.

The test helpers now expose the same existing approval workflows for another owned subject. AST comparison confirms their approval bodies are unchanged apart from formatting/parentheses; the original wrapper behavior remains. Optional owned Driver emails support separate identities and are included in cleanup. Controlled images and test SMTP remain explicit; official identity/document authenticity is not claimed. The shared legacy SMS/simulated-approval setup is removed only after all40 rows are mapped; no current test was excluded or newly skipped.

Complete integration:100 files,99 passed,one intentional browser-harness skip;196 passed,two existing browser-harness tests skipped,zero failures,181.81 seconds. API unit project:129 files/755 tests passed,63.73 seconds. API build and373Markdown checks pass. OpenAPI/contract checks exposed one stale RFQ-description sentence; refreshing the spec and generated TypeScript comment synchronized that existing reference without changing any request,response or runtime code. OpenAPI integration and generated contract checks now pass. All mutating SQL remained on the owned loopback PostgreSQL/PostGIS fixture after the full200-migration replay; canonical VT shared resources were untouched. Separate independent QA does not change these controlled/live boundaries.

Independent QA: [Rohan's complete API gate verification](https://trello.com/c/rqZDJMPP) remains in Review; implementation evidence and controlled/live boundaries are recorded separately.
