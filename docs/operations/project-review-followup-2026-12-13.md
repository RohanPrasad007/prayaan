# Project follow-up review — 13 December 2026

Reviewed `d2e5e5d83c8888686a6fa65031beeb8863e571d8` (PR542), then implemented
focused corrections. This record supplements the [earlier review](project-review-2026-12-13.md)
and [first remediation](review-remediation-2026-12-13.md). It does not certify
all production, provider or native behavior.

## Findings and corrections

### P1: Cached mutation output outlived business or Driver access

A real HTTP/restricted-RLS reproduction returned a saved 201 response after
its caller's membership was revoked, while a fresh request correctly returned 403. Idempotency middleware ran before ordinary route authorization.

Saved responses now carry a versioned authorization/context envelope in the
existing JSON column. Replay compares current actor-scoped membership roles,
capabilities/business status, effective fixed-roster Admin role, Driver state/KYC/session binding and assignments
for the requested trip. The handler's committed changes are captured before
responding. Replay uses its existing transaction client, not another checkout.
No tokens or financial details are added to the fingerprint.

Permission or app/query drift returns `409 IDEMPOTENCY_ACCESS_CHANGED`, preserves
the original claim and does not rerun its effect. Historical plain snapshots
fail closed in the same way. This is conservative: another membership change
may also require reconciliation. It is not a replacement for route/RLS checks,
or a promise to re-execute every resource-specific domain rule on a retry.

Admin document decisions, Vendor bank/checkout/quote/contact/reorder flows, Fleet dispatch/pooling and
Driver queued mutations retain uncertain keys and inputs. Driver quantity
correction's new-key exception applies only to a definitively rejected action;
an unknown committed outcome cannot use it. `REQUEST_IN_PROGRESS` retains the
original key for a later retry. See [client contract](../api/frontend-integration.md).

