# Unified KYC and vehicle review verification — 11 December 2026

Implementation: [urgent card](https://trello.com/c/oUkfzZnr).
Independent acceptance: [Rohan QA in Review](https://trello.com/c/oH1BdLE1).
Contract/workflow: [architecture](../architecture/unified-review-workspace.md).

## Verification scope

- Production Chromium exercises the shared workspace for four required vehicle
  documents and two required Driver documents, one independent reviewer, no
  automatic final approval, explicit final decision and readback. Further cases
  cover unrelated draft preservation, keyboard/mobile/Axe, self-submission denial,
  lost final replies and exact retry after reload. Existing private-preview,
  document-history, expiry, forgery, replacement, stale-revision and session checks
  run against the reused document form and retained deep links.
- Fleet tests cover complete-document versus final-approved summaries, current
  final rejection reasons, historical/replaced/expired evidence, Driver status
  refresh without owner approval controls, metadata-only requests and stale-scope
  reply rejection. Existing Fleet identity/business/upload-draft checks remain.
- Driver Jest/React Native tests cover KYC refresh and error recovery, foreground
  coalescing without a loading remount, no owner self-approval, current required
  document summaries, optional evidence, malformed feedback, replacement and
  expired evidence. A real-store test verifies background restoration leaves the
  validated status in place and cannot restore an earlier replaced account.
- Connected database checks use real restricted credentials for owner/outsider
  feedback. Synthetic rejection/audit fixtures and a return-to-pending scenario
  run in one transaction and roll back; no actual vehicle/Driver is approved or
  rejected for test evidence. The feedback object contains only its five intended
  fields. Existing platform/document projection and integrity tests remain separate.
- HTTP/unit checks cover feedback response shape, privacy/absence, invalid kinds,
  metadata-only Driver reads retaining business checks without Storage signing,
  and readiness failure for missing runtime function permissions.

The SQL comparison error found by the first connected feedback test was corrected
in forward migration 180. Applied 179 was preserved; both installed checksums are
verified by the normal migration runner. The canonical project is `vt-staging` in
`tester` under `akshaytester5280@gmail.com`, ref `aqziacloliklfqxvtzjj`.

## Recorded local results

11 December, matching implementation branch:

- Full production Admin Chromium suite: **53/53 passed**, one worker, zero retries;
  this includes six new unified-workspace cases and the retained document routes.
  The initial concurrent run timed out in three cases. A real stale-confirmation
  reset was corrected; the full sequential run passed without increasing timeouts.
- Fleet unit/component suite: **497/497 passed** across 76 files; production
  identity/session browser regression: **9/9 passed**.
- Driver native Jest suite: **333/333 passed** across 55 suites; focused latest
  KYC/model/background-resolution run: **10/10 passed** across three suites.
- API unit suite: **391/391 passed** across 72 files. Connected feedback,
  document-state and platform-workspace database checks: **3/3 passed** against
  the installed canonical schema using rollback-only synthetic evidence.
- API typecheck/build, generated OpenAPI/client consistency and migration status
  passed; migrations through 180 are installed, with the recorded external-source
  exception for legacy 167 still visible and unchanged.
- Admin/Fleet/Driver typechecks and lint passed. Driver lint retains 196 existing
  warnings and zero errors. The current Android export bundled successfully;
  this is a JS/assets export, not an installed-device test. Documentation links
  passed across 284 Markdown files; staged Gitleaks found no secrets.

## Independent acceptance

Rohan must test real authorized accounts on matching revisions. Use controlled
evidence with an uploader distinct from the reviewing Admin. That same reviewing
Admin must review all required documents and perform the final approval in one
workspace. Repeat for Driver and vehicle. Do not manufacture a staff grant or
approve actual business evidence merely to get a screenshot.

Before final approval, Fleet/Driver must show Awaiting Admin approval; after the
confirmed decision, refresh them and check Approved. Reject controlled evidence
and a controlled subject with clear reasons and check owner remediation. Repeat
with missing/expired/replaced evidence, own submission and independent forgery
resolution. Verify another business/account receives no private outcome/history.

Test interrupted previews, lost replies/reload, concurrent replacement, role/account
switch, mobile keyboard and Driver foreground recovery. Preserve selected files,
email/association drafts, active trips and queued offline actions. Do not include
documents, signed URLs, cookies, credentials or identity numbers in QA attachments.

Browser APIs and native repository fixtures are controlled tests. They do not prove
actual Better Auth cookies, official issuer verification, an installed APK, physical
device behavior, SMTP/push delivery or hosted release. Privileged full-flow database
fixtures retain their isolated-loopback guard and are not run on shared VT. Hosted
acceptance remains behind the separate 13 December account release gate.
