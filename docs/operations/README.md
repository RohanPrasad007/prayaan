# Operations

**12 December superseding cleanup:** [project identifier cleanup](project-identifier-cleanup-2026-12-12.md) removes retired-name compatibility and normalizes historical source under exact checksum lineage. Local private Storage now uses the verified canonical bucket. Earlier compatibility descriptions below are dated history; they do not establish current aliases, deployed resource names or a completed hosted/native cutover.

[Android identity migration and rollback](android-identity-migration.md) now defines the current package/EAS/storage/QR boundaries, safe old-outbox reconciliation and a read-only installed-version collector. Storage migration/logout races and credential-copy failure paths are covered by controlled tests. Independent installed-build, deep-link and FCM acceptance remains with Rohan; no physical-device cutover is claimed.

[Admin audit remediation](admin-remediation-2026-12-11.md): migration 177, fixed access boundary, session reliability and complete first-release review/operations workflows, with independent acceptance tracked separately.

[Admin product/security/workflow audit — 11 December](admin-audit-2026-12-11.md): live roster drift, reproduced reliability defects, operational gaps and delivery priorities. Audit only; access and product fixes remain pending.

[Prayaan infrastructure compatibility](prayaan-infra-cutover.md) is applied through 176: exact restricted-role grants and integrity guards, one physical ledger with old-name view, dual Realtime claims, renamed worker/Vault and verified private-object copy. Local runtime uses the new role; shared bucket writers/hosted env and final legacy retirement still require the coordinated release.

See the [11 December whole-folder consistency audit](documentation-audit-2026-12-11.md) for the complete document inventory, corrections and verification boundaries.

## Runbooks

- [Fresh hosting plan](HOSTING_PLAN.md)
- [Fresh hosting release record — 16 December 2026](fresh-hosting-2026-12-16.md)
- [Reference catalogue](reference-catalogue.md)
- [Release and migration rehearsal](release-rehearsal.md)
- [Full codebase and Trello audit, 6 December 2026](full-project-audit-2026-12-06.md)
- [Verification audit, 2 December 2026](verification-audit-2026-12-02.md)
- [Verification audit follow-up, 6 December 2026](verification-audit-2026-12-06-followup.md)
- [Admin dashboard access and hosting audit, 6 December 2026](admin-dashboard-audit-2026-12-06.md)
- [Documentation audit, 4 December 2026](documentation-audit-2026-12-04.md)
- [Demo removal audit, 3 December 2026](demo-removal-audit-2026-12-03.md)
- [Driver device testing](driver-device-testing.md)
- [Trade Chat Realtime](realtime-trade-chat.md)
- [Incident response](incident-response.md)
- [API integration setup](../api/integrations/implementation.md)
- [Driver demo workflows](../domain/driver-demo-workflows.md)
- [Vehicle compliance behavior](../domain/vehicle-compliance.md)

## Health and readiness

- `/health` proves the API process can serve requests.
- `/ready` checks database readiness and is the deployment traffic gate.
- `/openapi.json` proves the bundled contract is readable.
- Worker heartbeat and bounded tick behavior must be checked separately from the
  HTTP process.

## Operational principles

- Use the existing fresh `vt-*` projects and the one guarded VT database;
  check exact deployment revisions before relying on a preview URL.
- Apply migrations separately from builds.
- Seed only clearly labelled synthetic accounts and records in the selected
  VT release target; keep test data distinguishable from real operations.
- Keep worker execution bounded, authenticated, idempotent, and observable.
- Monitor request IDs, error reporting, provider attempts, outbox backlog,
  database saturation, authentication failures, and job lease health.
- Prefer forward fixes and previous-artifact promotion over ad-hoc production edits.

## Incident minimum

Capture affected environment, start time, release revision, request/job IDs,
symptoms, user impact, mitigations, and follow-up owner. Revoke exposed secrets
first. Preserve relevant logs without copying secrets or personal data into the
repository.

## Current workflow and documentation inventory

Use [pooled freight](../domain/pooled-freight.md) and the
[9 December documentation audit](documentation-audit-2026-12-09.md). Historical
audits, hosting observations and release rehearsals above are dated evidence,
not assertions that a newer branch is deployed or its provider flags work.
