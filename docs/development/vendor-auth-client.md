# Vendor Better Auth client

**12 December update:** [session read budgets and focus recovery](../architecture/session-read-budgets.md) add per-app server buckets, five-second completed-focus coalescing and bounded 429 retry. Private authority fails closed; a 429 can retain mounted drafts hidden/inert until fresh validation, while genuine identity/access loss still clears them. Earlier dated test totals below are historical.

Updated 11 December 2026 against the scoped Vendor implementation.

The Vendor app uses the API's Better Auth version with `/api/auth/vendor`,
browser credentials and fixed `X-VT-App: vendor`. Its Next.js proxy forwards
only Vendor session/account cookies and rejects other auth scopes. The backend
owns SMTP OTP delivery, expiry, rate limits and Turnstile enforcement.
`emailOtp.sendVerificationOtp`, `signIn.emailOtp`, `getSession` and `signOut`
use the scoped client in `apps/vendor-web/src/lib/auth-client.ts`.

Restoration and OTP completion validate the real session identity and expiry,
then the matching `/api/v1/me` person and `/api/v1/app-context/vendor` projection.
Only the projection authorizes the selected business and BUYER/SELLER modes.
A remembered business ID is a hint. Multiple eligible businesses require an
explicit authorized choice; denied or failed reads cannot become onboarding.
Private pages remain hidden during resolution, and late old-actor responses
cannot replace the new workspace. See the [workspace design](../architecture/vendor-workspace-identity.md).

Logout immediately clears visible private state and retires in-flight results.
It revokes only Vendor's session. A failed revocation shows retry and blocks
restoration from silently repopulating the account. Uncertain commercial
mutation keys remain available for reconciliation, not a duplicate booking.
Focus refresh and protected API401 handling invalidate stale visible identity.
Historical storage names are compatibility identifiers, never authorization.

MSW services are test-only under `NODE_ENV=test`. Run
`npm test --workspace=@vt/vendor-web`,
`npm run typecheck --workspace=@vt/vendor-web` and `npm run build:vendor`
for local checks. [Recorded verification](../testing/vendor-workspace-identity-2026-12-11.md)
uses controlled responses. Real SMTP/cookie sign-in and simultaneous Vendor,
Fleet and Android acceptance still require matching deployed artifacts and
Rohan's evidence; the [session contract](../architecture/app-identity-context.md)
retains legacy API compatibility until that rollout is verified.

## Sign-in and business setup · 14 December 2026

`/login` serves both new and returning users. The email request and OTP
verification share a synchronous request lock so repeated submissions or changing
email cannot race an in-flight action. Numeric entry, paste and one-time-code
autofill are supported. Change email clears the old code/destination after the
request settles. Recoverable errors retain entered values.

The scoped Better Auth SDK response supplies standard `Retry-After` (seconds or
HTTP date) or `X-Retry-After` to the UI. Resend and verification have separate
countdowns; absent server timing uses the documented 30-second UI fallback.
Cooldown presentation never replaces the server's expiry, attempt or rate limits.
Returning members retain the validated intended destination. Unregistered users
continue through confirmed business membership, not a guessed business ID.

`/onboarding` collects business name, contact name and the normalized operational
Indian mobile number with inline errors/focus and submit locking. These remain
private business pickup/delivery defaults, not a verified login phone. Successful
connected setup opens `/profile?setup=gates`, which leads with saved-location and
entrance confirmation, followed by the workspace. Ordinary `/profile` retains its
existing business/account layout. No new minimum gate count or booking bypass is
introduced; each booking still validates its own confirmed gate.

Component/service checks cover cooldown metadata, concurrent controls, validation,
safe routing and setup mode. Controlled-inbox delivery, a fresh authenticated
business/gate browser journey, device autofill and screen-reader acceptance remain
separate QA evidence; local tests and a build do not establish those outcomes.
The [Vendor sign-in/setup QA handoff](https://trello.com/c/0a7eZxuG) records those
checks separately from the implementation PR.

Focused location setup keeps account/bank/contact forms on normal `/profile`,
reachable through its account-management link. Pickup and delivery drafts remain
mounted separately during purpose changes, but account/business changes retire
both. Saved-library success requires matching confirmed server readback; a lost
response retains the create/confirm keys for safe retry. Inline listing/checkout
pickers retain their existing ID/version and booking validation contract. See
the [saved-gates evidence and limits](../testing/ux/saved-gates/verification.md).
