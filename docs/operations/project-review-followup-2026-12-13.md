# Project follow-up review — 13 December 2026

Reviewed `d2e5e5d83c8888686a6fa65031beeb8863e571d8` (PR542), then implemented
focused corrections. This record supplements the [earlier review](project-review-2026-12-13.md)
and [first remediation](review-remediation-2026-12-13.md). It does not certify
all production, provider or native behavior.

## Findings and corrections

### P1: Cached mutation output outlived business or Driver access

A real HTTP/restricted-RLS reproduction returned a saved 201 response after
its caller's membership was revoked, while a fresh request correctly returned 403. Idempotency middleware ran before ordinary route authorization.

Saved responses now carry a versioned authorization/context envelope in the
existing JSON column. Replay compares current actor-scoped membership roles,
capabilities/business status, effective fixed-roster Admin role, Driver state/KYC/session binding and assignments
for the requested trip. The handler's committed changes are captured before
responding. Replay uses its existing transaction client, not another checkout.
No tokens or financial details are added to the fingerprint.

Permission or app/query drift returns `409 IDEMPOTENCY_ACCESS_CHANGED`, preserves
the original claim and does not rerun its effect. Historical plain snapshots
fail closed in the same way. This is conservative: another membership change
may also require reconciliation. It is not a replacement for route/RLS checks,
or a promise to re-execute every resource-specific domain rule on a retry.

Admin document decisions, Vendor bank/checkout/quote/contact/reorder flows, Fleet dispatch/pooling and
Driver queued mutations retain uncertain keys and inputs. Driver quantity
correction's new-key exception applies only to a definitively rejected action;
an unknown committed outcome cannot use it. `REQUEST_IN_PROGRESS` retains the
original key for a later retry. See [client contract](../api/frontend-integration.md).

