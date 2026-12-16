# VT internal operations dashboard

[Product feedback](../../testing/product-feedback.md) adds a separate Admin inbox
for Vendor, Fleet and Driver reports. Staff can assign active Admins, reply
publicly, add private notes and change status using the current thread version.
User replies reopen resolved reports. User-facing reads and creation/action
replays exclude private notes even when the submitter is also an Admin. The new
feedback migration was applied to canonical `vt-staging` on 16 December during
the [fresh hosting move](../../operations/fresh-hosting-2026-12-16.md). The [BEFALL Admin dashboard](https://prayaan-admin.vercel.app/login)
uses the new API. Authenticated staff acceptance remains separate.

[Staff Access verification](../../testing/ux/admin-staff-access/verification.md)
documents verified identity, recorded/proposed access comparison, reason and
explicit confirmation in that order. Four fixed roles and protected Super admin
remain unchanged. Unknown outcomes lock edits for exact retry; confirmed writes
with failed directory readback recover by directory refresh without another grant.

[Audit verification](../../testing/ux/admin-audit/verification.md) records readable
known actions, current active-directory names with historical-identity limits,
verbatim reasons and original references under keyboard disclosures. Responsive
history remains super-admin-only/read-only; page counts are bounded, India time
is explicit and failed reads never masquerade as an empty history.

[Operations verification](../../testing/ux/admin-operations/verification.md)
documents source observation/page count, safe failure-focused job/outbox metadata,
pending versus recorded dead-letter distinctions and validated affected links.
Refresh rereads the queue; it does not retry work. Processed does not establish
external delivery. Unsupported provider fields are not rendered, even in Details.
Independent worker/hosted/fluent acceptance remains separate.

[Exact lookup verification](../../testing/ux/admin-exact-lookup/verification.md)
documents Business/Order/Trip exact identity matching, guided not-found retry and
type-specific summary with technical disclosure. Broader Records discovery is a
separate link. Open workspace carries a validated local return to the same lookup
type/reference; foreign return targets are ignored. Existing request/role/audit
behavior remains; hosted and independent acceptance are separate.

[Records verification](../../testing/ux/admin-records/verification.md) documents
type-specific summaries, technical disclosures and bounded related-record cards.
The requested root identity and bounded/non-settlement flags must agree before
displaying context. Records search and Case business lookup consume API `label`.
Bank states describe party reports, with exact source paise; independent credit is
not established. No unprojected route or monetary facts are invented.

[Case workspace verification](../../testing/ux/admin-case-workspace/verification.md)
documents supported customer-state choices, existing Records business-name lookup
to canonical UUID filters, responsive case cards and separate report/note/triage
panels. Internal closure never resolves a customer case or confirms bank credit;
failed detail readback hides stale actions. Case attachments are not projected by
the current contract; linked records retain the evidence they actually expose.

[Rating moderation verification](../../testing/ux/admin-rating-moderation/verification.md)
records subject/publication/score before original review text, explicit public
Hide/Publish outcomes, selected-record revision confirmation and readable
reasoned history. Server version/replay safeguards remain. Moderation changes
public visibility only; independent hosted/fluent acceptance remains separate.

[Party e-way review verification](../../testing/ux/admin-eway-review/verification.md)
documents the structured bill/applicability summary, private evidence beside the
decision on desktop, specific blockers and readable event history. Passing review
requires current loaded evidence and available unexpired validity; rejection keeps
its existing eligibility. Manual review never issues or officially authenticates
a government bill. Hosted and independent acceptance remain separate.

[Document queue/detail verification](../../testing/ux/admin-document-queue/verification.md)
records grouped filters, document-first cards with human subject/business and
explicit review expiry, exact workspace links and sanitized filtered returns.
Legacy detail keeps manual evidence review distinct from final subject approval,
with metadata/history in disclosures. The queue does not infer current approval
from an old passing document decision. Independent hosted/fluent QA remains open.

[Staff sign-in and denied-access verification](../../testing/ux/admin-login-access/verification.md)
documents the email → OTP → staff-check flow, numeric entry, challenge/cooldown
recovery, explicit current denied identity and server-confirmed account switching.
The proxy permits GET of the existing authenticated session endpoint; it does
not grant platform access. Missing identity remains unavailable. Local evidence
and independent hosted/fluent QA are separate.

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

The [Review Desk landing and verification](../../testing/ux/admin-review-desk/verification.md)
prioritize the shared Driver/vehicle workspace and explain document decisions
versus final approval, manual e-way provenance and rating visibility. Aggregate
review counts/freshness are explicitly unavailable on this navigation page.
E-way/rating details retain their queue status/page through a same-kind allowlisted
return link; external/cross-kind targets fall back safely. Existing subject and
document return context remains unchanged.

The [current Driver/vehicle workspace](../../testing/ux/admin-entity-workspace/verification.md)
adds a document checklist with exact focus and retained drafts, larger private
preview, saved-review/expiry context and separate final-decision guidance. Record
status and current eligibility are distinct. Existing independent-review,
preview-validity and exact-retry rules remain unchanged.

E-way review is manual and nonofficial. Rating moderation is versioned and
reasoned. Bank-status readback is party attestation, not independent settlement.
Unknown writes retain their exact key/hash and safe original version, without
persisting private note/reason text. Follow the [remediation evidence](../../operations/admin-remediation-2026-12-11.md).

## Existing detailed workflows

- Overview separates OPEN customer case work from worker/jobs/outbox health.
  Review counts are explicitly unavailable; partial values remain Unknown and
  cannot form a misleading total. Refresh hides previous counts while loading
  and retires failed/late reads. Snapshot age changes locally without polling.
  [Current behavior, screenshots and verification](../../testing/ux/admin-overview/verification.md).
  The heartbeat becomes stale after 15 minutes. The current schema has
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
  The [current queue and verification](../../testing/ux/admin-entity-queue/verification.md)
  use identity-first cards, one review action and secondary current-document
  disclosures. Ready-for-final remains distinct from recorded approval; invalid
  or contradictory document progress cannot imply readiness. Existing newest-first
  order, search/filter context and exact document-focused return paths remain.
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

The current Vercel project is `vt-admin-web` under `lakshay-goyal1`, rooted
at `apps/admin-web`. The login page is public. Ordinary staff access requires a verified account on the fixed active roster. A [temporary judge Admin](../../testing/judge-demo.md) has shared staging access until 23 December 2026 at 05:39 UTC. The prior December 7 deployment
in the paused account is historical. See the [original audit](../../operations/admin-dashboard-audit-2026-12-06.md).

## Current pilot support boundary

Staff may triage support/dispute/incident cases and inspect bounded lookup/audit
information, independently review submitted documents and explicitly approve/reject Driver/Vehicle entities. Statutory authenticity remains unimplemented. Driver measurement correction and Fleet variance resolution retain their separate contracts. Fleet/Driver self-verification is retired. The
[current status](../../status.md) and [pilot guide](../../domain/pooled-freight.md)
identify unverified release gates; do not infer a missing review screen from a
message that only says a request was stored.
