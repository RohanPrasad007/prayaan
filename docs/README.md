# VT documentation

[Fresh hosting release record](operations/fresh-hosting-2026-12-16.md) identifies
the BEFALL `lakshay-goyal1` API/Fleet/Vendor origins, canonical database migration,
Mumbai deployments, HTTP checks, current Expo builds and remaining independent QA.

[Admin Staff Access evidence](testing/ux/admin-staff-access/verification.md) covers
identity-first access comparison, fixed-role safeguards, exact retry and
confirmed-write/readback recovery with controlled responsive captures.

[Admin Audit evidence](testing/ux/admin-audit/verification.md) covers immutable
history, current versus historical identity, original technical disclosures,
responsive semantics and honest bounded pagination/failure states.

[Admin Operations evidence](testing/ux/admin-operations/verification.md) records
bounded source observations, failure/pending/dead-letter context, safe metadata
and affected-record navigation without unsupported recovery actions.

[Admin exact lookup evidence](testing/ux/admin-exact-lookup/verification.md)
records exact identity validation, useful recovery, technical disclosures and
safe type/reference-preserving workspace navigation.

[Admin Records evidence](testing/ux/admin-records/verification.md) covers lifecycle
summaries, bounded relationship identity, original technical fields, actual API
business labels and exact bank amounts without settlement claims.

[Admin case workspace evidence](testing/ux/admin-case-workspace/verification.md)
covers supported source-status filters, business-name lookup, responsive queue,
customer/internal narrative separation and stale-readback recovery.

[Admin rating moderation evidence](testing/ux/admin-rating-moderation/verification.md)
covers original review prominence, visibility-only outcomes, exact revision
confirmation and readable history with responsive verification.

[Admin party e-way evidence](testing/ux/admin-eway-review/verification.md) records
structured context, precise review blockers, private previews, readable history
and responsive verification with independent acceptance limits.

[Admin document queue/detail evidence](testing/ux/admin-document-queue/verification.md)
covers document-first metadata, exact workspace links, legacy detail context,
safe filtered returns and responsive verification with independent QA limits.

[Admin Driver/vehicle workspace evidence](testing/ux/admin-entity-workspace/verification.md)
records exact checklist navigation, retained drafts, private preview, saved
document state and clear final-approval guidance with independent QA limits.

[Admin Driver/vehicle queue evidence](testing/ux/admin-entity-queue/verification.md)
covers compact identity-first reviews, current-document disclosures, valid final
readiness, scope/return recovery and responsive comparisons.

[Admin Review Desk evidence](testing/ux/admin-review-desk/verification.md) covers
distinct approval/evidence/moderation workflows, unavailable counts and safe
filter/page-preserving return navigation with responsive local verification.

[Admin Overview evidence](testing/ux/admin-overview/verification.md) covers
customer-work priority, exact queue links, honest partial/stale health, safe
refresh and desktop/mobile comparisons with separate independent QA.

[Admin sign-in and access evidence](testing/ux/admin-login-access/verification.md)
records OTP/challenge recovery, current denied identity, account switching,
controlled screenshots and independent QA limits.

[Driver GPS and connectivity evidence](testing/ux/driver-gps-connectivity/verification.md)
covers genuine capture age/accuracy, separate Fleet confirmation, authorized
server readback and queue/map recovery. Local tests and web previews are distinct
from Rohan's assigned Android acceptance.

[Vendor and Driver PR integration](testing/vendor-driver-pr-merge-2026-12-14.md)
records the redesign stacks, localization conflict repairs, combined local checks
and separate hosted, fluent and physical-device acceptance.

[Fleet vehicle selection and pooling evidence](testing/ux/fleet-vehicle-selection/verification.md)
covers separate transport paths, declared versus remaining capacity, source GPS
and pickup-search limits, actual road geometry and guarded preview/claim recovery.

[Fleet Request Details and evidence](testing/ux/fleet-request-detail/verification.md)
covers separate planning/pickup readiness, current-plan recovery, exact cargo and
freight, source-safe decisions and scoped failure recovery. Independent hosted,
fluent and Rohan acceptance remain separate; no migration or environment change.

[Fleet Transport Requests queue and evidence](testing/ux/fleet-request-queue/verification.md)
covers actionable ordering, source freight/readiness/ownership, confirmed decisions,
failure reconciliation and separate transport planning. Independent QA remains
separate from the local production-build evidence; no migration or env change.

[Fleet Drivers list/detail and verification](testing/ux/fleet-drivers/verification.md) separates account activation, recorded KYC, duty and assignments, with scoped profile/registration recovery and honest clipboard feedback. Independent QA remains separate; no migration or env change.

