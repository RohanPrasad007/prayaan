# Fleet Better Auth client

**12 December update:** [session read budgets and focus recovery](../architecture/session-read-budgets.md) add per-app server buckets, five-second completed-focus coalescing and bounded 429 retry. Private authority fails closed; a 429 can retain mounted drafts hidden/inert until fresh validation, while genuine identity/access loss still clears them. Earlier dated test totals below are historical.

**Focus lifecycle:** cold starts and explicit workspace choices still initialize. Focus/visible-tab checks run in the background, preserving the unchanged workspace, drafts and caches. Actual identity/access changes or failed checks clear private authority. See [implementation and regression evidence](../testing/fleet-focus-refresh-2026-12-11.md).

**Current scoped client:** Fleet uses `/api/auth/fleet`, `X-VT-App: fleet` and Fleet-only proxy cookies. Follow the [scoped lifecycle](../architecture/fleet-scoped-sessions.md) and [app identity contract](../architecture/app-identity-context.md) for independent logout and private-state boundaries. An unauthenticated focus/restore preserves pending OTP email hints; explicit logout clears them. [OTP regression evidence](../testing/fleet-pending-otp-2026-12-11.md).

The fleet web app uses the API's Better Auth email OTP, session, and sign-out
endpoints through `better-auth/react` with the email OTP client plugin. The
web/API origin comes from the validated fleet environment. Requests include
browser cookies; the fleet API client no longer attaches a stored bearer token
in connected mode.

After OTP verification, the app fetches `/api/v1/me` and requires its actor ID
and email to match the Better Auth sign-in response. On application load and
refresh, it calls Better Auth `getSession`, then verifies the same actor against
`/api/v1/me`. A local snapshot is usable in connected mode only after that
server check succeeds in the current runtime. The snapshot carries a
`session-cookie` marker rather than a browser-stored bearer credential.
Only an active business membership belonging to the verified actor may be
restored from the previous workspace selection.

Fleet runtime uses connected repositories; isolated tests replace repository boundaries. There is no browser seed repository fallback after an API failure.
Run `npm test --workspace=@vt/fleet-owner`,
`npm run typecheck --workspace=@vt/fleet-owner`, and
`npm run build:fleet` for local verification. A connected release still needs
an email OTP, refresh, expiry, sign-out, and tenant-switch smoke journey
against the deployed VT API. Unit tests use controlled session responses.
