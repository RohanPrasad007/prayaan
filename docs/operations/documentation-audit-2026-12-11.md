# Documentation consistency audit — 11 December 2026

**Subsequent Admin implementation:** the [remediation report](admin-remediation-2026-12-11.md) supersedes the unresolved-Admin statements in this earlier documentation audit. This inventory and its checks remain dated evidence; it was not itself an application fix.

Baseline: `main` at `bc201221077e866d2048239bb843756b760374f9` (Admin audit PR #483).
This is a documentation audit and correction, not another product test or an
Admin security fix. [Current project status](../status.md) is the living release
summary. Earlier dated reports remain evidence of their own revisions.

## Coverage and method

The opening inventory contains **277 files: 269 Markdown, one generated OpenAPI
YAML, one archived HTML, two PNGs, two DOCX and two XLSX references**. This report
adds one Markdown file, bringing the opening `docs/` inventory to 278 files / 270 Markdown.
During this audit the user prioritized Fleet focus P0; PR #484 was implemented
and merged separately, adding another test guide. Current totals are **279
files / 271 Markdown**. The original 277-entry inventory is retained below;
[the additional Fleet focus guide](../testing/fleet-focus-refresh-2026-12-11.md)
records the separate 485-test / 8-browser-journey evidence. Repository
Markdown checks also count the root README and Driver AGENTS file.

All Markdown was text-scanned for stale session/migration/ownership/handoff
claims, npm commands, local link targets and placement. The inventory below
records treatment for every opening file. Focused semantic review compared the
changing contracts against their owning code and the latest dated evidence;
a scan does not establish every unchanged sentence or runbook as runtime-tested.
Binary reference contents were retained, not reissued as current specifications;
the HTML is an archived design. Generated OpenAPI is checked by its generator,
not hand-edited. External URLs and heading anchors are not validated by docs:check.

## Corrections and owning evidence

| Area                  | Correction                                                                                                                                                                                                                                                                                                   | Owning source / evidence                                                                                                                                                                                                             |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Vendor identity       | Replaced the obsolete legacy-client guide with scoped auth, canonical context, focus/401 handling and immediate logout cleanup with revocation retry.                                                                                                                                                        | `apps/vendor-web/src/lib/auth-client.ts`, `apps/vendor-web/src/app/api/[...path]/route.ts`, `src/features/auth/vendor-context.ts`, `src/features/auth/auth-context.tsx`, `src/services/api/auth-api.service.ts`                      |
| Shared session docs   | Vendor, Fleet and Driver scoped implementations are present. Real simultaneous sign-in acceptance stays open. Admin retains its separate staff session; compatibility cannot yet be removed.                                                                                                                 | [Identity contract](../architecture/app-identity-context.md), [Vendor](../architecture/vendor-workspace-identity.md), [Fleet](../architecture/fleet-scoped-sessions.md), [Driver evidence](../testing/driver-identity-2026-12-11.md) |
| Migration status      | Corrected current database head, applied corridor/packing/withdrawal statements and obsolete schema-blocking claims. Preserved the external-source exception and immutable migration history.                                                                                                                | [Migration recovery](migration-rollout-2026-12-11.md), [bridge through 176](prayaan-infra-cutover.md), checked-in migration files                                                                                                    |
| Infrastructure naming | Distinguished active new role/ledger/worker from retained compatibility resources, shared old-bucket writer selection and future hosted cutover. No destructive cleanup is authorized by a renamed document.                                                                                                 | [Naming boundaries](vt-name-migration.md), [13 December gate](https://trello.com/c/9h7BYM2W)                                                                                                                                         |
| Current handoff       | Replaced the contradictory 7 December / 82-variable archive paragraph with the 11 December / 91-variable compatibility bundle. Initial password-printing behavior is superseded by the verified r2 update: current-user DPAPI, no password output, repeatable archive validation and consistent local setup. | [Environment handoff](../team/environment-handoff.md), five `.env.example` files, `scripts/create-env-handoff.py`, prior encrypted round-trip evidence                                                                               |
| Admin access          | Separated the approved four-person/Lakshay-only Super Admin policy from the observed extra fixture roster entries. Added warnings to current PRD/TRD, security, database, architecture and AI guidance.                                                                                                      | [Read-only Admin audit A01](admin-audit-2026-12-11.md); no access was changed by this docs pass                                                                                                                                      |
| Admin completeness    | Documented pending logout/session/retry defects and missing e-way/moderation/operations workflows. Passing baseline browser cases do not close them.                                                                                                                                                         | [Admin audit A01–A16](admin-audit-2026-12-11.md), [Rohan QA](https://trello.com/c/yUYTEYGn)                                                                                                                                          |
| Fixture instructions  | Removed the unconditional cleanup guarantee for temporary privileged fixtures; direct privileged fixture work to an isolated disposable database.                                                                                                                                                            | `apps/api/src/reviews-db.test.ts`, `apps/api/src/platform-db.test.ts`, Admin audit residue evidence                                                                                                                                  |
| Card disposition      | Added explicit subsequent closure notes to dated In Progress records. Original implementation closure is separate from independent Rohan QA.                                                                                                                                                                 | [Previous review](in-progress-review-after-otp-2026-12-11.md), user-approved 12-card closure and merged infrastructure PR #482                                                                                                       |
| Branding and tooling  | Corrected Prayaan-compatible storage descriptions and the three-web-app shared UI statement; retained the bounded tooling backlog.                                                                                                                                                                           | `apps/vendor-web/src/lib/compatible-storage.ts`, [branding contract](../architecture/app-branding.md), workspace manifests                                                                                                           |

The API reference also incorrectly retained demo Driver approval and
carrier-quote-only freight acceptance. These now match the retired 410 routes,
strict Admin entity workflow and platform-tariff/version/total consent handler.
Generated contract outputs were regenerated from the corrected reference.

## Independent QA handoff

Created [Admin audit reproduction and later-fix QA](https://trello.com/c/yUYTEYGn)
in Review, assigned to Rohan Prasad with Owner: Rohan / Quality / API labels.
It contains expected results and evidence rules for A01–A16. Missing workflows
must be recorded as NOT IMPLEMENTED, not passed. Real accounts, credentials,
private customer evidence and destructive access changes are not test fixtures.
The audit report's five extra actors had no unexpired sessions at inspection;
this is dated latent authorization drift, not evidence of an observed intrusion.

## Boundaries and outstanding work

- Admin findings remain unresolved implementation work; this PR changes docs only.
- Hosted deployment/cutover remains deferred to 13 December and requires account
  recovery, matching revisions, reader/writer coordination and rollback evidence.
- Device GPS/camera/push, real SMTP/cross-app sessions, worker delivery and private
  Realtime delivery require independent acceptance. Configuration is not delivery.
- Real bank settlement and an authentic official e-way bill remain unavailable
  acceptance evidence. Party confirmations/manual review cannot be relabelled.
- General pooling remains outside the approved two-order pilot.
- The external migration source exception remains visible. Fresh disposable
  PostgreSQL/PostGIS replay is still a release gate; this machine lacks that runtime.
- Old test numbers, historical owners and old resource spellings are preserved
  with current pointers where necessary; they do not assign current work or
  authorize deletion of compatibility data.

## Verification

Passed: docs:check (273 repository Markdown files), env:check (91 template
variables across five apps), deps:check (seven workspaces), OpenAPI generation
and generated contract checks, edited-file formatting, diff and staged/commit
Gitleaks checks. OpenAPI now has zero API reference-row gaps after documenting
the existing platform-freight calculation and tariff reads. These checks do
not establish every response as fully typed or runtime-tested.

No application test suite, deployment, credential change or database write is
part of this documentation-only pass. The separate urgent Fleet fix and its
verification are recorded above.

## Complete opening inventory

“Scan” means the coverage described above, not a fresh runtime acceptance of
every statement. Entries with a correction were edited in this pass.

| Document / asset                                                                                                                        | Treatment                                                                        |
| --------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- |
| [ai/engineering-playbook.md](../ai/engineering-playbook.md)                                                                             | Maintained guide: text/link/command scan                                         |
| [ai/feature-and-data-policy.md](../ai/feature-and-data-policy.md)                                                                       | Maintained guide: text/link/command scan                                         |
| [ai/project-context.md](../ai/project-context.md)                                                                                       | Maintained guide: text/link/command scan; corrected/current-status caveat        |
| [ai/README.md](../ai/README.md)                                                                                                         | Maintained guide: text/link/command scan                                         |
| [api/b2b-product-catalogue-handoff.md](../api/b2b-product-catalogue-handoff.md)                                                         | Maintained guide: text/link/command scan                                         |
| [api/backend-handoff-2026-12-07.md](../api/backend-handoff-2026-12-07.md)                                                               | Dated evidence: scan; original results retained                                  |
| [api/direct-bank-payment-handoff.md](../api/direct-bank-payment-handoff.md)                                                             | Maintained guide: text/link/command scan                                         |
| [api/driver-load-manifest-handoff.md](../api/driver-load-manifest-handoff.md)                                                           | Maintained guide: text/link/command scan                                         |
| [api/driver-pickup-readiness.md](../api/driver-pickup-readiness.md)                                                                     | Maintained guide: text/link/command scan                                         |
| [api/endpoint-reference.md](../api/endpoint-reference.md)                                                                               | Maintained guide: text/link/command scan; corrected/current-status caveat        |
| [api/frontend-integration.md](../api/frontend-integration.md)                                                                           | Maintained guide: text/link/command scan; corrected/current-status caveat        |
| [api/generated-types.md](../api/generated-types.md)                                                                                     | Maintained guide: text/link/command scan                                         |
| [api/india-vehicle-reference-handoff.md](../api/india-vehicle-reference-handoff.md)                                                     | Maintained guide: text/link/command scan                                         |
| [api/integrations/implementation.md](../api/integrations/implementation.md)                                                             | Maintained guide: text/link/command scan                                         |
| [api/integrations/roadmap.md](../api/integrations/roadmap.md)                                                                           | Maintained guide: text/link/command scan                                         |
| [api/listing-packing-handoff.md](../api/listing-packing-handoff.md)                                                                     | Maintained guide: text/link/command scan; corrected/current-status caveat        |
| [api/mandi-reference-handoff.md](../api/mandi-reference-handoff.md)                                                                     | Maintained guide: text/link/command scan                                         |
| [api/manual-document-review-handoff.md](../api/manual-document-review-handoff.md)                                                       | Maintained guide: text/link/command scan                                         |
| [api/milestone-email-delivery.md](../api/milestone-email-delivery.md)                                                                   | Maintained guide: text/link/command scan                                         |
| [api/model-adapters.md](../api/model-adapters.md)                                                                                       | Maintained guide: text/link/command scan                                         |
| [api/negotiated-products-handoff.md](../api/negotiated-products-handoff.md)                                                             | Maintained guide: text/link/command scan                                         |
| [api/openapi.yaml](../api/openapi.yaml)                                                                                                 | Generated contract: compare with generator                                       |
| [api/overview.md](../api/overview.md)                                                                                                   | Maintained guide: text/link/command scan                                         |
| [api/party-eway-handoff.md](../api/party-eway-handoff.md)                                                                               | Maintained guide: text/link/command scan                                         |
| [api/shipment-contacts.md](../api/shipment-contacts.md)                                                                                 | Maintained guide: text/link/command scan                                         |
| [api/verified-ratings-handoff.md](../api/verified-ratings-handoff.md)                                                                   | Maintained guide: text/link/command scan; corrected/current-status caveat        |
| [api/wholesale-order-contract.md](../api/wholesale-order-contract.md)                                                                   | Maintained guide: text/link/command scan                                         |
| [api/zod-openapi-migration.md](../api/zod-openapi-migration.md)                                                                         | Maintained guide: text/link/command scan                                         |
| [apps/admin-web/overview.md](../apps/admin-web/overview.md)                                                                             | Maintained guide: text/link/command scan                                         |
| [apps/driver/api-integration.md](../apps/driver/api-integration.md)                                                                     | Maintained guide: text/link/command scan                                         |
| [apps/driver/backend-requirements.md](../apps/driver/backend-requirements.md)                                                           | Maintained guide: text/link/command scan                                         |
| [apps/driver/changelog.md](../apps/driver/changelog.md)                                                                                 | Maintained guide: text/link/command scan                                         |
| [apps/driver/data-model.md](../apps/driver/data-model.md)                                                                               | Maintained guide: text/link/command scan                                         |
| [apps/driver/development-reference.md](../apps/driver/development-reference.md)                                                         | Maintained guide: text/link/command scan                                         |
| [apps/driver/document-packet.md](../apps/driver/document-packet.md)                                                                     | Maintained guide: text/link/command scan                                         |
| [apps/driver/integration-agreement.md](../apps/driver/integration-agreement.md)                                                         | Maintained guide: text/link/command scan                                         |
| [apps/driver/road-navigation.md](../apps/driver/road-navigation.md)                                                                     | Maintained guide: text/link/command scan                                         |
| [apps/fleet-owner/api-contract.md](../apps/fleet-owner/api-contract.md)                                                                 | Maintained guide: text/link/command scan                                         |
| [apps/fleet-owner/api-handoff.md](../apps/fleet-owner/api-handoff.md)                                                                   | Maintained guide: text/link/command scan                                         |
| [apps/fleet-owner/api-integration.md](../apps/fleet-owner/api-integration.md)                                                           | Maintained guide: text/link/command scan                                         |
| [apps/fleet-owner/api-use-cases.md](../apps/fleet-owner/api-use-cases.md)                                                               | Maintained guide: text/link/command scan                                         |
| [apps/fleet-owner/architecture.md](../apps/fleet-owner/architecture.md)                                                                 | Maintained guide: text/link/command scan                                         |
| [apps/fleet-owner/cleanup-plan.md](../apps/fleet-owner/cleanup-plan.md)                                                                 | Maintained guide: text/link/command scan                                         |
| [apps/fleet-owner/data-model.md](../apps/fleet-owner/data-model.md)                                                                     | Maintained guide: text/link/command scan                                         |
| [apps/fleet-owner/data-reset.md](../apps/fleet-owner/data-reset.md)                                                                     | Maintained guide: text/link/command scan                                         |
| [apps/fleet-owner/demo-limitations.md](../apps/fleet-owner/demo-limitations.md)                                                         | Maintained guide: text/link/command scan                                         |
| [apps/fleet-owner/document-packet.md](../apps/fleet-owner/document-packet.md)                                                           | Maintained guide: text/link/command scan                                         |
| [apps/fleet-owner/local-development.md](../apps/fleet-owner/local-development.md)                                                       | Maintained guide: text/link/command scan                                         |
| [apps/fleet-owner/model-mapping.md](../apps/fleet-owner/model-mapping.md)                                                               | Maintained guide: text/link/command scan                                         |
| [apps/fleet-owner/overview.md](../apps/fleet-owner/overview.md)                                                                         | Maintained guide: text/link/command scan                                         |
| [apps/fleet-owner/service-layer.md](../apps/fleet-owner/service-layer.md)                                                               | Maintained guide: text/link/command scan                                         |
| [apps/fleet-owner/testing.md](../apps/fleet-owner/testing.md)                                                                           | Maintained guide: text/link/command scan                                         |
| [apps/README.md](../apps/README.md)                                                                                                     | Maintained guide: text/link/command scan                                         |
| [apps/vendor-web/api-integration.md](../apps/vendor-web/api-integration.md)                                                             | Maintained guide: text/link/command scan                                         |
| [apps/vendor-web/data-model.md](../apps/vendor-web/data-model.md)                                                                       | Maintained guide: text/link/command scan                                         |
| [apps/vendor-web/overview.md](../apps/vendor-web/overview.md)                                                                           | Maintained guide: text/link/command scan; corrected/current-status caveat        |
| [apps/vendor-web/vendor-web-cleanup-plan.md](../apps/vendor-web/vendor-web-cleanup-plan.md)                                             | Maintained guide: text/link/command scan                                         |
| [architecture/admin-document-reviews.md](../architecture/admin-document-reviews.md)                                                     | Maintained guide: text/link/command scan; corrected/current-status caveat        |
| [architecture/admin-entity-verification.md](../architecture/admin-entity-verification.md)                                               | Maintained guide: text/link/command scan; corrected/current-status caveat        |
| [architecture/app-branding.md](../architecture/app-branding.md)                                                                         | Maintained guide: text/link/command scan                                         |
| [architecture/app-identity-context.md](../architecture/app-identity-context.md)                                                         | Maintained guide: text/link/command scan; corrected/current-status caveat        |
| [architecture/authentication-and-authorization.md](../architecture/authentication-and-authorization.md)                                 | Maintained guide: text/link/command scan; corrected/current-status caveat        |
| [architecture/booked-gate-corrections.md](../architecture/booked-gate-corrections.md)                                                   | Maintained guide: text/link/command scan                                         |
| [architecture/component-model.md](../architecture/component-model.md)                                                                   | Maintained guide: text/link/command scan                                         |
| [architecture/data-and-event-flows.md](../architecture/data-and-event-flows.md)                                                         | Maintained guide: text/link/command scan                                         |
| [architecture/dispatch-review-confirmation.md](../architecture/dispatch-review-confirmation.md)                                         | Maintained guide: text/link/command scan; corrected/current-status caveat        |
| [architecture/fleet-advisory-vehicle-fit.md](../architecture/fleet-advisory-vehicle-fit.md)                                             | Maintained guide: text/link/command scan                                         |
| [architecture/fleet-freight-display.md](../architecture/fleet-freight-display.md)                                                       | Maintained guide: text/link/command scan                                         |
| [architecture/fleet-operating-corridors.md](../architecture/fleet-operating-corridors.md)                                               | Maintained guide: text/link/command scan                                         |
| [architecture/fleet-scoped-sessions.md](../architecture/fleet-scoped-sessions.md)                                                       | Maintained guide: text/link/command scan                                         |
| [architecture/fleet-workspace-identity.md](../architecture/fleet-workspace-identity.md)                                                 | Maintained guide: text/link/command scan                                         |
| [architecture/MONOREPO_MIGRATION_PLAN.md](../architecture/MONOREPO_MIGRATION_PLAN.md)                                                   | Maintained guide: text/link/command scan                                         |
| [architecture/operational-locations.md](../architecture/operational-locations.md)                                                       | Maintained guide: text/link/command scan                                         |
| [architecture/packing-capacity.md](../architecture/packing-capacity.md)                                                                 | Maintained guide: text/link/command scan                                         |
| [architecture/README.md](../architecture/README.md)                                                                                     | Maintained guide: text/link/command scan; corrected/current-status caveat        |
| [architecture/repository-structure.md](../architecture/repository-structure.md)                                                         | Maintained guide: text/link/command scan                                         |
| [architecture/system-overview.md](../architecture/system-overview.md)                                                                   | Maintained guide: text/link/command scan                                         |
| [architecture/trade-mandi-reference.md](../architecture/trade-mandi-reference.md)                                                       | Maintained guide: text/link/command scan                                         |
| [architecture/transport-request-freight.md](../architecture/transport-request-freight.md)                                               | Maintained guide: text/link/command scan                                         |
| [architecture/upfront-checkout-freight.md](../architecture/upfront-checkout-freight.md)                                                 | Maintained guide: text/link/command scan                                         |
| [architecture/vendor-consignment-documents.md](../architecture/vendor-consignment-documents.md)                                         | Maintained guide: text/link/command scan                                         |
| [architecture/vendor-direct-bank.md](../architecture/vendor-direct-bank.md)                                                             | Maintained guide: text/link/command scan                                         |
| [architecture/vendor-negotiated-products.md](../architecture/vendor-negotiated-products.md)                                             | Maintained guide: text/link/command scan                                         |
| [architecture/vendor-party-eway.md](../architecture/vendor-party-eway.md)                                                               | Maintained guide: text/link/command scan                                         |
| [architecture/vendor-seller-fulfilment.md](../architecture/vendor-seller-fulfilment.md)                                                 | Maintained guide: text/link/command scan                                         |
| [architecture/vendor-shipment-contacts.md](../architecture/vendor-shipment-contacts.md)                                                 | Maintained guide: text/link/command scan                                         |
| [architecture/vendor-weight-variance.md](../architecture/vendor-weight-variance.md)                                                     | Maintained guide: text/link/command scan                                         |
| [architecture/vendor-wholesale.md](../architecture/vendor-wholesale.md)                                                                 | Maintained guide: text/link/command scan                                         |
| [architecture/vendor-workspace-identity.md](../architecture/vendor-workspace-identity.md)                                               | Maintained guide: text/link/command scan; corrected/current-status caveat        |
| [architecture/verified-vendor-reviews.md](../architecture/verified-vendor-reviews.md)                                                   | Maintained guide: text/link/command scan                                         |
| [archive/audits/api-testing-handoff-2026-11-11.md](../archive/audits/api-testing-handoff-2026-11-11.md)                                 | Historical/reference: scan; preserve original evidence                           |
| [archive/audits/backend-integrations-2026-11-11.md](../archive/audits/backend-integrations-2026-11-11.md)                               | Historical/reference: scan; preserve original evidence                           |
| [archive/audits/backend-plan-gap.md](../archive/audits/backend-plan-gap.md)                                                             | Historical/reference: scan; preserve original evidence                           |
| [archive/audits/client-integration.md](../archive/audits/client-integration.md)                                                         | Historical/reference: scan; preserve original evidence                           |
| [archive/audits/live-backend-verification-2026-11-11.md](../archive/audits/live-backend-verification-2026-11-11.md)                     | Historical/reference: scan; preserve original evidence                           |
| [archive/audits/team-driver-review.md](../archive/audits/team-driver-review.md)                                                         | Historical/reference: scan; preserve original evidence                           |
| [archive/audits/team-fleet-review.md](../archive/audits/team-fleet-review.md)                                                           | Historical/reference: scan; preserve original evidence                           |
| [archive/audits/team-integration-review.md](../archive/audits/team-integration-review.md)                                               | Historical/reference: scan; preserve original evidence                           |
| [archive/audits/vendor-api-gap-list-2026-11.md](../archive/audits/vendor-api-gap-list-2026-11.md)                                       | Historical/reference: scan; preserve original evidence                           |
| [archive/demo-seed-2026-12-01.md](../archive/demo-seed-2026-12-01.md)                                                                   | Historical/reference: scan; preserve original evidence                           |
| [archive/design/driver-stitch/code.html](../archive/design/driver-stitch/code.html)                                                     | Historical/reference: scan; preserve original evidence                           |
| [archive/design/driver-stitch/DESIGN.md](../archive/design/driver-stitch/DESIGN.md)                                                     | Historical/reference: scan; preserve original evidence                           |
| [archive/design/driver-stitch/screen.png](../archive/design/driver-stitch/screen.png)                                                   | Historical/reference: scan; preserve original evidence                           |
| [archive/design/highway-earth-ochre-import.md](../archive/design/highway-earth-ochre-import.md)                                         | Historical/reference: scan; preserve original evidence                           |
| [archive/design/README.md](../archive/design/README.md)                                                                                 | Historical/reference: scan; preserve original evidence                           |
| [archive/migrations/driver-app-move.md](../archive/migrations/driver-app-move.md)                                                       | Historical/reference: scan; preserve original evidence                           |
| [archive/migrations/fleet-owner-move.md](../archive/migrations/fleet-owner-move.md)                                                     | Historical/reference: scan; preserve original evidence                           |
| [archive/migrations/monorepo-baseline-2026-11-13.md](../archive/migrations/monorepo-baseline-2026-11-13.md)                             | Historical/reference: scan; preserve original evidence                           |
| [archive/migrations/vendor-web-move.md](../archive/migrations/vendor-web-move.md)                                                       | Historical/reference: scan; preserve original evidence                           |
| [archive/plans/backend-master-plan-v1.3.md](../archive/plans/backend-master-plan-v1.3.md)                                               | Historical/reference: scan; preserve original evidence                           |
| [archive/product-specs/driver-version-plan.md](../archive/product-specs/driver-version-plan.md)                                         | Historical/reference: scan; preserve original evidence                           |
| [archive/product-specs/fleet-owner-product-spec.md](../archive/product-specs/fleet-owner-product-spec.md)                               | Historical/reference: scan; preserve original evidence                           |
| [archive/product-specs/vendor-product-spec.md](../archive/product-specs/vendor-product-spec.md)                                         | Historical/reference: scan; preserve original evidence                           |
| [archive/README.md](../archive/README.md)                                                                                               | Historical/reference: scan; preserve original evidence                           |
| [contributing/documentation.md](../contributing/documentation.md)                                                                       | Maintained guide: text/link/command scan                                         |
| [database/migrations-roles-and-rls.md](../database/migrations-roles-and-rls.md)                                                         | Maintained guide: text/link/command scan                                         |
| [database/README.md](../database/README.md)                                                                                             | Maintained guide: text/link/command scan; corrected/current-status caveat        |
| [database/schema-catalogue.md](../database/schema-catalogue.md)                                                                         | Maintained guide: text/link/command scan; corrected/current-status caveat        |
| [decisions/0001-npm-workspace-monorepo.md](../decisions/0001-npm-workspace-monorepo.md)                                                 | Maintained guide: text/link/command scan                                         |
| [decisions/0002-auth-and-database-authorization.md](../decisions/0002-auth-and-database-authorization.md)                               | Maintained guide: text/link/command scan                                         |
| [decisions/0003-sql-migrations-as-schema-authority.md](../decisions/0003-sql-migrations-as-schema-authority.md)                         | Maintained guide: text/link/command scan                                         |
| [decisions/0004-centralized-documentation.md](../decisions/0004-centralized-documentation.md)                                           | Maintained guide: text/link/command scan                                         |
| [decisions/0005-fresh-vt-deployments.md](../decisions/0005-fresh-vt-deployments.md)                                                     | Maintained guide: text/link/command scan                                         |
| [decisions/0006-api-contract-strategy.md](../decisions/0006-api-contract-strategy.md)                                                   | Maintained guide: text/link/command scan                                         |
| [decisions/0007-one-vt-release-target.md](../decisions/0007-one-vt-release-target.md)                                                   | Maintained guide: text/link/command scan                                         |
| [decisions/0008-zero-budget-operational-integrations.md](../decisions/0008-zero-budget-operational-integrations.md)                     | Maintained guide: text/link/command scan                                         |
| [decisions/0009-direct-bank-payment-record.md](../decisions/0009-direct-bank-payment-record.md)                                         | Maintained guide: text/link/command scan                                         |
| [decisions/0010-official-document-and-eway-path.md](../decisions/0010-official-document-and-eway-path.md)                               | Maintained guide: text/link/command scan                                         |
| [decisions/0011-explicit-trade-actor-and-self-trade.md](../decisions/0011-explicit-trade-actor-and-self-trade.md)                       | Maintained guide: text/link/command scan                                         |
| [decisions/0012-verified-business-reviews.md](../decisions/0012-verified-business-reviews.md)                                           | Maintained guide: text/link/command scan                                         |
| [decisions/0013-weight-tolerance-and-assessment.md](../decisions/0013-weight-tolerance-and-assessment.md)                               | Maintained guide: text/link/command scan                                         |
| [decisions/0014-trip-document-packet.md](../decisions/0014-trip-document-packet.md)                                                     | Maintained guide: text/link/command scan                                         |
| [decisions/0015-two-order-platform-priced-pooling.md](../decisions/0015-two-order-platform-priced-pooling.md)                           | Maintained guide: text/link/command scan                                         |
| [decisions/0016-pre-handover-booked-gate-corrections.md](../decisions/0016-pre-handover-booked-gate-corrections.md)                     | Maintained guide: text/link/command scan                                         |
| [decisions/README.md](../decisions/README.md)                                                                                           | Maintained guide: text/link/command scan                                         |
| [deployment/README.md](../deployment/README.md)                                                                                         | Maintained guide: text/link/command scan                                         |
| [design/experience-standards.md](../design/experience-standards.md)                                                                     | Maintained guide: text/link/command scan                                         |
| [design/information-architecture.md](../design/information-architecture.md)                                                             | Maintained guide: text/link/command scan                                         |
| [design/README.md](../design/README.md)                                                                                                 | Maintained guide: text/link/command scan                                         |
| [design/shared-ui.md](../design/shared-ui.md)                                                                                           | Maintained guide: text/link/command scan                                         |
| [development/api-logging.md](../development/api-logging.md)                                                                             | Maintained guide: text/link/command scan                                         |
| [development/dependency-versions.md](../development/dependency-versions.md)                                                             | Maintained guide: text/link/command scan                                         |
| [development/dispute-analytics.md](../development/dispute-analytics.md)                                                                 | Maintained guide: text/link/command scan                                         |
| [development/driver-component-tests.md](../development/driver-component-tests.md)                                                       | Maintained guide: text/link/command scan                                         |
| [development/fleet-auth-client.md](../development/fleet-auth-client.md)                                                                 | Maintained guide: text/link/command scan                                         |
| [development/fleet-forms.md](../development/fleet-forms.md)                                                                             | Maintained guide: text/link/command scan                                         |
| [development/knip.md](../development/knip.md)                                                                                           | Maintained guide: text/link/command scan                                         |
| [development/secrets-scanning.md](../development/secrets-scanning.md)                                                                   | Maintained guide: text/link/command scan                                         |
| [development/storybook.md](../development/storybook.md)                                                                                 | Maintained guide: text/link/command scan                                         |
| [development/tooling-implementation-plan.md](../development/tooling-implementation-plan.md)                                             | Maintained guide: text/link/command scan; corrected/current-status caveat        |
| [development/tooling-roadmap.md](../development/tooling-roadmap.md)                                                                     | Maintained guide: text/link/command scan                                         |
| [development/vendor-auth-client.md](../development/vendor-auth-client.md)                                                               | Maintained guide: text/link/command scan; corrected/current-status caveat        |
| [development/vendor-component-tests.md](../development/vendor-component-tests.md)                                                       | Maintained guide: text/link/command scan                                         |
| [development/vendor-query-and-preferences.md](../development/vendor-query-and-preferences.md)                                           | Maintained guide: text/link/command scan                                         |
| [development/web-bundle-analysis.md](../development/web-bundle-analysis.md)                                                             | Maintained guide: text/link/command scan                                         |
| [development/web-diagnostics-and-formatting.md](../development/web-diagnostics-and-formatting.md)                                       | Maintained guide: text/link/command scan                                         |
| [development/workflow.md](../development/workflow.md)                                                                                   | Maintained guide: text/link/command scan                                         |
| [development/workspace-analysis.md](../development/workspace-analysis.md)                                                               | Maintained guide: text/link/command scan                                         |
| [domain/booking-readiness.md](../domain/booking-readiness.md)                                                                           | Maintained guide: text/link/command scan                                         |
| [domain/driver-demo-workflows.md](../domain/driver-demo-workflows.md)                                                                   | Maintained guide: text/link/command scan                                         |
| [domain/driver-duty-and-vehicle.md](../domain/driver-duty-and-vehicle.md)                                                               | Maintained guide: text/link/command scan                                         |
| [domain/pooled-freight.md](../domain/pooled-freight.md)                                                                                 | Maintained guide: text/link/command scan                                         |
| [domain/README.md](../domain/README.md)                                                                                                 | Maintained guide: text/link/command scan                                         |
| [domain/state-machines.md](../domain/state-machines.md)                                                                                 | Maintained guide: text/link/command scan                                         |
| [domain/vehicle-compliance.md](../domain/vehicle-compliance.md)                                                                         | Maintained guide: text/link/command scan                                         |
| [domain/workflows.md](../domain/workflows.md)                                                                                           | Maintained guide: text/link/command scan                                         |
| [getting-started/environment.md](../getting-started/environment.md)                                                                     | Maintained guide: text/link/command scan; corrected/current-status caveat        |
| [getting-started/setup.md](../getting-started/setup.md)                                                                                 | Maintained guide: text/link/command scan                                         |
| [legal/project-rights-and-publication.md](../legal/project-rights-and-publication.md)                                                   | Maintained guide: text/link/command scan                                         |
| [operations/admin-audit-2026-12-11.md](../operations/admin-audit-2026-12-11.md)                                                         | Dated evidence: scan; original results retained                                  |
| [operations/admin-dashboard-audit-2026-12-06.md](../operations/admin-dashboard-audit-2026-12-06.md)                                     | Dated evidence: scan; original results retained                                  |
| [operations/API_MOVE_RUNBOOK.md](../operations/API_MOVE_RUNBOOK.md)                                                                     | Maintained guide: text/link/command scan                                         |
| [operations/demo-removal-audit-2026-12-03.md](../operations/demo-removal-audit-2026-12-03.md)                                           | Dated evidence: scan; original results retained                                  |
| [operations/documentation-audit-2026-12-04.md](../operations/documentation-audit-2026-12-04.md)                                         | Dated evidence: scan; original results retained                                  |
| [operations/documentation-audit-2026-12-09.md](../operations/documentation-audit-2026-12-09.md)                                         | Dated evidence: scan; original results retained                                  |
| [operations/documentation-audit-2026-12-10.md](../operations/documentation-audit-2026-12-10.md)                                         | Dated evidence: scan; original results retained; corrected/current-status caveat |
| [operations/driver-device-testing.md](../operations/driver-device-testing.md)                                                           | Maintained guide: text/link/command scan                                         |
| [operations/full-audit-2026-12-03.md](../operations/full-audit-2026-12-03.md)                                                           | Dated evidence: scan; original results retained                                  |
| [operations/full-audit-round-2-2026-12-03.md](../operations/full-audit-round-2-2026-12-03.md)                                           | Dated evidence: scan; original results retained                                  |
| [operations/full-project-audit-2026-12-06.md](../operations/full-project-audit-2026-12-06.md)                                           | Dated evidence: scan; original results retained                                  |
| [operations/HOSTING_PLAN.md](../operations/HOSTING_PLAN.md)                                                                             | Maintained guide: text/link/command scan                                         |
| [operations/in-progress-audit-2026-12-11.md](../operations/in-progress-audit-2026-12-11.md)                                             | Dated evidence: scan; original results retained                                  |
| [operations/in-progress-review-after-otp-2026-12-11.md](../operations/in-progress-review-after-otp-2026-12-11.md)                       | Dated evidence: scan; original results retained; corrected/current-status caveat |
| [operations/incident-response.md](../operations/incident-response.md)                                                                   | Maintained guide: text/link/command scan                                         |
| [operations/migration-gap-2026-12-11.md](../operations/migration-gap-2026-12-11.md)                                                     | Dated evidence: scan; original results retained                                  |
| [operations/migration-rollout-2026-12-11.md](../operations/migration-rollout-2026-12-11.md)                                             | Dated evidence: scan; original results retained                                  |
| [operations/prayaan-infra-cutover.md](../operations/prayaan-infra-cutover.md)                                                           | Maintained guide: text/link/command scan                                         |
| [operations/README.md](../operations/README.md)                                                                                         | Maintained guide: text/link/command scan; corrected/current-status caveat        |
| [operations/realtime-trade-chat.md](../operations/realtime-trade-chat.md)                                                               | Maintained guide: text/link/command scan                                         |
| [operations/reference-catalogue.md](../operations/reference-catalogue.md)                                                               | Maintained guide: text/link/command scan                                         |
| [operations/release-rehearsal.md](../operations/release-rehearsal.md)                                                                   | Maintained guide: text/link/command scan                                         |
| [operations/smtp-otp-delivery.md](../operations/smtp-otp-delivery.md)                                                                   | Maintained guide: text/link/command scan                                         |
| [operations/verification-audit-2026-12-02.md](../operations/verification-audit-2026-12-02.md)                                           | Dated evidence: scan; original results retained                                  |
| [operations/verification-audit-2026-12-04.md](../operations/verification-audit-2026-12-04.md)                                           | Dated evidence: scan; original results retained                                  |
| [operations/verification-audit-2026-12-06-followup.md](../operations/verification-audit-2026-12-06-followup.md)                         | Dated evidence: scan; original results retained                                  |
| [operations/verification-audit-2026-12-06.md](../operations/verification-audit-2026-12-06.md)                                           | Dated evidence: scan; original results retained                                  |
| [operations/vt-name-migration.md](../operations/vt-name-migration.md)                                                                   | Maintained guide: text/link/command scan; corrected/current-status caveat        |
| [product/admin-dashboard-proposal.md](../product/admin-dashboard-proposal.md)                                                           | Maintained guide: text/link/command scan                                         |
| [product/PRD.md](../product/PRD.md)                                                                                                     | Maintained guide: text/link/command scan; corrected/current-status caveat        |
| [product/requirements-traceability.md](../product/requirements-traceability.md)                                                         | Maintained guide: text/link/command scan                                         |
| [project-overview.md](../project-overview.md)                                                                                           | Maintained guide: text/link/command scan; corrected/current-status caveat        |
| [README.md](../README.md)                                                                                                               | Maintained guide: text/link/command scan; corrected/current-status caveat        |
| [references/commands.md](../references/commands.md)                                                                                     | Maintained guide: text/link/command scan                                         |
| [references/external-systems.md](../references/external-systems.md)                                                                     | Maintained guide: text/link/command scan                                         |
| [references/fleet-owner/fleet-owner-prd-team-review.docx](../references/fleet-owner/fleet-owner-prd-team-review.docx)                   | Retained reference asset: inventoried, not rewritten or recertified              |
| [references/fleet-owner/fleet-owner-ui-ux-specification-v1.1.docx](../references/fleet-owner/fleet-owner-ui-ux-specification-v1.1.docx) | Retained reference asset: inventoried, not rewritten or recertified              |
| [references/fleet-owner/historical-background-border.png](../references/fleet-owner/historical-background-border.png)                   | Retained reference asset: inventoried, not rewritten or recertified              |
| [references/fleet-owner/india-goods-transport-vehicles.xlsx](../references/fleet-owner/india-goods-transport-vehicles.xlsx)             | Retained reference asset: inventoried, not rewritten or recertified              |
| [references/fleet-owner/README.md](../references/fleet-owner/README.md)                                                                 | Maintained guide: text/link/command scan                                         |
| [references/glossary.md](../references/glossary.md)                                                                                     | Maintained guide: text/link/command scan                                         |
| [references/README.md](../references/README.md)                                                                                         | Maintained guide: text/link/command scan                                         |
| [references/source-of-truth.md](../references/source-of-truth.md)                                                                       | Maintained guide: text/link/command scan                                         |
| [references/vendor-web/b2b-product-catalogue-all-categories.xlsx](../references/vendor-web/b2b-product-catalogue-all-categories.xlsx)   | Retained reference asset: inventoried, not rewritten or recertified              |
| [security/README.md](../security/README.md)                                                                                             | Maintained guide: text/link/command scan; corrected/current-status caveat        |
| [status.md](../status.md)                                                                                                               | Maintained guide: text/link/command scan; corrected/current-status caveat        |
| [team/environment-handoff.md](../team/environment-handoff.md)                                                                           | Maintained guide: text/link/command scan; corrected/current-status caveat        |
| [team/git-handbook.md](../team/git-handbook.md)                                                                                         | Maintained guide: text/link/command scan                                         |
| [team/onboarding.md](../team/onboarding.md)                                                                                             | Maintained guide: text/link/command scan                                         |
| [team/ownership-and-review.md](../team/ownership-and-review.md)                                                                         | Maintained guide: text/link/command scan                                         |
| [team/release-checklist.md](../team/release-checklist.md)                                                                               | Maintained guide: text/link/command scan                                         |
| [team/task-delivery-2026-12-07.md](../team/task-delivery-2026-12-07.md)                                                                 | Dated evidence: scan; original results retained                                  |
| [technical/carrier-quotes-and-driver-sync.md](../technical/carrier-quotes-and-driver-sync.md)                                           | Maintained guide: text/link/command scan                                         |
| [technical/non-functional-requirements.md](../technical/non-functional-requirements.md)                                                 | Maintained guide: text/link/command scan                                         |
| [technical/TRD.md](../technical/TRD.md)                                                                                                 | Maintained guide: text/link/command scan; corrected/current-status caveat        |
| [testing/admin-document-reviews-2026-12-11.md](../testing/admin-document-reviews-2026-12-11.md)                                         | Dated evidence: scan; original results retained                                  |
| [testing/admin-entity-verification-2026-12-11.md](../testing/admin-entity-verification-2026-12-11.md)                                   | Dated evidence: scan; original results retained; corrected/current-status caveat |
| [testing/android-e2e.md](../testing/android-e2e.md)                                                                                     | Maintained guide: text/link/command scan                                         |
| [testing/api.md](../testing/api.md)                                                                                                     | Maintained guide: text/link/command scan                                         |
| [testing/app-branding-2026-12-11.md](../testing/app-branding-2026-12-11.md)                                                             | Dated evidence: scan; original results retained; corrected/current-status caveat |
| [testing/app-session-api-2026-12-10.md](../testing/app-session-api-2026-12-10.md)                                                       | Dated evidence: scan; original results retained; corrected/current-status caveat |
| [testing/booked-gate-corrections-2026-12-10.md](../testing/booked-gate-corrections-2026-12-10.md)                                       | Dated evidence: scan; original results retained                                  |
| [testing/canonical-goods-taxonomy.md](../testing/canonical-goods-taxonomy.md)                                                           | Maintained guide: text/link/command scan                                         |
| [testing/dispatch-review-confirmation-2026-12-11.md](../testing/dispatch-review-confirmation-2026-12-11.md)                             | Dated evidence: scan; original results retained; corrected/current-status caveat |
| [testing/driver-active-actions-2026-12-11.md](../testing/driver-active-actions-2026-12-11.md)                                           | Dated evidence: scan; original results retained                                  |
| [testing/driver-identity-2026-12-11.md](../testing/driver-identity-2026-12-11.md)                                                       | Dated evidence: scan; original results retained                                  |
| [testing/driver-navigation-handoff-2026-12-11.md](../testing/driver-navigation-handoff-2026-12-11.md)                                   | Dated evidence: scan; original results retained                                  |
| [testing/driver-pooled-ui-2026-12-11.md](../testing/driver-pooled-ui-2026-12-11.md)                                                     | Dated evidence: scan; original results retained                                  |
| [testing/driver-quantity-conflict-retry-2026-12-11.md](../testing/driver-quantity-conflict-retry-2026-12-11.md)                         | Dated evidence: scan; original results retained                                  |
| [testing/faker.md](../testing/faker.md)                                                                                                 | Maintained guide: text/link/command scan                                         |
| [testing/fleet-advisory-fit-2026-12-11.md](../testing/fleet-advisory-fit-2026-12-11.md)                                                 | Dated evidence: scan; original results retained                                  |
| [testing/fleet-canonical-road-rollout-2026-12-10.md](../testing/fleet-canonical-road-rollout-2026-12-10.md)                             | Dated evidence: scan; original results retained                                  |
| [testing/fleet-duplicate-registration-2026-12-11.md](../testing/fleet-duplicate-registration-2026-12-11.md)                             | Dated evidence: scan; original results retained                                  |
| [testing/fleet-freight-display-2026-12-11.md](../testing/fleet-freight-display-2026-12-11.md)                                           | Dated evidence: scan; original results retained                                  |
| [testing/fleet-pending-otp-2026-12-11.md](../testing/fleet-pending-otp-2026-12-11.md)                                                   | Dated evidence: scan; original results retained                                  |
| [testing/fleet-scoped-sessions-2026-12-11.md](../testing/fleet-scoped-sessions-2026-12-11.md)                                           | Dated evidence: scan; original results retained                                  |
| [testing/fleet-workspace-identity-2026-12-11.md](../testing/fleet-workspace-identity-2026-12-11.md)                                     | Dated evidence: scan; original results retained                                  |
| [testing/full-verification-2026-12-10.md](../testing/full-verification-2026-12-10.md)                                                   | Dated evidence: scan; original results retained                                  |
| [testing/incident-photo-acceptance.md](../testing/incident-photo-acceptance.md)                                                         | Maintained guide: text/link/command scan                                         |
| [testing/listing-packing-2026-12-11.md](../testing/listing-packing-2026-12-11.md)                                                       | Dated evidence: scan; original results retained                                  |
| [testing/milestone-email-epod-acceptance-2026-12-10.md](../testing/milestone-email-epod-acceptance-2026-12-10.md)                       | Dated evidence: scan; original results retained                                  |
| [testing/msw.md](../testing/msw.md)                                                                                                     | Maintained guide: text/link/command scan                                         |
| [testing/pooling-account-to-delivery.md](../testing/pooling-account-to-delivery.md)                                                     | Maintained guide: text/link/command scan                                         |
| [testing/pooling-e2e-results-2026-12-09.md](../testing/pooling-e2e-results-2026-12-09.md)                                               | Dated evidence: scan; original results retained                                  |
| [testing/pooling-local-repeat-2026-12-11.md](../testing/pooling-local-repeat-2026-12-11.md)                                             | Dated evidence: scan; original results retained; corrected/current-status caveat |
| [testing/prayaan-infra-2026-12-11.md](../testing/prayaan-infra-2026-12-11.md)                                                           | Dated evidence: scan; original results retained                                  |
| [testing/qa-progress-2026-12-08.md](../testing/qa-progress-2026-12-08.md)                                                               | Dated evidence: scan; original results retained                                  |
| [testing/README.md](../testing/README.md)                                                                                               | Maintained guide: text/link/command scan; corrected/current-status caveat        |
| [testing/trade-mandi-reference-2026-12-11.md](../testing/trade-mandi-reference-2026-12-11.md)                                           | Dated evidence: scan; original results retained                                  |
| [testing/transport-request-freight-2026-12-11.md](../testing/transport-request-freight-2026-12-11.md)                                   | Dated evidence: scan; original results retained                                  |
| [testing/two-order-pooling-mvp.md](../testing/two-order-pooling-mvp.md)                                                                 | Maintained guide: text/link/command scan                                         |
| [testing/unload-variance-2026-12-11.md](../testing/unload-variance-2026-12-11.md)                                                       | Dated evidence: scan; original results retained                                  |
| [testing/upfront-checkout-freight-2026-12-11.md](../testing/upfront-checkout-freight-2026-12-11.md)                                     | Dated evidence: scan; original results retained                                  |
| [testing/vendor-direct-bank-2026-12-11.md](../testing/vendor-direct-bank-2026-12-11.md)                                                 | Dated evidence: scan; original results retained                                  |
| [testing/vendor-documents-2026-12-11.md](../testing/vendor-documents-2026-12-11.md)                                                     | Dated evidence: scan; original results retained                                  |
| [testing/vendor-listing-packing-2026-12-11.md](../testing/vendor-listing-packing-2026-12-11.md)                                         | Dated evidence: scan; original results retained                                  |
| [testing/vendor-negotiated-products-2026-12-11.md](../testing/vendor-negotiated-products-2026-12-11.md)                                 | Dated evidence: scan; original results retained                                  |
| [testing/vendor-negotiation-acceptance-2026-12-11.md](../testing/vendor-negotiation-acceptance-2026-12-11.md)                           | Dated evidence: scan; original results retained; corrected/current-status caveat |
| [testing/vendor-packing-management-2026-12-11.md](../testing/vendor-packing-management-2026-12-11.md)                                   | Dated evidence: scan; original results retained; corrected/current-status caveat |
| [testing/vendor-party-eway-2026-12-11.md](../testing/vendor-party-eway-2026-12-11.md)                                                   | Dated evidence: scan; original results retained                                  |
| [testing/vendor-reviews-2026-12-11.md](../testing/vendor-reviews-2026-12-11.md)                                                         | Dated evidence: scan; original results retained; corrected/current-status caveat |
| [testing/vendor-seller-fulfilment-2026-12-11.md](../testing/vendor-seller-fulfilment-2026-12-11.md)                                     | Dated evidence: scan; original results retained; corrected/current-status caveat |
| [testing/vendor-shipment-contacts-2026-12-11.md](../testing/vendor-shipment-contacts-2026-12-11.md)                                     | Dated evidence: scan; original results retained                                  |
| [testing/vendor-upfront-checkout-2026-12-11.md](../testing/vendor-upfront-checkout-2026-12-11.md)                                       | Dated evidence: scan; original results retained                                  |
| [testing/vendor-weight-variance-2026-12-11.md](../testing/vendor-weight-variance-2026-12-11.md)                                         | Dated evidence: scan; original results retained                                  |
| [testing/vendor-wholesale-2026-12-11.md](../testing/vendor-wholesale-2026-12-11.md)                                                     | Dated evidence: scan; original results retained                                  |
| [testing/vendor-workspace-identity-2026-12-11.md](../testing/vendor-workspace-identity-2026-12-11.md)                                   | Dated evidence: scan; original results retained; corrected/current-status caveat |
| [testing/web-e2e.md](../testing/web-e2e.md)                                                                                             | Maintained guide: text/link/command scan                                         |
