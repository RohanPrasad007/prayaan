# Shared runtime verification — 11 December 2026

[Runtime incident](https://trello.com/c/FDp6Thqp) and
[operator runbook](../operations/shared-runtime-cutover.md).

## Evidence

- Actual local login is `prayaan_api`; the owner connection remains `postgres`.
  Preflight passes restricted attributes, private-auth denial, app schema and
  document-review function access. A fresh API startup and health request pass.
- API unit suite: 389 checks across 71 files, including three preflight/config
  regressions. Probe tests cover
  wrong/owner roles, elevated flags, absent function/schema privilege, missing
  role rows, coalesced requests, sanitized failure and timed retry.
- Five initial connected suites pass: document review projection, platform HTTP
  reads, infrastructure ACL/column/policy and dual-role guard parity, entity
  self-approval denial, direct-bank release. Fixtures roll back their writes.
- Nine further connected suites pass: Vendor listing/packing HTTP, seller
  fulfilment HTTP, Driver unload variance HTTP, canonical corridor DB/HTTP,
  destination changes, direct-bank records, party e-way and platform HTTP.
  These business fixtures now use `prayaan_api`, with installed migration mode
  for packing/unload. They use synthetic rolled-back records, not real transfers,
  government bills or native acceptance. SET ROLE fixtures test guards/RLS but
  do not independently prove a real runtime credential can authenticate.
- Platform HTTP explicitly checks an existing vehicle document detail as current
  verified staff using a real runtime connection. Fleet `/documents` returns
  current projections for an entitled business member and denies an outsider.
  The actor boundary is injected for these checks, not actual Better Auth cookies.
- The connected owner/outsider document projection test logs in with the real
  runtime connection. Owner fixture inserts and review changes roll back; no
  existing evidence/decisions are changed.
- All 28 targeted Admin production Chromium document/entity review checks pass,
  including current decisions, rejected/replaced/expired evidence, self-review,
  independent forgery, signed-preview renewal, Storage failure and denial. Browser
  APIs are controlled fixtures, not proof of live staff sign-in or Storage writes.
- All 16 Fleet/Vendor production Chromium identity checks pass, including owner
  document decisions, scope changes, focus stability, pending OTP and outsider
  denial. These use controlled API responses and do not prove real cookies.
- Migration status is current through 178; the reviewed external-source exception
  at 167 keeps its original checksum and verifies its column/FK. No migration or
  ledger bytes were modified.
- API typecheck/build, env coverage, managed dependency versions and encrypted
  handoff round-trip pass. The handoff contains 91 variables and enforces the
  current runtime role without printing connection strings or archive password.

The privileged manual-document fixture refused the shared target before any test
ran, as designed. It requires an isolated loopback *_test database. That refusal
was not bypassed or counted as a pass. Its fixture now targets the new role, but
re-running it in isolation remains separate evidence.

## Independent acceptance

[Rohan QA](https://trello.com/c/fJLn5Byi) remains in Review.
Rohan must replace the team env, restart API, run readiness, and test real separate
Admin/Fleet/Vendor/Driver accounts: review private evidence and rejection/replacement,
read the Fleet state, deny another business, listing/negotiation/checkout, assigned
trip pickup/unloading, media and private Realtime. Check worker delivery separately;
no test-triggered operational job was run against real pending work.

Hosted rollout is deferred to **13 December 2026** under the existing account gate.
No deployed runtime change, real bank settlement, official e-way issuance, native
launch or production worker execution is established by these checks.
