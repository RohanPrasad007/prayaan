# Testing and quality gates

[Admin Staff Access verification](ux/admin-staff-access/verification.md) covers
revoke/activate, exact lost-response replay, failed readback without duplicate
grants, wrong/missing accounts, fixed Super admin, role retirement and axe layouts.

[Admin Audit verification](ux/admin-audit/verification.md) covers original events,
directory failure, timestamp rollover, pagination, empty/error recovery, denied
Admin access and keyboard/responsive/axe fixtures.

[Admin Operations verification](ux/admin-operations/verification.md) covers stale
observation retirement, safe metadata, jobs/outbox distinctions, bounded recovery,
denied staff and responsive/axe fixtures.

[Admin exact lookup verification](ux/admin-exact-lookup/verification.md) covers
not-found retry, wrong-type replies, uppercase UUID, retired requests, safe
workspace return and responsive/axe fixtures.

[Admin Records verification](ux/admin-records/verification.md) covers supported
search types, business-name results, bounded context, missing links,
exact paise, source/locale preservation and responsive fixtures.

[Admin case workspace verification](ux/admin-case-workspace/verification.md)
covers source-versus-internal status, scoped business search, three case kinds,
internal-only notes, readback failure and responsive/axe evidence.

[Admin rating moderation verification](ux/admin-rating-moderation/verification.md)
covers hide/restore versions, conflict and replay safeguards, original review
preservation and long-text responsive/axe fixtures.

[Admin party e-way verification](ux/admin-eway-review/verification.md) covers
applicability/version/expiry/independence blockers, private evidence, readable
history, exact retries and responsive before/after fixtures.

[Admin document queue/detail verification](ux/admin-document-queue/verification.md)
covers exact Driver/vehicle document journeys, safe invalid-reference returns,
recorded-review versus final-approval context and responsive/axe evidence.

[Admin workspace verification](ux/admin-entity-workspace/verification.md) covers
document/checklist focus, draft retention, preview validity, final blockers,
existing approval/retry guards and responsive before/after evidence.

[Admin Driver/vehicle queue verification](ux/admin-entity-queue/verification.md)
records progress validation, exact document navigation, filter/locale recovery,
responsive/axe checks and separate independent acceptance.

[Admin Review Desk verification](ux/admin-review-desk/verification.md) records
65 passing browser scenarios, restricted return-context checks, responsive/axe
evidence and independent hosted/fluent acceptance still required.

[Admin Overview verification](ux/admin-overview/verification.md) records
snapshot validation, stale/unknown versus healthy states, queue drilldowns,
scope/retry/locale checks and before/after responsive evidence.

[Admin sign-in and denied-access verification](ux/admin-login-access/verification.md)
records focused browser tests, language/type/lint checks, before/after evidence
and separate live challenge, SMTP and hosted staff acceptance.

[Driver GPS and connectivity verification](ux/driver-gps-connectivity/verification.md)
records 577 passing tests, typecheck/lint/export, controlled before/after previews
and independent Android, offline/reconnect and fluent acceptance still required.

[Vendor and Driver integration review](vendor-driver-pr-merge-2026-12-14.md)
collects the existing redesign PRs and their combined verification and limits.

The [follow-up review](../operations/project-review-followup-2026-12-13.md)
records access-change replay, full-inbox counts/pagination, redirect isolation,
fresh 198-file migration replay and the remaining legacy integration failure.
See [API project boundaries](api.md) for controlled versus live Storage checks.

[13 December review remediation](../operations/review-remediation-2026-12-13.md) records 2,506 local tests, 159 Chromium checks, 19 isolated database checks, test-project isolation, PIN import and the unresolved hosted-worker gate.

[Party-supplied e-way packet files](../architecture/party-eway-packet-files.md) now open/download as validated PDF, PNG or JPEG in Fleet and Driver, with exact packet identities, expiry and scoped offline handling. [Verification and independent QA](../testing/party-eway-packet-files-2026-12-13.md) distinguish local fixtures from hosted/native acceptance. No migration or environment changes.

