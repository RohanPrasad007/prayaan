# Profile-confirmed readiness verification - 12 December 2026

Independent QA: [Rohan's Review card](https://trello.com/c/0qb2IojX).

Implementation: https://trello.com/c/DSmHqzQB. See [the contract](../architecture/profile-confirmed-readiness.md).

## Controlled verification

- API unit suite: 73 files / 396 tests passed, including strict runtime/OpenAPI schema agreement and measured compatibility.
- Driver: 55 suites / 334 tests; Fleet: 76 files / 497 tests; Vendor: 85 files / 575 tests passed. New Vendor cases cover consent without totals, unknown handling, duplicate-call protection, server-preview invalidation and separate reusable creation.
- Eight Vendor fulfilment Playwright scenarios passed against production-built Fleet/Vendor servers with controlled HTTP fixtures. Includes no-transcription readiness, capacity-blocker recovery using the same idempotency key, retained consent and on-site code. Existing measured, self-dispatch, bank consent, contacts, onboarding and mobile/accessibility checks also pass (including the new profile panel at 390px). Mock HTTP does not establish hosted acceptance.
- Connected HTTP uses real authentication and runtime RLS with synthetic owned records on the canonical VT database. Coverage: 100KG in 30KG packs yields 4 packages/120kg allowance/0.96m3; strict payload, stale versions, missing consent, Buyer denial, archived profile, shipment-only override, unchanged quantity/profile/listing, separate reusable creation, freight invalidation without repricing, assigned weight/volume/body/cold/hazard/length, missing fit review, pooled residual capacity, null equivalents, a concurrent vehicle-capacity reduction, replay and revoked Seller access. All synthetic records are cleaned up; no reported real shipment/truck is modified.
- Migration183 rehearsal checks retained rows/provenance and effective immutable-history access. Connected packing and weight-policy regressions preserve legacy behavior. Assessment tests show profile allowance is NO_BASELINE and cannot provide measured-shortage evidence; actual UNLOAD comparison remains unchanged.
- API, Vendor, Fleet and Driver typechecks passed. Vendor/Fleet lint passed. Driver lint has existing warnings and no errors; the newly introduced duplicate import warning was removed.

## Database

Migrations183-185 are applied on **vt-staging / tester / akshaytester5280@gmail.com / aqziacloliklfqxvtzjj**. The SQL lock-alias issue discovered during connected testing was corrected with forward migration185; applied files were not edited. No environment/dependency change or new handoff archive is needed. The reviewed existing migration167 source exception remains unchanged.

## Rohan independent acceptance

Use controlled Seller/Buyer/Fleet/Driver accounts. Confirm the normal saved-profile path needs no retyped totals, requires packing/staging consent and actual handling declarations, and preserves commercial quantity. Test partial packs, shipment-only preview/edit/save, separate reusable creation, stale/archived profiles, undersized vehicle, pooled capacity and missing Fleet review. Verify useful recovery and no readiness/automatic repricing on failure. Correct through explicit Buyer/Fleet workflows.

Test duplicate/lost replies and account/business switching during loading/writes: private state clears and revoked access cannot replay. On Android verify allowance labels, empty actual measurement inputs, no false measured shortage/payment adjustment, actual LOAD recording, Fleet review and UNLOAD comparison to actual loaded kilograms. Check mobile/keyboard layout and uncertain profile creation before retrying.

Hosted acceptance is deferred to the authorized 13 December Vercel window. Android/real-account acceptance remains pending on Rohan's Review card, separately from completed implementation.

## Vehicle cargo-length regression (#343)

Use a fresh synthetic truck and cargo, not the reported live shipment. In Fleet
**Vehicles → Add Vehicle**, enter the actual test fixture's usable internal cargo
length (for example **5.5 m** for a deliberately configured synthetic fixture).
This example is not a measurement for MH04QA2001. Check that model selection does
not invent the value. Blank/zero/negative/more-than-two-decimal inputs must not
register. Save and reopen the vehicle; the detail and edit views must show the
same declaration. A legacy missing value shows “Not declared” and opens as blank
in Edit; entering a measured value persists it without changing weight/volume.

Book 1,000 KG with twenty 50-KG packs, each 800 × 500 × 250 mm and 51,000 g gross
allowance. Before seller readiness, fit preview/route/dispatch must use **0.8 m**
from the booked packing snapshot even if the stored consignment length is null.
A null vehicle limit yields `VEHICLE_CARGO_LENGTH_REQUIRED` and directs Fleet to
complete the vehicle declaration. A 0.7 m limit fails as genuinely too short;
0.8 m is accepted by the length check, subject to all other checks. An explicit
1.2 m cargo requirement stays 1.2 m; revising the live profile or an older packing
snapshot must not change the booked result. Repeat after an allowed packing
revision and for pooling/reassignment. Body, temperature, hazardous-cargo,
weight/volume and physical-review requirements must still be enforced.

For an already assigned pre-start synthetic truck with a null length, normal
specification edits must still fail. In Edit Vehicle, enter the measured length
and use **Complete missing vehicle details** with a 20–1000-character audit note
and consent. Verify readback, unchanged other specifications/cargo/freight, an
incremented trip revision and VEHICLE_CARGO_LENGTH_COMPLETED audit event. Seller
refreshes current state before confirming readiness. Repeat with insufficient
length, unreviewed/overloaded route, changed assignment, loading event, started
trip, an already declared length and a foreign Fleet actor: no value may change.
Idle vehicles use normal Save changes. Direct vehicle creation without length,
zero/negative or more than two decimal places must fail at the API too.

Never enter 58 m because volume is 58 m³. Use an actual measurement. Do not
remove requirements, copy planned allowances as actual measurements or silently
reprice an order to bypass checks.

Verification: controlled Fleet/UI and API tests plus restricted runtime-role,
read-only SQL confirmed that the reported shipment derives 0.8 m while preserving
its null vehicle declaration, and a read-only fixture confirmed current-version
selection and stricter explicit requirements. No live truck/assignment/readiness
record was modified. Actual signed-in recovery and physical truck measurement
remain independent acceptance work.

Local follow-up validation: **516 Fleet tests across 77 files** and **80 focused
API tests across 10 files** passed. Fleet lint/typecheck and OpenAPI/contract
checks passed. The complete API typecheck is blocked by the pre-existing
untracked `src/auto-consignment-packing.ts` reference to a nonexistent
`nonStackableFloorMm2` result property. A temporary external tsconfig excluding
only that unrelated helper passed; the helper and normal tsconfig were not
changed. API has no configured ESLint script/config; no API lint pass is claimed.

Audited-completion follow-up: **520 Fleet tests across 78 files** and **72 focused API tests across 10 files** passed, including completion guards and HTTP authorization/strict-payload checks. Fleet lint/types, tracked API types (same external exclusion above), OpenAPI schema validation and generated contract checks passed. Synthetic connected smoke/race creation fixtures now include an explicit cargo length; those database-writing suites were not run for this follow-up. Real signed-in recovery is still pending an actual vehicle measurement.

### Competing-save regression

On an assigned truck with no length, verify there is no general **Save Changes**
button or editable payload/volume/model field. Entering length alone leaves
completion disabled with an explicit audit-note requirement. Add 20–1000
characters and measured-fit consent; completion sends only the narrow POST.
Pressing Enter in the length field cannot submit a general vehicle PATCH.
For assigned trucks with an existing length or recorded loading/started trip,
completion is unavailable and specifications remain locked. An idle vehicle
retains normal Save Changes. Missing/malformed edit flags or a failed assessment
must show retry, never an editable idle default. Refresh after cancellation must
read current state before restoring normal editing. Test the server's
vehicle-specific assessment with zero/one/multiple active assignments, loading,
pre-departure/started trip state and known/missing length.

Competing-save fix verification: **529 Fleet tests / 79 files** and **30 focused API tests / 3 files** passed. Fleet lint/types, tracked API types with the previously documented unrelated-helper exclusion, OpenAPI generation/validation and generated contracts passed. These are component/HTTP tests with controlled data; no real vehicle length was saved and signed-in acceptance remains to be performed with the measured value.

Registration-number Edit URLs resolve the roster identity and then require a fresh UUID detail response. UUID detail failures cannot fall back to a roster row for editing; mismatched identity/ownership is rejected. Other lookup callers retain their existing default behavior. Registration and UUID failure tests are included.

## First actual pickup measurement (#350)

For a profile-confirmed synthetic consignment with 20 packages, 1,020 kg reserved
allowance and explicit matching item quantities, record a genuine positive scale
weight of 1,020 kg and separately 1,000 kg. Both can be RECORDED after current
vehicle/reviewed-route capacity passes. Keep PROFILE_ALLOWANCE/NO_BASELINE (no
invented exact tolerance result), and show firstMeasurementAccepted. Delivery
must compare to the actual recorded LOAD (1,000 kg in the second case), not the
1,020 kg allowance. A 990 kg unload without an accepted tolerance remains review
required. Above-allowance/zero pickup weight, item or package differences remain
review required; missing/wrong evidence, unauthorized driver, missing assignment,
unreviewed route or overloaded pooled leg cannot produce an accepted first load.

Refresh/restart must restore acceptance from saved LOAD status plus its profile
baseline kind. Historical REVIEW_REQUIRED rows stay under review unless the Driver explicitly uses the guarded reassessment action; never silently approve or replace them. This change does not repair order sale units (BAG/KG).

Local #350 verification: 31 API tests across three files cover the first-measurement
candidate, route capacity and HTTP LOAD/UNLOAD path. Thirty Driver tests across
three files cover quantity UI, readback/restart and assessment wording. Driver
typecheck passed; lint completed with zero errors and 198 existing warnings.
Normal API typecheck remains blocked by the unrelated untracked
`auto-consignment-packing.ts` nonStackableFloorMm2 reference; a temporary external
config excluding only that helper passed. No database-writing connected/device
acceptance or existing measurement repair was performed.

## Saved-review reassessment follow-up

Migration 188 was rehearsed on disposable loopback PostGIS 17 after the tracked
migration history. SQL tests execute the real recovery function as prayaan_api,
with rollback-only synthetic records; commercial readiness functions are
transactionally stubbed only within this isolated suite to exercise both ready
and blocked responses. This is not proof of the full commercial journey.
Validate status-only mutation, one audit/outbox transition and safe repetition;
no direct runtime UPDATE authority is added. Wrong actor, freight blocked,
changed item/package/weight, discrepancy note, inconsistent saved assessment,
changed profile source, missing evidence/revoked handover, route capacity/review
and current/prior departure must leave REVIEW_REQUIRED intact. Driver tests
exercise explicit online reassessment and current readback without recording a
replacement quantity or photo. Apply migration 188 to the target before using
the matching API and Driver release; the reported live pickup remains untouched.

Reassessment verification: **16 isolated Postgres recovery tests**, **33 focused
API tests** and **34 Driver tests** passed. Driver types passed; lint completed
with zero errors and the same 198 existing warnings. Tracked API types passed
with the previously documented unrelated-helper exclusion; OpenAPI/contracts
passed. All SQL test fixtures and commercial-gate stubs were rolled back; the
shared/local-development target and reported pickup were not migrated or edited.

## Merge review against current main — 12 December 2026

PR #517 was reconciled with current main after the Seller pickup-timing change. Its sole content conflict was the execution-route import block; both the first-measurement capacity helper and Seller challenge-timing helper are retained. The standard root API unit command now includes first-pickup-measurement.test.ts so its helper/capacity regressions remain part of routine verification.

Fresh combined checks: **561 API unit tests across 90 files**, **34 focused Driver tests across four suites**, normal API and Driver typechecks, Driver lint (zero errors / 198 existing warnings), OpenAPI/generated-contract checks and documentation links (**325 files**) passed. The earlier untracked-helper typecheck exclusion was not needed for the tracked merged code.

Read-only verification against canonical **vt-staging / tester / akshaytester5280@gmail.com / aqziacloliklfqxvtzjj** found migration **20261212018800_recheck_profile_pickup.sql** already APPLIED with a compatible source checksum. The initial raw-byte difference was solely LF/CRLF normalization accepted by the migration runner, not a migration change. The recovery function exists; prayaan_api has EXECUTE and anon does not. This verification made no database or measurement changes and did not replay a migration.

The 16 isolated Postgres recovery tests above remain the contributor's earlier rehearsal evidence; they were not rerun in this merge review because no isolated loopback Postgres was available. Shared VT must not be used for those privileged synthetic fixtures or transactionally stubbed gates. Real Driver/device/hosted reassessment remains independent acceptance; reported shipment rows were not repaired automatically.