[Fleet Add/Edit Vehicle and verification](testing/ux/fleet-vehicle-forms/verification.md) separates measured capacities from optional model references and retains audited assigned-length completion. Local evidence and independent QA are distinguished; no migration or environment change.

[Fleet Vehicles list/detail and verification](testing/ux/fleet-vehicles/verification.md)
covers scoped roster/assignment reconciliation, exact capacity, document actions,
private previews and matched before/after screenshots. No migration or env change;
independent Rohan acceptance remains separate.

[Fleet Dashboard redesign and verification](testing/ux/fleet-dashboard/verification.md)
covers scoped decision priority, partial/stale reads, status/compliance distinctions,
trip evidence, setup, EN/HI/KN and controlled before/after screenshots. Independent
Rohan acceptance remains separate; no migration or env change.

[Party-supplied e-way packet files](architecture/party-eway-packet-files.md) now open/download as validated PDF, PNG or JPEG in Fleet and Driver, with exact packet identities, expiry and scoped offline handling. [Verification and independent QA](testing/party-eway-packet-files-2026-12-13.md) distinguish local fixtures from hosted/native acceptance. No migration or environment changes.

[Fleet split and consignment progress](architecture/fleet-split-progress.md) now joins planned/actual stop order, measured cargo by load/leg, proof, receipts, readiness delays and exceptions in Assignment Details. [Local verification and independent QA](testing/fleet-split-progress-2026-12-13.md) preserve scope/version and hosted/native evidence boundaries. Migration198 adds a narrow owner-only stop-proof lookup; no environment changes.

[Fleet remaining-stop replanning](architecture/pooled-route-replanning.md) now supports explicit outstanding-stop order, exact versioned preview/claim, completed/current-stop protection and renewed Fleet review. Passenger-car routing limitations are explicit. [Local verification and independent QA](testing/pooled-route-replanning-2026-12-13.md) remain separate from hosted/native acceptance. No migration or environment changes.

[Explicit vehicle holds and booking conversion](architecture/capacity-hold-booking.md) now provide a Fleet-owned 15-minute reservation, expiry/release/current-state recovery and atomic conversion to a vehicle-protected planned trip. Reading an invitation reserves nothing; Driver assignment and payment remain separate. Shared rollout and independent QA are recorded in the linked verification record.

[Final carrier receipt by Buyer PIN](architecture/delivery-pin-final-receipt.md): successful assigned-Driver verification completes the exact delivery, with no extra Buyer email action, checkbox or confirmation button. Issuance alone never completes. Split gates, proof/quantity checks, independent payment and resource closure remain protected. Migration196 and paired client/API releases are required; historical pending/disputed receipts stay in reviewed reconciliation.

[Automatic travelling-truck invitations](architecture/pool-match-invitations.md) add incremental worker qualification, actual road-approach ranking, Fleet-scoped expiring suggestions and deduplicated notifications. Unknown Seller waiting prevents automatic invitations; manual conditional planning remains available. Suggestions reserve no capacity and use the existing fresh preview, physical-fit review and locked claim. Migrations194–195 are applied to canonical vt-staging; matching API/worker/Fleet hosted revisions remain a separate release gate; see the linked verification record for rollout and independent QA.

[Pickup proximity discovery](architecture/pooling-pickup-discovery.md) uses the approved 200 km straight-line range from a selected truck or remaining saved road route. GPS remains within 200 m accuracy and ten minutes; provider preview/locked claim still check actual roads, capacity, timing and accepted prices. See the linked verification record for current evidence and independent QA.

[Fleet interactive route map](architecture/fleet-route-map.md) shows saved road legs with numbered booked stops, street tiles, zoom/pan and Fit route across Assignments, Requests and Operating Areas. Shared geometry budgets remain enforced for longer pooled routes; map navigation does not edit freight or dispatch. See the linked verification record for current checks and independent acceptance.

[Buyer-approved split delivery](architecture/split-delivery.md) is implemented and locally verified for 2–4 same-Buyer gates approved before the advance, exact per-drop measurements/receipts, conservative capacity and final receipt through each verified Buyer PIN. [Evidence and release/QA gates](testing/split-delivery-2026-12-12.md) distinguish local verification from shared rollout and hosted/device acceptance.

[Full Vendor taxonomy selection](architecture/vendor-taxonomy-selection.md) verifies every approved goods path and improves searchable listing/filter controls, dependent chip clearing and custom entry. [Evidence and Rohan QA](testing/vendor-taxonomy-selection-2026-12-12.md) distinguish source counts, referenced database test entries and hosted acceptance.

