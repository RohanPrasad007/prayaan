# Project status

Use [Prayaan Links](https://prayaan-links.vercel.app) for all workspaces and [Prayaan Driver](https://prayaan-driver.vercel.app/driver.html) for Android. See the [domain and deployment record](operations/fresh-hosting-2026-12-16.md). [Hosted judge access](testing/judge-demo.md) is enabled for seven synthetic accounts through 23 December 2026 at 05:39 UTC, including a shared staging Admin. Ordinary accounts still require OTP. The [Expo Driver project](https://expo.dev/accounts/lakshay52800/projects/vt-driver) belongs to the organization.

## Product feedback — 16 December 2026

[Feedback implementation and merge review](testing/product-feedback.md) cover
Vendor/Fleet/Driver submissions and Admin conversations, assignment, status,
private notes, scope isolation and exact retry. PR#663 review fixed private-note
exposure on creation replay and included the actual restricted runtime role in
migration policies/grants. Local app/API suites and isolated HTTP/PostgreSQL checks
passed. Fresh-hosting verification found that the canonical database has only
`prayaan_api`, so the migration now targets whichever supported restricted roles
actually exist. The exact corrected migration was applied to canonical
`vt-staging` on 16 December. Live sign-in/device acceptance remains.

## Fresh hosting — 16 December 2026

The previous Vercel account is paused after exhausting its free Active CPU quota.
Fresh `vt-api`, `vt-fleet-owner` and `vt-vendor-web` projects reached READY in
the BEFALL account's `lakshay-goyal1` team. Environments were imported privately;
the database remains `vt-staging` / `tester` / `akshaytester5280@gmail.com`.
See the [deployment record](operations/fresh-hosting-2026-12-16.md) for verified
release URLs, source revisions and remaining acceptance. Public health, database,
auth rejection, web login/proxy and CORS smoke checks pass. The existing worker
schedule targets the new API; Mumbai function placement and a 30-second pg_net
timeout address cross-region latency and observed request timeout.
Driver keeps the existing Expo project; its new development and standalone test
builds are FINISHED against the new API, and both APK downloads returned HTTP 200.
The standalone APK runs without Metro. Rohan is assigned to
[independent release QA](https://trello.com/c/Ng6C0vJi). The [Admin login](https://prayaan-admin.vercel.app/login)
uses the same API via a server proxy. Its fixed roster permits one Super Admin
and three Admins after email verification. Hosted staff sign-in is pending.
The 37 historical events completed with zero eligible email deliveries. The
Wheat watch stored 50 prices and the operational endpoint returned `ok` with
no alerts. Ten consecutive scheduled HTTP responses succeeded after earlier
intermittent HTTP/2 failures. Continue monitoring transport and device QA.

## Admin Staff Access — 15 December 2026

[Implementation and evidence](testing/ux/admin-staff-access/verification.md) cover
verified identity and current/proposed access before reason/confirmation,
protected fixed roles, exact uncertain retries and confirmed-write/readback
recovery without duplicate grants. [Rohan QA](https://trello.com/c/YljEcq1T) is
Review; actual membership awaits browser access. No API/migration/env change.

## Admin Audit — 15 December 2026

[Implementation and evidence](testing/ux/admin-audit/verification.md) cover readable
actions/current directory names, original reasons and disclosed IDs, responsive
immutable history, India time and bounded pagination. Directory failure never
hides events. [Rohan QA](https://trello.com/c/O7a1A8EE) is Review; actual membership
awaits browser access. No API, migration, env or permission change.

## Admin Operations — 15 December 2026

[Implementation and evidence](testing/ux/admin-operations/verification.md) cover
failure-focused jobs/outbox cards, current source observation/page count,
pending/processed/dead-letter distinctions, safe metadata disclosures and valid
affected-record links. No retry/requeue or delivery guarantee is invented.
[Rohan QA](https://trello.com/c/NFUBG4dK) is Review; actual membership awaits browser
access. No API, migration, env, dependency, worker-policy or permission change.

## Admin exact lookup — 15 December 2026

[Implementation and evidence](testing/ux/admin-exact-lookup/verification.md) cover
exact-reference versus Records discovery guidance, useful not-found recovery,
validated type/reference/UUID replies, lifecycle summaries and a safe workspace
return preserving lookup context. Existing request retirement, role and audit
semantics remain. [Rohan QA](https://trello.com/c/xY90UR7f) is Review; actual
membership awaits browser access. No API, migration, env or permission change.

## Admin Records — 15 December 2026

[Implementation and evidence](testing/ux/admin-records/verification.md) cover
type-specific lifecycle summaries, technical disclosures, exact relationship
identity/bounds checks and party-reported bank states with exact paise. Records
and the Case business picker now use the actual Records API `label` field.
[Rohan QA](https://trello.com/c/0rAPkTiy) is Review; actual membership awaits browser
access. No API, migration, env, dependency, permission or financial-policy change.

## Admin case workspace — 14 December 2026

[Implementation and evidence](testing/ux/admin-case-workspace/verification.md)
cover supported customer-status filters, explicit business name/reference lookup
to canonical case scope, responsive case cards and separate customer report,
internal notes and internal triage. Failed readback hides stale report/actions.
Existing exact retries, permissions and customer-outcome separation remain.
[Rohan QA](https://trello.com/c/onNrK7e2) is Review; actual membership awaits browser
access. No API, migration, env, dependency or customer-policy change.

## Admin rating moderation — 14 December 2026

[Implementation and evidence](testing/ux/admin-rating-moderation/verification.md)
cover original review/subject/publication prominence, explicit Hide/Publish
outcomes, exact selected-revision context and readable reasoned history.
Versioned server moderation and unknown-outcome replay remain unchanged.
[Rohan QA](https://trello.com/c/1y2p47Wq) is Review; actual membership awaits
browser access. Hosted/fluent/public readback acceptance remains independent.
No API, migration, env, dependency or permission change.

## Admin party e-way review — 14 December 2026

[Implementation and evidence](testing/ux/admin-eway-review/verification.md) cover
structured bill/vehicle/validity/applicability context, larger private evidence,
specific decision blockers and readable disclosed history. Existing rejection,
version, independence and exact-retry rules remain. [Rohan QA](https://trello.com/c/HKQs9QFb)
is in Review; actual membership awaits browser access. Hosted, real-document,
screen-reader and fluent acceptance remain separate. No API, migration, env,
dependency or access change.

## Admin document queue/detail — 14 December 2026

[Implementation and evidence](testing/ux/admin-document-queue/verification.md)
cover document-first cards, business and expiry context, distinct recorded review
versus final approval, grouped filters and exact-workspace/return navigation.
Legacy detail retains private manual reviews and secondary metadata/history;
invalid references preserve sanitized local return filters without evidence reads.
Independent [Rohan QA](https://trello.com/c/2qQq0ZcO) is in Review with his owner
label; actual membership awaits browser access. Hosted/fluent acceptance remains
separate. No API, migration, dependency, environment or approval-policy change.

## Admin Driver/vehicle workspace — 14 December 2026

[Workspace implementation and verification](testing/ux/admin-entity-workspace/verification.md)
cover the navigable document checklist, retained review drafts, larger private
preview, saved-review/expiry context and inline final-decision blockers. Existing
independence, evidence, version and retry rules remain. Independent
[Rohan QA](https://trello.com/c/VjleDLHf) is in Review with his owner label;
actual member assignment awaits browser access. Hosted/fluent usability remains
separate. No API, migration, dependency, environment or policy change.

## Admin Driver/vehicle queue — 14 December 2026

[Queue implementation and evidence](testing/ux/admin-entity-queue/verification.md)
record identity-first cards, grouped search/filters, document disclosures and
valid-progress checks separating readiness from actual approval. Existing order,
scope and exact document/return navigation remain. Independent
[Rohan QA](https://trello.com/c/oCq1m7aA) is in Review with his owner label;
actual member assignment requires browser access. Hosted/fluent usability remains
separate. No API, migration, dependency, environment or policy change.

## Admin Review Desk — 14 December 2026

[Review Desk implementation and evidence](testing/ux/admin-review-desk/verification.md)
provide a clear Driver/vehicle primary workflow, separate manual e-way/rating
guidance and honest unavailable counts. E-way/rating details now preserve their
supported queue filters/page with restricted return URLs. All 65 selected browser
scenarios and type/lint/i18n/guard checks passed, including responsive axe checks.
[Rohan QA](https://trello.com/c/lRHa816p) remains in Review with his owner label;
actual member assignment awaits browser access. Hosted/fluent acceptance remains
separate. No API, migration, dependency, environment or policy change.

## Admin Overview — 14 December 2026

[Overview implementation and verification](testing/ux/admin-overview/verification.md)
separate OPEN customer cases from worker/jobs/outbox health, provide exact queue
links and preserve unknown/partial/stale states and safe refresh recovery. Local
Admin type/lint/i18n checks and 61 browser scenarios passed. Independent
[Rohan QA](https://trello.com/c/d5qUI1G6) is in Review with his owner label;
actual member assignment requires browser access. Hosted/fluent usability remains
separate. No API, migration, dependency or environment change.

## Admin sign-in and denied access — 14 December 2026

[Implementation and verification](testing/ux/admin-login-access/verification.md)
cover clear email/OTP/staff stages, challenge and rate-limit recovery, duplicate
submission protection, current denied identity and safe account switching. Staff
permissions remain fixed. [Rohan QA](https://trello.com/c/sFKnOiUn) is in Review
with his owner label; actual member assignment awaits the requested BEFALL browser
connection. Hosted/live-provider and fluent acceptance remain independent.

## Driver GPS and connectivity — 14 December 2026

[GPS and connectivity verification](testing/ux/driver-gps-connectivity/verification.md)
records shared capture/permission/upload states, exact server acknowledgement,
authorized GPS readback, real observation age/accuracy and scoped queue recovery.
All 577 Driver tests, typecheck, zero-warning lint and web export passed, with
controlled mobile/desktop screenshots. Independent [Rohan QA](https://trello.com/c/jrhwuyMg)
is assigned in Review; physical Android, real offline/reconnect and fluent
acceptance remain separate. No API, migration, dependency or environment change.

## Vendor and Driver redesign integration — 14 December 2026

The [combined integration review](testing/vendor-driver-pr-merge-2026-12-14.md)
tracks nine Vendor and thirteen Driver PRs, their original per-screen evidence,
restored localization after conflict resolution and independent acceptance limits.
Driver's full 546-test suite and web export passed; Vendor's 910 tests and
production build passed, alongside 23 API financial-scope tests. All 33 selected
browser scenarios passed across the full run and focused rechecks. Hosted
deployment remains subject to Vercel's account
block; physical Android and fluent review are separate from local implementation.

## Fleet Select Vehicle / Pooling — 14 December 2026

[Vehicle selection and pooling review](testing/ux/fleet-vehicle-selection/verification.md)
is delivered in [PR #644](https://github.com/LaKsHaY5280/vt/pull/644) and
now provide explicit available/travelling paths, exact vehicle-ID navigation,
source GPS/search limits and one geometry/stop/timing/capacity preview beside its
actions. Current fit, freight, discovery, preview-version and idempotency checks
remain authoritative. Late/foreign context and mismatched claim responses cannot
confirm another trip. The five dependent Fleet PRs #639–#643 were reviewed and
merged first; their database-test/hosted limits are recorded with the evidence.
[Rohan QA](https://trello.com/c/eWZF32QI) remains Review/incomplete with his owner
label. Actual member assignment is pending because browser access became
unavailable; the label is not proof of member assignment.

## Fleet Request Details — 14 December 2026

The [Request Details implementation](testing/ux/fleet-request-detail/verification.md),
delivered in [PR #633](https://github.com/LaKsHaY5280/vt/pull/633),
separates early transport planning from pickup readiness, surfaces authoritative
existing-plan/assignment recovery and puts cargo/gates/approved freight before
secondary road, fit and bank context. Closed/unknown requests cannot fall through
to acceptance. Scoped confirmations retain drafts on failure, require readback
before retry and preserve cargo after partial decision responses. Independent
[Rohan QA](https://trello.com/c/BwHSmqjA) is assigned in Review and remains separate;
no API, migration, environment or dependency change.

## Fleet Transport Requests queue — 14 December 2026

The [request queue implementation](testing/ux/fleet-request-queue/verification.md)
is delivered in [PR #631](https://github.com/LaKsHaY5280/vt/pull/631). It
prioritizes actionable returned requests, separates freight/readiness/ownership,
preserves exact cargo units and provides real scoped accept/decline confirmations.
Acceptance no longer creates a draft trip with invented windows. Failed writes
retain drafts and require readback before retry; refresh preserves filters.
Pooling remains available separately. [Rohan QA](https://trello.com/c/NHyxwHJ5)
is assigned in Review; independent acceptance remains separate;
no API, migration, environment or dependency change.

## Fleet Drivers list/detail — 14 December 2026

The [Drivers implementation](testing/ux/fleet-drivers/verification.md), delivered in [PR #626](https://github.com/LaKsHaY5280/vt/pull/626), separates activation/KYC/duty/assignment state, provides current blocking assignment links and readable mobile profiles, and preserves scoped registration/email/code workflows. Unknown source facts and failed clipboard/code results cannot imply readiness or success. Current Driver approval feedback remains authoritative and independent. [Rohan QA](https://trello.com/c/NMxamUCL) is assigned in Review; independent acceptance remains separate. No migration or environment change.

## Fleet Add/Edit Vehicle — 14 December 2026

The [vehicle-form implementation](testing/ux/fleet-vehicle-forms/verification.md), delivered in [PR #625](https://github.com/LaKsHaY5280/vt/pull/625),
separates identity/reference information from measured cargo capacity, displays
tonnes/kg conversion and preserves mutually exclusive idle-edit/assigned
missing-length completion modes. Unknown permissions fail closed, failed saves
retain entries, and measurement changes require renewed completion consent.
[Rohan QA](https://trello.com/c/OP8mdF3l) is assigned in Review; independent acceptance remains separate. No migration or env change.

## Fleet Vehicles list/detail — 14 December 2026

The [Vehicles implementation and evidence](testing/ux/fleet-vehicles/verification.md),
delivered in [PR #622](https://github.com/LaKsHaY5280/vt/pull/622), separates recorded approval, availability and actual assignment links, preserves
exact physical capacity, and makes missing details/current document actions clear.
Roster scope/denial guards and authoritative detail reads retain private boundaries.
Private previews use existing five-minute signed tickets and validated local blobs;
no migration, environment, dependency or new API route is introduced.

[Rohan QA](https://trello.com/c/vsX4YC5f) is assigned in Review. Controlled local
checks/screenshots do not establish hosted, fluent or independent usability acceptance.

## Fleet Dashboard redesign — 14 December 2026

The [Fleet Dashboard implementation](testing/ux/fleet-dashboard/verification.md),
delivered in [PR #620](https://github.com/LaKsHaY5280/vt/pull/620), prioritizes decisions/exceptions, makes returned-record scope explicit, separates
availability from RC/dispatch approval, and adds a bounded trip/GPS watchlist and
contextual setup. Independent partial/stale recovery preserves same-business data;
missing facts stay unknown. One assignment read supplies the overview summaries;
status buckets and reassignment conflict handling are corrected.

[Rohan QA](https://trello.com/c/m2j35IqQ) is assigned in Review. Controlled local
verification and before/after screenshots do not establish hosted or independent
usability/fluent acceptance. No migration or environment changes.

## Localization consolidation — 14 December 2026

Localization implementation is delivered in one consolidated [PR #618](https://github.com/LaKsHaY5280/vt/pull/618).
The [parent card](https://trello.com/c/l1Zb1zdT) tracks implementation closure;
independent acceptance is tracked separately in Rohan’s Review card.
Driver Kannada, broad Fleet/Vendor workflows, shared controls/calendars, curated
reference labels, request/recipient language, system notifications and generated
exports are implemented and pass the final local verification gates. All source records,
identity/business scope, canonical values and existing action gates remain unchanged.

The canonical `vt-staging` database in `tester` is migrated through 201. Local
verification includes the complete API unit gate, isolated recipient/push tests,
646 Fleet, 828 Vendor and 461 Driver tests, shared state-preservation tests,
regional documents and 220 production-build browser cases. Independent fluent,
hosted and physical-device QA remains with [Rohan](https://trello.com/c/4rlViJqK).
See the [current architecture](architecture/project-localization.md) and
[verification record](testing/project-localization-2026-12-14.md) for exact evidence
and limits. Fluent-language and hosted/device acceptance are not claimed.
Vercel checks on this PR report an account deployment block; the browser evidence
above uses local production builds, not those blocked deployments.

The scheduler remains paused. After localization, only Ready implementation cards
with Lakshay as an actual member are eligible, in board order, one at a time.
Documentation and Trello progress remain part of each implementation.

## Earlier implementation records

The dated records below describe earlier revisions and incremental evidence. For
localization coverage and current pending gates, use the consolidation links above.

Vendor Catalogue/Product Details now prioritize sale-unit price/MOQ, Seller,
packing/pickup facts and one procurement path, with safe return URLs retaining
search/filter/sort/page. Loaded-view origin/stock/sort is explicitly bounded to
up to50records; cart PUT retains quantity replacement and exact readback before
success. [Review evidence](testing/ux/catalogue/verification.md) records826Vendor
tests and4production browser cases; [Rohan QA](https://trello.com/c/qGidxhhK)
keeps real authenticated/device/screen-reader acceptance separate.

Fleet notification controls now have draft EN/HI/KN presentation while original
titles/messages remain source records. Counts, recovery, pagination, kind badges
and explicit read actions translate without changing business/user Query keys or
the10s polling schedule. Only explicit clicks mark read; late old-scope responses
cannot navigate or toast into a replacement account/business. Empty pages no
longer claim the entire inbox is caught up. Full localization remains In Progress.
All635 Fleet tests/97files and31 production-build browser cases pass, including
read-row contrast, narrow wrapping and keyboard retry. Types/lint, scoped source
31files/26technical occurrences and policy/docs/dependency checks pass.
[Rohan notification QA](https://trello.com/c/b0upQuny) is assigned in Review.

Fleet connected Profile and read-only ratings now join draft EN/HI/KN coverage.
Original account/contact/ref/score data and scope are preserved. Stale/error/logout
recovery is explicit and private failures stay out of UI/console. The unreachable
mock profile layout is removed; active features and trip review mutations remain.
Converted-Fleet guard now covers31files/26technical occurrences. Full project and
independent fluent/hosted/device acceptance remain unfinished. Latest local
Profile gates:628 Fleet tests/97files and29 production-build browser cases pass;
source policy, types/lint/docs/dependency checks pass.

[Focused Profile QA](https://trello.com/c/5O5vV78h) is assigned to Rohan in Review.
The320px long original-name recovery probe passes with visible source text,
existing overflow and axe checks; no wrapping defect reproduced or runtime fix
was needed. The full localization parent remains In Progress.

Local static-copy enforcement now covers converted Fleet auth/access/onboarding,
navigation/root locale, Dashboard, Profile and notification controls:
31scoped files/26exact technical occurrences.
Four new policy regressions join five Dashboard and12 Admin/inventory cases.
Husky/root tests use the broader gate; the Dashboard-only command remains.
Unconverted routes/imported builders and fluent/runtime QA are not certified.

Fleet global document language/title/description now follow the public locale
through one stable root owner. Auth/onboarding no longer compete on cleanup.
The shared metadata helper preserves Admin's streamed-Next handling and original
records. Other untranslated Fleet page regions remain English. Full project
localization and independent Rohan fluent/device/hosted QA remain pending.
Latest verification:628 Fleet tests/97files,29 Fleet and95 Admin production-build
browser cases pass; shared/source/type/lint/docs/dependency checks pass.

Fleet Dashboard now has a local fail-closed static-copy guard: three source files,
seven exact technical occurrences, five policy regression cases. Husky and root
tests run it without paid Actions. This prevents new copy regressions in that
converted workflow; it does not certify other Fleet pages or fluent/runtime QA.

Fleet Dashboard content now joins draft English/Hindi/Kannada coverage, including
loading/retry, counts, attention/document states and subscription cues. Query and
business boundaries remain; original names/records/money are preserved. Failed
refresh retains data with a stale warning and private server prose is hidden.
Empty attention checks no longer claim all documents are verified/current.
Other Fleet pages remain English within explicit language regions; global language/title/description now follow the selection. See the central
localization architecture and verification records for exact local evidence and
Rohan's independent Review handoff. Full Fleet628 tests/97files and29
production-build browser cases pass; final six Dashboard recovery/copy cases and
typecheck also pass. These are local controlled checks, not hosted/fluent acceptance.

Fleet's persistent portal header now has the public language control. Navigation,
breadcrumbs, mobile drawer, Footer and new SOS alert titles use draft English,
Hindi and Kannada while original business names/incident statements and route
values remain. Locale changes preserve page drafts and do not restart notification
polling or identity/subscription requests. The shell shows an explicit partial
coverage notice; other normal page content stays English with its own language boundary.
The unmeasured Live badge is now Workspace. Global title/description now follow the selection; remaining normal-page
conversion stays on the full localization parent. See [architecture](architecture/project-localization.md)
and [verification](testing/project-localization-2026-12-14.md); independent Rohan QA
remains Review. Latest local gates:628 Fleet tests/97files and29 production-build
browser cases pass; types/lint/docs/dependency and Admin source checks pass.

**14 December localization rollout:** the cross-application English/Hindi/Kannada
card is In Progress. The [source inventory and shared message contract](architecture/project-localization.md)
cover all app roots and shared UI. The new framework-independent package provides
typed draft English/Hindi/Kannada common messages, placeholder parity, locale-bound
translation and plural tests. Admin sign-in now uses the shared provider/selector;
switching preserves email/OTP drafts and does not send extra codes. The overview
now has its own typed app namespace, localized status/counts/India-time display
and no identity/snapshot refetch on language switches. Navigation, staff-access
states and uncertain sign-out recovery are also translated. Review Desk and
e-way/rating/operations/record queues now localize controls and known metadata
while preserving original source records and machine query values. Case queues
and internal triage now translate labels/notices while preserving drafts and
exact uncertain-write retries. Super-admin staff access/audit now also translate
controls and notices without changing the roster, roles or request protocols.
Exact lookup/linked record contexts now translate labels while retaining source
records, raw links, paise units and the non-independent-settlement warning.
Lookup rejects late results after edits/newer searches. Party e-way/rating
decision forms and private-preview copy now translate while preserving evidence
checks, original records and exact retry protocols. Document/entity verification
queues now localize taxonomy, progress, filters and recovery without submitting
search drafts or changing review links/scopes. Full independent document review
forms now translate copy/typed recovery while retaining checks, owner reason,
native ISO expiry, confirmation, evidence and exact retry guards. The full
subject approval workspace also preserves open embedded drafts and final reason
through locale changes. Invalid document references and root document language,
title and description now follow the selected language across route navigation.
Original records and external services retain their source language. Full conversion,
recipient locale, fluent review and independent browser/device acceptance remain
outstanding.

The production-build Admin browser gate passes all 95 checks, including thirty-seven
localization cases; shared type contracts/16 runtime tests and thirteen app-namespace
cases also pass. The Admin static-copy guard checks 53 source files against 23
exact technical/fallback exceptions; twelve inventory/guard tests pass and the
lightweight check runs before commit. Cross-app coverage remains unfinished. See
[verification and independent QA](testing/project-localization-2026-12-14.md).

Fleet sign-in, email OTP and auth-layout loading/throttling/sign-out recovery now
use the same managed three-language provider and public preference. Locale changes
preserve email/digits, in-flight requests, resend cooldown and success navigation
without resolving identity or clearing queries. The local cooldown is labelled
resend availability. Other Fleet page workflows remain English and the
selector discloses partial coverage. [Rohan Fleet auth QA](https://trello.com/c/AtH5QeSi)
remains Review. Fleet now has628 passing tests/97 files plus29 focused production-build
browser checks; full localization stays In Progress.

Fleet workspace-access guards now also translate initialization, unavailable,
throttled, malformed/denied, business-choice and failed-revocation states. Locale
controls stay public while private drafts remain hidden/inert; locale never chooses
a business or retries authentication. Known sign-out failure keeps identity retry
disabled and uses explicit server revocation retry. Normal portal and
other normal page content remains unfinished; the full localization card stays In Progress.

Fleet onboarding form and state choices now also translate while preserving raw
values and in-flight drafts. Confirmed creation locks repeat registration and uses
identity-only recovery; the original post-create service-area destination is bound
to the exact actor/business to avoid the Dashboard redirect race. Blank optional
contact preserves the existing profile name. The form now states that phone/city/
state/GSTIN are not persisted, correcting its old local-storage claim. Unknown
network creation outcomes still need replay/idempotency review; this is not a
full-platform release certificate. Other Fleet portal content and other
apps/recipient/native/fluent work keep the parent In Progress.

The shared presentation preference now protects selection/hydration races and
orders writes without touching account, business, drafts or offline queues.
Driver's existing store also preserves an explicit selection made before
hydration when saving it fails; its regression was reproduced and fixed.

**14December API gate:** all40 original shared-fixture guarantees have current
HTTP/SQL replacements. The complete isolated integration project passes196 tests
(99 passing files,one intentional browser-harness skip/two skipped tests),and
all755 API unit tests pass. Build,OpenAPI/generated contracts and373-document
checks pass. Independent QA and external acceptance remain separate; see the
[migration record](testing/api-race-migration.md).

[13 December follow-up review](operations/project-review-followup-2026-12-13.md)
adds access-aware idempotent replay, uncertain-key retention and complete unread
notification counts with pagination. The stale shared integration fixture now
has all40 guarantees mapped to current cases; see the
[migration verification](testing/api-race-migration.md). Hosted
worker activation, independent native/provider acceptance and moderate dependency
advisories remain open. No runtime environment or database migration is added.

[13 December remediation](operations/review-remediation-2026-12-13.md) restores
all159 browser checks, automatic isolated API unit discovery, clean lint,
secret scanning, dependency alignment and official dated PIN reference data.
The shared worker still returns402/DEPLOYMENT_DISABLED; its diagnostic now fails
on stale completion. Moderate transitive advisories and independent acceptance
remain explicit in that record.

[Transaction business authorization](architecture/transaction-business-authorization.md)
now reuses the existing actor-scoped client at all 19 audited transaction call
sites. [Verification](testing/transaction-business-authorization-2026-12-13.md)
covers a saturated four-slot pool, denial boundaries and rollback. No migration,
environment or pool-size changes; worker recovery remains separate.

The [13 December project review](operations/project-review-2026-12-13.md) records
fresh cross-workspace checks, runtime pool starvation, a stale shared worker
heartbeat, five browser regression failures and remaining operational setup.
Implementation completion below is distinct from these review and acceptance gaps.

[Party-supplied e-way packet files](architecture/party-eway-packet-files.md) now open/download as validated PDF, PNG or JPEG in Fleet and Driver, with exact packet identities, expiry and scoped offline handling. [Verification and independent QA](testing/party-eway-packet-files-2026-12-13.md) distinguish local fixtures from hosted/native acceptance. No migration or environment changes.

[Fleet split and consignment progress](architecture/fleet-split-progress.md) now joins planned/actual stop order, measured cargo by load/leg, proof, receipts, readiness delays and exceptions in Assignment Details. [Local verification and independent QA](testing/fleet-split-progress-2026-12-13.md) preserve scope/version and hosted/native evidence boundaries. Migration198 adds a narrow owner-only stop-proof lookup; no environment changes.

[Fleet remaining-stop replanning](architecture/pooled-route-replanning.md) now supports explicit outstanding-stop order, exact versioned preview/claim, completed/current-stop protection and renewed Fleet review. Passenger-car routing limitations are explicit. [Local verification and independent QA](testing/pooled-route-replanning-2026-12-13.md) remain separate from hosted/native acceptance. No migration or environment changes.

[Explicit vehicle holds and booking conversion](architecture/capacity-hold-booking.md) now provide a Fleet-owned 15-minute reservation, expiry/release/current-state recovery and atomic conversion to a vehicle-protected planned trip. Reading an invitation reserves nothing; Driver assignment and payment remain separate. Migration197 is applied to canonical vt-staging. [Verification](testing/capacity-hold-booking-2026-12-13.md): 622 API unit, 571 Fleet, 14 PostgreSQL/HTTP checks and 11 Fleet browser journeys pass; independent [Rohan QA](https://trello.com/c/ZIXjd2pZ) remains Review, and paired hosting is still account-gated.

[Final carrier receipt by Buyer PIN](architecture/delivery-pin-final-receipt.md): successful assigned-Driver verification completes the exact delivery, with no extra Buyer email action, checkbox or confirmation button. Issuance alone never completes. Split gates, proof/quantity checks, independent payment and resource closure remain protected. Migration 196 is applied to canonical vt-staging; paired client/API hosted releases remain pending. Historical pending/disputed receipts stay in reviewed reconciliation. [Verification](testing/delivery-pin-final-receipt-2026-12-13.md) records 621 API unit, 753 Vendor, 412 Driver, 12 PostgreSQL/helper checks and 23 production-build browser tests; independent [Rohan QA](https://trello.com/c/XoZJQRAq) remains Review.

[Automatic travelling-truck invitations](architecture/pool-match-invitations.md) add incremental worker qualification, actual road-approach ranking, Fleet-scoped expiring suggestions and deduplicated notifications. Unknown Seller waiting prevents automatic invitations; manual conditional planning remains available. Suggestions reserve no capacity and use the existing fresh preview, physical-fit review and locked claim. Migrations194–195 are applied to canonical vt-staging; matching API/worker/Fleet hosted revisions remain a separate release gate; see the linked verification record for rollout and independent QA.

[Pickup proximity discovery](architecture/pooling-pickup-discovery.md) uses the approved 200 km straight-line range from a selected truck or remaining saved road route. GPS remains within 200 m accuracy and ten minutes; provider preview/locked claim still check actual roads, capacity, timing and accepted prices. See the linked verification record for current evidence and independent QA.

[Fleet interactive route map](architecture/fleet-route-map.md) shows saved road legs with numbered booked stops, street tiles, zoom/pan and Fit route across Assignments, Requests and Operating Areas. Shared geometry budgets remain enforced for longer pooled routes; map navigation does not edit freight or dispatch. See the linked verification record for current checks and independent acceptance.

[Buyer-approved split delivery](architecture/split-delivery.md) is being verified for 2–4 same-Buyer gates approved before the advance, exact per-drop measurements/receipts, conservative capacity and final receipt through each verified Buyer PIN. [Evidence and release/QA gates](testing/split-delivery-2026-12-12.md) distinguish local verification from shared rollout and hosted/device acceptance.

[Vendor full taxonomy selection](architecture/vendor-taxonomy-selection.md) supports full goods-reference search, keyboard/scroll, cascading product choices, consistent chip removal and Other/custom entry. [Verification](testing/vendor-taxonomy-selection-2026-12-12.md) includes 751 Vendor tests, seven production-build browser journeys and read-only coverage of all 1,464 approved goods on the correct vt-staging target; one referenced Weight test entry is recorded separately. Independent [Rohan QA](https://trello.com/c/ScxwrHis) remains in Review; hosted activation is deferred to 13 December. No migration/env/dependency change.

[Shared Vendor advance review](architecture/vendor-shared-advance.md) is implemented for Checkout and Order Details, with explicit method selection, exact historical/current schedule amounts, fresh-price approval and retained uncertain/confirmed recovery. [Verification](testing/vendor-shared-advance-2026-12-12.md): 745 Vendor tests and 21 production-build Vendor fulfilment browser journeys passed; independent [Rohan QA](https://trello.com/c/steWvtg6) remains in Review. No migration/env/dependency change; hosted activation is deferred to 13 December.

[Repeated whole-consignment pooling](architecture/remaining-route-pooling.md) extends the two-order pilot with saved-packing planning before readiness, remaining-leg capacity, repeated audited revisions and explicit Fleet recovery. Pickup authorization, fixed prices, physical history and individual Buyer receipts remain mandatory. See that document for current verification and rollout status.

The [Vendor contact/freight/fulfilment UI slice](design/shared-ui.md) now reuses shared Button/Input/Alert/Field components. [Verification](testing/vendor-shared-ui-2026-12-12.md): 721 Vendor tests and 19 production-build browser journeys pass, including errors, business switching and pinned desktop/mobile snapshots. Independent Rohan QA remains Review; unrelated local UI controls and hosted acceptance keep their own scope. No dependency/API/migration/env changes.

**12 December product decision:** keep fixed VT platform freight and [retire the optional Vendor Fleet-picker/counter-offer proposal](decisions/0017-retire-vendor-freight-bidding-proposal.md). The old raw UUID input is already absent; this reconciliation changes documentation and task status only. Nine existing carrier-panel regressions pass. Independent [Rohan QA](https://trello.com/c/kKm97dht) remains Review; no bidding implementation or hosted acceptance is claimed.

Vendor Profile now groups saved business pickup/delivery defaults under Operational contacts, distinct from Account/login phone, with authorized explicit edits and truthful load-error/retry/missing states. See [contact architecture](architecture/vendor-shipment-contacts.md) and [controlled verification / independent QA](testing/vendor-profile-contacts-2026-12-12.md). No API, migration, environment or dependency changes; hosted activation remains deferred to 13 December 2026.

[Inline Seller pickup](architecture/vendor-inline-pickup.md) unifies packing review, explicit readiness and Driver pickup PIN on Order Details. Non-secret server timing preserves cooldown across reload; legacy fulfilment links retain other delivery functions. [Verification and independent QA](testing/vendor-inline-pickup-2026-12-12.md) remain separate from hosted acceptance. No migration or environment changes.

[Authoritative order assignment visibility](architecture/order-assignment-visibility.md) now separates current Fleet assignments from retired history, missing display details and seller declarations. The minimal shipment-authorized display function is applied on canonical vt-staging; private roster and Fleet phone visibility remain unchanged. [Verification and independent QA](testing/order-assignment-visibility-2026-12-12.md) distinguish connected fixtures from hosted acceptance.

[Order freight visibility](architecture/order-freight-visibility.md) now separates seller-withheld, unknown, estimated and accepted charges, including actual accepted zero. Shared quote/readiness policy and Vendor labels preserve historical totals while withholding an incomplete current landed total. [Verification and Rohan QA](testing/order-freight-visibility-2026-12-12.md) remain separate from hosted acceptance. No migration or environment changes.

[Order financial scope](architecture/order-financial-scope.md) separates seller goods receivables from buyer whole-order simulation records. Sellers receive no aggregate payment history or invented balance; buyers use exact server readback, and direct-bank records remain separate. [Verification and Rohan QA](testing/order-financial-scope-2026-12-12.md) distinguish controlled checks from independent/hosted acceptance. No migration or environment changes.

[Buyer delivery selection](architecture/buyer-delivery-selection.md) now makes pending cargo explicit and freezes each receipt flow across reorder/refresh. Changed identity closes the old form without selecting another delivery; expiry and late-response guards remain shared with fulfilment. [Local evidence and Rohan QA](testing/buyer-delivery-selection-2026-12-12.md) are separate from hosted acceptance. No migration or environment changes.

[Exact consignment trip resolution](architecture/consignment-trip-resolution.md) selects a unique current association and preserves separate history. Missing/ambiguous trips block receipt writes and buyer tracking instead of choosing an order-first trip. [Verification and independent acceptance](testing/consignment-trip-resolution-2026-12-12.md) remain explicit; no database migration or environment changes.

[Vendor Selling mode and pickup actions](architecture/vendor-workspace-identity.md) now share one capability-validated Dashboard selection and expose own-cargo preparation independently of the saved mode. Buyer freight/payment reads require the actual buyer business. [Local verification and independent Rohan QA](testing/vendor-selling-pickup-2026-12-12.md) remain distinct from hosted activation. No API/schema/env changes.

[Unfinished dispatch recovery](architecture/unfinished-dispatch-recovery.md) restores the authoritative saved schedule, resumes the existing trip and provides explicit audited changes for unassigned/unrouted plans. [Verification and independent acceptance](testing/unfinished-dispatch-recovery-2026-12-12.md).

[Long-route geometry and dispatch recovery](architecture/road-geometry-limits.md) preserves provider lines, bounds payloads, upgrades summary caches and retains truthful Fleet failure guidance. [Verification and independent acceptance](testing/long-route-geometry-2026-12-12.md).

[Scoped session budgets and focus recovery](architecture/session-read-budgets.md) isolate app session reads, preserve strict OTP guards and coalesce browser bursts. A 429 pauses verification with timed retry and hidden retained drafts; independent [Rohan acceptance](https://trello.com/c/FkgIVZIV) remains in Review.

[Listing packing version corrections](testing/packing-version-correction-2026-12-12.md) add explicit version adoption, physical/unit review and early acceptance/checkout load errors. Historical snapshots stay pinned; actual participant correction and hosted acceptance remain in [Rohan QA](https://trello.com/c/uOmerNLK).

[Driver full-app Hindi/English localization](testing/driver-app-localization-2026-12-12.md) extends the existing saved language preference to all routes and shared presentation, with typed copy, original business data, stable machine codes and guarded metadata/notifications. Independent [Rohan device/visual QA](https://trello.com/c/mnygfja0) remains in Review.

[Email branding verification —12December](testing/email-branding-2026-12-12.md) records consistent email-product precedence, structured sender display, secret-safe configuration checks, the r2 handoff and fresh controlled SMTP self-inbox receipts. Independent [Rohan QA](https://trello.com/c/hP70WDdO) and hosted API/worker activation remain separate.

[Vendor multi-item RFQs](architecture/vendor-multi-item-rfqs.md) now preserve
every requested/quoted line, support complete mixed-unit supplier forms and exact
paise comparison, and retain Buyer-only award and existing booking gates.
[Local verification and Rohan QA](testing/vendor-multi-rfq-2026-12-12.md) remain
distinct from hosted acceptance. No API/schema/env change is required.

The [Vendor Query follow-up](testing/vendor-query-migration-2026-12-12.md)
migrates freight readiness and direct lookups, shares scoped cart additions and
guards profile/agreement/freight and operational decisions with non-retrying
mutations. Failed refresh retains confirmed freight while blocking stale writes;
old actor completions cannot refresh a replacement view. Independent
[Rohan QA](https://trello.com/c/BXtKSFQh) and hosted acceptance remain separate.

**12 December superseding cleanup:** [project identifier cleanup](operations/project-identifier-cleanup-2026-12-12.md) removes retired-name compatibility and normalizes historical source under exact checksum lineage. Local private Storage now uses the verified canonical bucket. Earlier compatibility descriptions below are dated history; they do not establish current aliases, deployed resource names or a completed hosted/native cutover.

[Android identity migration and rollback](operations/android-identity-migration.md) now defines the current package/EAS/storage/QR boundaries, safe old-outbox reconciliation and a read-only installed-version collector. Storage migration/logout races and credential-copy failure paths are covered by controlled tests. Independent installed-build, deep-link and FCM acceptance remains with Rohan; no physical-device cutover is claimed.

[Profile-confirmed cargo readiness](architecture/profile-confirmed-readiness.md) derives saved physical totals after explicit Seller confirmation, with shipment-only edits, atomic assigned-capacity checks and separate Driver measurement provenance. Legacy measured readiness remains available; physical packages have no invented legacy-equivalent conversion. Migrations183–185 are applied; independent Rohan/hosted acceptance remains separate.

[Vendor contact completion](testing/vendor-contact-completion-2026-12-12.md) now requires a normalized Indian mobile at setup and safely resumes only the selected business’s permitted contact kinds. Existing Profile/Checkout/Order contacts and Driver projections are verified locally; [Rohan QA](https://trello.com/c/ir1S7rBS) and hosted/device acceptance remain separate.

[Admin review queues](architecture/admin-review-queue-navigation.md) now order newest registered/submitted first on the server, search across pages and open exact document previews with queue context preserved. No migration/env change; independent [Rohan QA](https://trello.com/c/AT8U9daF) and13December hosted acceptance remain separate. [Evidence](testing/admin-review-queues-2026-12-12.md).

[Vendor action guidance](architecture/vendor-action-guidance.md) restores checkout, packing, staging and dispatch prerequisites after flow rewrites. Busy/uncertain/stale states, null pickup blockers, cooldown and consent have visible associated help. [Local tests and independent QA](testing/vendor-action-guidance-2026-12-12.md) are separate from hosted release; no migration or env changes.

[Vendor operational gates](architecture/vendor-operational-gates.md) implements saved gates, live autocomplete, interactive map/manual fallback and the remaining address surfaces. RFQ pickup gates now persist and their versions are checked at conversion. Canonical migrations 181/182 are applied; no env changes. [Local evidence and Rohan QA](testing/vendor-operational-gates-2026-12-11.md) remain separate from hosted activation on 13 December.

[Shared API runtime cutover](operations/shared-runtime-cutover.md) now rejects the old runtime login and checks actual restricted-role/document permissions before serving. Local/team configuration is verified; hosted activation and independent Rohan acceptance remain separate.

[Trade Chat messenger restoration](architecture/trade-chat-messenger-layout.md) restores viewport-constrained conversations/messages, a visible composer/action area, scoped per-thread drafts and optional details while preserving current green styling, complete negotiated terms, revision safeguards and checkout rules. Independent hosted/device QA remains separate.

[Vendor focus revalidation](testing/vendor-focus-refresh-2026-12-11.md) now preserves the current authorized view, drafts, Query cache and active request generation. Cold/selection/error recovery stays blocking; real actor/business/permission changes still clear private scope. Independent Rohan/hosted acceptance remains open.

[Unified KYC and vehicle review](architecture/unified-review-workspace.md) implements one Admin workspace, explicit final approval, and Fleet/Driver overall status with current rejection reasons and document detail. The same independent Admin can review and approve. Migrations 179/180 are applied after 178; no new env keys. [Controlled verification and Rohan acceptance](testing/unified-review-workspace-2026-12-11.md) remain distinct from the 13 December hosted gate.

[Admin audit remediation](operations/admin-remediation-2026-12-11.md) implements the 16 findings: fixed-roster migration 177 applied, session/retry safeguards, e-way and rating Review Desk, linked records, operations, internal triage and responsive/URL-backed workflows. Four intended roster entries are active; two ordinary Admin identities are currently verified, while Super Admin enrollment and real SMTP/hosted acceptance remain independent. [Rohan’s QA](https://trello.com/c/yUYTEYGn) remains open.

[Fleet focus revalidation](testing/fleet-focus-refresh-2026-12-11.md) now preserves mounted forms, Query cache and request generation for unchanged authorized identity, while keeping cold initialization, real boundary cleanup and the pending OTP fix. Independent physical tab/app/DevTools acceptance remains on Rohan's QA card.

**Current implementation disposition — 11 December:** the 12 implemented cards and infrastructure bridge were closed on Lakshay’s explicit instruction; independent Rohan QA remains separate. The latest [Admin audit](operations/admin-audit-2026-12-11.md) records the original 16 findings, now addressed by the remediation above, including excess fixture roster access, failed logout, stale private UI and missing review workflows. [Rohan’s audit QA card](https://trello.com/c/yUYTEYGn) is in Review. The audit itself was documentation; remediation is tracked separately above. Hosted release and legacy retirement remain gated for 13 December; see the [documentation audit](operations/documentation-audit-2026-12-11.md).

[Fleet pending OTP regression](testing/fleet-pending-otp-2026-12-11.md) preserves the email through unauthenticated focus/restore and reload while retaining private cleanup and explicit logout. See the [current In Progress review](operations/in-progress-review-after-otp-2026-12-11.md) for implementation versus independent acceptance.

[Prayaan infrastructure compatibility](operations/prayaan-infra-cutover.md) is applied through 176: exact restricted-role grants and integrity guards, one physical ledger with old-name view, dual Realtime claims, renamed worker/Vault and verified private-object copy. Local runtime uses the new role; shared bucket writers/hosted env and final legacy retirement still require the coordinated release.

[Environment-driven product branding](architecture/app-branding.md) uses configured Prayaan names with VT fallbacks, compatible app-local storage/QR changes and separate native/hosted acceptance. The database/runtime/worker bridge is applied; shared Storage writers and hosted
values remain on their coordinated cutover.

[Vendor validated identity](testing/vendor-workspace-identity-2026-12-11.md) now covers canonical account/business resolution, partial capabilities, scoped sessions/proxy, account-change races and immediate logout cleanup. Independent real sign-in and three-app acceptance remain open.

[Vendor packing management](testing/vendor-packing-management-2026-12-11.md)
adds immutable profile revision, confirmed archive, explicit relinking and pinned
saved-plan totals, with scoped late-response protection and independent Rohan QA.

[Current negotiation acceptance](testing/vendor-negotiation-acceptance-2026-12-11.md)
covers participant HTTP/RLS, mixed-unit counters, inbox retry, delayed workspace
replies and browser evidence; independent real-account QA remains open.

The [current local pooling repeat](testing/pooling-local-repeat-2026-12-11.md) refreshes HTTP/RLS fixtures for Admin approval and linked packing, with independent app/device acceptance still required.

Dispatch [explicit review confirmation](architecture/dispatch-review-confirmation.md)
replaces the mandatory20-character note with an unchecked checkbox and optional
text. Schedule editing is collapsed with visible effective values. Migration174
is applied; source172's exact applied bytes are restored without ledger changes.
[Local/connected evidence](testing/dispatch-review-confirmation-2026-12-11.md)
remains separate from Rohan's real dispatch/hosted acceptance.

The [Fleet advisory fit client](architecture/fleet-advisory-vehicle-fit.md) now
displays current static/window reasons in request detail and vehicle selection.
Ordinary continuation requires a current passing candidate; travelling pilot
previews reject unknown/negative/mismatched capacity. [Local evidence](testing/fleet-advisory-fit-2026-12-11.md)
does not establish a reservation or finish general qualified invitations.

The [Fleet workspace identity client](architecture/fleet-workspace-identity.md)
now uses the authorized Fleet projection for Header, protected routes and
business IDs, with explicit ambiguous/denied/retry states and stale-account
guards. [Local checks and independent acceptance](testing/fleet-workspace-identity-2026-12-11.md)
remain distinct from hosted cross-app QA. The [scoped Fleet session companion](architecture/fleet-scoped-sessions.md)
now implements fixed auth paths/headers, Fleet-only proxy cookies, late-result
guards and immediate private logout cleanup with retry. [Local and connected evidence](testing/fleet-scoped-sessions-2026-12-11.md)
does not claim real browser/native acceptance.

Current Driver/Vehicle verification is [Admin-only](architecture/admin-entity-verification.md): current independent document reviews plus explicit entity approval, mandatory reason/audit, stale-revision guards and no Fleet/Driver self-approval. Applied migrations 172/173; matching hosted/device acceptance remains separate.

The [Fleet freight display](architecture/fleet-freight-display.md) now retains
exact paise/current status, suppresses stale/missing totals and provides the
pricing-page handoff. The approved fixed-price pilot continues to supersede
the old required carrier bid form. [Local checks and independent QA](testing/fleet-freight-display-2026-12-11.md)
remain distinct from hosted acceptance and real payment.

The [Active Trip action cleanup](testing/driver-active-actions-2026-12-11.md)
removes redundant direct execution shortcuts while retaining guarded navigation
and compact e-way/report/SOS access for single and pooled trips. Independent
Android acceptance remains on Rohan's QA handoff.

The [Pooled Route UI](testing/driver-pooled-ui-2026-12-11.md) uses the native
design system throughout, including shared six-box seller/buyer codes with
readiness/busy editing guards. Local behavior checks preserve the execution
contract; installed Android layout/keyboard QA remains independent.

The [Driver identity client](architecture/app-identity-context.md) now uses scoped
OTP/session/logout, validates real enrolled Driver/session/dashboard identity,
and rejects cold restoration that would take over a newer login. Logout and
account switching isolate private state and preserve the original Driver's
outbox without cross-account replay. [Local verification](testing/driver-identity-2026-12-11.md)
does not certify installed Android or simultaneous web/native acceptance;
All three scoped client implementations are present; real cross-app acceptance remains open.

The [12 December Driver enrollment follow-up](testing/driver-enrollment-boundaries-2026-12-12.md)
closes stale active-partition and local KYC cleanup gaps on failed restoration.
Unverified queue reads/writes are blocked without deleting the original outbox;
retryable failures retain credentials. Independent installed-device QA remains open.

The [transport-request freight projection](architecture/transport-request-freight.md)
now shares deterministic current-price selection between list/detail, preserves
exact paise, includes planning provenance and blocks retained stale pool detail
links. Booking already derives conservative cargo/road prices from linked
packing; no density fallback or provider call on GET is added. The historical
bidding/discovery proposal remains outside the approved pilot. See
[controlled verification and independent acceptance](testing/transport-request-freight-2026-12-11.md).

The [Admin Document Review client](architecture/admin-document-reviews.md) adds
the submitted Driver/vehicle queue, private image/PDF preview and independent
manual decisions using the existing staff-only API. Four approved staff with Lakshay alone as Super Admin remains the policy; the later Admin audit above identifies live roster drift. No official authenticity or
hosted sign-in acceptance is claimed; see [local verification](testing/admin-document-reviews-2026-12-11.md).

The [Vendor direct-bank UI](architecture/vendor-direct-bank.md) now connects private versioned beneficiaries, direct-bank checkout, exact freight-price consent, per-Seller/carrier instructions, payer claims, payee credit, disputes/reversals/private receipts and server release. It closes the simulated-advance-only price-approval and post-release carrier-instruction gaps without relaxing pickup or settlement rules. [Controlled verification](testing/vendor-direct-bank-2026-12-11.md) is separate from Rohan’s independent QA and unavailable real-bank acceptance; hosted checks remain13December.

The [In Progress completion audit](operations/in-progress-audit-2026-12-11.md) reviewed all19 implementation cards.18 have merged code, affected checks, current docs and assigned Rohan QA handoffs; the direct-bank Vendor UI was the remaining implementation at that audit; the subsequent implementation is recorded below. Fresh clean-source frontend/API suites, all workspace types,15 connected DB cases and25 Chromium journeys passed. Installed withdrawal and the exact catalogue/order incident paths now have stricter assertions. Implementation closure is distinct from independent hosted/device/bank/official-document acceptance.

Fleet duplicate vehicle registration now reaches the plate field and banner with consistent safe guidance, preserved values, focus/error association and corrected retry. Typed HTTP errors retain code/field metadata; unrelated failures are not called duplicate plates. [Evidence](testing/fleet-duplicate-registration-2026-12-11.md) distinguishes local transport/form checks from Rohan's browser/mobile acceptance.

The [Vendor party e-way UI](architecture/vendor-party-eway.md) now records Seller applicability and authorized generator selection, private upload/completion, history, cancellation reports and evidence download on order/fulfilment. Version guards and scoped recovery prevent stale/unknown writes from becoming false readiness. [Controlled Storage/RLS evidence](testing/vendor-party-eway-2026-12-11.md) is synthetic; real official-bill and independent acceptance remain pending and e-way enforcement stays unchanged.

The [private Vendor shipment-contact implementation](architecture/vendor-shipment-contacts.md) adds explicit operational-phone onboarding/defaults, confirmed receiver propagation through direct/offer/RFQ checkout and owner-only active booking corrections with pinned readback. Contacts remain separate from geographic gates and public catalogue fields. [Controlled evidence](testing/vendor-shipment-contacts-2026-12-11.md) proves contact persistence/authorization; matching-schema/device acceptance remains independent.

The [complete negotiated-products implementation](architecture/vendor-negotiated-products.md) preserves every versioned line, exact accepted terms and mixed units, pins response consent and uses only server payment receipts with explicit simulation labels. Proposer-withdrawal migration 171 is applied on canonical VT; matching application artifacts and independent QA remain required. [Evidence](testing/vendor-negotiated-products-2026-12-11.md) separates implementation checks from release acceptance.

The [Vendor wholesale slice](architecture/vendor-wholesale.md) now displays authoritative sale units/current versus purchased pack declarations, explicit canonical unit comparison, scoped optimistic pack edits, honest landed-cost components and reviewed atomic reorder. [Local evidence](testing/vendor-wholesale-2026-12-11.md) includes controlled real HTTP/RLS tests; shared migration recovery is complete; independent acceptance remains separate.

The [RFQ/negotiation mandi comparison](architecture/trade-mandi-reference.md) now uses actual linked-lot or explicit canonical selection, truthful government min/modal/max/freshness and read-only trade-price separation. [Local controlled fixtures](testing/trade-mandi-reference-2026-12-11.md) do not expand the earlier single reviewed live mapping or claim hosted/provider activation for all commodities.

The [Vendor packet panel](architecture/vendor-consignment-documents.md) now covers all document kinds/history, private downloads and open-to-print on order detail and fulfilment, replacing the narrower e-POD-only widget. The new scoped PDF endpoint prints one authorized cargo. [Local evidence](testing/vendor-documents-2026-12-11.md) does not claim official LR/tax-invoice issuance, government e-way verification, real printer/device or hosted acceptance.

The [Vendor weight-review implementation](architecture/vendor-weight-variance.md) adds per-consignment measurements, policy versions, signed variance/provenance/evidence references and explicit policy/adjustment approval/dispute UI. Existing private photo permissions and financial totals are unchanged. Local controlled tests and the canonical real weight HTTP/RLS workflow are separate from [independent browser acceptance](testing/vendor-weight-variance-2026-12-11.md).

The [Vendor verified reviews slice](https://trello.com/c/WBLEn0Wg) adds completed-consignment submission/audited edits, owner-only current review/moderation state, private history and published Buyer/Seller profile summaries. Its additive eligibility projection changes no database policy/schema and retains immediate publication plus server-owned 14-day edit limits. The connected canonical HTTP/RLS fixture verifies hidden-owner recovery, Seller visibility, unrelated-owner denial and closed edits; broader catalogue/order deployment requires matching application artifacts after the completed schema recovery. See [the current evidence](testing/vendor-reviews-2026-12-11.md); Rohan acceptance remains independent.

The [Vendor upfront checkout client](https://trello.com/c/kvrbllcH) implements pinned-gate authoritative preview, Goods + Freight = Total, one explicitly approved simulated 20%-of-total advance, exact current version/quote consent and stable retry/readback. Accepted offers and awarded RFQs confirm the real Buyer gate and open a priced order directly; old cart links hand off without standard-price substitution. Historical schedules and later freight reapproval remain separate. See [client evidence](testing/vendor-upfront-checkout-2026-12-11.md). Shared migration recovery is complete; hosted deployment and independent Rohan QA remain pending; no real bank settlement is claimed.

The [Vendor listing packing client](https://trello.com/c/Ri4NGGO7) implements required multiple profile/default selection, inline measured metric profile creation, fresh-revision listing link replacement and select-only order packing from authorized item-linked versions. Business/unit changes cannot reuse another scope’s draft, stale revisions block saving, and no ad-hoc profile creation remains on Orders. [Client verification](testing/vendor-listing-packing-2026-12-11.md) is separate from the upfront checkout client evidence, coordinated shared migrations and Rohan’s independent connected/device QA.

**Shared database rollout completed (11 December):** canonical `vt-staging` in `tester` / `akshaytester5280@gmail.com` now has all tracked migrations through `20261211017100`, including the earlier Fleet gap. The external listing-default row retains its original checksum and timestamp under a narrowly pinned, live-effect-verified provenance exception; its original SQL remains unavailable. No other history was rewritten. Installed-schema unloading and listing/checkout HTTP/RLS regressions passed. See [rollout evidence and limits](operations/migration-rollout-2026-12-11.md). Matching application artifacts are required; Vercel deployment/acceptance stays deferred to 13 December.

The [actual-loaded delivery card](https://trello.com/c/6Gmnqz1H) has migration 170 applied. UNLOAD compares actual loaded items, weight and packages; exact unloading reaches receiver handover while preserving the pickup review. Transit discrepancy still blocks. The [installed-schema runtime-RLS regression](testing/unload-variance-2026-12-11.md) passed without replacing the receipt function. Independent Android/media/channel acceptance remains on Rohan’s QA card; commercial variance is not auto-approved.

The [10 December full verification](testing/full-verification-2026-12-10.md)
records a dated whole-project pass, not a verification of later merges.
Subsequent [mandi PR #431](https://github.com/LaKsHaY5280/vt/pull/431)
and [app-session PR #432](https://github.com/LaKsHaY5280/vt/pull/432)
are merged. The configured VT database was checked as Supabase project
`aqziacloliklfqxvtzjj` in `tester` and migrated through `20261211017100`.
The table below remains the earlier implementation baseline.

**Pooling baseline: 10 December 2026, [PR #420](https://github.com/LaKsHaY5280/vt/pull/420)
merged to `main` at `5ce5d503`.** The later Fleet cargo-identity guard merged in
[PR #423](https://github.com/LaKsHaY5280/vt/pull/423). This page reports checked-in
code and dated local checks. A Vercel deployment or installed Driver build may
still run a different revision; verify each artifact before release.

## Fleet canonical-road rollout

The [operating-area and dispatch rollout](architecture/fleet-operating-corridors.md)
adds confirmed operating-base/corridor editors, explicit booked stop/leg order,
provider-only request/trip geometry and printable provenance, and exact partial
write recovery. [Local evidence](testing/fleet-canonical-road-rollout-2026-12-10.md)
includes real runtime RLS HTTP/SQL fixtures and controlled Chromium owner/member
acceptance. Independent QA remains separate.

**Migration 167 is applied**; use matching API/Fleet
artifacts on 13 December; its index change is incompatible with an older API's
city-pair upsert. The database rollout is complete, but current hosted builds
are not certified as containing this implementation. See the [release procedure](deployment/README.md).

## Current implemented slice

The [booked-gate workflow](architecture/booked-gate-corrections.md) adds
Vendor/Fleet review screens, owner-approved pickup/destination corrections,
atomic route/freight/e-way invalidation and versioned legacy-route reset.
Changes after handover/loading are blocked. See the
[dated verification and separate QA gates](testing/booked-gate-corrections-2026-12-10.md).

VT has four clients (Vendor, Fleet, Driver, internal Admin) and one Express API
in a single npm workspace. SQL migrations are the database authority; the
restricted runtime role, actor context and RLS protect business requests.

The [pooled-freight workflow](domain/pooled-freight.md) includes canonical goods,
versioned gate and packing snapshots, fixed Buyer-approved platform freight and
provider-derived road provenance. Repeated whole-consignment insertions use the
remaining saved route with versioned preview and atomic capacity checks. Explicit
15-minute capacity holds and atomic booking are implemented; advisory invitations
do not reserve capacity. Same-Buyer split deliveries use two to four approved
stops finalized before the advance. Arbitrary multi-Buyer splitting and
truck-certified routing remain outside this release.

Seller handovers, measured loading/unloading, private proof and receipt codes
are saved per consignment/drop. Final delivery follows verified final-drop receipt;
there is no extra Buyer email-confirmation action. Driver correction preserves
original measurements and does not substitute for Fleet shortage approval.
SQLite replay supports the documented queued mutations; sensitive actions retain
explicit online requirements. Legacy carrier-quote APIs remain available without
requiring a Fleet bid in the fixed-freight flow.

## Latest recorded checks

The [13 December remediation](operations/review-remediation-2026-12-13.md)
records the current local verification, safety guards and unresolved external gates.

| Check                                                                     | Result                   | Boundary                                               |
| ------------------------------------------------------------------------- | ------------------------ | ------------------------------------------------------ |
| API units                                                                 | 747 tests / 127 files    | Synthetic providers, non-serving loopback SQL          |
| Driver                                                                    | 414 tests / 61 suites    | Mocked native environment                              |
| Fleet                                                                     | 582 tests / 86 files     | Components/adapters                                    |
| Vendor                                                                    | 753 tests / 103 files    | Components/adapters                                    |
| Shared UI and DB-target guard                                             | 5 tests each             | Local deterministic checks                             |
| Fleet/Vendor Chromium                                                     | 102/102                  | Controlled production-build browser fixtures           |
| Admin Chromium                                                            | 57/57                    | Controlled production-build browser fixtures           |
| Selected PostgreSQL/HTTP/RLS                                              | 19/19 across eight files | Disposable loopback database, restricted runtime role  |
| Workspace types and available linters                                     | Pass, zero lint warnings | Narrow documented native/Jest require-style exceptions |
| API and three Next builds                                                 | Pass                     | Local artifacts                                        |
| Android JS/Hermes export                                                  | Pass                     | Does not establish physical-device behavior            |
| Contracts, env, versions, localization, lock dry run, history secret scan | Pass                     | Does not establish hosted/provider acceptance          |

The configured canonical database is through migration198. No schema migration
was added by this remediation. Older results remain dated evidence in the
[9 December execution record](testing/pooling-e2e-results-2026-12-09.md) and
[baseline project review](operations/project-review-2026-12-13.md).

## Current release and product gaps

The official OGD variety-wise feed is locally configured with a server-only
key. A normal 50-row Wheat/Madhya Pradesh request and the mapped API route
returned live records; one reviewed mapping and manually triggered refresh snapshot
were saved in the verified VT database. Vendor has a mapped-reference panel.
The [mandi handoff](api/mandi-reference-handoff.md) records the source and
limits. Vercel rejected environment updates with an account fair-use block;
hosted feed configuration and [Rohan's QA](https://trello.com/c/FiNGbErl)
remain unverified. On 13 December the configured worker/API host returns
HTTP402 DEPLOYMENT_DISABLED; the release gate remains open. Other commodities/states are not yet mapped.

The API now supports separate Vendor, Fleet and Driver auth paths, cookie names,
server-recorded session scope and independent app logout. A connected fixture
proved three sessions for one person and scoped logout. Vendor, Fleet and Driver
clients have now migrated, with independent signed-in browser/native acceptance
pending.
The [session handoff](architecture/app-identity-context.md),
[dated API check](testing/app-session-api-2026-12-10.md) and three client
cards cover migration. [Rohan's cross-app QA](https://trello.com/c/cumHmAg1)
needs matching clients and hosted/native evidence. The API card is Done for its
merged implementation; it does not certify end-to-end app isolation.

- Exact-revision signed-in hosted Vendor/Fleet/Admin and native end-to-end
  acceptance remain unverified by these local checks. Provider/account access
  failures in earlier reports must be rechecked, not assumed permanent or fixed.
- Physical camera/GPS, background behavior and push delivery require real-device
  evidence. Firebase/FCM configuration must be supplied by an authorized project
  member before claiming Android push works.
- Real-inbox sign-in, milestone messages and confirmed e-POD email delivery need
  controlled inboxes. Synthetic sender mocks are not proof of SMTP receipt.
- Repeated whole-consignment pooling is implemented. Same-Buyer split delivery is implemented under its separate before-advance policy; arbitrary multi-Buyer splits, globally optimal insertions and truck-certified routing remain outside it. Physical fit still needs Fleet judgement.
- Explicit capacity holds and atomic booking are implemented; invitations remain
  advisory until the explicit booking action. Independent hosted/native QA remains
  separate from local concurrency evidence. App-scoped simultaneous client-session
  acceptance remains described in [identity context](architecture/app-identity-context.md).
- Driver correction is not Fleet approval of a real shortage. Measured quantities,
  exceptions and final approval need independent participant acceptance.
- Outbox/worker health, notification delivery, backups/restore, abuse controls
  and provider quotas require environment-specific release checks. Admin entity review remains nonofficial;
  subscription/payment paths and statutory documents retain their separate labels;
  direct-bank records do not establish bank settlement.

## Release target and historical evidence

[ADR 0007](decisions/0007-one-vt-release-target.md) describes the one configured
VT target. `staging` is a Git/Vercel mechanism, not proof of an independent test
or production database. Use [deployment](deployment/README.md) to verify current
project settings, migration head, origins, artifact revision and workers.

Earlier audits are preserved as dated evidence: [2 December](operations/verification-audit-2026-12-02.md),
[4 December docs](operations/documentation-audit-2026-12-04.md),
[6 December project audit](operations/full-project-audit-2026-12-06.md),
[admin hosting/access](operations/admin-dashboard-audit-2026-12-06.md), and
[Android builds](operations/driver-device-testing.md). The 4 December record
reported disabled GitHub Actions/account budget constraints; workflow files and
local passes alone do not establish today's hosted Actions or branch-protection
state. Recheck those settings before release.

Use the [testing matrix](testing/README.md), [full manual journey](testing/pooling-account-to-delivery.md),
[release checklist](team/release-checklist.md) and [documentation audit](operations/documentation-audit-2026-12-09.md).

## Vendor seller fulfilment rollout

[PR #440](https://github.com/LaKsHaY5280/vt/pull/440) is merged at `23ab8e648521c02ac523226e22a748d16d800eba`; local acceptance does not imply a deployed revision.

The [operational workflow](architecture/vendor-seller-fulfilment.md) now connects measured seller readiness, on-site carrier-code prerequisites, seller self-dispatch settings/transport/proof, and independent per-consignment buyer email sign-off. Direct-bank goods credit works without a fabricated legacy receipt; pooled sibling progress does not mark other cargo picked up. See the [dated evidence and remaining QA](testing/vendor-seller-fulfilment-2026-12-11.md). No migration is added; hosted acceptance remains deferred to 13 December.

## Listing packing foundation

The [version-pinned listing packing contract](api/listing-packing-handoff.md) merged in [PR #442](https://github.com/LaKsHaY5280/vt/pull/442) at `37bb84312b7f4501539ccf68b39b73d2bcf8d33c` for the newly prioritized upfront-checkout API and Vendor cards. Migration 168 is applied; use the merged matching listing and checkout clients. [Local verification](testing/listing-packing-2026-12-11.md) covers the API/DB foundation, not independent QA or completion of the dependent UI/preview/payment release.

## Upfront checkout freight API rollout

The P0 [API card](https://trello.com/c/veZB19VL) merged in [PR #444](https://github.com/LaKsHaY5280/vt/pull/444) at `4c3628977edc61d12f441c3587f742fc3faf8005`: authorized standard-price preview, automatic packing/road-price attachment for standard/offer/RFQ bookings, versioned 20%-of-total schedule, exact current-total/quote consent and atomic simulated advance/quote acceptance/OPEN release. Controlled runtime-RLS HTTP checks cover immediate Fleet visibility, outsider denial, packing changes, reprice/reapproval and duplicate conversion/payment. See [the workflow](architecture/upfront-checkout-freight.md) and [dated evidence](testing/upfront-checkout-freight-2026-12-11.md), including 308 API unit tests, all seven typechecks and API build. Migrations 167–171 are applied; installed-schema listing/checkout verification passed. Matching application deployment and independent hosted acceptance remain separate. Rohan QA and Lakshay's approval to move the original In Progress card to Done remain independent. No real bank settlement is claimed.
[Verified local environment handoff](testing/environment-handoff-2026-12-11.md) covers all five apps with consistent ports, 91 current variables, AES-256 verification, canonical owner/runtime targets and Windows-protected password storage. Use the 11 December r2 archive; hosted/device acceptance remains separate.