[Fleet split and consignment progress](../architecture/fleet-split-progress.md) now joins planned/actual stop order, measured cargo by load/leg, proof, receipts, readiness delays and exceptions in Assignment Details. [Local verification and independent QA](../testing/fleet-split-progress-2026-12-13.md) preserve scope/version and hosted/native evidence boundaries. Migration198 adds a narrow owner-only stop-proof lookup; no environment changes.

[Fleet remaining-stop replanning](../architecture/pooled-route-replanning.md) now supports explicit outstanding-stop order, exact versioned preview/claim, completed/current-stop protection and renewed Fleet review. Passenger-car routing limitations are explicit. [Local verification and independent QA](../testing/pooled-route-replanning-2026-12-13.md) remain separate from hosted/native acceptance. No migration or environment changes.

[Vendor full taxonomy verification](vendor-taxonomy-selection-2026-12-12.md) records complete reviewed goods coverage, referenced test data, listing/custom/filter regressions, browser journeys and independent Rohan QA.

[Shared Vendor advance verification](vendor-shared-advance-2026-12-12.md) covers explicit method/price approval, exact historical amounts, account retirement, duplicate/lost-response recovery and production-build mobile/keyboard journeys; independent Rohan acceptance remains separate.

[Repeated remaining-route pooling verification](remaining-route-pooling-2026-12-12.md) covers early planning, release/replan, three-cargo HTTP/RLS journeys and desktop/mobile recovery. Independent Rohan QA remains separate from these controlled checks.