[Shared Vendor advance review](architecture/vendor-shared-advance.md) now gives Checkout and existing Order Details explicit UPI/NEFT/RTGS selection, exact schedule amounts, price consent and safe recovery. [Local verification and Rohan QA](testing/vendor-shared-advance-2026-12-12.md) remain separate from hosted acceptance.

[Vendor shared UI adoption](design/shared-ui.md) now covers contact, freight and fulfilment controls with linked validation errors and reviewed desktop/mobile baselines. [Verification and Rohan QA](testing/vendor-shared-ui-2026-12-12.md) distinguish controlled journeys from independent acceptance.

[Freight decision: fixed pricing retained](decisions/0017-retire-vendor-freight-bidding-proposal.md) retires the outdated Vendor Fleet-picker, quote-broadcast and freight counter-offer proposal. Legacy API/history compatibility and goods negotiations remain separate.

[Vendor Profile operational contacts](architecture/vendor-shipment-contacts.md) now visibly separate saved pickup/delivery defaults from the account/login phone. [Verification and Rohan QA](testing/vendor-profile-contacts-2026-12-12.md) cover onboarding, scoped read/edit, reload, checkout receiver confirmation and unchanged booking snapshots.

- [Inline Seller pickup](architecture/vendor-inline-pickup.md)
- [Inline pickup verification](testing/vendor-inline-pickup-2026-12-12.md)

- [Authoritative order assignment visibility](architecture/order-assignment-visibility.md)
- [Order assignment verification](testing/order-assignment-visibility-2026-12-12.md)

[Order freight visibility](architecture/order-freight-visibility.md) now separates seller-withheld, unknown, estimated and accepted charges, including actual accepted zero. Shared quote/readiness policy and Vendor labels preserve historical totals while withholding an incomplete current landed total. [Verification and Rohan QA](testing/order-freight-visibility-2026-12-12.md) remain separate from hosted acceptance. No migration or environment changes.

[Order financial scope](architecture/order-financial-scope.md) separates seller goods receivables from buyer whole-order simulation records. Sellers receive no aggregate payment history or invented balance; buyers use exact server readback, and direct-bank records remain separate. [Verification and Rohan QA](testing/order-financial-scope-2026-12-12.md) distinguish controlled checks from independent/hosted acceptance. No migration or environment changes.

[Buyer delivery selection](architecture/buyer-delivery-selection.md) now makes pending cargo explicit and freezes each receipt flow across reorder/refresh. Changed identity closes the old form without selecting another delivery; expiry and late-response guards remain shared with fulfilment. [Local evidence and Rohan QA](testing/buyer-delivery-selection-2026-12-12.md) are separate from hosted acceptance. No migration or environment changes.

[Exact consignment trip resolution](architecture/consignment-trip-resolution.md) selects a unique current association and preserves separate history. Missing/ambiguous trips block receipt writes and buyer tracking instead of choosing an order-first trip. [Verification and independent acceptance](testing/consignment-trip-resolution-2026-12-12.md) remain explicit; no database migration or environment changes.

[Vendor Selling mode and pickup actions](architecture/vendor-workspace-identity.md) now share one capability-validated Dashboard selection and expose own-cargo preparation independently of the saved mode. Buyer freight/payment reads require the actual buyer business. [Local verification and independent Rohan QA](testing/vendor-selling-pickup-2026-12-12.md) remain distinct from hosted activation. No API/schema/env changes.

[Unfinished dispatch recovery](architecture/unfinished-dispatch-recovery.md) restores the authoritative saved schedule, resumes the existing trip and provides explicit audited changes for unassigned/unrouted plans. [Verification and independent acceptance](testing/unfinished-dispatch-recovery-2026-12-12.md).

[Long-route geometry and dispatch recovery](architecture/road-geometry-limits.md) preserves provider lines, bounds payloads, upgrades summary caches and retains truthful Fleet failure guidance. [Verification and independent acceptance](testing/long-route-geometry-2026-12-12.md).

[Session read budgets and focus recovery](architecture/session-read-budgets.md) defines app-scoped auth limits, safe 429 draft retention, retry timing, test evidence and the r3 environment handoff.

