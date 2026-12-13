# Whole-folder documentation consistency audit — 10 December 2026

**Historical audit:** the [11 December follow-up](documentation-audit-2026-12-11.md) supersedes the pending client migrations, old handoff and other current-state statements below. Original verification results remain dated evidence.

Baseline: `main` at `275a0a86` (PR #434). This audit covers every file in
`docs/`, including historical records, generated contracts and retained assets.
The table below records the actual treatment, rather than claiming that a link
check proves the implementation described by each sentence.

## Current implementation corrections

- PR #420 is merged; its supported scope remains a two-order pilot.
- API scoped sessions are merged through migration `20261210016400`; all three
  customer clients still require rollout. Legacy client auth guides link the
  separate scope/header/cookie contract.
- Lakshay implements all app/API work and Rohan tests. Old plan owner tables
  and dated delivery records do not assign work to unavailable members.
- Trade Chat private Realtime is implemented, with participant authorization,
  refetch and fallback polling; release delivery still needs verification.
- Direct-bank recording and independent manual document review are implemented;
  real bank/official-bill acceptance is unavailable. Simulation guides now point
  to the strict intake/manual-review and party-issued e-way alternatives.
- The release rehearsal no longer describes road distance as a demo client
  input. Provider snapshots and the configured pilot tariff remain distinct
  from truck certification or market freight quotes.
- The Admin project exists with dated deployment evidence; first deployment
  is no longer described as future work. Signed-in acceptance remains open.
- The environment guide documents the real-mail test opt-in. The encrypted
  7 December environment archive remains outdated; no new archive was made.
- OpenAPI and generated types were stale because the app-context description
  changed. Regeneration changes the description only, with no wire shape change.

## What these checks establish

All Markdown content was scanned for placement, local links, inline repository
paths and npm script references. Source ownership and the identified changing
contracts were reviewed against manifests, route modules, auth configuration,
migrations and client guides. Historical bodies retain their dated findings
with a visible current-status warning. Retained DOCX/XLSX/image/HTML assets are
historical/reference material, not revised living specifications.

This is a documentation consistency pass. It does not claim every unchanged
sentence was independently verified against runtime behavior, nor that every
runbook was executed. No hosted deployment, Trello state, installed APK, live
bank transfer, official bill or full application suite was certified here.

## Verification

Passed: `docs:check` (200 repository Markdown files), `env:check`,
`deps:check` (seven workspaces), `openapi:check` (307 operations),
Prettier on edited maintained guides and this report, and `git diff --check`. The inline-path scan found the removed seed
script only in a historical demo-removal audit and a Fleet test path relative
to its app. Local links do not validate remote URLs or heading anchors.

## Follow-up content review against source

Reviewed against code at `e6f500b6` on 10 December. This follow-up corrected
behavior claims beyond the original static scan. The source evidence below
identifies the contracts inspected; it is not a fresh execution of those flows.

| Documentation                                         | Owning source and result                                                                                                                                                                                               |
| ----------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Fleet reset, registry and service guides              | `apps/fleet-owner/src/repositories/repositoryRegistry.ts`; no seeded repository or `resetAllApplicationData` helper remains. Removed that obsolete instruction.                                                        |
| Driver backend requirements and integration agreement | `apps/driver/src/services/partyEway.ts`; party-supplied evidence reads and authorized downloads exist. Official issuance does not.                                                                                     |
| Component model, data/event flows, Faker guide        | `apps/driver/src/repositories/index.ts`, `local/SqliteSyncRepository.ts`; live API registry, five supported replay payload kinds, confirmed rows persisted until cleanup.                                              |
| Fleet test guides and QA cases                        | `tests/e2e/web/playwright.config.ts`; API-mode web servers and controlled responses, not a seeded local create journey.                                                                                                |
| Developer workflow                                    | `prettier.config.mjs`; Driver disables the Tailwind sorting plugin rather than loading its Tailwind 3 config through the plugin.                                                                                       |
| Secret scanning                                       | `.github/workflows/secrets.yml`, `.gitleaksignore`, root scripts; workflow intent is distinct from a hosted run, two exact history exceptions remain.                                                                  |
| Vendor Query guide                                    | `apps/vendor-web/src/features/negotiations/offer-realtime.ts`; private grants/subscriptions are implemented. Vendor notification API scope stays account-wide despite business-partitioned cache keys.                 |
| API contract ADR                                      | `packages/api-contract/package.json`, `src/generated.ts`; the shared type package exists.                                                                                                                              |
| Direct-bank and e-way handoffs                        | `apps/api/src/routes/direct-bank.ts`, `direct-bank-schema.ts`, `party-eway.ts`, `party-eway-schema.ts`, `direct-bank-release.ts`; implemented states and payee confirmation, manual evidence review and gated release. |
| Ratings handoff and ADR                               | `apps/api/src/routes/reviews.ts`; owner eligibility, duplicate semantics, version checks, 14-day edit closure and limited-sample metrics.                                                                              |
| Driver manifest and pickup readiness                  | `apps/api/src/routes/execution.ts`, `pickup-readiness.ts`; acknowledged manifest read, in-progress pickup readiness and on-trip load eligibility. Removed the false post-start 409 claim.                              |
| Packet and weight ADRs                                | `apps/api/src/routes/document-packet.ts`, `SqliteSyncRepository.ts`, correction/readiness contracts; distinguish party-supplied records from simulation and ordinary immutability from the audited UNLOAD exception.   |
| Admin overview                                        | `apps/api/src/routes/platform.ts`; 15-minute stale heartbeat and super-admin-only controls remain as documented.                                                                                                       |
| Road/location guide                                   | `apps/api/src/geoapify-budget.ts`; 2,900 UTC-day credits, four requests/second and conservative 21-credit route reservation remain the implemented guard.                                                              |
| Formatting and Turbo guides                           | `packages/ui/src/lib/format.ts`, `turbo.json`; rupee input, four-digit quantity precision, Kolkata timestamps, local typecheck cache and uncached builds/tests.                                                        |
| Project overview and release checklist                | Root workspaces and migration directory; five app plus two shared workspaces, migration head 164. Earlier API reachability is dated evidence.                                                                          |
| ADR index                                             | Accepted first-release decisions 0009/0010 now agree with their own records.                                                                                                                                           |
| PRD/TRD and NFR                                       | Distinguish initial departure from a later pooled pickup, finite full-taxonomy reads from growing operational lists, and implemented contracts from release acceptance.                                                |

The endpoint-method/path scan across maintained Markdown matched the generated
API inventory after normalizing parameter names. Remaining shorthand examples
use relative route fragments, angle-bracket placeholders or literal contact
kinds, rather than additional API endpoints. E-way review/download/cancel examples
now show their full consignment prefix.

Historical records retain their original observations. Policy and proposed
requirements express decisions or acceptance criteria; their presence does not
assert that the application satisfies every requirement. Legal/reference assets
remain inputs rather than a code-derived ownership or authenticity finding.

## Complete file inventory

| Document / asset                                                                                                                        | Treatment                                                             |
| --------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| [ai/engineering-playbook.md](../ai/engineering-playbook.md)                                                                             | Maintained guide / decision / plan; placement and local links scanned |
| [ai/feature-and-data-policy.md](../ai/feature-and-data-policy.md)                                                                       | Maintained guide / decision / plan; placement and local links scanned |
| [ai/project-context.md](../ai/project-context.md)                                                                                       | Maintained guide / decision / plan; source references scanned         |
| [ai/README.md](../ai/README.md)                                                                                                         | Maintained guide / decision / plan; placement and local links scanned |
| [api/b2b-product-catalogue-handoff.md](../api/b2b-product-catalogue-handoff.md)                                                         | Maintained guide / decision / plan; placement and local links scanned |
| [api/backend-handoff-2026-12-07.md](../api/backend-handoff-2026-12-07.md)                                                               | Historical evidence; source references scanned                        |
| [api/direct-bank-payment-handoff.md](../api/direct-bank-payment-handoff.md)                                                             | Maintained guide / decision / plan; source references scanned         |
| [api/driver-load-manifest-handoff.md](../api/driver-load-manifest-handoff.md)                                                           | Maintained guide / decision / plan; source references scanned         |
| [api/driver-pickup-readiness.md](../api/driver-pickup-readiness.md)                                                                     | Maintained guide / decision / plan; placement and local links scanned |
| [api/endpoint-reference.md](../api/endpoint-reference.md)                                                                               | Maintained guide / decision / plan; placement and local links scanned |
| [api/frontend-integration.md](../api/frontend-integration.md)                                                                           | Maintained guide / decision / plan; source references scanned         |
| [api/generated-types.md](../api/generated-types.md)                                                                                     | Maintained guide / decision / plan; source references scanned         |
| [api/india-vehicle-reference-handoff.md](../api/india-vehicle-reference-handoff.md)                                                     | Maintained guide / decision / plan; placement and local links scanned |
| [api/integrations/implementation.md](../api/integrations/implementation.md)                                                             | Maintained guide / decision / plan; source references scanned         |
| [api/integrations/roadmap.md](../api/integrations/roadmap.md)                                                                           | Maintained guide / decision / plan; source references scanned         |
| [api/mandi-reference-handoff.md](../api/mandi-reference-handoff.md)                                                                     | Maintained guide / decision / plan; source references scanned         |
| [api/manual-document-review-handoff.md](../api/manual-document-review-handoff.md)                                                       | Maintained guide / decision / plan; placement and local links scanned |
| [api/milestone-email-delivery.md](../api/milestone-email-delivery.md)                                                                   | Maintained guide / decision / plan; placement and local links scanned |
| [api/model-adapters.md](../api/model-adapters.md)                                                                                       | Maintained guide / decision / plan; placement and local links scanned |
| [api/openapi.yaml](../api/openapi.yaml)                                                                                                 | Generated contract; regenerated and checked                           |
| [api/overview.md](../api/overview.md)                                                                                                   | Maintained guide / decision / plan; source references scanned         |
| [api/party-eway-handoff.md](../api/party-eway-handoff.md)                                                                               | Maintained guide / decision / plan; placement and local links scanned |
| [api/shipment-contacts.md](../api/shipment-contacts.md)                                                                                 | Maintained guide / decision / plan; placement and local links scanned |
| [api/verified-ratings-handoff.md](../api/verified-ratings-handoff.md)                                                                   | Maintained guide / decision / plan; source references scanned         |
| [api/wholesale-order-contract.md](../api/wholesale-order-contract.md)                                                                   | Maintained guide / decision / plan; placement and local links scanned |
| [api/zod-openapi-migration.md](../api/zod-openapi-migration.md)                                                                         | Maintained guide / decision / plan; source references scanned         |
| [apps/admin-web/overview.md](../apps/admin-web/overview.md)                                                                             | Maintained guide / decision / plan; source references scanned         |
| [apps/driver/api-integration.md](../apps/driver/api-integration.md)                                                                     | Maintained guide / decision / plan; source references scanned         |
| [apps/driver/backend-requirements.md](../apps/driver/backend-requirements.md)                                                           | Maintained guide / decision / plan; placement and local links scanned |
| [apps/driver/changelog.md](../apps/driver/changelog.md)                                                                                 | Historical evidence; placement and local links scanned                |
| [apps/driver/data-model.md](../apps/driver/data-model.md)                                                                               | Maintained guide / decision / plan; source references scanned         |
| [apps/driver/development-reference.md](../apps/driver/development-reference.md)                                                         | Maintained guide / decision / plan; source references scanned         |
| [apps/driver/document-packet.md](../apps/driver/document-packet.md)                                                                     | Maintained guide / decision / plan; placement and local links scanned |
| [apps/driver/integration-agreement.md](../apps/driver/integration-agreement.md)                                                         | Maintained guide / decision / plan; source references scanned         |
| [apps/fleet-owner/api-contract.md](../apps/fleet-owner/api-contract.md)                                                                 | Maintained guide / decision / plan; source references scanned         |
| [apps/fleet-owner/api-handoff.md](../apps/fleet-owner/api-handoff.md)                                                                   | Maintained guide / decision / plan; source references scanned         |
| [apps/fleet-owner/api-integration.md](../apps/fleet-owner/api-integration.md)                                                           | Maintained guide / decision / plan; source references scanned         |
| [apps/fleet-owner/api-use-cases.md](../apps/fleet-owner/api-use-cases.md)                                                               | Maintained guide / decision / plan; placement and local links scanned |
| [apps/fleet-owner/architecture.md](../apps/fleet-owner/architecture.md)                                                                 | Maintained guide / decision / plan; source references scanned         |
| [apps/fleet-owner/cleanup-plan.md](../apps/fleet-owner/cleanup-plan.md)                                                                 | Maintained guide / decision / plan; source references scanned         |
| [apps/fleet-owner/data-model.md](../apps/fleet-owner/data-model.md)                                                                     | Maintained guide / decision / plan; source references scanned         |
| [apps/fleet-owner/data-reset.md](../apps/fleet-owner/data-reset.md)                                                                     | Maintained guide / decision / plan; placement and local links scanned |
| [apps/fleet-owner/demo-limitations.md](../apps/fleet-owner/demo-limitations.md)                                                         | Maintained guide / decision / plan; placement and local links scanned |
| [apps/fleet-owner/document-packet.md](../apps/fleet-owner/document-packet.md)                                                           | Maintained guide / decision / plan; placement and local links scanned |
| [apps/fleet-owner/local-development.md](../apps/fleet-owner/local-development.md)                                                       | Maintained guide / decision / plan; source references scanned         |
| [apps/fleet-owner/model-mapping.md](../apps/fleet-owner/model-mapping.md)                                                               | Maintained guide / decision / plan; source references scanned         |
| [apps/fleet-owner/overview.md](../apps/fleet-owner/overview.md)                                                                         | Maintained guide / decision / plan; source references scanned         |
| [apps/fleet-owner/service-layer.md](../apps/fleet-owner/service-layer.md)                                                               | Maintained guide / decision / plan; source references scanned         |
| [apps/fleet-owner/testing.md](../apps/fleet-owner/testing.md)                                                                           | Maintained guide / decision / plan; source references scanned         |
| [apps/README.md](../apps/README.md)                                                                                                     | Maintained guide / decision / plan; source references scanned         |
| [apps/vendor-web/api-integration.md](../apps/vendor-web/api-integration.md)                                                             | Maintained guide / decision / plan; source references scanned         |
| [apps/vendor-web/data-model.md](../apps/vendor-web/data-model.md)                                                                       | Maintained guide / decision / plan; source references scanned         |
| [apps/vendor-web/overview.md](../apps/vendor-web/overview.md)                                                                           | Maintained guide / decision / plan; source references scanned         |
| [apps/vendor-web/vendor-web-cleanup-plan.md](../apps/vendor-web/vendor-web-cleanup-plan.md)                                             | Maintained guide / decision / plan; placement and local links scanned |
| [architecture/app-identity-context.md](../architecture/app-identity-context.md)                                                         | Maintained guide / decision / plan; placement and local links scanned |
| [architecture/authentication-and-authorization.md](../architecture/authentication-and-authorization.md)                                 | Maintained guide / decision / plan; placement and local links scanned |
| [architecture/component-model.md](../architecture/component-model.md)                                                                   | Maintained guide / decision / plan; placement and local links scanned |
| [architecture/data-and-event-flows.md](../architecture/data-and-event-flows.md)                                                         | Maintained guide / decision / plan; placement and local links scanned |
| [architecture/MONOREPO_MIGRATION_PLAN.md](../architecture/MONOREPO_MIGRATION_PLAN.md)                                                   | Maintained guide / decision / plan; source references scanned         |
| [architecture/operational-locations.md](../architecture/operational-locations.md)                                                       | Maintained guide / decision / plan; placement and local links scanned |
| [architecture/packing-capacity.md](../architecture/packing-capacity.md)                                                                 | Maintained guide / decision / plan; placement and local links scanned |
| [architecture/README.md](../architecture/README.md)                                                                                     | Maintained guide / decision / plan; placement and local links scanned |
| [architecture/repository-structure.md](../architecture/repository-structure.md)                                                         | Maintained guide / decision / plan; source references scanned         |
| [architecture/system-overview.md](../architecture/system-overview.md)                                                                   | Maintained guide / decision / plan; placement and local links scanned |
| [archive/audits/api-testing-handoff-2026-11-11.md](../archive/audits/api-testing-handoff-2026-11-11.md)                                 | Historical evidence; source references scanned                        |
| [archive/audits/backend-integrations-2026-11-11.md](../archive/audits/backend-integrations-2026-11-11.md)                               | Historical evidence; source references scanned                        |
| [archive/audits/backend-plan-gap.md](../archive/audits/backend-plan-gap.md)                                                             | Historical evidence; placement and local links scanned                |
| [archive/audits/client-integration.md](../archive/audits/client-integration.md)                                                         | Historical evidence; source references scanned                        |
| [archive/audits/live-backend-verification-2026-11-11.md](../archive/audits/live-backend-verification-2026-11-11.md)                     | Historical evidence; placement and local links scanned                |
| [archive/audits/team-driver-review.md](../archive/audits/team-driver-review.md)                                                         | Historical evidence; placement and local links scanned                |
| [archive/audits/team-fleet-review.md](../archive/audits/team-fleet-review.md)                                                           | Historical evidence; placement and local links scanned                |
| [archive/audits/team-integration-review.md](../archive/audits/team-integration-review.md)                                               | Historical evidence; placement and local links scanned                |
| [archive/audits/vendor-api-gap-list-2026-11.md](../archive/audits/vendor-api-gap-list-2026-11.md)                                       | Historical evidence; source references scanned                        |
| [archive/demo-seed-2026-12-01.md](../archive/demo-seed-2026-12-01.md)                                                                   | Historical evidence; source references scanned                        |
| [archive/design/driver-stitch/code.html](../archive/design/driver-stitch/code.html)                                                     | Retained reference asset; not current product authority               |
| [archive/design/driver-stitch/DESIGN.md](../archive/design/driver-stitch/DESIGN.md)                                                     | Historical evidence; placement and local links scanned                |
| [archive/design/driver-stitch/screen.png](../archive/design/driver-stitch/screen.png)                                                   | Retained reference asset; not current product authority               |
| [archive/design/highway-earth-ochre-import.md](../archive/design/highway-earth-ochre-import.md)                                         | Historical evidence; placement and local links scanned                |
| [archive/design/README.md](../archive/design/README.md)                                                                                 | Historical evidence; placement and local links scanned                |
| [archive/migrations/driver-app-move.md](../archive/migrations/driver-app-move.md)                                                       | Historical evidence; source references scanned                        |
| [archive/migrations/fleet-owner-move.md](../archive/migrations/fleet-owner-move.md)                                                     | Historical evidence; source references scanned                        |
| [archive/migrations/monorepo-baseline-2026-11-13.md](../archive/migrations/monorepo-baseline-2026-11-13.md)                             | Historical evidence; source references scanned                        |
| [archive/migrations/vendor-web-move.md](../archive/migrations/vendor-web-move.md)                                                       | Historical evidence; source references scanned                        |
| [archive/plans/backend-master-plan-v1.3.md](../archive/plans/backend-master-plan-v1.3.md)                                               | Historical evidence; source references scanned                        |
| [archive/product-specs/driver-version-plan.md](../archive/product-specs/driver-version-plan.md)                                         | Historical evidence; placement and local links scanned                |
| [archive/product-specs/fleet-owner-product-spec.md](../archive/product-specs/fleet-owner-product-spec.md)                               | Historical evidence; placement and local links scanned                |
| [archive/product-specs/vendor-product-spec.md](../archive/product-specs/vendor-product-spec.md)                                         | Historical evidence; placement and local links scanned                |
| [archive/README.md](../archive/README.md)                                                                                               | Historical evidence; placement and local links scanned                |
| [contributing/documentation.md](../contributing/documentation.md)                                                                       | Maintained guide / decision / plan; placement and local links scanned |
| [database/migrations-roles-and-rls.md](../database/migrations-roles-and-rls.md)                                                         | Maintained guide / decision / plan; source references scanned         |
| [database/README.md](../database/README.md)                                                                                             | Maintained guide / decision / plan; source references scanned         |
| [database/schema-catalogue.md](../database/schema-catalogue.md)                                                                         | Maintained guide / decision / plan; source references scanned         |
| [decisions/0001-npm-workspace-monorepo.md](../decisions/0001-npm-workspace-monorepo.md)                                                 | Maintained guide / decision / plan; placement and local links scanned |
| [decisions/0002-auth-and-database-authorization.md](../decisions/0002-auth-and-database-authorization.md)                               | Maintained guide / decision / plan; placement and local links scanned |
| [decisions/0003-sql-migrations-as-schema-authority.md](../decisions/0003-sql-migrations-as-schema-authority.md)                         | Maintained guide / decision / plan; source references scanned         |
| [decisions/0004-centralized-documentation.md](../decisions/0004-centralized-documentation.md)                                           | Maintained guide / decision / plan; placement and local links scanned |
| [decisions/0005-fresh-vt-deployments.md](../decisions/0005-fresh-vt-deployments.md)                                                     | Maintained guide / decision / plan; placement and local links scanned |
| [decisions/0006-api-contract-strategy.md](../decisions/0006-api-contract-strategy.md)                                                   | Maintained guide / decision / plan; placement and local links scanned |
| [decisions/0007-one-vt-release-target.md](../decisions/0007-one-vt-release-target.md)                                                   | Maintained guide / decision / plan; placement and local links scanned |
| [decisions/0008-zero-budget-operational-integrations.md](../decisions/0008-zero-budget-operational-integrations.md)                     | Maintained guide / decision / plan; placement and local links scanned |
| [decisions/0009-direct-bank-payment-record.md](../decisions/0009-direct-bank-payment-record.md)                                         | Maintained guide / decision / plan; placement and local links scanned |
| [decisions/0010-official-document-and-eway-path.md](../decisions/0010-official-document-and-eway-path.md)                               | Maintained guide / decision / plan; placement and local links scanned |
| [decisions/0011-explicit-trade-actor-and-self-trade.md](../decisions/0011-explicit-trade-actor-and-self-trade.md)                       | Maintained guide / decision / plan; placement and local links scanned |
| [decisions/0012-verified-business-reviews.md](../decisions/0012-verified-business-reviews.md)                                           | Maintained guide / decision / plan; placement and local links scanned |
| [decisions/0013-weight-tolerance-and-assessment.md](../decisions/0013-weight-tolerance-and-assessment.md)                               | Maintained guide / decision / plan; placement and local links scanned |
| [decisions/0014-trip-document-packet.md](../decisions/0014-trip-document-packet.md)                                                     | Maintained guide / decision / plan; placement and local links scanned |
| [decisions/0015-two-order-platform-priced-pooling.md](../decisions/0015-two-order-platform-priced-pooling.md)                           | Maintained guide / decision / plan; placement and local links scanned |
| [decisions/README.md](../decisions/README.md)                                                                                           | Maintained guide / decision / plan; placement and local links scanned |
| [deployment/README.md](../deployment/README.md)                                                                                         | Maintained guide / decision / plan; source references scanned         |
| [design/experience-standards.md](../design/experience-standards.md)                                                                     | Maintained guide / decision / plan; placement and local links scanned |
| [design/information-architecture.md](../design/information-architecture.md)                                                             | Maintained guide / decision / plan; source references scanned         |
| [design/README.md](../design/README.md)                                                                                                 | Maintained guide / decision / plan; placement and local links scanned |
| [design/shared-ui.md](../design/shared-ui.md)                                                                                           | Maintained guide / decision / plan; source references scanned         |
| [development/api-logging.md](../development/api-logging.md)                                                                             | Maintained guide / decision / plan; placement and local links scanned |
| [development/dependency-versions.md](../development/dependency-versions.md)                                                             | Maintained guide / decision / plan; source references scanned         |
| [development/dispute-analytics.md](../development/dispute-analytics.md)                                                                 | Maintained guide / decision / plan; placement and local links scanned |
| [development/driver-component-tests.md](../development/driver-component-tests.md)                                                       | Maintained guide / decision / plan; placement and local links scanned |
| [development/fleet-auth-client.md](../development/fleet-auth-client.md)                                                                 | Maintained guide / decision / plan; placement and local links scanned |
| [development/fleet-forms.md](../development/fleet-forms.md)                                                                             | Maintained guide / decision / plan; source references scanned         |
| [development/knip.md](../development/knip.md)                                                                                           | Maintained guide / decision / plan; placement and local links scanned |
| [development/secrets-scanning.md](../development/secrets-scanning.md)                                                                   | Maintained guide / decision / plan; placement and local links scanned |
| [development/storybook.md](../development/storybook.md)                                                                                 | Maintained guide / decision / plan; source references scanned         |
| [development/tooling-implementation-plan.md](../development/tooling-implementation-plan.md)                                             | Maintained guide / decision / plan; source references scanned         |
| [development/tooling-roadmap.md](../development/tooling-roadmap.md)                                                                     | Maintained guide / decision / plan; source references scanned         |
| [development/vendor-auth-client.md](../development/vendor-auth-client.md)                                                               | Maintained guide / decision / plan; placement and local links scanned |
| [development/vendor-component-tests.md](../development/vendor-component-tests.md)                                                       | Maintained guide / decision / plan; placement and local links scanned |
| [development/vendor-query-and-preferences.md](../development/vendor-query-and-preferences.md)                                           | Maintained guide / decision / plan; placement and local links scanned |
| [development/web-bundle-analysis.md](../development/web-bundle-analysis.md)                                                             | Maintained guide / decision / plan; placement and local links scanned |
| [development/web-diagnostics-and-formatting.md](../development/web-diagnostics-and-formatting.md)                                       | Maintained guide / decision / plan; source references scanned         |
| [development/workflow.md](../development/workflow.md)                                                                                   | Maintained guide / decision / plan; source references scanned         |
| [development/workspace-analysis.md](../development/workspace-analysis.md)                                                               | Maintained guide / decision / plan; placement and local links scanned |
| [domain/booking-readiness.md](../domain/booking-readiness.md)                                                                           | Maintained guide / decision / plan; placement and local links scanned |
| [domain/driver-demo-workflows.md](../domain/driver-demo-workflows.md)                                                                   | Maintained guide / decision / plan; placement and local links scanned |
| [domain/driver-duty-and-vehicle.md](../domain/driver-duty-and-vehicle.md)                                                               | Maintained guide / decision / plan; placement and local links scanned |
| [domain/pooled-freight.md](../domain/pooled-freight.md)                                                                                 | Maintained guide / decision / plan; source references scanned         |
| [domain/README.md](../domain/README.md)                                                                                                 | Maintained guide / decision / plan; placement and local links scanned |
| [domain/state-machines.md](../domain/state-machines.md)                                                                                 | Maintained guide / decision / plan; placement and local links scanned |
| [domain/vehicle-compliance.md](../domain/vehicle-compliance.md)                                                                         | Maintained guide / decision / plan; placement and local links scanned |
| [domain/workflows.md](../domain/workflows.md)                                                                                           | Maintained guide / decision / plan; placement and local links scanned |
| [getting-started/environment.md](../getting-started/environment.md)                                                                     | Maintained guide / decision / plan; source references scanned         |
| [getting-started/setup.md](../getting-started/setup.md)                                                                                 | Maintained guide / decision / plan; placement and local links scanned |
| [legal/project-rights-and-publication.md](../legal/project-rights-and-publication.md)                                                   | Maintained guide / decision / plan; source references scanned         |
| [operations/admin-dashboard-audit-2026-12-06.md](admin-dashboard-audit-2026-12-06.md)                                                   | Historical evidence; source references scanned                        |
| [operations/API_MOVE_RUNBOOK.md](API_MOVE_RUNBOOK.md)                                                                                   | Maintained guide / decision / plan; source references scanned         |
| [operations/demo-removal-audit-2026-12-03.md](demo-removal-audit-2026-12-03.md)                                                         | Historical evidence; source references scanned                        |
| [operations/documentation-audit-2026-12-04.md](documentation-audit-2026-12-04.md)                                                       | Historical evidence; placement and local links scanned                |
| [operations/documentation-audit-2026-12-09.md](documentation-audit-2026-12-09.md)                                                       | Historical evidence; source references scanned                        |
| [operations/driver-device-testing.md](driver-device-testing.md)                                                                         | Maintained guide / decision / plan; source references scanned         |
| [operations/full-audit-2026-12-03.md](full-audit-2026-12-03.md)                                                                         | Historical evidence; source references scanned                        |
| [operations/full-audit-round-2-2026-12-03.md](full-audit-round-2-2026-12-03.md)                                                         | Historical evidence; placement and local links scanned                |
| [operations/full-project-audit-2026-12-06.md](full-project-audit-2026-12-06.md)                                                         | Historical evidence; placement and local links scanned                |
| [operations/HOSTING_PLAN.md](HOSTING_PLAN.md)                                                                                           | Maintained guide / decision / plan; source references scanned         |
| [operations/incident-response.md](incident-response.md)                                                                                 | Maintained guide / decision / plan; placement and local links scanned |
| [operations/README.md](README.md)                                                                                                       | Maintained guide / decision / plan; placement and local links scanned |
| [operations/realtime-trade-chat.md](realtime-trade-chat.md)                                                                             | Maintained guide / decision / plan; placement and local links scanned |
| [operations/reference-catalogue.md](reference-catalogue.md)                                                                             | Maintained guide / decision / plan; source references scanned         |
| [operations/release-rehearsal.md](release-rehearsal.md)                                                                                 | Maintained guide / decision / plan; source references scanned         |
| [operations/smtp-otp-delivery.md](smtp-otp-delivery.md)                                                                                 | Maintained guide / decision / plan; placement and local links scanned |
| [operations/verification-audit-2026-12-02.md](verification-audit-2026-12-02.md)                                                         | Historical evidence; placement and local links scanned                |
| [operations/verification-audit-2026-12-04.md](verification-audit-2026-12-04.md)                                                         | Historical evidence; placement and local links scanned                |
| [operations/verification-audit-2026-12-06-followup.md](verification-audit-2026-12-06-followup.md)                                       | Historical evidence; placement and local links scanned                |
| [operations/verification-audit-2026-12-06.md](verification-audit-2026-12-06.md)                                                         | Historical evidence; placement and local links scanned                |
| [operations/vt-name-migration.md](vt-name-migration.md)                                                                                 | Maintained guide / decision / plan; placement and local links scanned |
| [product/admin-dashboard-proposal.md](../product/admin-dashboard-proposal.md)                                                           | Maintained guide / decision / plan; placement and local links scanned |
| [product/PRD.md](../product/PRD.md)                                                                                                     | Maintained guide / decision / plan; placement and local links scanned |
| [product/requirements-traceability.md](../product/requirements-traceability.md)                                                         | Maintained guide / decision / plan; placement and local links scanned |
| [project-overview.md](../project-overview.md)                                                                                           | Maintained guide / decision / plan; source references scanned         |
| [README.md](../README.md)                                                                                                               | Maintained guide / decision / plan; placement and local links scanned |
| [references/commands.md](../references/commands.md)                                                                                     | Maintained guide / decision / plan; placement and local links scanned |
| [references/external-systems.md](../references/external-systems.md)                                                                     | Maintained guide / decision / plan; placement and local links scanned |
| [references/fleet-owner/fleet-owner-prd-team-review.docx](../references/fleet-owner/fleet-owner-prd-team-review.docx)                   | Retained reference asset; not current product authority               |
| [references/fleet-owner/fleet-owner-ui-ux-specification-v1.1.docx](../references/fleet-owner/fleet-owner-ui-ux-specification-v1.1.docx) | Retained reference asset; not current product authority               |
| [references/fleet-owner/historical-background-border.png](../references/fleet-owner/historical-background-border.png)                   | Retained reference asset; not current product authority               |
| [references/fleet-owner/india-goods-transport-vehicles.xlsx](../references/fleet-owner/india-goods-transport-vehicles.xlsx)             | Retained reference asset; not current product authority               |
| [references/fleet-owner/README.md](../references/fleet-owner/README.md)                                                                 | Maintained guide / decision / plan; source references scanned         |
| [references/glossary.md](../references/glossary.md)                                                                                     | Maintained guide / decision / plan; placement and local links scanned |
| [references/README.md](../references/README.md)                                                                                         | Maintained guide / decision / plan; placement and local links scanned |
| [references/source-of-truth.md](../references/source-of-truth.md)                                                                       | Maintained guide / decision / plan; placement and local links scanned |
| [references/vendor-web/b2b-product-catalogue-all-categories.xlsx](../references/vendor-web/b2b-product-catalogue-all-categories.xlsx)   | Retained reference asset; not current product authority               |
| [security/README.md](../security/README.md)                                                                                             | Maintained guide / decision / plan; placement and local links scanned |
| [status.md](../status.md)                                                                                                               | Maintained guide / decision / plan; placement and local links scanned |
| [team/environment-handoff.md](../team/environment-handoff.md)                                                                           | Maintained guide / decision / plan; source references scanned         |
| [team/git-handbook.md](../team/git-handbook.md)                                                                                         | Maintained guide / decision / plan; source references scanned         |
| [team/onboarding.md](../team/onboarding.md)                                                                                             | Maintained guide / decision / plan; source references scanned         |
| [team/ownership-and-review.md](../team/ownership-and-review.md)                                                                         | Maintained guide / decision / plan; source references scanned         |
| [team/release-checklist.md](../team/release-checklist.md)                                                                               | Maintained guide / decision / plan; placement and local links scanned |
| [team/task-delivery-2026-12-07.md](../team/task-delivery-2026-12-07.md)                                                                 | Historical evidence; placement and local links scanned                |
| [technical/carrier-quotes-and-driver-sync.md](../technical/carrier-quotes-and-driver-sync.md)                                           | Maintained guide / decision / plan; placement and local links scanned |
| [technical/non-functional-requirements.md](../technical/non-functional-requirements.md)                                                 | Maintained guide / decision / plan; placement and local links scanned |
| [technical/TRD.md](../technical/TRD.md)                                                                                                 | Maintained guide / decision / plan; source references scanned         |
| [testing/android-e2e.md](../testing/android-e2e.md)                                                                                     | Maintained guide / decision / plan; source references scanned         |
| [testing/api.md](../testing/api.md)                                                                                                     | Maintained guide / decision / plan; source references scanned         |
| [testing/app-session-api-2026-12-10.md](../testing/app-session-api-2026-12-10.md)                                                       | Historical evidence; source references scanned                        |
| [testing/canonical-goods-taxonomy.md](../testing/canonical-goods-taxonomy.md)                                                           | Maintained guide / decision / plan; placement and local links scanned |
| [testing/faker.md](../testing/faker.md)                                                                                                 | Maintained guide / decision / plan; source references scanned         |
| [testing/full-verification-2026-12-10.md](../testing/full-verification-2026-12-10.md)                                                   | Historical evidence; placement and local links scanned                |
| [testing/incident-photo-acceptance.md](../testing/incident-photo-acceptance.md)                                                         | Maintained guide / decision / plan; placement and local links scanned |
| [testing/milestone-email-epod-acceptance-2026-12-10.md](../testing/milestone-email-epod-acceptance-2026-12-10.md)                       | Historical evidence; placement and local links scanned                |
| [testing/msw.md](../testing/msw.md)                                                                                                     | Maintained guide / decision / plan; source references scanned         |
| [testing/pooling-account-to-delivery.md](../testing/pooling-account-to-delivery.md)                                                     | Maintained guide / decision / plan; placement and local links scanned |
| [testing/pooling-e2e-results-2026-12-09.md](../testing/pooling-e2e-results-2026-12-09.md)                                               | Historical evidence; placement and local links scanned                |
| [testing/qa-progress-2026-12-08.md](../testing/qa-progress-2026-12-08.md)                                                               | Historical evidence; placement and local links scanned                |
| [testing/README.md](../testing/README.md)                                                                                               | Maintained guide / decision / plan; placement and local links scanned |
| [testing/two-order-pooling-mvp.md](../testing/two-order-pooling-mvp.md)                                                                 | Maintained guide / decision / plan; placement and local links scanned |
| [testing/web-e2e.md](../testing/web-e2e.md)                                                                                             | Maintained guide / decision / plan; source references scanned         |