[Scoped session budgets and focus recovery](../architecture/session-read-budgets.md) isolate app session reads, preserve strict OTP guards and coalesce browser bursts. A 429 pauses verification with timed retry and hidden retained drafts; independent [Rohan acceptance](https://trello.com/c/FkgIVZIV) remains in Review.

[Listing packing version corrections](packing-version-correction-2026-12-12.md) add explicit version adoption, physical/unit review and early acceptance/checkout load errors. Historical snapshots stay pinned; actual participant correction and hosted acceptance remain in [Rohan QA](https://trello.com/c/uOmerNLK).

[Driver full-app Hindi/English localization](driver-app-localization-2026-12-12.md) extends the existing saved language preference to all routes and shared presentation, with typed copy, original business data, stable machine codes and guarded metadata/notifications. Independent [Rohan device/visual QA](https://trello.com/c/mnygfja0) remains in Review.

[Email branding verification —12December](email-branding-2026-12-12.md) records consistent email-product precedence, structured sender display, secret-safe configuration checks, the r2 handoff and fresh controlled SMTP self-inbox receipts. Independent [Rohan QA](https://trello.com/c/hP70WDdO) and hosted API/worker activation remain separate.

[Android identity migration and rollback](../operations/android-identity-migration.md) now defines the current package/EAS/storage/QR boundaries, safe old-outbox reconciliation and a read-only installed-version collector. Storage migration/logout races and credential-copy failure paths are covered by controlled tests. Independent installed-build, deep-link and FCM acceptance remains with Rohan; no physical-device cutover is claimed.

[Profile-confirmed cargo readiness](../architecture/profile-confirmed-readiness.md) derives saved physical totals after explicit Seller confirmation, with shipment-only edits, atomic assigned-capacity checks and separate Driver measurement provenance. Legacy measured readiness remains available; physical packages have no invented legacy-equivalent conversion. Migrations183–185 are applied; independent Rohan/hosted acceptance remains separate.

[Vendor contact completion — 12 December](vendor-contact-completion-2026-12-12.md) records required setup phone, partial/lost response recovery, Profile/booking separation, connected API and mocked Driver dialer evidence.

[Admin review queues —12December](admin-review-queues-2026-12-12.md) records rollback SQL pagination/search/replacement checks, controlled browser evidence and independent Rohan acceptance.

[Vendor action-guidance verification](vendor-action-guidance-2026-12-12.md): unavailable-action descriptions, preserved measurement validation, actual request evidence in controlled production browser journeys and independent Rohan acceptance.

[Vendor operational gates verification](vendor-operational-gates-2026-12-11.md) covers stable picker identity, scoped/stale replies, exact retries, real Leaflet browser interactions and rollback-only database privacy/version checks; independent Rohan acceptance remains open.

[Unified Driver KYC and vehicle workspace verification](unified-review-workspace-2026-12-11.md) covers in-place document review, explicit final approval, retry/privacy protections and Fleet/Driver status refresh. [Rohan's independent QA](https://trello.com/c/oH1BdLE1) remains separate from controlled tests and hosted release.

[Shared API runtime cutover](shared-runtime-cutover-2026-12-11.md) now rejects the old runtime login and checks actual restricted-role/document permissions before serving. Local/team configuration is verified; hosted activation and independent Rohan acceptance remain separate.

[Trade Chat messenger restoration](trade-chat-messenger-2026-12-11.md) restores viewport-constrained conversations/messages, a visible composer/action area, scoped per-thread drafts and optional details while preserving current green styling, complete negotiated terms, revision safeguards and checkout rules. Independent hosted/device QA remains separate.

[Vendor focus revalidation](vendor-focus-refresh-2026-12-11.md) now preserves the current authorized view, drafts, Query cache and active request generation. Cold/selection/error recovery stays blocking; real actor/business/permission changes still clear private scope. Independent Rohan/hosted acceptance remains open.

[Document decision feedback](document-decision-feedback-2026-12-11.md) adds owner-visible latest review/reason/expiry, separate entity approval and blockers, replacement-safe selection, scoped refresh and Admin preview recovery. Migration 178 is applied; hosted/Rohan acceptance and Driver per-document UI follow-up remain explicit.

[Fleet pending OTP regression](fleet-pending-otp-2026-12-11.md) covers mailbox tab/app return, unauthenticated restoration, reload and submission while retaining explicit logout/private cleanup.

[Prayaan infrastructure compatibility](../operations/prayaan-infra-cutover.md) is applied through 176: exact restricted-role grants and integrity guards, one physical ledger with old-name view, dual Realtime claims, renamed worker/Vault and verified private-object copy. Local runtime uses the new role; shared bucket writers/hosted env and final legacy retirement still require the coordinated release.

[Environment-driven product branding](app-branding-2026-12-11.md) uses configured Prayaan names with VT fallbacks, compatible app-local storage/QR changes and separate native/hosted acceptance. Live DB/Storage/Realtime identifiers remain on their coordinated cutover.

[Vendor validated identity](vendor-workspace-identity-2026-12-11.md) now covers canonical account/business resolution, partial capabilities, scoped sessions/proxy, account-change races and immediate logout cleanup. Independent real sign-in and three-app acceptance remain open.

The [Vendor packing management record](vendor-packing-management-2026-12-11.md)
covers versioned profile edits/archive, parent-form preservation, saved-plan reads
and scope/retry regressions, with separate real-account acceptance.

[Current negotiation acceptance](vendor-negotiation-acceptance-2026-12-11.md)
covers participant HTTP/RLS, mixed-unit counters, inbox retry, delayed workspace
replies and browser evidence; independent real-account QA remains open.

The [current local pooling repeat](pooling-local-repeat-2026-12-11.md) refreshes HTTP/RLS fixtures for Admin approval and linked packing, with independent app/device acceptance still required.

The [Fleet freight display record](fleet-freight-display-2026-12-11.md) covers
exact paise/current status, stale suppression and the approved pricing handoff.

The [Active Trip cleanup record](driver-active-actions-2026-12-11.md) covers
shortcut removal, support destinations and retained permitted/current-stop flows.

See [Pooled Route UI verification](driver-pooled-ui-2026-12-11.md) for shared
native OTP/gating regressions and independent Android visual/keyboard acceptance.

The [Driver scoped identity record](driver-identity-2026-12-11.md) covers scoped
OTP/bootstrap, restoration denials, account-switch races, private cleanup and
outbox ownership, with separate Rohan Android/cross-app acceptance.

The [transport freight projection record](transport-request-freight-2026-12-11.md)
links exact-paise/fingerprint regressions with installed-schema booking HTTP/RLS
checks, quote precedence/expiry and retained stale pool-detail denial.

The [Admin document-review record](admin-document-reviews-2026-12-11.md) covers
queue/filter/pages, private preview lifetime, decisions, self-review/forgery
restrictions, exact-key recovery, navigation cancellation and mobile/axe, plus
the separate real canonical HTTP/private Storage and readiness regressions.

The [direct-bank Vendor record](vendor-direct-bank-2026-12-11.md) covers beneficiary/price consent, multi-Seller records, claim/credit/dispute/reversal/release, private receipt failures, checkout retries and scope isolation, plus real canonical HTTP/RLS/Storage and controlled production-build browser acceptance. These fixtures are separate from Rohan’s independent QA and any real bank transfer.

The [11December In Progress audit](../operations/in-progress-audit-2026-12-11.md) records completion evidence for all19 reviewed cards, fresh suites/connected checks/browser journeys and the stricter installed-schema withdrawal and exact endpoint regressions. Its initially remaining direct-bank implementation was subsequently completed in the linked direct-bank record.

The [Fleet duplicate registration record](fleet-duplicate-registration-2026-12-11.md) covers structured HTTP/service/form errors, accessible correction/retry, privacy-safe duplicate copy and captured-scope response guards.

The [Vendor party e-way record](vendor-party-eway-2026-12-11.md) covers selected-party decisions, private multipart upload/completion, unknown intent recovery, historical/expired evidence and real controlled Storage/HTTP/RLS checks without claiming an authentic bill.

The [Vendor shipment-contact record](vendor-shipment-contacts-2026-12-11.md) covers owner defaults, explicit receivers, pinned booking correction, account/business isolation, direct/offer/RFQ wire propagation, real HTTP/Postgres authorization and existing Driver projection/native tests.

The [negotiated-products record](vendor-negotiated-products-2026-12-11.md) covers full mixed-unit version history, second-product counters, consent, exact acceptance, receipt honesty and real participant HTTP/RLS, plus rollback-only migration 171 compilation; migration 171 is now applied on shared VT.

The [wholesale verification record](vendor-wholesale-2026-12-11.md) covers sale units and nullable pack snapshots, physical-unit comparison, versioned declaration edits, honest landed-cost components and atomic reorder with explicit Buyer consent and readback.

The [trade mandi reference record](trade-mandi-reference-2026-12-11.md) covers canonical context, ambiguous names, exact mass-unit display, provider/snapshot/freshness states, price preservation and controls that never submit a trade form, alongside real mapping/snapshot database fixtures with a stubbed provider.

The [Vendor document packet record](vendor-documents-2026-12-11.md) covers exact-cargo manifest/PDF scope, full status/history/download/print preparation, unsafe URLs, private blob lifetime, delayed e-POD and the real pooled HTTP/Postgres authorization fixture.

The [Vendor weight-variance record](vendor-weight-variance-2026-12-11.md) covers explicit policy/adjustment consent, historical measurement baselines, partial delivery, signed paise, conflict/audit behavior and runtime-validated API boundaries, with the real canonical weight/RLS workflow and independent acceptance clearly separated.

The [Vendor verified reviews record](vendor-reviews-2026-12-11.md) covers explicit score forms, scoped current-review/edit/history behavior, honest public samples and real HTTP/Postgres authorization/moderation checks, separate from independent connected acceptance.

The [Vendor upfront checkout record](vendor-upfront-checkout-2026-12-11.md) covers pinned-gate preview, exact current-price approval, stable booking/payment retry, direct accepted-agreement conversion, historical schedule compatibility and the remaining connected rollout gates.

The [Vendor listing packing client record](vendor-listing-packing-2026-12-11.md) covers scoped library/default editing, exact metric profile payloads, stale-revision protection, linked-only order selection and adapter preservation, while distinguishing local checks from completed shared schema rollout and pending independent QA.

The [actual-loaded delivery regression](unload-variance-2026-12-11.md) covers retained pickup review, actual counts/weight/packages, receiver-code issuance/verification and blocked transit discrepancy through real HTTP/runtime RLS including a fresh installed-schema run after migration 170 was applied.

The [Driver quantity retry record](driver-quantity-conflict-retry-2026-12-11.md) covers definitive rejection versus unknown outcomes through both real repository classes, with retained audit rows and account/payload safeguards.

The [11 December Driver handoff check](driver-navigation-handoff-2026-12-11.md) covers Active Trip's route parameters and the real current-stop navigation components; installed Android/map-app acceptance is a separate Rohan QA gate.

The [booked-gate correction record](booked-gate-corrections-2026-12-10.md) covers
pre-handover approvals, runtime-role isolation, legacy inventory and Rohan's
separate same-build acceptance checklist.

The [10 December full verification](full-verification-2026-12-10.md) records
fresh results, fixes, and gates that remain unverified.
The later [app-session API check](app-session-api-2026-12-10.md) records the
scoped-session merge and its separate connected tests; it does not revise the
earlier whole-project counts.

The [web Playwright journey](web-e2e.md) runs separately from unit and API
integration checks against a controlled local fleet app.
The [Android Maestro flow](android-e2e.md) runs on an installed driver
development build and checks native sign-in validation.
The [incident photo acceptance guide](incident-photo-acceptance.md) separates
the disposable API fixture from Rohan's same-build Android checks.

The [Fleet canonical-road rollout record](fleet-canonical-road-rollout-2026-12-10.md) covers directed gate identity, provider/stale errors, exact dispatch retries and private document provenance.

## Local verification matrix

| Area               | Required checks                                                                                                        |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------- |
| Workspace/lockfile | `npm ci`, `npm ls --workspaces --depth=0`, root typecheck/test/lint/build, `deps:check`, `env:check`, `docs:check`     |
| Secret scan        | `npm run secrets:check` with the local Gitleaks CLI; record a skipped scan if it is unavailable                        |
| Vendor web         | typecheck, ESLint, [Vitest component suite](../development/vendor-component-tests.md), production Next build           |
| Fleet owner        | typecheck, Vitest suite, production Next build                                                                         |
| Driver             | typecheck, auth/KYC suite, [native component tests](../development/driver-component-tests.md), Expo Doctor, web export |
| API                | typecheck, deterministic units, OpenAPI check, build                                                                   |
| Database           | `db:target:check`, fresh disposable migration replay, runtime-role provisioning, `test:api:db`                         |
| Web journey        | `npm run test:e2e:web` for controlled local fleet sign-in/read/create, axe, and visual baseline                        |
| Android journey    | `npm run test:e2e:android` with the matching installed development build, Metro, and connected emulator                |

## Local verification and dated CI state

The 4 December 2026 audit recorded nine workflows disabled due to budget and
no required `main` checks. Recheck remote configuration before relying on that
observation. Files in `.github/workflows/` do not prove a job ran. The PR author runs the affected commands from the
matrix above and records exact results and skipped checks in the PR; Lakshay
reviews that evidence before merging. A local pass is not a CI pass. Run web
and Android journeys separately when those surfaces change; do not infer their
result from unit tests. If Actions becomes affordable, re-enable workflows and
verify they pass before making them required branch checks.

The five conditional workflows now include final fail-closed jobs: `Backend gate`,
`Driver gate`, `Fleet owner gate`, `Vendor web gate`, and `Workspace gate`. A gate
passes only when path detection succeeds with an explicit boolean and all
affected verification jobs succeed, or when an unaffected workflow's dependent
jobs are explicitly skipped. The Backend gate also requires Database integration.
The local [gate model](../../scripts/check-conditional-ci-gate.test.mjs) covers
success, unaffected, detector failure, missing output, and failed/skipped
verification. These are static checks, not a GitHub runner result. Once Actions
can run, validate actual context names and all outcomes before changing branch
protection. Documentation verification remains an independent unconditional job.

## API test boundaries

Vendor catalogue boundary tests use [controlled MSW handlers](msw.md) and
[seeded Faker fixtures](faker.md). Faker also supplies incidental fields to
explicit local mock scenarios; connected integration checks still exercise
the API and database.

The deterministic unit command does not require a live database. The complete
API suite includes database-backed tests and must run only against an isolated
test database. The disabled CI workflow describes a disposable
PostgreSQL/PostGIS setup, migration replay, restricted runtime role, and DB
suite. The local operator must reproduce that isolation before running DB
integration tests; never point them at the shared VT database.

Never point PR tests, seed verification, migration replay, or destructive test
helpers at production. See the detailed [API testing handoff](api.md).

## Release smoke coverage

Before opening the single VT release target to users, exercise sign-in plus
one meaningful read and mutation in vendor, fleet, and driver; verify
`/health`, `/ready`, and the API contract; and process one worker/asynchronous
event. Native driver changes also require a matching installed build and
device checks. The [status page](../status.md) separates completed tests from
these open release gates.

## Pooling and documentation checks

Use the [four-city journey](pooling-account-to-delivery.md) and
[short companion](two-order-pooling-mvp.md). Its specifically guarded synthetic
pilot runner is a separate approved non-production workflow with random-row
cleanup; it does not authorize running general isolated DB suites, seed replay
or destructive helpers on a shared target. Live routing consumes credits.

Documentation-only verification checks links, formatting, source paths,
manifest commands and contract consistency. Use `docs:check`, `env:check`,
`deps:check` and `openapi:check`. Prior app/database/device passes are historical,
not fresh results of a documentation commit.

The [Vendor seller fulfilment record](vendor-seller-fulfilment-2026-12-11.md) records component, browser and rollback-only real PostgreSQL/RLS acceptance separately from independent hosted/device QA.

The [listing packing record](listing-packing-2026-12-11.md) separates exact unit/contract checks, rollback-only runtime-RLS HTTP standard/offer/RFQ/adjustment acceptance, legacy profile compatibility and separate hosted deployment and independent QA.

The [upfront checkout record](upfront-checkout-freight-2026-12-11.md) covers schedules, attached provider prices, exact consent, simulated release/Fleet discovery and cargo-change reapproval, with rollback-only migration 169 evidence. Matching clients, hosted deployment and independent QA remain separate gates.

## Admin entity verification — migrations 172/173

Applied `20261211017200_admin_entity_verification.sql` and `20261211017300_entity_identity_verification_revision.sql` to canonical VT. Entity revisions, staff update RLS, runtime self-approval denial, document/identity invalidation, Vehicle REJECTED and explicit entity approval in manual readiness are described in [the architecture](../architecture/admin-entity-verification.md). See [connected/browser/device acceptance evidence](../testing/admin-entity-verification-2026-12-11.md). No env, dependency, roster or bulk legacy-record rewrite. Deploy matching API/Admin/Fleet/Driver revisions; hosted acceptance remains deferred to 13 December.
[Verified local environment handoff](environment-handoff-2026-12-11.md) covers current template keys, archive integrity, local routing, schema/role checks and secret-safe password handling. Independent recipient/device acceptance remains separate.