Tracking: [implementation](https://trello.com/c/wuiaIFfG).

### P2: The newest 100 notifications hid older unread alerts

A Fleet business with its newest 100 alerts read and one older unread alert
returned only the read page. Clients derived zero unread and disabled Mark All
Read even though the database still contained an unread alert.

API list responses keep `data` and add full-scope `unreadCount` and an opaque
`pageInfo.nextCursor`. Stable keyset pagination retains timestamp microseconds
and ID ties. Count/page are evaluated by one SQL statement. Fleet remains
selected-business scoped for inbox, read-one and read-all; Vendor/Driver remain
account-wide. Fleet and Vendor clients use the authoritative count, represent
missing metadata as unknown and expose older/newest navigation. Scope-keyed
pages cannot replace another account/business's view with a delayed reply.
No migration, new environment key or automatic acceptance behavior is added.

Tracking: [implementation](https://trello.com/c/hNriUPqu).

### P2: Test HTTP redirect could escape its allowlist

The test fetch wrapper checked only the initial hostname. An allowed loopback
server could redirect native fetch to an unapproved destination. The local
reproduction reached that destination despite a direct request being denied.
The guard now forces `redirect: error`, including caller-supplied Request/follow
options. This concerns test isolation, not a claim of production SSRF.

Tracking: [implementation](https://trello.com/c/OiROi4Vn).

### P2: The complete integration gate had stale fixtures and implicit providers

The baseline full integration project selected 72 files: 54 passed, 17 failed,
one skipped; 110 tests passed, 18 failed and 42 skipped. The legacy race setup
failed current KYC requirements before its 42 tests could run. Do not confuse
the earlier green selected DB checks with this complete gate.

Corrections include isolated private-object adapters; own milestone fixtures;
explicit final entity approval in document-readiness fixtures; installed-schema
packing checks; required cargo length and linked packing declarations; updated
unload completion policy; and rollback-only legacy corruption/cron metadata
fixtures. Real application SQL/RLS, image normalization, HTTP authorization and
private bytes remain exercised. The local Storage adapter checks bucket/path
bound tokens, expiry, MIME, duplicate uploads, downloads and deletion.

`order-journey-http-db.test.ts` temporarily drops the checked uniqueness index
inside a single rollback-only local transaction to test defensive reads of
impossible/legacy ambiguity. It restores the index on rollback. This is not proof
that the production schema permits duplicate active bindings. Worker metadata
fixtures exercise migration SQL with rollback-only cron/Vault metadata adapters;
they do not execute a real scheduled delivery.

Live Storage is now an explicit opt-in project, never silently represented by
an in-memory pass. See [test boundaries](../testing/api.md). No provider objects
were written by this review. The legacy 4,897-line `race.test.ts` still assumes
simulated KYC, city-only addresses and the retired carrier-quote journey. It
remains selected by the default integration project and needs a deliberate
current-flow replacement/repair; its assertions were not deleted or silently
skipped. Complete integration gate completion is still pending.

Tracking: [fixture/gate work](https://trello.com/c/WUORghEW).

## Verification

Baseline on reviewed main: 747 API unit tests; Driver414, Fleet582 and Vendor753
local tests; 102 Fleet/Vendor and 57 Admin production-build Chromium checks;
all-workspace types/lint and API build; contract/environment/version/localization
and history-secret checks passed. The Vendor full pass was serial after a
concurrent run produced timing failures. These are baseline counts, not final
counts for the changes above.

Fresh local cluster replay applied all 198 SQL files and returned 198 OK ledger
entries. A first attempt in a second database in an already-provisioned cluster
correctly stopped at the existing cluster-global restricted role; the clean
cluster replay is the valid fresh-install evidence. Applied SQL was not edited.

Focused current evidence: eight initial HTTP/RLS idempotency tests (plus a subsequent repeated-query-order check); one broad paginated
notification HTTP/RLS scenario covering more than 100 rows, tied timestamps,
two Fleet businesses, outsider denial and independent account-wide reads;
five Fleet repository/UI checks; 22 Vendor notification/bank checks; and 21
Driver SQLite retry tests passed. The broader isolated rerun selected 74 files: 72 passed, one legacy race suite
failed setup and one browser-harness suite was intentionally skipped; 137 tests
passed and 42 were skipped. The attempted CLI exclusion did not match the
project-qualified race path, so this is an honest complete-project failure,
not a claimed green subset. This run used no configured SMS adapter and stopped
at `SMS_NOT_CONFIGURED`; the earlier controlled SMS run reached its obsolete
`KYC_REQUIRED` setup assumption. Both failures remain visible. The other 16
previously failing fixture files now pass, including real email-OTP/offer HTTP
acceptance with mocked SMTP and linked packing. No production KYC/SMS rule was
weakened. Vendor full serial suite passed 759 tests before the final delayed-click
scope test; its final targeted rerun is recorded separately. Logs are local operator artifacts under `output/review2-*`
outside Git; no credential-bearing logs are committed.

## Remaining operational limits

- Read-only canonical target: vt-staging / tester / akshaytester5280@gmail.com,
  project `aqziacloliklfqxvtzjj`. No other shared database target was used.
- Shared readiness still fails `WORKER_STALE`; direct hosted health returns
  `402` with `X-Vercel-Error: DEPLOYMENT_DISABLED`. Last observed worker completion
  was `2026-12-12T20:30:42.468Z`. [Release gate](https://trello.com/c/9h7BYM2W)
  stays Blocked until hosted recovery and an observed completion.
- Dependency audit: 24 moderate, zero high/critical findings at this baseline.
  Knip reports zero unused files/dependencies/unlisted entries, with 93 export,
  102 type-export and 25 duplicate diagnostics requiring separate review.
- No Android device is attached. Installed Android, independent real sign-in,
  native background recovery and provider acceptance remain Rohan QA, not local
  fixture passes. No real bank transfer or authentic e-way issuance is claimed.
- GitHub Actions remain disabled for budget. No scheduler, paid service, branch
  protection weakening, credential rotation or shared data migration is added.

## Independent QA

Rohan-owned Review cards remain incomplete:

- [Access-change replay and mutation recovery](https://trello.com/c/8dmdb4ze).
- [Notification pages, full counts and business isolation](https://trello.com/c/WF32T7k9).
- [Test HTTP redirect isolation](https://trello.com/c/Ua8WroWI).

The full integration gate card stays In Progress until its legacy race journey
is repaired against current behavior. Passing replacement/targeted checks alone
does not move that gate to Done.

## Final local verification of this correction

- API units: 749 passed across 128 files. Initial overloaded timing failures in
  unsigned-worker/CLI tests passed on the serial rerun; their original logs remain.
- Fleet: 585 passed across 87 files, including delayed-page/read-one scope changes.
- Driver: 417 passed across 61 suites; Android Metro/Hermes export succeeded
  with a 7.5 MB bundle. This validates package/bundle resolution, not an installed
  device or native background behavior.
- Vendor: full serial 759 passed across 103 files, followed by eight passing
  header/page checks after the final delayed-click guard. Bank/service coverage
  is also included in the 22 passing focused notification/retry checks.
- Production builds plus Chromium: 102 Fleet/Vendor and 58 Admin checks passed.
  Admin includes same-key recovery across access-change 409, retry and reload.
- Replay/admin HTTP/RLS follow-up: 11 passed across two files, including ten
  replay cases with repeated-query order and loss of approved Admin identity.
- All-workspace type/lint checks were run; initial new fixture type errors were
  corrected and API/Fleet rechecked. Next builds typechecked all three web apps;
  Driver types/lint passed. Final changed-scope ESLint checks supplement the
  earlier all-workspace pass. API production build passed.
- Contract/OpenAPI, docs (363 Markdown files), environment/version and Driver
  localization checks passed. History secret scan covered 955 commits, about
  49.99 MB, with no leaks; final follow-up changes receive a scoped scan as well.

No new runtime env keys or database migration is required. Deploy matching API
and all four clients together. Existing cached responses lacking the new envelope
require reconciliation rather than replay; no saved business effect is repeated.
The one remaining legacy integration setup failure and independent/hosted gates
above are not resolved by these local passes.
