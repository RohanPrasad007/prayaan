# Admin audit remediation — 11 December 2026

Implements [A01–A16 from the original audit](admin-audit-2026-12-11.md).
Lakshay owns implementation; Rohan independently verifies the existing
[Admin QA card](https://trello.com/c/yUYTEYGn). This is a usable bounded Admin v1,
with internal triage rather than arbitrary customer/domain editing.

## Finding-by-finding disposition

| Finding | Implemented response                                                                                                                                                                                                                                                  | Verification / boundary                                                                                                                                                                                                                              |
| ------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A01     | Forward-only migration 177 records prior unauthorized grants, disables them, constrains active email/role pairs, and hardens all role/directory/assignee/access-change functions. Privileged fixtures require isolated loopback test DBs and fixed roster identities. | Rollback rehearsal rejected an unapproved grant; canonical post-apply inspection: four intended active entries, zero unauthorized active grants, five preserved prior grants, zero unexpired extra-actor sessions. No identity/business was deleted. |
| A02     | Logout clears private content immediately, retires requests, deduplicates revocation and persists only a suppression flag until explicit sign-in. Failures expose retry, including after reload.                                                                      | Controlled failed/successful revocation browser regression; server revocation is never claimed on failure.                                                                                                                                           |
| A03     | Shared generation checks, protected 401 / platform-access revocation boundary, coalesced focus/visible-tab revalidation and scope replacement. Endpoint-specific denial is not global session loss.                                                                   | Controlled expiry/focus tests and existing document/entity denial coverage. No full restart for unchanged identity.                                                                                                                                  |
| A04     | Exact key/body hashes persist per actor/resource, without note/reason text. Unknown outcomes lock conflicting edits and retry the original operation. Staff changes require an explicit account/role/access confirmation.                                             | Lost-response note regression, existing document/entity replay tests, server idempotency on new review aliases.                                                                                                                                      |
| A05     | Staff e-way queue/detail/private preview/history and locked independent manual decisions through platform-only routes. Replaced applicability, self-review, expiry and closed records fail explicitly.                                                                | Controlled synthetic preview/decision plus restricted-role queue reads; no authentic official bill is available for acceptance.                                                                                                                      |
| A06     | Cases results are bound to the entire URL/request scope and hidden on pending/error.                                                                                                                                                                                  | Failed business-filter regression and late-result cancellation.                                                                                                                                                                                      |
| A07     | Real derived loading, disabled pagination, retry and error/empty separation for Cases/Audit and new queues.                                                                                                                                                           | Controlled browser failures and bounded server pagination.                                                                                                                                                                                           |
| A08     | Rating queue, counterpart/cargo context, current version, reason/confirmation and private revision history. Exact-key versioned moderation.                                                                                                                           | Controlled hide/reload/history journey; existing server moderation rules retained.                                                                                                                                                                   |
| A09     | Actionable overview links to work/review/case queues, locally aging heartbeat/snapshot status and bounded safe failure metadata.                                                                                                                                      | Operations navigation test; no raw provider payload or blanket retry operation.                                                                                                                                                                      |
| A10     | Human-reference/business-name search and linked business/order/consignment/trip/case/bank-status workspace, with recent trip events.                                                                                                                                  | Restricted-role SQL/route reads and controlled linked navigation. Bounded 30-record groups / 50 events; no bank-account or UTR disclosure.                                                                                                           |
| A11     | Explicit internal OPEN/ACKNOWLEDGED/ESCALATED/CLOSED_INTERNAL states with reason/audit/replay.                                                                                                                                                                        | Runtime Zod rejects customer resolution, payment confirmation and emergency-dispatch states. No customer messages or commercial outcomes are changed.                                                                                                |
| A12     | Document needs-review/rejected/expired/reviewed filters, entity needs-review/rejected/all filters, oldest-first ordering, human subject/business labels and document-to-entity handoff.                                                                               | Controlled queue coverage and restricted-role installed-schema reads. Document and entity decisions remain separate.                                                                                                                                 |
| A13     | Compact responsive navigation, shared controls, operational cards, readable labels and proper state/error feedback.                                                                                                                                                   | Mobile width, keyboard and axe checks, plus existing review/mobile tests.                                                                                                                                                                            |
| A14     | URL-backed queues/search/pagination, explicit staff change summary and skip-to-main navigation.                                                                                                                                                                       | Browser URL/filter/keyboard regressions. Private text never enters URLs.                                                                                                                                                                             |
| A15     | Session-storage email hint restores OTP target; code is never persisted. Explicit resend returns through fresh challenge/send controls; UI cooldown supplements backend limits. Logout clears the hint.                                                               | OTP reload/resend controlled checks; real SMTP remains independent.                                                                                                                                                                                  |
| A16     | Admin browser runner loads the same local public branding configuration as its production build.                                                                                                                                                                      | Full suite uses the matching artifact/expectation; no assertion is weakened to hide brand drift.                                                                                                                                                     |

## Database and fixture evidence

Canonical target remains **vt-staging / tester / akshaytester5280@gmail.com /
aqziacloliklfqxvtzjj**. Migration
`20261211017700_platform_roster_and_triage.sql` was rehearsed inside a rollback
transaction, then applied by the guarded owner/session-pooler runner. The applied
CRLF bytes are frozen with `-text`; never edit this SQL or rewrite ledger checksums.
The new evidence table is owner-only and preserves email/previous role/active/time;
it is not a public API or a reason to delete test identities.

Post-apply read-only checks confirmed the counts above. Only two ordinary Admin
identities were verified in Better Auth at inspection; no verified Super Admin
identity exists yet. Lakshay must use normal approved email OTP sign-in. Four
active roster entries is not four successful logins. No verified identity,
credential, session or staff grant was manufactured to make acceptance pass.

The connected workspace test injects already-approved actor IDs at its **test
HTTP boundary**, uses the real restricted PostgreSQL role, and rolls back all
audit writes. It exercises installed-schema queries and effective role denial,
not real Better Auth cookie sign-in. Extra actors/outsiders and ordinary Admin
Audit access are denied. Privileged fixture suites now refuse shared targets;
they must run against a disposable loopback test database. Fresh full replay
remains unavailable on this machine without PostgreSQL/PostGIS or Docker.

## Remaining independent acceptance

Record the actual API/Admin revisions, approved account roles, browser/device,
steps and redacted expected/actual evidence on Rohan's QA card. Repeat physical
focus/tab/app changes, real SMTP sign-in, all four intended identities and
Lakshay-only Super Admin access, current private document/e-way review and
moderation. Do not use real customer outcomes as disposable fixtures.

Real official-bill and bank-transfer acceptance are unavailable; manual review
and party credit confirmation cannot be relabelled as official verification.
Hosted deployment remains deferred to the coordinated 13 December release.
No paid services, customer messages, external resolution or emergency promises
were introduced. Internal closure does not resolve a customer dispute.

## Final verification

Passed on the final implementation:

- **44 production-build Chromium journeys**, including 12 new audit regressions,
  existing document/entity review safeguards, mobile width/axe/keyboard,
  lost-response note/staff/moderation recovery and OTP reload/resend.
- **381 API unit tests across 69 files**, including strict internal lifecycle and
  new workspace authorization/input/self-review/expiry/replacement checks.
- **One connected restricted-role workflow**: 19 bounded installed-schema reads,
  extra-actor/outsider/ordinary-Admin denial, and rolled-back internal triage
  mutation with same-key replay/conflicting-key rejection and unchanged customer
  status. Test-injected actor context is not real cookie authentication.
- All seven workspace typechecks, Admin lint without warnings, API build,
  generated OpenAPI/contract checks (**332 operations**, zero reference-row gaps),
  docs placement/links, env/dependency checks, formatting and staged/commit secret scans.
- Guarded migration status verifies immutable 177 plus the existing reviewed
  external-source exception. Canonical read-only post-check reports four approved
  active entries, five preserved inactive extra grants and zero extra sessions.

Privileged fixture suites require a disposable PostgreSQL/PostGIS runtime and
were not run on shared VT. The canonical smoke skips loopback targets because it
requires existing registered staff; the isolated fixture suites own fresh setup.
Private command logs remain ignored under `.git/`; no credentials/private object
paths are published. The independent QA card stays in Review until Rohan observes it.
