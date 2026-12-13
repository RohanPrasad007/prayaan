# Authentication and authorization

**12 December update:** [session read budgets and focus recovery](session-read-budgets.md) add per-app server buckets, five-second completed-focus coalescing and bounded 429 retry. Private authority fails closed; a 429 can retain mounted drafts hidden/inert until fresh validation, while genuine identity/access loss still clears them. Earlier dated test totals below are historical.

**Admin remediation — 11 December:** [the remediation report](../operations/admin-remediation-2026-12-11.md) supersedes the earlier warning. Migration 177 preserves and disables the five extra grants and enforces the four-email/role invariant. The website now has session-safe recovery, exact uncertain retries, a Review Desk, linked records and bounded operations. Four active roster entries does not imply four enrolled verified identities: normal staff OTP and hosted acceptance remain independent.

Current 11 December [infrastructure bridge](../operations/prayaan-infra-cutover.md): canonical ledger/runtime/worker names use Prayaan; legacy role/view/locks/Vault entries remain for rolling compatibility. Storage copy is verified, but writer cutover and old-resource retirement await the coordinated 13 December hosted release.

## Identity system

Better Auth owns users, sessions, accounts, verification records, OTP flow, and
auth rate-limit support in the private `better_auth` schema. Supabase Auth is not
used. Email OTP uses SMTP; console delivery is disabled.

## Application identity

A verified user is not automatically authorized for application data.

- Profiles govern application account state.
- Business memberships bind users to businesses.
- Capabilities grant buyer, seller, or fleet-operator behavior.
- Driver records bind an activated identity to fleet-owned execution work.
- Driver sessions enforce one active bound session and replacement behavior.

The [per-app identity context](app-identity-context.md) documents the authoritative
Vendor, Fleet and Driver projection, merged API session boundary, and remaining
independent acceptance.

## Authorization layers

1. **Authentication:** Better Auth verifies the session.
2. **Route authorization:** API verifies membership, capability, ownership,
   participant role, or driver assignment.
3. **Database authorization:** restricted `prayaan_api` queries run with
   transaction-local actor identity and RLS policies.
4. **Resource authorization:** signed storage/realtime access is issued only
   after the same application checks.

No single layer replaces the others.

## Browser sessions

Browser calls use `credentials: "include"`. Nonlocal web origins must appear in
`WEB_ORIGIN` or `WEB_ORIGINS`, and the API origin must match `BETTER_AUTH_URL`.
Scoped auth additionally checks each app's exact origin from
`VENDOR_WEB_ORIGIN`/`VENDOR_WEB_ORIGINS` or
`WEB_ORIGIN`/`FLEET_WEB_ORIGINS`. Vendor and Fleet Next.js proxies must forward
their own scoped cookie and set `X-VT-App`; both current proxies implement
this isolation. Verify the deployed artifacts before relying on hosted behavior.
Credentialed CORS returns an exact origin, never `*`. Preview and production
must test cookie behavior in the browsers they support; cross-site cookie
blocking may require shared-site domains or a same-origin proxy.

## Driver sessions

Driver activation begins with fleet-issued identity data and a one-time code,
then email OTP verification and activation. Later email sign-in binds the newest
session on driver API use. Replaced sessions cannot continue executing commands.
The merged API rejects a Vendor/Fleet-scoped session at Driver activation,
binding and protected Driver reads. It preserves the newer Driver session
rule. The current native client uses scoped auth and validates enrollment,
binding and session identity. Installed simultaneous signed-in acceptance
remains open.
The native client persists the signed session through its platform abstraction
and never treats a Supabase token as a Better Auth session.

## Privileged connections

- Owner `DATABASE_URL`: Better Auth, migrations, provisioning, trusted system jobs.
- Restricted `RUNTIME_DATABASE_URL`: ordinary application requests.
- Storage service role: server-side intent verification and signed URL creation.

Privileged credentials never enter a client bundle or browser response.

## Driver reload and KYC recovery

The app-group layout restores the persisted authenticated session/profile before
mounting operational routes or replaying commands. Missing/restoring/error
profile data is not pending KYC. Concurrent resolution is deduplicated; account
generation checks prevent late responses replacing a new login or resurrecting
a signed-out Driver. Network failure offers retry without discarding valid
credentials; an explicitly rejected session still signs out.

KYC reads current server status on entry. A closed upload (`KYC_CLOSED`) refreshes
that status. Current Driver access requires explicit independent Admin entity
approval after current document reviews; legacy DEMO/SUBMITTED states do not
unlock it. Retired demo approval endpoints return 410. Manual review is not
government/issuer verification. See [entity verification](admin-entity-verification.md).
The later scoped Driver implementation adds fixed paths/headers and protects
restoration, account boundaries and outbox ownership; see the
[identity contract](app-identity-context.md).