[Driver full-app Hindi/English localization](testing/driver-app-localization-2026-12-12.md) extends the existing saved language preference to all routes and shared presentation, with typed copy, original business data, stable machine codes and guarded metadata/notifications. Independent [Rohan device/visual QA](https://trello.com/c/mnygfja0) remains in Review.

[Email branding verification —12December](testing/email-branding-2026-12-12.md) records consistent email-product precedence, structured sender display, secret-safe configuration checks, the r2 handoff and fresh controlled SMTP self-inbox receipts. Independent [Rohan QA](https://trello.com/c/hP70WDdO) and hosted API/worker activation remain separate.

**12 December superseding cleanup:** [project identifier cleanup](operations/project-identifier-cleanup-2026-12-12.md) removes retired-name compatibility and normalizes historical source under exact checksum lineage. Local private Storage now uses the verified canonical bucket. Earlier compatibility descriptions below are dated history; they do not establish current aliases, deployed resource names or a completed hosted/native cutover.

[Android identity migration and rollback](operations/android-identity-migration.md) now defines the current package/EAS/storage/QR boundaries, safe old-outbox reconciliation and a read-only installed-version collector. Storage migration/logout races and credential-copy failure paths are covered by controlled tests. Independent installed-build, deep-link and FCM acceptance remains with Rohan; no physical-device cutover is claimed.

[Profile-confirmed cargo readiness](architecture/profile-confirmed-readiness.md) derives saved physical totals after explicit Seller confirmation, with shipment-only edits, atomic assigned-capacity checks and separate Driver measurement provenance. Legacy measured readiness remains available; physical packages have no invented legacy-equivalent conversion. Migrations183–185 are applied; independent Rohan/hosted acceptance remains separate.

[Vendor contact completion](testing/vendor-contact-completion-2026-12-12.md) covers mandatory setup mobile, private defaults, Checkout/Order corrections and Driver contact acceptance.

[Admin review queue navigation](architecture/admin-review-queue-navigation.md) adds newest-first registration/submission order, cross-page search and exact document shortcuts in the existing workspace. [Verification](testing/admin-review-queues-2026-12-12.md).

[Vendor action guidance](architecture/vendor-action-guidance.md) restores complete checkout, packing/staging and dispatch blockers with accessible next actions and safe recovery. [Verification and remaining acceptance](testing/vendor-action-guidance-2026-12-12.md).

[Vendor operational gates](architecture/vendor-operational-gates.md) now covers the map, autocomplete, saved gates and remaining address surfaces. Canonical migrations 181/182 are applied; [verification and independent acceptance](testing/vendor-operational-gates-2026-12-11.md) remain explicit.

[Unified KYC and vehicle review](architecture/unified-review-workspace.md) now covers one Admin workspace, explicit final approval and Fleet/Driver owner feedback. Canonical migrations are applied through 182. [Verification evidence and remaining acceptance](testing/unified-review-workspace-2026-12-11.md) distinguish controlled tests from hosted/device QA.

See the [11 December documentation audit](operations/documentation-audit-2026-12-11.md) for the complete document inventory, corrections and verification boundaries.

**Current branch documentation:** [pooled-freight workflow](domain/pooled-freight.md),
[status and verification](status.md), [end-to-end test](testing/pooling-account-to-delivery.md),
and [11 December documentation audit](operations/documentation-audit-2026-12-11.md).
The two-order pilot was merged in [PR #420](https://github.com/LaKsHaY5280/vt/pull/420).
The current [status](status.md) separates merged code from hosted and device acceptance.

This directory is the single documentation source for the VT monorepo. App
folders contain code and configuration only; maintained guides, contracts,
runbooks, design references, and historical records belong here.

See the [Fleet operating-area rollout](architecture/fleet-operating-corridors.md) and [dated verification](testing/fleet-canonical-road-rollout-2026-12-10.md) for confirmed corridor/stop/road data. The [migration rollout](operations/migration-rollout-2026-12-11.md) tracks subsequent applied changes; matching hosted artifacts and independent acceptance remain release gates.

## Start here

1. [Project overview](project-overview.md)
2. [Current project status and open gates](status.md)
   - [11 December documentation audit](operations/documentation-audit-2026-12-11.md)
3. [Product requirements (PRD)](product/PRD.md)
   - [Internal admin dashboard scope](product/admin-dashboard-proposal.md)
4. [Technical requirements (TRD)](technical/TRD.md)
5. [Architecture](architecture/README.md)
6. [Database](database/README.md)
7. [Local setup](getting-started/setup.md)
8. [Development workflow](development/workflow.md)
   - [Dependency version policy](development/dependency-versions.md)
   - [Tooling roadmap](development/tooling-roadmap.md)
   - [Tooling implementation plan](development/tooling-implementation-plan.md)
   - [Vendor Better Auth client](development/vendor-auth-client.md)
   - [Fleet Better Auth client](development/fleet-auth-client.md)
   - [Fleet owner forms](development/fleet-forms.md)
   - [Vendor Query and workspace preference](development/vendor-query-and-preferences.md)
   - [API structured logging](development/api-logging.md)
   - [Order dispute analytics](development/dispute-analytics.md)
   - [Zod-driven OpenAPI migration](api/zod-openapi-migration.md)
   - [Controlled API mocks with MSW](testing/msw.md)
   - [Web bundle analysis](development/web-bundle-analysis.md)
9. [Testing and quality gates](testing/README.md)
   - [Android driver UI test](testing/android-e2e.md)
10. [Security](security/README.md)
11. [Deployment and operations](deployment/README.md)

## Team handbooks

- [Team onboarding](team/onboarding.md)
- [Team environment handoff](team/environment-handoff.md)
- [Team Git handoff](team/git-handbook.md)
- [Team ownership and review](team/ownership-and-review.md)
- [Rights, membership, and public submission](legal/project-rights-and-publication.md)
- [Release checklist](team/release-checklist.md)
- [Design and UX](design/README.md)
- [Shared shadcn UI](design/shared-ui.md)
- [AI-specific guidance](ai/README.md)
- [Architecture decisions](decisions/README.md)
- [Reference index and glossary](references/README.md)

## Product applications

- [Applications index](apps/README.md)
- [Vendor web](apps/vendor-web/overview.md)
- [Fleet owner](apps/fleet-owner/overview.md)
- [Driver](apps/driver/development-reference.md)
- [Internal admin dashboard](apps/admin-web/overview.md)
- [API and workers](api/overview.md)
- [Admin dashboard product scope](product/admin-dashboard-proposal.md)

## Contracts and domain reference

- [API endpoint reference](api/endpoint-reference.md)
- [Shipment contact rules and client handoff](api/shipment-contacts.md)
- [OpenAPI 3.1 contract](api/openapi.yaml)
- [Frontend integration contract](api/frontend-integration.md)
- [Frontend model adapters](api/model-adapters.md)
- [Database schema catalogue](database/schema-catalogue.md)
- [Domain workflows and state machines](domain/README.md)
- [Design systems and route map](design/README.md)

## Delivery and project history

- [Monorepo migration plan](architecture/MONOREPO_MIGRATION_PLAN.md)
- [Fresh hosting plan](operations/HOSTING_PLAN.md)
- [Archive index](archive/README.md)

## Coverage map

| Concern                                        | Authoritative entry point                                                                            |
| ---------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| Product scope, users, requirements, acceptance | [PRD](product/PRD.md)                                                                                |
| Current implementation and open release gates  | [Project status](status.md)                                                                          |
| Engineering constraints and quality bar        | [TRD](technical/TRD.md)                                                                              |
| Requirements-to-implementation/test mapping    | [Traceability](product/requirements-traceability.md)                                                 |
| Runtime topology and data flow                 | [Architecture](architecture/README.md)                                                               |
| Folder and ownership boundaries                | [Repository structure](architecture/repository-structure.md)                                         |
| Installation and first run                     | [Local setup](getting-started/setup.md)                                                              |
| Environment and secrets                        | [Environment matrix](getting-started/environment.md) and [team handoff](team/environment-handoff.md) |
| Vendor, fleet, and driver behavior             | [Applications index](apps/README.md)                                                                 |
| HTTP routes and payloads                       | [API endpoint reference](api/endpoint-reference.md) and [OpenAPI](api/openapi.yaml)                  |
| Authentication and authorization               | [Security](security/README.md) and [frontend integration](api/frontend-integration.md)               |
| PostgreSQL, migrations, RLS, storage           | [Database and persistence](database/README.md)                                                       |
| Workflows and lifecycle states                 | [Domain model](domain/README.md)                                                                     |
| UX, routes, accessibility, design systems      | [Design and UX](design/README.md)                                                                    |
| Unit, integration, build, and local gates      | [Testing](testing/README.md)                                                                         |
| Hosting, release, and rollback                 | [Deployment](deployment/README.md)                                                                   |
| Workers, seed data, rehearsals, incidents      | [Operations](operations/README.md)                                                                   |
| AI agent context and future AI policy          | [AI guidance](ai/README.md)                                                                          |
| Terms, commands, external systems, authority   | [References](references/README.md)                                                                   |
| Documentation ownership and standards          | [Documentation policy](contributing/documentation.md)                                                |

## Document status

- Documents linked as authoritative in the coverage map describe current intent.
- Generated contracts are verified artifacts and must stay synchronized with code.
- Detailed app guides supplement, but do not override, PRD/TRD/API/database truth.
- `archive/` contains evidence and imported plans only; it is never current truth
  without explicit revalidation.

If a change alters behavior, configuration, a route, an environment variable,
or an operating procedure, update the corresponding document in the same pull
request.
