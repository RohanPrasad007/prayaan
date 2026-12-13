# Documentation audit — 9 December 2026

> Historical record — current status: [VT status](../status.md). Results, owners, paths and configuration below describe the recorded revision/date. Recheck current source and the release guide before executing old commands.

## Baseline and scope

Documentation-only refresh of `rohan/two-order-pooling-mvp`, code baseline
`d046959`, in [PR #420](https://github.com/LaKsHaY5280/vt/pull/420).
No application, schema, environment value or business record is changed by this
refresh. Unrelated working-tree changes are excluded from its commit.

The audit covers the maintained project documentation tree and root entry point.
It inventories Markdown, checks local link placement/case and code-path/command
references, and semantically reconciles the changed guides against current
route/client/migration implementations. Retained files are not being certified
as a fresh execution of their procedures. Generated OpenAPI descriptions and TypeScript documentation comments
are regenerated for the corrected pickup-freight description; structural checks
confirm unchanged wire schemas and TypeScript declarations. Source workbooks, binary
assets, historical audits, legal rights and accepted ADR reasoning are preserved.

## What changed

- One cross-client [workflow authority](../domain/pooled-freight.md),
  [pilot decision](../decisions/0015-two-order-platform-priced-pooling.md),
  current status and updated PRD/TRD.
- Setup and all four client handbooks distinguish native APK/Expo Go, app ports,
  Driver session restoration, connected Help/outbox and remaining UI gaps.
- Road/GPS/packing/tariff and database/security guides describe current versioned
  snapshots, one additional pickup, no manual detour input or reservation timer,
  accepted-price preservation and migration compatibility through 159.
- The [manual test guide](../testing/pooling-account-to-delivery.md) uses four
  cities, exact illustrative form values, simulated Vapi GPS and independent
  unload evidence → receipt code → buyer sign-off. NOT RUN remains unverified.
- Legacy quote/direct-bank/reference-catalogue handoffs are distinguished from
  platform pricing and canonical taxonomy repair; stale seed advice is removed.
- Historical CI/provider/hosting observations remain dated, not fresh claims.

## Verification boundaries

Run `docs:check`, `env:check`, `deps:check`, `openapi:check`, changed-Markdown
Prettier checks and `git diff --check`. The refresh checks references/commands
against manifests; it does not run migrations, seed repair, credential setup,
deployment or the complete application/database/device suites. See the PR for
actual command results. The local link check passed across 196 Markdown files;
environment coverage, managed dependency versions and OpenAPI/type freshness
passed. Static inspection recognized 150 manifest-script references in changed
guides with no unresolved names. Existing code test counts remain explicitly historical
in [status](../status.md).

The inline-path scan has expected exceptions: `packages/ui/storybook-static/`
is generated output; the removed marketplace seed path belongs to a historical
audit; ignored app `.env.local` paths are instructions to create local files.
No secret files were read to validate credentials. External URLs/provider plans
were not re-certified. The local-link checker does not validate heading anchors.

## Inventory and treatment

“Static references reviewed” means placement/local links and recognized inline
repository paths were checked. It does not claim an independent product audit
or execution of every unchanged command. Historical/proposed material retains
its scope; current behavior is in the workflow/status pages above.

| Area            | Markdown files before adding this audit |
| --------------- | --------------------------------------: |
| ai              |                                       4 |
| api             |                                      21 |
| apps            |                                      28 |
| architecture    |                                      10 |
| archive         |                                      22 |
| contributing    |                                       1 |
| database        |                                       3 |
| decisions       |                                      16 |
| deployment      |                                       1 |
| design          |                                       4 |
| development     |                                      18 |
| domain          |                                       8 |
| getting-started |                                       2 |
| legal           |                                       1 |
| operations      |                                      20 |
| product         |                                       3 |
| references      |                                       6 |
| root            |                                       3 |
| security        |                                       1 |
| team            |                                       6 |
| technical       |                                       3 |
| testing         |                                      12 |

| Document                                                                                                            | Treatment                                    |
| ------------------------------------------------------------------------------------------------------------------- | -------------------------------------------- |
| [README.md](../README.md)                                                                                           | Current guide; reconciled                    |
| [ai/README.md](../ai/README.md)                                                                                     | Retained; static references reviewed         |
| [ai/engineering-playbook.md](../ai/engineering-playbook.md)                                                         | Retained; static references reviewed         |
| [ai/feature-and-data-policy.md](../ai/feature-and-data-policy.md)                                                   | Retained; static references reviewed         |
| [ai/project-context.md](../ai/project-context.md)                                                                   | Current guide; reconciled                    |
| [api/b2b-product-catalogue-handoff.md](../api/b2b-product-catalogue-handoff.md)                                     | Retained; static references reviewed         |
| [api/backend-handoff-2026-12-07.md](../api/backend-handoff-2026-12-07.md)                                           | Dated evidence; retained                     |
| [api/direct-bank-payment-handoff.md](../api/direct-bank-payment-handoff.md)                                         | Current guide; reconciled                    |
| [api/driver-load-manifest-handoff.md](../api/driver-load-manifest-handoff.md)                                       | Current guide; reconciled                    |
| [api/driver-pickup-readiness.md](../api/driver-pickup-readiness.md)                                                 | Current guide; reconciled                    |
| [api/endpoint-reference.md](../api/endpoint-reference.md)                                                           | Current guide; reconciled                    |
| [api/frontend-integration.md](../api/frontend-integration.md)                                                       | Current guide; reconciled                    |
| [api/generated-types.md](../api/generated-types.md)                                                                 | Retained; static references reviewed         |
| [api/india-vehicle-reference-handoff.md](../api/india-vehicle-reference-handoff.md)                                 | Retained; static references reviewed         |
| [api/integrations/implementation.md](../api/integrations/implementation.md)                                         | Retained; static references reviewed         |
| [api/integrations/roadmap.md](../api/integrations/roadmap.md)                                                       | Retained; static references reviewed         |
| [api/mandi-reference-handoff.md](../api/mandi-reference-handoff.md)                                                 | Retained; static references reviewed         |
| [api/manual-document-review-handoff.md](../api/manual-document-review-handoff.md)                                   | Retained; static references reviewed         |
| [api/milestone-email-delivery.md](../api/milestone-email-delivery.md)                                               | Retained; static references reviewed         |
| [api/model-adapters.md](../api/model-adapters.md)                                                                   | Retained; static references reviewed         |
| [api/overview.md](../api/overview.md)                                                                               | Current guide; reconciled                    |
| [api/party-eway-handoff.md](../api/party-eway-handoff.md)                                                           | Retained; static references reviewed         |
| [api/shipment-contacts.md](../api/shipment-contacts.md)                                                             | Retained; static references reviewed         |
| [api/verified-ratings-handoff.md](../api/verified-ratings-handoff.md)                                               | Retained; static references reviewed         |
| [api/wholesale-order-contract.md](../api/wholesale-order-contract.md)                                               | Current guide; reconciled                    |
| [api/zod-openapi-migration.md](../api/zod-openapi-migration.md)                                                     | Retained; static references reviewed         |
| [apps/README.md](../apps/README.md)                                                                                 | Current guide; reconciled                    |
| [apps/admin-web/overview.md](../apps/admin-web/overview.md)                                                         | Current guide; reconciled                    |
| [apps/driver/api-integration.md](../apps/driver/api-integration.md)                                                 | Current guide; reconciled                    |
| [apps/driver/backend-requirements.md](../apps/driver/backend-requirements.md)                                       | Current guide; reconciled                    |
| [apps/driver/changelog.md](../apps/driver/changelog.md)                                                             | Dated record; scope clarified                |
| [apps/driver/data-model.md](../apps/driver/data-model.md)                                                           | Current guide; reconciled                    |
| [apps/driver/development-reference.md](../apps/driver/development-reference.md)                                     | Current guide; reconciled                    |
| [apps/driver/document-packet.md](../apps/driver/document-packet.md)                                                 | Retained; static references reviewed         |
| [apps/driver/integration-agreement.md](../apps/driver/integration-agreement.md)                                     | Current guide; reconciled                    |
| [apps/fleet-owner/api-contract.md](../apps/fleet-owner/api-contract.md)                                             | Retained; static references reviewed         |
| [apps/fleet-owner/api-handoff.md](../apps/fleet-owner/api-handoff.md)                                               | Retained; static references reviewed         |
| [apps/fleet-owner/api-integration.md](../apps/fleet-owner/api-integration.md)                                       | Current guide; reconciled                    |
| [apps/fleet-owner/api-use-cases.md](../apps/fleet-owner/api-use-cases.md)                                           | Current guide; reconciled                    |
| [apps/fleet-owner/architecture.md](../apps/fleet-owner/architecture.md)                                             | Retained; static references reviewed         |
| [apps/fleet-owner/cleanup-plan.md](../apps/fleet-owner/cleanup-plan.md)                                             | Plan/reference; retained with existing scope |
| [apps/fleet-owner/data-model.md](../apps/fleet-owner/data-model.md)                                                 | Current guide; reconciled                    |
| [apps/fleet-owner/data-reset.md](../apps/fleet-owner/data-reset.md)                                                 | Retained; static references reviewed         |
| [apps/fleet-owner/demo-limitations.md](../apps/fleet-owner/demo-limitations.md)                                     | Current guide; reconciled                    |
| [apps/fleet-owner/document-packet.md](../apps/fleet-owner/document-packet.md)                                       | Retained; static references reviewed         |
| [apps/fleet-owner/local-development.md](../apps/fleet-owner/local-development.md)                                   | Current guide; reconciled                    |
| [apps/fleet-owner/model-mapping.md](../apps/fleet-owner/model-mapping.md)                                           | Retained; static references reviewed         |
| [apps/fleet-owner/overview.md](../apps/fleet-owner/overview.md)                                                     | Current guide; reconciled                    |
| [apps/fleet-owner/service-layer.md](../apps/fleet-owner/service-layer.md)                                           | Retained; static references reviewed         |
| [apps/fleet-owner/testing.md](../apps/fleet-owner/testing.md)                                                       | Current guide; reconciled                    |
| [apps/vendor-web/api-integration.md](../apps/vendor-web/api-integration.md)                                         | Current guide; reconciled                    |
| [apps/vendor-web/data-model.md](../apps/vendor-web/data-model.md)                                                   | Current guide; reconciled                    |
| [apps/vendor-web/overview.md](../apps/vendor-web/overview.md)                                                       | Current guide; reconciled                    |
| [apps/vendor-web/vendor-web-cleanup-plan.md](../apps/vendor-web/vendor-web-cleanup-plan.md)                         | Current guide; reconciled                    |
| [architecture/MONOREPO_MIGRATION_PLAN.md](../architecture/MONOREPO_MIGRATION_PLAN.md)                               | Dated evidence; retained                     |
| [architecture/README.md](../architecture/README.md)                                                                 | Current guide; reconciled                    |
| [architecture/app-identity-context.md](../architecture/app-identity-context.md)                                     | Retained; static references reviewed         |
| [architecture/authentication-and-authorization.md](../architecture/authentication-and-authorization.md)             | Current guide; reconciled                    |
| [architecture/component-model.md](../architecture/component-model.md)                                               | Retained; static references reviewed         |
| [architecture/data-and-event-flows.md](../architecture/data-and-event-flows.md)                                     | Current guide; reconciled                    |
| [architecture/operational-locations.md](../architecture/operational-locations.md)                                   | Current guide; reconciled                    |
| [architecture/packing-capacity.md](../architecture/packing-capacity.md)                                             | Current guide; reconciled                    |
| [architecture/repository-structure.md](../architecture/repository-structure.md)                                     | Current guide; reconciled                    |
| [architecture/system-overview.md](../architecture/system-overview.md)                                               | Retained; static references reviewed         |
| [archive/README.md](../archive/README.md)                                                                           | Archived evidence; retained                  |
| [archive/audits/api-testing-handoff-2026-11-11.md](../archive/audits/api-testing-handoff-2026-11-11.md)             | Archived evidence; retained                  |
| [archive/audits/backend-integrations-2026-11-11.md](../archive/audits/backend-integrations-2026-11-11.md)           | Archived evidence; retained                  |
| [archive/audits/backend-plan-gap.md](../archive/audits/backend-plan-gap.md)                                         | Archived evidence; retained                  |
| [archive/audits/client-integration.md](../archive/audits/client-integration.md)                                     | Archived evidence; retained                  |
| [archive/audits/live-backend-verification-2026-11-11.md](../archive/audits/live-backend-verification-2026-11-11.md) | Archived evidence; retained                  |
| [archive/audits/team-driver-review.md](../archive/audits/team-driver-review.md)                                     | Archived evidence; retained                  |
| [archive/audits/team-fleet-review.md](../archive/audits/team-fleet-review.md)                                       | Archived evidence; retained                  |
| [archive/audits/team-integration-review.md](../archive/audits/team-integration-review.md)                           | Archived evidence; retained                  |
| [archive/audits/vendor-api-gap-list-2026-11.md](../archive/audits/vendor-api-gap-list-2026-11.md)                   | Archived evidence; retained                  |
| [archive/demo-seed-2026-12-01.md](../archive/demo-seed-2026-12-01.md)                                               | Archived evidence; retained                  |
| [archive/design/README.md](../archive/design/README.md)                                                             | Archived evidence; retained                  |
| [archive/design/driver-stitch/DESIGN.md](../archive/design/driver-stitch/DESIGN.md)                                 | Archived evidence; retained                  |
| [archive/design/highway-earth-ochre-import.md](../archive/design/highway-earth-ochre-import.md)                     | Archived evidence; retained                  |
| [archive/migrations/driver-app-move.md](../archive/migrations/driver-app-move.md)                                   | Archived evidence; retained                  |
| [archive/migrations/fleet-owner-move.md](../archive/migrations/fleet-owner-move.md)                                 | Archived evidence; retained                  |
| [archive/migrations/monorepo-baseline-2026-11-13.md](../archive/migrations/monorepo-baseline-2026-11-13.md)         | Archived evidence; retained                  |
| [archive/migrations/vendor-web-move.md](../archive/migrations/vendor-web-move.md)                                   | Archived evidence; retained                  |
| [archive/plans/backend-master-plan-v1.3.md](../archive/plans/backend-master-plan-v1.3.md)                           | Archived evidence; retained                  |
| [archive/product-specs/driver-version-plan.md](../archive/product-specs/driver-version-plan.md)                     | Archived evidence; retained                  |
| [archive/product-specs/fleet-owner-product-spec.md](../archive/product-specs/fleet-owner-product-spec.md)           | Archived evidence; retained                  |
| [archive/product-specs/vendor-product-spec.md](../archive/product-specs/vendor-product-spec.md)                     | Archived evidence; retained                  |
| [contributing/documentation.md](../contributing/documentation.md)                                                   | Current guide; reconciled                    |
| [database/README.md](../database/README.md)                                                                         | Current guide; reconciled                    |
| [database/migrations-roles-and-rls.md](../database/migrations-roles-and-rls.md)                                     | Current guide; reconciled                    |
| [database/schema-catalogue.md](../database/schema-catalogue.md)                                                     | Current guide; reconciled                    |
| [decisions/0001-npm-workspace-monorepo.md](../decisions/0001-npm-workspace-monorepo.md)                             | Decision record; retained                    |
| [decisions/0002-auth-and-database-authorization.md](../decisions/0002-auth-and-database-authorization.md)           | Decision record; retained                    |
| [decisions/0003-sql-migrations-as-schema-authority.md](../decisions/0003-sql-migrations-as-schema-authority.md)     | Decision record; retained                    |
| [decisions/0004-centralized-documentation.md](../decisions/0004-centralized-documentation.md)                       | Decision record; retained                    |
| [decisions/0005-fresh-vt-deployments.md](../decisions/0005-fresh-vt-deployments.md)                                 | Decision record; retained                    |
| [decisions/0006-api-contract-strategy.md](../decisions/0006-api-contract-strategy.md)                               | Decision record; retained                    |
| [decisions/0007-one-vt-release-target.md](../decisions/0007-one-vt-release-target.md)                               | Decision record; retained                    |
| [decisions/0008-zero-budget-operational-integrations.md](../decisions/0008-zero-budget-operational-integrations.md) | Decision record; retained                    |
| [decisions/0009-direct-bank-payment-record.md](../decisions/0009-direct-bank-payment-record.md)                     | Decision record; retained                    |
| [decisions/0010-official-document-and-eway-path.md](../decisions/0010-official-document-and-eway-path.md)           | Decision record; retained                    |
| [decisions/0011-explicit-trade-actor-and-self-trade.md](../decisions/0011-explicit-trade-actor-and-self-trade.md)   | Decision record; retained                    |
| [decisions/0012-verified-business-reviews.md](../decisions/0012-verified-business-reviews.md)                       | Decision record; retained                    |
| [decisions/0013-weight-tolerance-and-assessment.md](../decisions/0013-weight-tolerance-and-assessment.md)           | Decision record; retained                    |
| [decisions/0014-trip-document-packet.md](../decisions/0014-trip-document-packet.md)                                 | Decision record; retained                    |
| [decisions/0015-two-order-platform-priced-pooling.md](../decisions/0015-two-order-platform-priced-pooling.md)       | Current pilot decision; added                |
| [decisions/README.md](../decisions/README.md)                                                                       | Current guide; reconciled                    |
| [deployment/README.md](../deployment/README.md)                                                                     | Current guide; reconciled                    |
| [design/README.md](../design/README.md)                                                                             | Retained; static references reviewed         |
| [design/experience-standards.md](../design/experience-standards.md)                                                 | Current guide; reconciled                    |
| [design/information-architecture.md](../design/information-architecture.md)                                         | Retained; static references reviewed         |
| [design/shared-ui.md](../design/shared-ui.md)                                                                       | Retained; static references reviewed         |
| [development/api-logging.md](../development/api-logging.md)                                                         | Retained; static references reviewed         |
| [development/dependency-versions.md](../development/dependency-versions.md)                                         | Retained; static references reviewed         |
| [development/dispute-analytics.md](../development/dispute-analytics.md)                                             | Retained; static references reviewed         |
| [development/driver-component-tests.md](../development/driver-component-tests.md)                                   | Current guide; reconciled                    |
| [development/fleet-auth-client.md](../development/fleet-auth-client.md)                                             | Retained; static references reviewed         |
| [development/fleet-forms.md](../development/fleet-forms.md)                                                         | Retained; static references reviewed         |
| [development/knip.md](../development/knip.md)                                                                       | Retained; static references reviewed         |
| [development/secrets-scanning.md](../development/secrets-scanning.md)                                               | Retained; static references reviewed         |
| [development/storybook.md](../development/storybook.md)                                                             | Retained; static references reviewed         |
| [development/tooling-implementation-plan.md](../development/tooling-implementation-plan.md)                         | Plan/reference; retained with existing scope |
| [development/tooling-roadmap.md](../development/tooling-roadmap.md)                                                 | Retained; static references reviewed         |
| [development/vendor-auth-client.md](../development/vendor-auth-client.md)                                           | Retained; static references reviewed         |
| [development/vendor-component-tests.md](../development/vendor-component-tests.md)                                   | Retained; static references reviewed         |
| [development/vendor-query-and-preferences.md](../development/vendor-query-and-preferences.md)                       | Retained; static references reviewed         |
| [development/web-bundle-analysis.md](../development/web-bundle-analysis.md)                                         | Retained; static references reviewed         |
| [development/web-diagnostics-and-formatting.md](../development/web-diagnostics-and-formatting.md)                   | Retained; static references reviewed         |
| [development/workflow.md](../development/workflow.md)                                                               | Retained; static references reviewed         |
| [development/workspace-analysis.md](../development/workspace-analysis.md)                                           | Retained; static references reviewed         |
| [domain/README.md](../domain/README.md)                                                                             | Current guide; reconciled                    |
| [domain/booking-readiness.md](../domain/booking-readiness.md)                                                       | Current guide; reconciled                    |
| [domain/driver-demo-workflows.md](../domain/driver-demo-workflows.md)                                               | Current guide; reconciled                    |
| [domain/driver-duty-and-vehicle.md](../domain/driver-duty-and-vehicle.md)                                           | Retained; static references reviewed         |
| [domain/pooled-freight.md](../domain/pooled-freight.md)                                                             | Current guide; reconciled                    |
| [domain/state-machines.md](../domain/state-machines.md)                                                             | Current guide; reconciled                    |
| [domain/vehicle-compliance.md](../domain/vehicle-compliance.md)                                                     | Retained; static references reviewed         |
| [domain/workflows.md](../domain/workflows.md)                                                                       | Current guide; reconciled                    |
| [getting-started/environment.md](../getting-started/environment.md)                                                 | Current guide; reconciled                    |
| [getting-started/setup.md](../getting-started/setup.md)                                                             | Current guide; reconciled                    |
| [legal/project-rights-and-publication.md](../legal/project-rights-and-publication.md)                               | Retained; static references reviewed         |
| [operations/API_MOVE_RUNBOOK.md](API_MOVE_RUNBOOK.md)                                                               | Retained; static references reviewed         |
| [operations/HOSTING_PLAN.md](HOSTING_PLAN.md)                                                                       | Dated record; scope clarified                |
| [operations/README.md](README.md)                                                                                   | Current guide; reconciled                    |
| [operations/admin-dashboard-audit-2026-12-06.md](admin-dashboard-audit-2026-12-06.md)                               | Dated evidence; retained                     |
| [operations/demo-removal-audit-2026-12-03.md](demo-removal-audit-2026-12-03.md)                                     | Dated evidence; retained                     |
| [operations/documentation-audit-2026-12-04.md](documentation-audit-2026-12-04.md)                                   | Dated evidence; retained                     |
| [operations/driver-device-testing.md](driver-device-testing.md)                                                     | Dated evidence; retained                     |
| [operations/full-audit-2026-12-03.md](full-audit-2026-12-03.md)                                                     | Dated evidence; retained                     |
| [operations/full-audit-round-2-2026-12-03.md](full-audit-round-2-2026-12-03.md)                                     | Dated evidence; retained                     |
| [operations/full-project-audit-2026-12-06.md](full-project-audit-2026-12-06.md)                                     | Dated evidence; retained                     |
| [operations/incident-response.md](incident-response.md)                                                             | Retained; static references reviewed         |
| [operations/realtime-trade-chat.md](realtime-trade-chat.md)                                                         | Retained; static references reviewed         |
| [operations/reference-catalogue.md](reference-catalogue.md)                                                         | Current guide; reconciled                    |
| [operations/release-rehearsal.md](release-rehearsal.md)                                                             | Dated evidence; retained                     |
| [operations/smtp-otp-delivery.md](smtp-otp-delivery.md)                                                             | Retained; static references reviewed         |
| [operations/verification-audit-2026-12-02.md](verification-audit-2026-12-02.md)                                     | Dated evidence; retained                     |
| [operations/verification-audit-2026-12-04.md](verification-audit-2026-12-04.md)                                     | Dated evidence; retained                     |
| [operations/verification-audit-2026-12-06-followup.md](verification-audit-2026-12-06-followup.md)                   | Dated evidence; retained                     |
| [operations/verification-audit-2026-12-06.md](verification-audit-2026-12-06.md)                                     | Dated evidence; retained                     |
| [operations/vt-name-migration.md](vt-name-migration.md)                                                             | Retained; static references reviewed         |
| [product/PRD.md](../product/PRD.md)                                                                                 | Current guide; reconciled                    |
| [product/admin-dashboard-proposal.md](../product/admin-dashboard-proposal.md)                                       | Retained; static references reviewed         |
| [product/requirements-traceability.md](../product/requirements-traceability.md)                                     | Retained; static references reviewed         |
| [project-overview.md](../project-overview.md)                                                                       | Current guide; reconciled                    |
| [references/README.md](../references/README.md)                                                                     | Retained; static references reviewed         |
| [references/commands.md](../references/commands.md)                                                                 | Current guide; reconciled                    |
| [references/external-systems.md](../references/external-systems.md)                                                 | Current guide; reconciled                    |
| [references/fleet-owner/README.md](../references/fleet-owner/README.md)                                             | Retained; static references reviewed         |
| [references/glossary.md](../references/glossary.md)                                                                 | Current guide; reconciled                    |
| [references/source-of-truth.md](../references/source-of-truth.md)                                                   | Current guide; reconciled                    |
| [security/README.md](../security/README.md)                                                                         | Current guide; reconciled                    |
| [status.md](../status.md)                                                                                           | Current guide; reconciled                    |
| [team/environment-handoff.md](../team/environment-handoff.md)                                                       | Current guide; reconciled                    |
| [team/git-handbook.md](../team/git-handbook.md)                                                                     | Retained; static references reviewed         |
| [team/onboarding.md](../team/onboarding.md)                                                                         | Retained; static references reviewed         |
| [team/ownership-and-review.md](../team/ownership-and-review.md)                                                     | Retained; static references reviewed         |
| [team/release-checklist.md](../team/release-checklist.md)                                                           | Current guide; reconciled                    |
| [team/task-delivery-2026-12-07.md](../team/task-delivery-2026-12-07.md)                                             | Dated record; scope clarified                |
| [technical/TRD.md](../technical/TRD.md)                                                                             | Current guide; reconciled                    |
| [technical/carrier-quotes-and-driver-sync.md](../technical/carrier-quotes-and-driver-sync.md)                       | Current guide; reconciled                    |
| [technical/non-functional-requirements.md](../technical/non-functional-requirements.md)                             | Retained; static references reviewed         |
| [testing/README.md](../testing/README.md)                                                                           | Current guide; reconciled                    |
| [testing/android-e2e.md](../testing/android-e2e.md)                                                                 | Retained; static references reviewed         |
| [testing/api.md](../testing/api.md)                                                                                 | Retained; static references reviewed         |
| [testing/canonical-goods-taxonomy.md](../testing/canonical-goods-taxonomy.md)                                       | Retained; static references reviewed         |
| [testing/faker.md](../testing/faker.md)                                                                             | Retained; static references reviewed         |
| [testing/incident-photo-acceptance.md](../testing/incident-photo-acceptance.md)                                     | Retained; static references reviewed         |
| [testing/msw.md](../testing/msw.md)                                                                                 | Retained; static references reviewed         |
| [testing/pooling-account-to-delivery.md](../testing/pooling-account-to-delivery.md)                                 | Current guide; reconciled                    |
| [testing/pooling-e2e-results-2026-12-09.md](../testing/pooling-e2e-results-2026-12-09.md)                           | Dated evidence; retained                     |
| [testing/qa-progress-2026-12-08.md](../testing/qa-progress-2026-12-08.md)                                           | Dated evidence; retained                     |
| [testing/two-order-pooling-mvp.md](../testing/two-order-pooling-mvp.md)                                             | Current guide; reconciled                    |
| [testing/web-e2e.md](../testing/web-e2e.md)                                                                         | Retained; static references reviewed         |

This inventory is a dated audit record; later additions require their own review.
