# VT internal admin dashboard proposal

**Current remediation, 11 December:** [Implemented fixes and acceptance boundaries](../operations/admin-remediation-2026-12-11.md) supersede the original audit snapshot. Migration 177 enforces approved roles and preserves disabled fixture-grant evidence. Review Desk now includes e-way/manual decisions and rating moderation; linked Records, Operations, internal case states and session/retry safeguards are implemented. Independent real staff/hosted acceptance remains open.

**Status:** First operations slice implemented locally, 6 December 2026; independent manual document-review client added 11 December. Migration 111 fixes access to the four named contributors with Lakshay as super admin; the [admin app guide](../apps/admin-web/overview.md) records the hosted acceptance gate. Case triage does not resolve customer outcomes; the [document review extension](../architecture/admin-document-reviews.md) appends authorized human evidence decisions and affects the existing readiness policy, without official authenticity claims.

## Purpose and boundary

VT staff need one place to find a user-reported problem, see the related business/order/trip timeline, and check whether workers are healthy. Today those facts are split across API logs, database queries, Trello and provider dashboards. The Fleet Owner portal is for a fleet business; its owner role must never grant VT-wide access.

The first release is an internal support and operations tool. It must not claim to verify government documents, settle payments, resolve commercial disputes, or dispatch emergency services. It must not expose environment variables, provider tokens or raw database access.

## First usable slice

| Area     | Staff can do                                                                                                                                      | Source of truth                                                        |
| -------- | ------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| Overview | See worker heartbeat, pending/failed integration work and open case counts, with timestamps and a stale-data label                                | Narrow API summaries from existing worker/outbox records               |
| Cases    | List driver support requests, order disputes and trip incidents; filter by state, age and business; assign a staff owner and add an internal note | Existing case records plus a new staff-only triage record              |
| Lookup   | Search by exact public reference or ID, then view a masked business, order or trip summary and its event timeline                                 | Existing API/domain records, fetched through dedicated admin endpoints |
| Audit    | See staff sign-in and privileged reads/changes with actor, reason, record, request ID and time                                                    | Append-only staff audit events                                         |

Case triage does not alter the underlying order, payment, trip, verification or dispute outcome. Customer-visible replies and consequential case resolutions need separate product rules and are outside this first slice. Do not add bulk export, account impersonation, arbitrary SQL, a generic record editor or a button that manually retries every job.

## Access model

Use existing Better Auth identity, then check verified email against the fixed, active platform roster on **every** admin API request. Business membership and `FLEET_OPERATOR` do not grant platform access. There are two roles:

- `SUPER_ADMIN`: Lakshay Goyal only; reads staff audit, can pause or restore an admin, and performs case triage.
- `ADMIN`: Rohan Prasad, Umra Niyaz and Shivendra Singh Kushwah; views masked operational/case data and records assignment or internal notes.

Both roles may also inspect private submitted Driver/vehicle documents and record
independent manual decisions under the existing API rules. Submitters cannot
review their own evidence; the admin who raises suspected forgery cannot resolve
it with a new decision. These controls do not issue or officially verify documents.

Only those four exact emails are approved for active platform access. The current audit found extra fixture roster entries, so the live database does not yet satisfy that policy. Each legitimate staff account must complete VT email verification; changing a client-side flag grants nothing. The normal API cannot add a fifth person or promote another super admin, but direct owner-written roster rows require additional enforcement and fixture isolation. Admin activation changes require a reason and idempotency key and create an append-only audit event. A staff member's ordinary Vendor/Fleet/Driver access stays separately authorized.

Better Auth's Admin plugin can be evaluated later for account-specific administration. Its user-management permissions do not authorize access to VT orders or businesses by themselves. Keep platform permissions in the VT API/domain boundary. [Better Auth Admin plugin](https://better-auth.com/docs/plugins/admin), [OWASP authorization](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html), [OWASP logging](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html).

## Monorepo implementation shape

```text
apps/admin-web/                 Next.js App Router, internal staff UI
  src/app/login/
  src/app/(admin)/dashboard/
  src/app/(admin)/cases/
  src/app/(admin)/document-reviews/
  src/app/(admin)/lookup/
  src/app/(admin)/audit/
apps/api/src/routes/platform.ts Narrow platform endpoints and authorization
packages/api-contract/         Generated request/response types
packages/ui/                   Shared VT web controls
docs/                           Product, technical and release authority
```

The browser calls the same VT API through its own same-origin proxy and Better Auth cookie pattern used by the other web apps. The API must return bounded, paginated, redacted responses; a hidden page is not an authorization boundary. Design reviewed database grants/policies or narrowly scoped privileged queries per endpoint before reading across businesses. Do not place owner/service-role credentials in the web project or use a broad database owner connection in ordinary request handlers. Add SQL only through a new ordered migration; applied migrations stay immutable.

The `vt-admin-web` project already exists. Build and check locally, then record the exact hosted revision when the Vercel account gate clears. Links to Sentry or other provider dashboards can remain links governed by those services' own access; the first slice needs no new paid integration.

## Delivery order and acceptance

1. **Contract and roles:** maintain the fixed four-email role matrix and denied-by-default API authorization; test two businesses and an outsider.
2. **Read-only operations:** ship masked overview, exact-reference lookup and case list with pagination, stale/error states and audit of privileged reads.
3. **Triage:** add assignment and internal notes without changing customer state. Test duplicate requests, concurrent assignment, revoked staff and ordinary business-member denial.
4. **Client acceptance:** test keyboard/mobile layout, signed-in staff and denied nonstaff, one dispatcher belonging to two businesses, two unrelated accounts, redaction, audit entries and server-error handling on the exact deployed revision.

The first slice is Done only when the API authorization tests and local web build pass, a staff operator completes one case lookup/triage on a matching hosted build, an ordinary business user is denied, and the audit record is verified. If hosting is unavailable, record local completion separately from hosted acceptance.

The current implementation has local build, browser route-mock, and
restricted-role database test evidence. There is no durable HTTP failure
counter in the database, so that metric is deferred rather than estimated from
unrelated job failures. A prior audit found no verified Lakshay VT account;
that is dated evidence, not a current account claim. Signed-in browser acceptance
on matching hosted revisions remains pending.

## Decisions before implementation

- How long are internal notes and audit events retained?
- Should support staff be allowed to send customer-visible replies in a later slice? Who approves dispute, payment or document decisions?
- The `vt-admin-web` deployment was READY on 7 December at `a3b9892`; this is dated public-shell/denial evidence. Signed-in staff workflows still need matching-revision acceptance. Vercel fair-use blocking was recorded on 10 December; recheck on 13 December.
