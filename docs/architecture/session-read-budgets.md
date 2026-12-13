# Session read budgets and focus recovery

Implementation [card](https://trello.com/c/fh7o3JAg); independent [Rohan acceptance](https://trello.com/c/FkgIVZIV) remains Review/incomplete. This extends the [app identity contract](app-identity-context.md) and [authentication boundary](authentication-and-authorization.md).

## Server policy

Better Auth 1.7.14 normalizes each app's `/get-session` path before creating its IP/path key. Separate auth instances previously consumed the same store entry. Read-only session checks now use a hashed **v2 app/IP/path** key for Vendor, Fleet, Driver and legacy independently. They allow **120 requests per 60 seconds per app/IP** by default. The optional API setting `AUTH_SESSION_RATE_MAX` accepts integers 30–600; omitted/blank uses 120. This is an IP budget shared by accounts in the same app, not a per-account authorization cache or unlimited public endpoint.

Only `/get-session` receives that read budget. Existing default/special/plugin sign-in and OTP limits remain unchanged. Every non-session route checks its existing **legacy aggregate counter first**, then the scoped v2 counter. Switching apps therefore does not multiply OTP attempts, and live pre-rollout counters remain enforced. No live counters are flushed, renamed or reset. Deploy the new API consistently; do not use test-mode relaxed OTP settings as production evidence.

Redis uses a single atomic `INCR`/first-request `EXPIRE` Lua evaluation. Existing aggregate keys retain their v1 hash; new scoped keys use the explicit v2 prefix. Without Redis, the existing private `better_auth."rateLimit"` table uses a guarded PostgreSQL `INSERT … ON CONFLICT … WHERE … RETURNING` check/increment. Successful database consumes advance the inactivity window, matching the previous database behavior; Redis retains its first-request expiry window. Concurrent requests cannot all pass a stale read. Store failures throw and fail closed. Malformed Redis decisions also fail closed.

Database maintenance runs at most once per minute per warm store, deleting at most 1000 rows older than 24 hours. It preserves live aggregate/scoped counters; no schema change is required. The PostgreSQL owner/auth pool remains the only accessor; business runtime roles receive no new grants. Raw IPs are hashed in new scoped keys and no cookie/token/account details are logged for this change.

Trusted IP resolution is unchanged: deployed Vercel uses its platform-supplied `x-real-ip`; configure a separately trusted proxy before using another ingress. Do not accept arbitrary client forwarding headers to escape a bucket. Missing IP still uses a bounded fallback bucket per app. The shared local/fallback IP is an expected scenario, not a reason to disable limits.

Better Auth emits `X-Retry-After`; the Node response adapter also supplies standard `Retry-After` on 429 without changing its body/status. CORS exposes both plus the existing request reference. Auth cookies and successful replies pass through unchanged.

## Browser behavior

Vendor and Fleet coalesce in-flight same-scope checks and suppress completed background focus/visibility bursts for **five seconds**. Explicit reload/retry/workspace resolution bypasses background freshness, but never a 429 deadline. A later focus still revalidates. Login/logout/account changes keep their generation and stale-response boundaries; an explicit workspace choice may supersede an obsolete in-flight check.

Session transport preserves 429 status and header timing with no automatic request retries. Standard seconds/HTTP dates and Better Auth's header are supported; missing/malformed timing falls back to 30 seconds, with delays bounded to 1–300 seconds. The retry button is disabled until the deadline. Expiry enables retry; it does not automatically assert authority or start a request loop.

A 429 is temporary verification failure, not evidence of invalid credentials. Existing private drafts/query state can stay mounted **hidden and inert** while resolved authority and old requests are retired. Retention never validates an old identity or authorizes a private action. Same verified actor/business/permissions can recover the retained draft; actual logout, null/revoked identity, actor/business/capability change or other failed validation keeps existing private-state clearing. Cold unresolved Fleet checks never mount private children. Public Fleet login/OTP pages show the temporary verification notice without resetting their pending email; anonymous Vendor Query scope stays stable through recovery too.

Driver's existing restore coalescing was audited; this change adds the server bucket but no native lifecycle modification. Admin checks `/platform/me`, not this normalized session endpoint; its authorization flow is unchanged. Neither is claimed to have the new browser focus scheduler.

## Verification and limits

- Eight focused session-policy tests plus three existing auth-header/origin tests pass. They exercise actual Better Auth path normalization, independent bounded buckets, cross-app strict OTP guards, failure behavior and response headers. Separate actual Better Auth handlers resolve seven distinct in-memory sessions in each of Vendor/Fleet/Driver without mixing actors; this is controlled fixture evidence, not hosted sign-in.
- Connected canonical PostgreSQL concurrency allows exactly seven of twenty simultaneous consumes at a limit of seven, isolates another app and reopens an expired window. It uses only uniquely named synthetic keys and removes those exact keys afterward; no DDL, user data, live-counter reset or table truncate. Canonical target is `vt-staging`, `tester`, account `akshaytester5280@gmail.com`, project `aqziacloliklfqxvtzjj`.
- Real Redis integration is conditionally skipped because no local Redis credentials are configured. Unit tests verify the atomic script invocation, v1/v2 key handling, malformed replies and outage failure. This does not claim a live Redis integration pass.
- Vendor/Fleet component tests cover completed-event bursts, draft retention, blocked retry, expired cooldown, anonymous restoration, changed/revoked identity, logout and stale workspace responses. Full Vendor 626 tests/92 files and Fleet 500 tests/76 files pass, alongside 421 broader API unit tests/76 files and five shared UI tests. All three affected workspaces pass typecheck; Vendor/Fleet lint and production builds, API build, 306-file docs and environment-template checks pass.
- Production-build Chromium checks seven isolated anonymous login contexts **per app**, request counts across completed focus/visibility bursts, visible 429 timing, no request loop and retained login draft. All 19 production-build browser checks pass, including the existing anonymous/private-route guards and Vendor sign-in accessibility scan. These controlled network fixtures complement the in-memory signed-in session tests; they do not replace real participant/hosted/device acceptance.

## Configuration and rollout

No migration, dependency or provider activation is required. Existing environments work with the default optional budget. The AES-256 team env handoff **12 December r3** includes the new setting and all 92 template variables; see [private handoff procedure](../team/environment-handoff.md). Credentials/passwords stay outside Git/Trello/PRs. No Vercel settings or deployment were changed; hosted activation remains the separate 13 December gate.

Run `npm run env:check`, the two frontend suites, `npm run test:api:unit`, the focused `src/scoped-auth-rate-limit-db.test.ts` against the verified target, shared UI tests and the browser auth/session specs. Do not run connected auth suites blindly: inspect writes and fixture cleanup first. Rohan records actual seven-account request counts, changed/revoked authority, native/Admin regression and hosted results separately.

Reference: [Better Auth rate-limit storage and custom rules](https://better-auth.com/docs/concepts/rate-limit). Installed 1.7.14 code remains the version-specific implementation reference.