Tracking: [implementation](https://trello.com/c/wuiaIFfG).

### P2: The newest 100 notifications hid older unread alerts

A Fleet business with its newest 100 alerts read and one older unread alert
returned only the read page. Clients derived zero unread and disabled Mark All
Read even though the database still contained an unread alert.

API list responses keep `data` and add full-scope `unreadCount` and an opaque
`pageInfo.nextCursor`. Stable keyset pagination retains timestamp microseconds
and ID ties. Count/page are evaluated by one SQL statement. Fleet remains
selected-business scoped for inbox, read-one and read-all; Vendor/Driver remain
account-wide. Fleet and Vendor clients use the authoritative count, represent
missing metadata as unknown and expose older/newest navigation. Scope-keyed
pages cannot replace another account/business's view with a delayed reply.
No migration, new environment key or automatic acceptance behavior is added.

Tracking: [implementation](https://trello.com/c/hNriUPqu).

### P2: Test HTTP redirect could escape its allowlist

The test fetch wrapper checked only the initial hostname. An allowed loopback
server could redirect native fetch to an unapproved destination. The local
reproduction reached that destination despite a direct request being denied.
The guard now forces `redirect: error`, including caller-supplied Request/follow
options. This concerns test isolation, not a claim of production SSRF.

Tracking: [implementation](https://trello.com/c/OiROi4Vn).

### P2: The complete integration gate had stale fixtures and implicit providers

The baseline full integration project selected 72 files: 54 passed, 17 failed,
one skipped; 110 tests passed, 18 failed and 42 skipped. The legacy race setup
failed current KYC requirements before its 42 tests could run. Do not confuse
the earlier green selected DB checks with this complete gate.

Corrections include isolated private-object adapters; own milestone fixtures;
explicit final entity approval in document-readiness fixtures; installed-schema
packing checks; required cargo length and linked packing declarations; updated
unload completion policy; and rollback-only legacy corruption/cron metadata
fixtures. Real application SQL/RLS, image normalization, HTTP authorization and
private bytes remain exercised. The local Storage adapter checks bucket/path
bound tokens, expiry, MIME, duplicate uploads, downloads and deletion.

`order-journey-http-db.test.ts` temporarily drops the checked uniqueness index
inside a single rollback-only local transaction to test defensive reads of
impossible/legacy ambiguity. It restores the index on rollback. This is not proof
that the production schema permits duplicate active bindings. Worker metadata
fixtures exercise migration SQL with rollback-only cron/Vault metadata adapters;
they do not execute a real scheduled delivery.

Live Storage is now an explicit opt-in project, never silently represented by
an in-memory pass. See [test boundaries](../testing/api.md). No provider objects
were written by this review. The legacy 4,897-line `race.test.ts` still assumes
simulated KYC, city-only addresses and the retired carrier-quote journey. It
remains selected by the default integration project and needs a deliberate
current-flow replacement/repair; its assertions were not deleted or silently
skipped. Complete integration gate completion is still pending.

Tracking: [fixture/gate work](https://trello.com/c/WUORghEW).

## Verification

Baseline on reviewed main: 747 API unit tests; Driver414, Fleet582 and Vendor753
local tests; 102 Fleet/Vendor and 57 Admin production-build Chromium checks;
all-workspace types/lint and API build; contract/environment/version/localization
and history-secret checks passed. The Vendor full pass was serial after a
concurrent run produced timing failures. These are baseline counts, not final
counts for the changes above.

Fresh local cluster replay applied all 198 SQL files and returned 198 OK ledger
entries. A first attempt in a second database in an already-provisioned cluster
correctly stopped at the existing cluster-global restricted role; the clean
cluster replay is the valid fresh-install evidence. Applied SQL was not edited.

Focused current evidence: eight initial HTTP/RLS idempotency tests (plus a subsequent repeated-query-order check); one broad paginated
notification HTTP/RLS scenario covering more than 100 rows, tied timestamps,
two Fleet businesses, outsider denial and independent account-wide reads;
five Fleet repository/UI checks; 22 Vendor notification/bank checks; and 21
Driver SQLite retry tests passed. The broader isolated rerun selected 74 files: 72 passed, one legacy race suite
failed setup and one browser-harness suite was intentionally skipped; 137 tests
passed and 42 were skipped. The attempted CLI exclusion did not match the
project-qualified race path, so this is an honest complete-project failure,
not a claimed green subset. This run used no configured SMS adapter and stopped
at `SMS_NOT_CONFIGURED`; the earlier controlled SMS run reached its obsolete
`KYC_REQUIRED` setup assumption. Both failures remain visible. The other 16
previously failing fixture files now pass, including real email-OTP/offer HTTP
acceptance with mocked SMTP and linked packing. No production KYC/SMS rule was
weakened. Vendor full serial suite passed 759 tests before the final delayed-click
scope test; its final targeted rerun is recorded separately. Logs are local operator artifacts under `output/review2-*`
outside Git; no credential-bearing logs are committed.

## Remaining operational limits

- Read-only canonical target: vt-staging / tester / akshaytester5280@gmail.com,
  project `aqziacloliklfqxvtzjj`. No other shared database target was used.
- Shared readiness still fails `WORKER_STALE`; direct hosted health returns
  `402` with `X-Vercel-Error: DEPLOYMENT_DISABLED`. Last observed worker completion
  was `2026-12-12T20:30:42.468Z`. [Release gate](https://trello.com/c/9h7BYM2W)
  stays Blocked until hosted recovery and an observed completion.
- Dependency audit: 24 moderate, zero high/critical findings at this baseline.
  Knip reports zero unused files/dependencies/unlisted entries, with 93 export,
  102 type-export and 25 duplicate diagnostics requiring separate review.
- No Android device is attached. Installed Android, independent real sign-in,
  native background recovery and provider acceptance remain Rohan QA, not local
  fixture passes. No real bank transfer or authentic e-way issuance is claimed.
- GitHub Actions remain disabled for budget. No scheduler, paid service, branch
  protection weakening, credential rotation or shared data migration is added.

## Independent QA

Rohan-owned Review cards remain incomplete:

- [Access-change replay and mutation recovery](https://trello.com/c/8dmdb4ze).
- [Notification pages, full counts and business isolation](https://trello.com/c/WF32T7k9).
- [Test HTTP redirect isolation](https://trello.com/c/Ua8WroWI).

The full integration gate card stays In Progress until its legacy race journey
is repaired against current behavior. Passing replacement/targeted checks alone
does not move that gate to Done.

## Final local verification of this correction

- API units: 749 passed across 128 files. Initial overloaded timing failures in
  unsigned-worker/CLI tests passed on the serial rerun; their original logs remain.
- Fleet: 585 passed across 87 files, including delayed-page/read-one scope changes.
- Driver: 417 passed across 61 suites; Android Metro/Hermes export succeeded
  with a 7.5 MB bundle. This validates package/bundle resolution, not an installed
  device or native background behavior.
- Vendor: full serial 759 passed across 103 files, followed by eight passing
  header/page checks after the final delayed-click guard. Bank/service coverage
  is also included in the 22 passing focused notification/retry checks.
- Production builds plus Chromium: 102 Fleet/Vendor and 58 Admin checks passed.
  Admin includes same-key recovery across access-change 409, retry and reload.
- Replay/admin HTTP/RLS follow-up: 11 passed across two files, including ten
  replay cases with repeated-query order and loss of approved Admin identity.
- All-workspace type/lint checks were run; initial new fixture type errors were
  corrected and API/Fleet rechecked. Next builds typechecked all three web apps;
  Driver types/lint passed. Final changed-scope ESLint checks supplement the
  earlier all-workspace pass. API production build passed.
- Contract/OpenAPI, docs (363 Markdown files), environment/version and Driver
  localization checks passed. History secret scan covered 955 commits, about
  49.99 MB, with no leaks; final follow-up changes receive a scoped scan as well.

No new runtime env keys or database migration is required. Deploy matching API
and all four clients together. Existing cached responses lacking the new envelope
require reconciliation rather than replay; no saved business effect is repeated.
The one remaining legacy integration setup failure and independent/hosted gates
above are not resolved by these local passes.

## Overnight current-flow concurrency follow-up

The [isolated integration gate card](https://trello.com/c/WUORghEW) now has a
[case-by-case migration inventory](../testing/api-race-migration.md). Every one
of the 40 current legacy declarations remains selected and intact. Their shared
phone-OTP/simulated-approval setup still needs deliberate replacement; failure-
induced skipped cases are not accepted coverage.

A new current-order suite uses scoped email sessions, canonical gates, linked
packing, platform freight and genuinely overlapping restricted SQL transactions.
It found a production stock-reservation deadlock: two order-item foreign-key
checks held `KEY SHARE` locks, then both requests upgraded the lot to `FOR UPDATE`.
One received PostgreSQL `40P01` / HTTP 500. The stock reservation now uses
`FOR NO KEY UPDATE`, preserving serialization while remaining compatible with
foreign-key checks. The deterministic regression observes both waiting runtime
transactions and checks one successful order, a business conflict, one reservation
and the exact remaining stock. Duplicate/replay, changed-payload, cancellation
and fixed-freight acceptance cases run separately with their own fixtures.

All 200 migrations replayed on a new disposable loopback cluster, without shared
database writes. The complete first integration run selected 77 files: 72 passed,
four failed and one browser-harness file was intentionally skipped; 142 tests
passed, six failed and 42 were skipped (40 behind the legacy setup failure).
Besides that known setup failure it exposed three fixture defects: an operator-
specific split-test database-name prefix, missing `distance_m` in the current
route-constraint fixture and entity feedback borrowing a pre-existing vehicle.
Those fixtures have been repaired; focused current booking/split/constraint
checks passed ten tests, followed by the repaired feedback test passing separately.
The final complete named-project rerun selected 77 files: 75 passed, one legacy
suite failed setup and one browser-harness file was intentionally skipped.
149 tests passed and 42 were skipped, including the 40 declarations masked by
the legacy failure. No replacement/fixture test failed. The complete gate remains
red at the unchanged `SMS_NOT_CONFIGURED` legacy prerequisite. API units passed 755 tests;
OpenAPI and generated-contract checks passed. No runtime env or migration change
is required for this follow-up. Hosted/device/provider acceptance remains separate.

### Independent commerce cases

The next slice extracts the committed current-commerce fixture and restores four
more guarantees outside the failed global setup: exact Seller adjustment accounting,
listing opening stock/price history, persisted profile edits and restricted-account
denial, and reference/cart/listing ownership. A fifth case verifies that a failed
callback preserves its original error and removes all its owned users, businesses,
carts and listings. The helper validates loopback test SQL/HTTP plus the actual
restricted runtime's no-superuser, no-BYPASSRLS and no-auth-schema properties.
Its two supported runtime roles are independent grants-compatible roles; membership
of one in the other is not assumed or added.

The full rerun after extraction selected 78 files: 76 passed, the existing legacy
suite failed setup and one browser-harness file was intentionally skipped. **154
tests passed and 42 skipped**; the 40 legacy declarations remain masked by
`SMS_NOT_CONFIGURED`. All ten focused current-commerce/concurrency cases passed.
API types, 369-document links and scoped secret checks also passed. Runtime behavior,
env and migrations are unchanged by this slice. The implementation card remains
In Progress while independent Driver/Fleet and legacy-history guarantees are migrated.

### Scoped Driver activation cases

The next isolated file restores concurrent activation-attempt exhaustion through
the current email flow: scoped Fleet authentication creates the Driver and code,
six wrong public email challenges persist exactly five attempts, and the correct
code afterward still fails without binding an identity. A separate valid path
uses a scoped Driver email session, rejects Fleet app credentials and repeated
activation, and saves one active Driver session. The identity revision correctly
leaves KYC `PENDING`; duty remains blocked by `KYC_REQUIRED`. No simulated approval
or configured SMS provider is needed, and only owned controlled rows are created.

Focused activation checks passed two cases. The complete project now selects
79 files: 77 passed, the same legacy setup failed and one browser-harness file
was intentionally skipped; **156 tests passed and 42 skipped**. API types,
369-document links and scoped secret checks passed. The implementation card,
remaining legacy guarantees and independent Rohan QA remain unfinished. No runtime,
environment or migration behavior changed in this test-only slice.

### SOS isolation and nine migrated legacy cases

Three real HTTP/SQL SOS cases now exercise creation and exact keyed replay with
one fanout, active versus suspended/non-member recipients, and emergency access
while KYC is pending. A Dispatcher who belongs to Fleet A and B can read-one and
clear A while B's separate controlled notice remains unread; wrong-business
read-one and a separate account are denied. Fresh reported GPS is persisted;
stale/future reports have no fabricated location. SMTP is captured and no real
push, device or GPS acceptance is claimed.

Current Driver and commerce fixtures share the restricted loopback HTTP/SQL
boundary. Driver cleanup tracks every created Fleet/account, notice/read-state
row, outbox record, Driver and activation session/code, preserving original
failures if cleanup also fails. Test servers bind explicitly to loopback.

After matching state, ledger, actor scope and replay assertions to passing current
cases, nine duplicate legacy declarations were retired: order duplicate/mismatch,
pre-loading cancellation, activation exhaustion, Seller adjustment, listing
opening history, profile restriction, reference/cart/listing ownership and SOS.
Cancellation also explicitly checks the saved cargo is `CANCELLED`. The original
40-case inventory marks these nine replacements; **31 legacy declarations remain
selected**, including the pre-existing simulated-flow conditional case that still
needs a strict replacement. No test-project exclusion or new skipped case was added.
All fifteen focused current cases, API types and documentation checks pass. The
complete named project after this slice selected **80 files: 78 passed, one legacy
setup failure and one intentional browser-harness skip; 159 tests passed and 33
skipped**. The skipped total includes all 31 remaining legacy declarations (one
has its pre-existing simulated-flow conditional) and two browser-harness cases.
No current replacement assertion failed; the complete gate remains red at the
original `SMS_NOT_CONFIGURED` setup prerequisite.

## Night integration migration: contacts and pack declarations

Two more legacy guarantees now run through current scoped email sessions,
canonical gates, linked packing, fixed freight and restricted SQL. The new
`commerce-declarations-http-db.test.ts` verifies declared/cleared/unknown pack
values and version/ownership guards, plus real booked contact normalization,
Buyer overrides, snapshot retention and one audited update. Current strict
saved-location selection rejects injected contact fields. Historical cancelled
and delivered states are controlled fixtures, not real delivery acceptance.
Cleanup removes owned contact audits and defaults before their parent rows.

Eleven original declarations have verified replacements; 29 remain selected in
`race.test.ts`. The complete integration run selected 81 files: **79 passed,
one legacy setup failure and one intentional browser-harness skip; 161 tests
passed and 31 skipped**. All current assertions passed. The retained old setup
still fails with `SMS_NOT_CONFIGURED`; the complete gate and its Trello card
remain unfinished. No new skips, project exclusions, simulated approval, shared
DB writes or migration changes. API types and documentation links (369 files)
pass. Actions budget and Vercel account restrictions still prevent their external
checks; no hosted, native, provider or real bank acceptance is claimed.

## Night integration migration: Vendor account reads

The new `account-read-contracts-http-db.test.ts` replaces one additional original
unit/subscription/notification declaration with real independent Vendor sessions.
It checks MT/QUINTAL factors, current quota and foreign business denial, account
inbox contents/unread counts, read-one timestamp replay, read-all/no-op counts and
preservation of another account's unread notice. Vendor stays account-wide; the
selected-business Fleet policy is unchanged. Cleanup includes only owned notices,
inbox links and outbox rows. No notification provider delivery is implied.

Twelve of the original 40 declarations now have verified replacements; 28 remain
selected. Complete integration: **82 files, 80 passed, one retained legacy SMS
setup failure, one intentional browser-harness skip; 162 tests passed and 30
skipped** (28 legacy plus two browser). API types and docs369 pass. The full gate
and implementation card remain unfinished, with no new exclusions/skips, runtime
changes, shared database writes or hosted acceptance.

## Night integration migration: mixed-Seller reorder

Current scoped email booking now checks two distinct Sellers with canonical gates
and linked packing, saved declared pack snapshots 25/10 and exact reorder cart
quantities 2/3. Each changed price, pack conversion, stock shortage or archived
listing returns `REORDER_CHANGED` without partial cart rows, verified by both
HTTP and SQL; a foreign Buyer is denied. Fixture cleanup tracks all owned Seller
lots/profiles. Only that exact mapped legacy declaration was retired.

Thirteen original guarantees are now migrated, with 27 still selected. Complete
integration: **83 files, 81 passed, one retained legacy SMS setup failure and one
intentional browser-harness skip; 163 tests passed and 29 skipped** (27 legacy
plus two browser). Focused test, API types and docs369 pass. No replacement
assertion failed. The complete gate and implementation card remain unfinished;
no new skips/exclusions, runtime/migration changes or shared database writes.
No hosted/native/provider acceptance is claimed.

## Night integration migration: explicit offer actor and self-trade safety

A real scoped dual-party Vendor session now verifies explicit offer creation and
response roles: ambiguous actor selection fails, the proposer cannot respond as
its own counterpart, and the explicit Seller rejection is persisted. HTTP cart
and booking commands reject self-trade, while raw owner SQL cannot bypass the
cart-item/order-item check constraints; failed fixture transactions are rolled
back. Only this exact mapped legacy declaration was retired. Owned offer/outbox
cleanup runs before listing and identity cleanup.

Fourteen of the original 40 guarantees now have current replacements; 26 remain
selected. Complete integration: **84 files, 82 passed, one retained legacy SMS
setup failure and one intentional browser-harness skip; 164 tests passed and 28
skipped** (26 legacy plus two browser). Focused case, API types and docs369 pass.
The full gate/card remain unfinished; no new skips, exclusions, runtime/migration
changes, shared database writes or provider/hosted acceptance claims.

## 14 December: current offer negotiation fixtures

Two more old declarations now execute through current scoped Vendor sessions:
Buyer initiation/enriched lists/private ordered replay-safe chat/Seller counter,
and exact multi-lot countered conversion. The latter rejects stale acceptance,
binds accepted versions and current packing/gates/fixed freight, preserves exact
8500/18000 prices and 2/3 quantities, and proves one order and two reservations
with stock 98/97. Repeated conversion uses the current existing-order response.
The separate legacy offer payment journey remains selected for its own migration.

Sixteen original guarantees now have verified replacements, with 24 remaining.
Complete integration: **85 files, 83 passed, one retained legacy SMS setup
failure, one intentional browser-harness skip; 166 tests passed, 26 skipped**
(24 legacy plus two browser). Focused cases, API types and docs369 pass. No
current assertion failed. No runtime/migration/shared DB changes, new skips or
exclusions. The gate/card remain unfinished; no hosted/provider acceptance.

## 14 December: accepted-offer reservation deadlock

A new real scoped-HTTP/SQL concurrency case reproduced a production-path
conversion deadlock. Two independently accepted offers each requested seven
units from the same ten-unit listing. After both restricted conversion
transactions reached the observed stock-lock boundary, releasing a compatible
fixture lock returned HTTP 201 and 500. PostgreSQL recorded the mutual FK-lock
upgrade deadlock, rather than an injected database error.

Offer conversion now takes `FOR NO KEY UPDATE` for the stock recheck. It still
serializes reserve writers, preserves FK checks and revalidates the same listing
terms/stock. The identical controlled overlap now returns HTTP 201 and
`409 LOT_CHANGED`, with exactly one order/reservation and stock three. Eight
focused current offer/order tests and all 755 API unit tests pass. No additional
legacy declaration is retired by this supplemental regression: 24 remain selected.
No schema, contract, grant, migration, environment or shared-database changes.
These controlled loopback results do not establish hosted or provider acceptance.

The complete post-fix integration run selected **85 files: 83 passed, one legacy
SMS setup failure and one intentional browser-harness skip; 167 tests passed and
26 skipped** (24 legacy plus two browser). Every current assertion passed. API
build, docs369 and scoped secret checks pass as well. The retained legacy setup
still leaves the full migration card unfinished.

## 14 December: RFQ pickup pricing, stock concurrency and private bids

Current scoped HTTP/SQL fixtures reproduced two runtime defects: a valid awarded
pickup gate was substituted only during booking after freight had been priced
from listing origin, causing `CHECKOUT_FREIGHT_CHANGED`; independent RFQ
conversions also hit a real PostgreSQL FK/row-lock-upgrade deadlock. Preflight now
resolves the accepted bid under the selected Buyer/RLS and uses the same current
pickup snapshot for pricing and booking, preserving the existing locked gate and
freight-binding checks. RFQ stock locking now uses `FOR NO KEY UPDATE`, retaining
writer serialization and all quantity/term checks. No client origin override or
new API field is introduced.

Five cases cover a distinct quoted gate and actual provider origin argument,
negotiated price/bid identity/pack/contact snapshots and exact reservation stock,
real independent overlap, stale/foreign denial, null-override compatibility,
private/immutable competing bids, automatic deadline close, award and cancellation.
The expiry fixture asserts its UUID is the only due RFQ before invoking the global
worker. Cleanup touches only owned RFQs/bids/children/outbox and breaks synthetic
award references without disabling constraints or runtime policies. City-case and
foreign-status fixture expectations were corrected to the actual normalization
and RLS contracts; those were not product defects.

Both exact old RFQ declarations were retired after assertion mapping. Eighteen of
the original 40 guarantees now have current replacements; 22 remain selected.
Complete integration: **86 files, 84 passed, one retained legacy SMS setup failure
and one intentional browser-harness skip; 172 tests passed and 24 skipped**
(22 legacy plus two browser). All 755 API unit tests, API build/typecheck,
five focused RFQ cases, docs369 and scoped secret checks pass. The full gate/card
remain unfinished. Central API, booking, gate and freight docs are updated; no
migration/env/HTTP-shape/grant changes, shared DB writes or hosted/provider claim.

## 14 December: current financial readback and cancellation compatibility

Three more old guarantees now execute through current independent scoped Vendor
sessions, canonical gates, linked packing and fixed freight: Buyer cross-account
reservation/reorder/reference/list reads with Seller goods-only privacy, atomic
paid cancellation across two independent Sellers, and private exact-version offer
conversion with before/after payment projections. Current explicit simulation
consent binds order version, total and every platform quote. The 17000 goods +
15000 freight controlled offer pays 6400 (20% of total), replacing the obsolete
3400 goods-only expectation. Repeated conversion returns the same order and stock
is reserved only once. Cancellation restores both stocks, writes two restock
ledgers, cancels both cargo/order and preserves simulated-refund history.

`NEFT_SIMULATED`, `SUCCEEDED_DEMO` and `SIMULATED_REFUND` are explicit local test
compatibility evidence; no bank money moves and no real settlement/refund is
certified. No new simulation mode or production behavior is introduced. Cleanup
removes only owned transport requests/payment/outbox rows, with adjustments before
payment records to respect their FK. Runtime guards remain enabled.

Twenty-one original guarantees now have verified replacements; 19 remain selected.
Complete integration: **87 files, 85 passed, one retained legacy SMS setup failure
and one intentional browser-harness skip; 175 tests passed and 21 skipped**
(19 legacy plus two browser). No current assertion failed. Three focused finance
cases plus five ownership cases pass; the final FK-safe cleanup ordering passes
the same eight focused cases again. API types and docs369 pass. Production code
is unchanged from PR560, whose 755-unit/API-build baseline remains applicable.
The migration gate/card remain unfinished; no exclusions/new skips, migrations,
environment changes, shared DB writes or hosted/native/provider claims.

## 14 December: independent reviewed-Driver fixture prerequisite

The current Driver fixture now supports actual public activation challenge,
scoped email login and activation, private controlled PNG upload/completion,
document submission and a separate closed-roster Admin email session. Both
documents are reviewed through the manual-review API before an explicit final
decision; an early incomplete approval is refused and exact final-decision replay
returns the same revision. Review status alone does not silently approve a Driver.
The saved Driver can go on duty only after approval; official verification stays
false. No arbitrary staff grants or simulated production approval are introduced.

Two focused cases exercise the approved flow and forced downstream failure with
owned Driver/reviewer/review cleanup. Together with current activation and SOS,
seven focused cases pass; normal API typecheck passes. SMTP and private Storage
are controlled adapters, not provider or actual identity acceptance. Existing
canonical staff identities are refused rather than borrowed, and all provisioning
is restricted to the owned loopback test database/runtime role.

This is prerequisite work, not another replaced legacy declaration: 21 of 40 are
still migrated, 19 remain and the complete legacy integration gate is unfinished.
Fresh complete integration result: **88 files, 86 passed, one retained legacy
SMS setup failure and one intentional browser-harness skip; 177 tests passed and
21 skipped** (19 legacy plus two browser). Both new reviewed-Driver cases pass
inside that full run. No new skip/exclusion or current assertion failure was
introduced. The complete gate remains red until the remaining legacy migration
is implemented; a passing fixture prerequisite is not full-card completion.

## 14 December: current standing-vehicle guarantee

The standing-vehicle legacy declaration now has a current HTTP/SQL replacement.
A real scoped Fleet session creates its owned truck and two Drivers; the first
Driver completes the independent review/approval fixture. Another Fleet cannot
assign the truck (tenant-hidden 404 and unchanged saved state). The owner assigns
it, the approved Driver goes on duty and the dashboard reports an active Driver
and `STANDING_ASSIGNMENT` without an active trip assignment. A second Driver's
claim returns 409, leaving exactly the first saved binding and no trip assignments.

The helper tracks only its created trucks/Drivers and deletes Drivers before
trucks/businesses. The truck is not officially reviewed or dispatch-qualified by
this test: standing assignment is a distinct supported pre-trip operation.
Eight focused standing/review/activation/SOS cases, normal API typecheck and
docs369 pass. Only the exact matched legacy declaration was retired after these
checks; 22 of 40 now have current replacements, 18 remain. The complete gate is
still unfinished. Complete integration: **89 files, 87 passed, one retained legacy
SMS setup failure and one intentional browser-harness skip; 178 tests passed and
20 skipped** (18 legacy plus two browser). The new standing case passes inside
that full run; no new skip or current assertion failure was introduced.

## 14 December: current private vehicle documents and independent approval

The vehicle-document legacy declaration now runs through real scoped Fleet
uploads, owner list/detail reads and independent closed-roster Admin review.
Foreign Fleet and Vendor sessions cannot list/read the evidence; foreign download
is denied. An upload intent alone, or one completed/reviewed document, cannot
approve the truck. Four actual upload/completion/manual-review calls precede an
explicit final vehicle decision. Review/final-decision replay has one saved
effect: exactly four reviews by the independent reviewer and the saved approved
revision. Signed private bytes are inspected through the controlled adapter.

Retired Fleet self-review endpoints return 410 rather than approving anything.
A new pending PUC replacement resets saved verification to PENDING, advances the
revision and makes current-document readiness false; another approval is refused.
Owned cleanup removes reviews/documents/trucks, and the test checks the truck and
document rows are gone after completion. No seeded VERIFIED status, extra staff
grant, simulated approval or issuer-authenticity claim is used. SMTP/Storage and
the document images remain controlled test evidence.

Nine focused current vehicle/Driver/standing/activation/SOS cases and normal API
typecheck pass. Only the exact matched declaration is retired: 23 of 40 original
guarantees now have current replacements, 17 remain. Full integration: **90 files,
88 passed, one retained legacy SMS setup failure and one intentional browser-harness
skip; 179 tests passed and 19 skipped** (17 legacy plus two browser). No current
assertions failed or new exclusions/skips were added. The parent card and complete
legacy gate remain unfinished.

## 14 December: current scoped GPS replay and retention

The GPS batch legacy declaration now has the same assertions behind actual scoped
email sessions and independent Driver/vehicle review. A deliberately seeded
downstream trip and acknowledged assignment isolate the GPS contract; these
prerequisites do not establish dispatch, assignment concurrency or actual delivery.

The first GPS event inserts once; exact replay inserts none, changed coordinates
conflict, and both assigned Driver and owning Fleet can read it while Vendor is
denied. A retained event older than 24 hours still replays, while an equally old
new event is refused. A simulated saved delivery-submission state accepts a queued
pre-submission point, retains it for seven days from capture (not receipt), and
rejects a point captured after submission. Cleanup removes only the owned trip's
location/event/assignment/trip rows before the parent identity/document cleanup.

The current GPS and vehicle lifecycle cases pass together; normal API typecheck
passes. The exact mapped GPS declaration was retired only after its assertions
passed: 24 of 40 now have replacements and 16 remain. Complete integration:
**91 files, 89 passed, one retained legacy SMS setup failure and one intentional
browser-harness skip; 180 tests passed and 18 skipped** (16 legacy plus two
browser). No current assertion failures or new skips/exclusions, production
behavior changes or shared-database writes were introduced.

## 14 December: current arrival replay and trip-state policy

The arrival case now uses actual current scoped Driver/Vendor sessions and
independent Driver/vehicle review, with a seeded downstream acknowledged trip.
It preserves Vendor denial, first arrival persistence, identical replay with the
same ID, changed-payload conflict, foreign-consignment refusal, exactly one saved
event on replay and unchanged trip status. An existing arrival older than 24 hours
still replays; a new event with that old capture time is refused.

The legacy expectation that every new IN_PROGRESS observation is invalid became
obsolete when PR420 added on-route pickups. The replacement explicitly tests the
current active-trip permission, then rejects a new event after a controlled saved
delivery-submission state while retaining exact replay of the original event.
No production state policy is narrowed or expanded by this test migration. Pooled
current-stop sequencing remains enforced by the existing runtime guard; this
isolated case is not evidence of pooling, dispatch or physical handover.

Arrival and GPS focused cases and normal API typecheck pass. Only the exact mapped
arrival declaration was retired: 25 of 40 now have current replacements, 15 remain.
Complete integration: **92 files, 90 passed, one retained legacy SMS setup failure
and one intentional browser-harness skip; 181 tests passed and 17 skipped**
(15 legacy plus two browser). No current assertion failures, new skips/exclusions
or shared-database writes were introduced.

## 14 December: current pickup-readiness compatibility and secret-code guards

The full legacy readiness assertion set now runs with current independent
Driver/vehicle approval and scoped Driver, Fleet, Seller and Buyer sessions.
Deliberately saved historical order/cargo/carrier-estimate states isolate the
existing compatibility contract; no new-order carrier bidding is restored.
The current Buyer reads its quote-history projection while the Seller alone
issues the handover code; the old shared actor is no longer borrowed for both.

The test preserves unconfirmed-order versus missing-price versus unaccepted
freight blockers, order-wide freight across two consignments, seller readiness
and actual code issuance/Driver verification. Readiness exposes neither code
plaintext nor hashes. Loading is refused before accepted freight/code; verified
readiness permits loading/departure only until saved freight is superseded, when
both actual LOAD and start writes refuse it. These failed writes create no real
physical loading, departure or provider action. Cleanup detaches only the owned
trip's cargo and removes its codes before owned order/identity cleanup.

Current readiness/arrival/GPS focused cases and normal API types pass. The exact
readiness declaration was retired after all assertions passed: 26 of 40 replaced,
14 remain. Complete integration: **93 files, 91 passed, one retained legacy SMS
setup failure and one intentional browser-harness skip; 182 tests passed and
16 skipped** (14 legacy plus two browser). No current assertion failures or new
skips/exclusions; the parent and complete legacy integration gate remain unfinished.

## 14 December: current tenant resources and incident participants

Two legacy guarantees now use current distinct scoped Vendor/Fleet accounts,
independent Driver/vehicle approval and a consistent downstream order/line/cargo
trip fixture. Positive owner order/trip reads and an existing unconsumed private
Driver activation code precede the negative assertions. All six original HTTP
denials, four restricted-SQL read/write denials and three anonymous zero-row
counts pass; exact stock remains unchanged after both rejected writes. The Fleet
outsider has its own Fleet business, so the checks do not substitute a wrong-app
403 for tenant isolation.

Fleet, Seller, Buyer and assigned Driver can read the saved incident. Unrelated
Vendor/Fleet cannot read it or add a response. One authorized Seller response
persists the actor/message, changes status to RESPONDED and reads back through
the Fleet detail and Seller incident list. The fixture initially omitted its
backing order line and hid the Seller under valid RLS; supplying the consistent
owned line fixed that fixture defect. No production policy was weakened.

These are actual scoped HTTP/restricted-SQL checks on explicitly saved downstream
state, not current booking, dispatch or incident-report creation acceptance.
Only owned incident/update/cargo links and fixture records are cleaned up. Three
focused tenant/incident/readiness cases and normal API types pass. Both exact
legacy declarations were retired after assertion mapping: 28 of 40 replaced,
12 remain. Complete integration: **94 files, 92 passed, one retained legacy SMS
setup failure and one intentional browser-harness skip; 184 tests passed and
14 skipped** (12 legacy plus two browser). No current assertion failures,
new skips/exclusions or shared-database writes were introduced.

## Current Fleet trip-detail replacement — 14 December

The mapped detail contract now uses current independent Fleet login and reviewed Driver/vehicle prerequisites with controlled downstream order/cargo/route state. The test checks both ordered stops, one route leg, exact positive cargo allocation, actual assignment, event collection and both consignment-bound contact roles/name/phone projections. An unrelated eligible Fleet gets404. The focused case and API normal typecheck pass. Only this exact legacy declaration is retired;29 of40 replaced and11 remain. No production code, provider route, shared database or live acceptance changes.

Complete isolated integration result:95 files/93 passed/one retained legacy SMS setup failure/one browser-harness skip;185 tests passed and13 skipped (11 legacy+2 browser),150.69 seconds. No new exclusion or skipped current guarantee.

## Current breakdown-resolution replacement — 14 December

The current Driver HTTP report/replay and Fleet resolution paths now cover the original breakdown guarantee with explicit downstream assignment fixtures. Missing, pending and same-truck replacement states all refuse resolution; a saved acknowledged different truck succeeds with persisted note/actor/time, list readback and exactly one reported/resolved event across replay. Delivery is blocked while the exception is open. This does not establish the reassignment/approval/ACK APIs or physical transfer. Focused case passes;30 of40 declarations replaced,10 remain. No production policy change or shared writes.

Complete isolated integration:96 files,94 passed,one known legacy SMS setup failure and one intentional browser-harness skip;186 passed12 skipped (10 legacy+2 browser),151.87 seconds. Normal types/docs371 pass; no new current skips or exclusions.

## Seller-only readiness and code authorization — 14 December

Expanded current pickup-readiness coverage now performs Seller ready through HTTP, checks Buyer/unrelated denials and unchanged saved readiness, verifies no challenge on rejected issue attempts and exact Seller issuer on success. Existing code secrecy and verification remain. Pickup-started freight acceptance is blocked; late new carrier bidding is uniformly rejected by the current409 PLATFORM_PRICING_REQUIRED policy. The initial controlled fixture lacked a booked origin and was correctly rejected by assigned-pickup protection; supplying a saved matching origin fixed setup without changing production guards. Conditional simulated-KYC declaration replaced by current real manual approval prerequisites;31/40 mapped,9 remain.

Full isolated integration:96 files,94 passed,one retained legacy SMS setup failure and one browser-harness skip;186 passed11 skipped (9 legacy+2 browser),151.02 seconds. API normal types/docs372 pass. No current test exclusion or new skip.

## Initial request discovery and exclusive claims — 14 December

Current scoped email identities plus canonical checkout/fixed freight and controlled subscription/advance simulation replace three old pool fixtures. Real independent transactions synchronize before request-row locks; corridor-free planning and matching-Fleet acceptance each persist exactly one winner and one eventual planned cargo link. Targeted accept/replay/planning works before readiness,with exact saved actor/time. PROFILE release without an assigned reviewed vehicle remains blocked; positive historical measured readiness is retained in the separate current pickup suite. No invented package equivalents, production guard change or live provider/payment acceptance. Three focused cases pass;34/40 mapped,6 remain.

Complete integration:97 files,95 passed,one legacy SMS setup failure and one browser-harness skip;189 passed8 skipped (6 legacy+2 browser),153.66 seconds. Normal API types/docs372 pass; no current exclusion/new skip.

## Current item quantities and dock custody — 14 December

Independent current identities/manual approval fixtures now run both mapped legacy cases. Exact saved short-load items and independent Buyer visibility strengthen the original Fleet/Seller checks. Actual loaded quantities unload without resolving pickup variance. Before departure,a successful LOAD leaves the trip ACKNOWLEDGED; rejected UNLOAD leaves exactly the LOAD row. Controlled downstream in-progress state then accepts unloading evidence/UNLOAD. READY media/booking/assignment/freight/phase transitions are explicit synthetic downstream setup,not physical upload or dispatch/departure acceptance. Two focused cases pass,36/40 mapped,4 remain.

Complete isolated gate:98 files,96 passed,one retained legacy SMS setup failure and one browser-harness skip;191 passed6 skipped (4 legacy+2 browser),156.32 seconds. Types/docs373 pass; current assertions pass without new exclusions.

## Actual assignment concurrency — 14 December

Current approved Driver/vehicle,subscription and duty APIs precede two real synchronized assignment transactions. Zero seed assignments and a distinct new ID prevent the fixture's initial ACK from standing in for creation. One enriched201/one409 INVALID_TRIP_STATE,exact request/list/detail identity,Vendor403,one saved active assignment,AWAITING_ACK,two reservations and one outbox event pass. The first duty attempt ran before clearing the downstream active-trip seed; resetting to the intended planned fixture before duty corrected setup without weakening any runtime guard. Canonical route/cargo/request state remains explicitly seeded; provider,planning and ACK endpoint acceptance are not claimed.37/40 mapped,3 remain.

Complete isolated integration:99 files,97 passed,one retained SMS setup failure and one browser-harness skip;192 passed5 skipped (3 legacy+2 browser),158.99 seconds. API types/docs373 pass.

## Legacy freight accounting and fixed-price boundaries — 14 December

Two old pricing cases now map to explicit saved legacy orders with actual scoped Buyer advance/accept/history/balance and Fleet planning/attachment APIs.4000 advance plus76000 balance reconciles80000 after60000 freight; historical revision stays unaccepted until the Buyer acts. DEMO acceptance and late quote attempts are rejected. Unknown-price planning/attachment now safely fail with zero effects before accepted freight,then create one link each. Current new checkout separately requires exact fixed-price consent and20% of full total. New bidding remains retired; saved history is not a new write flow. Three focused cases pass,39/40 mapped with only mid-trip replacement left; no real money or physical delivery claim.

Complete isolated integration:100 files,98 passed,one retained legacy SMS setup failure and one browser-harness skip;195 passed3 skipped (one legacy+two browser),160.83 seconds. Types/docs373 pass.

## Final isolated API migration verification — 14 December

All40 original legacy guarantees are mapped. The final test uses real current controlled approval workflows for two Drivers/three vehicles and actual reassignment/ACK decisions. Separate Seller/Buyer approvals,scope denial,rejection/alternative truck/history/replay and stale decision guards pass. The obsolete shared phone-OTP/simulated-approval setup and its discovery entry are retired without excluding a current test.

Complete integration:100 files,99 passed,one intentional browser-harness skip;196 tests passed,two existing browser tests skipped,no failures,181.81 seconds. Units:129 files/755 passed,63.73 seconds. API build,OpenAPI/generated-contract checks and373Markdown checks pass. One stale RFQ reference sentence in OpenAPI/generated TypeScript was synchronized; no contract shape or runtime behavior changed. Private Storage/SMTP/road/delivery fixtures are controlled,not real provider/bank/device acceptance. All SQL mutations stayed on owned loopback test data; no shared database migration or environment change.
