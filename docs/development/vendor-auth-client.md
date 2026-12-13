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
