# VT internal operations dashboard

[Review queue navigation](../../architecture/admin-review-queue-navigation.md) adds server-side newest-first ordering, registration/name/business search, prominent review buttons, named current-document links, focus and filter/page-preserving returns. Legacy bookmarks remain supported. [Verification](../../testing/admin-review-queues-2026-12-12.md).

[Unified Driver KYC and vehicle review](../../architecture/unified-review-workspace.md) is the primary Review Desk flow: review documents in place, then explicitly approve or reject the subject. One independent Admin can perform both steps. Fleet and Driver show current overall approval, blockers and rejection reasons; document detail remains available. Migrations 178–180 are applied. Hosted and independent Rohan acceptance remain separate.

**Current remediation, 11 December:** [Implemented fixes and acceptance boundaries](../../operations/admin-remediation-2026-12-11.md) supersede the original audit snapshot. Migration 177 enforces approved roles and preserves disabled fixture-grant evidence. Review Desk now includes e-way/manual decisions and rating moderation; linked Records, Operations, internal case states and session/retry safeguards are implemented. Independent real staff/hosted acceptance remains open.

`apps/admin-web` is the internal Next.js client (the third web app; Driver is native) for VT platform staff. It uses the
same Better Auth identity as the other apps, but the API requires a verified
account whose email is active in `app.platform_admin_roster` for **every**
`/api/v1/platform` request.
Fleet business ownership does not grant access. The browser talks through the
admin app's same-origin proxy; it receives no database credentials.

## Workspace navigation

Overview links to filtered operations, case and review queues. Records searches
business names or human references and opens linked order/cargo/trip/case context.
Review Desk links document/entity decisions, party e-way review and rating
moderation. Cases have separate internal work states; Operations displays bounded
safe failure metadata. Staff/Audit remain Super Admin-only. Queue filter/page
state is URL-backed. Cold start gates access; unchanged focus preserves the page.
Logout and real identity/access boundaries remove private state and stale results.

E-way review is manual and nonofficial. Rating moderation is versioned and
reasoned. Bank-status readback is party attestation, not independent settlement.
Unknown writes retain their exact key/hash and safe original version, without
persisting private note/reason text. Follow the [remediation evidence](../../operations/admin-remediation-2026-12-11.md).

## Existing detailed workflows

- Overview: worker heartbeat, integration and outbox backlog, and open case
  counts. The heartbeat becomes stale after 15 minutes. The current schema has
  no durable HTTP error-counter source, so this screen does not claim to show
  API failure counts.
- Cases: bounded support, dispute and incident queue with type, status,
  business, and age filters; internal assignment from an active staff list; and
  internal notes. These actions do not change customer-visible case status.
- Document Review: submitted Driver KYC and vehicle compliance queue, kind
  filter/pagination, private image/PDF preview, metadata/latest 25 reviews, and
  independent manual approval/rejection/suspected-forgery decisions. Read the
  [operator workflow and recovery rules](../../architecture/admin-document-reviews.md).
- Verifications: pending Driver/Vehicle queue, current required-document states and blockers, independent reasoned entity approval/rejection, revision checks and platform audit. [Workflow](../../architecture/admin-entity-verification.md).
- Lookup: exact business/order/trip reference or ID, limited fields, trip event
  kind and time only. No contact, bank, document or media details.
- Audit: append-only privileged access and mutations, visible only to the
  super admin. The staff page shows the fixed roster and can pause or restore
  an admin account after that account has verified its VT email.

## Local start

1. Configure `apps/api/.env` for the guarded VT database. Set `WEB_ORIGINS` to
   include `http://localhost:3003` along with any existing web origins. Keep
   `BETTER_AUTH_URL` pointed at the API origin.
2. Copy `apps/admin-web/.env.example` to `apps/admin-web/.env.local`.
3. Run root `npm ci`, then `npm run dev:api` and `npm run dev:admin` in separate
   terminals. Open `http://localhost:3003/login`.
4. Sign in with one of the four approved emails below. Better Auth verifies the
   email through its normal OTP flow; no bootstrap command or manual staff
   grant is required. Earlier audits found no verified account for the four roster entries. Check
   the current target rather than assuming that dated state still holds.

## Roles and safety

| Role          | Email                                | Scope                                                                              |
| ------------- | ------------------------------------ | ---------------------------------------------------------------------------------- |
| `SUPER_ADMIN` | `lakshaygoyal5280@gmail.com`         | All admin areas, audit, and admin activation controls.                             |
| `ADMIN`       | `007rohanprasad@gmail.com`           | Overview, cases, lookup, assignment, notes and independent manual document review. |
| `ADMIN`       | `niyazumra3@gmail.com`               | Same admin scope.                                                                  |
| `ADMIN`       | `shivendrasinghkushwah00n@gmail.com` | Same admin scope.                                                                  |

Mutations need a reason and UUID idempotency key. The database checks that an
assignee is an active verified roster member and prevents revoking or changing
the super admin role. The API cannot add a fifth email or change fixed roles.
Privileged reads and writes record an actor and request ID. Request handlers
use the restricted runtime database role and staff-only RLS policies, never
the database owner connection. Independent human document review is implemented;
official KYC/issuer verification is not. Direct-bank/payment controls, raw SQL,
bulk export, impersonation and customer-visible case resolution remain absent.

## Verification and release

Run `npm run typecheck --workspace=@vt/api`,
`npm run build --workspace=@vt/admin-web`, and
`npm exec --workspace=@vt/api -- vitest run src/platform-db.test.ts
--maxWorkers=1 --no-file-parallelism`. The database test creates and cleans
synthetic accounts in guarded `vt-staging`; it checks two businesses, an
outsider, role boundaries, triage replay and revocation. Use the endpoint
reference for the exact contract.

For the document-review client, run `npm run typecheck --workspace=@vt/admin-web`,
`npm run lint --workspace=@vt/admin-web` and `npm run test:e2e:admin -- --workers=1`.
The latter builds the production client and includes controlled document-review
browser fixtures, mobile/axe and existing Admin regressions. The existing
`manual-document-http-db.test.ts` and `manual-document-db.test.ts` verify the
real restricted-role/private Storage API separately. See the
[11 December record](../../testing/admin-document-reviews-2026-12-11.md).

The `vt-admin-web` Vercel project is connected to `LaKsHaY5280/vt` in
`akuma-lakshays-projects` with `apps/admin-web` as its root. Its server-only
`VT_API_BASE_URL` points to the stable VT API staging-branch alias. That API
project's Preview `WEB_ORIGINS` includes the admin Vercel domains. Vercel's
separate authentication gate is disabled for this project so all four team
members can reach VT's own email sign-in; the API's verified roster enforces
access. The first build was delayed by the team's free daily deployment limit
(`api-deployments-free-per-day`). On 7 December, the app-root Vercel build
command was corrected to `npm run build`; deployment
`FbkZG9PW73vUSpXxZidUa1N58pyi` from `a3b9892` reached READY. The public
shell returned 200, an anonymous platform read returned 401, and an outsider
OTP request returned 403. A signed-in journey on the
exact hosted revisions remains required. See the [audit](../../operations/admin-dashboard-audit-2026-12-06.md).

## Current pilot support boundary

Staff may triage support/dispute/incident cases and inspect bounded lookup/audit
information, independently review submitted documents and explicitly approve/reject Driver/Vehicle entities. Statutory authenticity remains unimplemented. Driver measurement correction and Fleet variance resolution retain their separate contracts. Fleet/Driver self-verification is retired. The
[current status](../../status.md) and [pilot guide](../../domain/pooled-freight.md)
identify unverified release gates; do not infer a missing review screen from a
message that only says a request was stored.
