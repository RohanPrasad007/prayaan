# Fleet owner API integration

[Explicit vehicle holds and booking conversion](../../architecture/capacity-hold-booking.md) now provide a Fleet-owned 15-minute reservation, expiry/release/current-state recovery and atomic conversion to a vehicle-protected planned trip. Reading an invitation reserves nothing; Driver assignment and payment remain separate. Shared rollout and independent QA are recorded in the linked verification record.

The [advisory fit client](../../architecture/fleet-advisory-vehicle-fit.md) reads
the current Fleet/request/cargo/packing projection with optional paired window
timestamps. Private actor/business/request/window Query keys and runtime validation
prevent stale or missing evidence from becoming passing eligibility. Travelling
pooling uses its independent validated preview and locked claim.

The [workspace identity client](../../architecture/fleet-workspace-identity.md)
uses `/app-context/fleet` after OTP and restore. One verified projection controls
the Header and business IDs. Ambiguity needs a one-time authorized choice;
denied/error states cannot silently select the first company or create one.
[Local evidence and independent QA steps](../../testing/fleet-workspace-identity-2026-12-11.md)
remain separate from the scoped-session companion below.

The [freight display client](../../architecture/fleet-freight-display.md) preserves
string paise, exact display and current ACCEPTED/INDICATIVE/STALE/UNAVAILABLE
status. Request detail links to `/quotes`, the approved pilot tariff explanation;
the old invitation bid page is superseded. Payment confirmation remains separate.

Transport-request reads now expose exact string-paise `freight_amount_minor`,
`freight_estimate_id`/`freight_estimate` and `freight_status`, plus planning,
packing and routing provenance in both list/detail. `INDICATIVE` is not a
claimable or paid rate; stale/unavailable amounts are null. Stale pool details
return404 even from a previously saved link. The existing mapper consumes the
amount/nested record; the current freight display uses exact string-paise
formatting and explicit status badges. [API rules](../../architecture/transport-request-freight.md).

The fleet web app connects to the single VT API through its Next.js
`/api/*` proxy in hosted mode. The server-only upstream is
`VT_API_BASE_URL`; the fleet runtime uses connected adapters. See the [environment matrix](../../getting-started/environment.md)
for the full variable boundary.

**Scoped-session client:** OTP, sign-in, restore and logout now use
`/api/auth/fleet`; auth/JSON/PDF requests force `X-VT-App: fleet`.
The proxy forwards only Fleet session/account cookies, drops bearer/legacy/other-app
cookies, rejects foreign auth paths and fixes its scope server-side. Session
boundaries retire late results and private uploads; logout clears private local
state immediately and exposes failed-revocation retry. See the [design](../../architecture/fleet-scoped-sessions.md)
and [local/connected evidence and acceptance](../../testing/fleet-scoped-sessions-2026-12-11.md).
Rohan's [cross-app QA](https://trello.com/c/cumHmAg1) still needs actual matching browser/native revisions.

## Canonical corridor and dispatch rollout

The [operating-area workflow](../../architecture/fleet-operating-corridors.md) documents versioned corridor create/update/delete, owner membership, explicit road reads, stop order/cargo membership and partial-write recovery. `planRoadRoute` posts only server-road inputs; no local distance/toll/rate/provisional fallback or post-success resource mutation is used. A resumed trip must match the selected business, exact request cargo, schedule and saved route.

## Source of truth

The generated [OpenAPI contract](../../api/openapi.yaml), the
[endpoint and permission reference](../../api/endpoint-reference.md), and
`apps/api/src/routes/` define current server behavior. Generated types in
`packages/api-contract` support audited frontend slices. This document
explains the client boundary; it does not define a second API contract.
The [model adapter guide](../../api/model-adapters.md) records projections.

## Client path

`src/api/client/authClient.ts` configures Better Auth's email OTP client;
`src/api/client/httpClient.ts` sends application requests with credentials.
`src/api/repositories/` contains connected auth, owner, vehicle, document,
driver, request, assignment, trip, pooling, notification, and subscription
adapters. `src/repositories/` delegates to connected implementations,
and `src/services/` adds operation validation and feedback. A connected
failure must stay an error; it must not write local seed records or report
success.

Business membership and capability checks belong to the API and PostgreSQL
RLS. The frontend may hide unavailable actions, but it does not authorize
them. Retryable mutations use a stable `Idempotency-Key`; after a write,
render the server-confirmed state and invalidate the relevant query.

## Current integration coverage

Vehicle create/edit, driver registration, business onboarding, login email,
dispatch assignment, reassignment, and request rejection use React Hook Form
and Zod where applicable. The reassignment and rejection forms match the
API's reason bounds and report field errors. Vehicle document upload requires
a real file selection and does not run a hidden reviewer control.
The demo checkout navigates only when the service returns a recorded
transaction reference. The [forms guide](../../development/fleet-forms.md)
and [tooling plan](../../development/tooling-implementation-plan.md) record
remaining migration slices.

Fleet notification reads and read actions use the selected business in the
`/fleet-businesses/:businessId/notifications` API routes. The API checks active
Fleet membership and stores read state per business; a shared dispatcher can
clear business A without clearing B. The sidebar and inbox use the same
business scope. Driver and Vendor continue using the account-wide notification
routes. Existing notifications without a provable Fleet target remain outside
the Fleet inbox; the migration maps historical driver SOS alerts by driver
ownership. Migrations 099 and 100 were applied to the guarded `vt-staging`
project in `tester` on 4 December 2026. The two-business and separate-account
regression passed against that database; hosted signed-in UI acceptance remains
pending.

Unit and component tests use explicit mocks; API repository tests check
request/response mapping. The current revision still needs signed-in browser
verification for session refresh, expiry, sign-out, tenant switch, document
upload/review, assignment, and checkout against the VT target.

## Verify a change

From the repository root:

```sh
npm run typecheck --workspace=@vt/fleet-owner
npm run lint --workspace=@vt/fleet-owner
npm run test --workspace=@vt/fleet-owner
npm run build:fleet
npm run openapi:check
```

Use [web E2E](../../testing/web-e2e.md) for local browser coverage, and
[release rehearsal](../../operations/release-rehearsal.md) for the connected
client gate. Never put a Vercel bypass, database URL, or service key in a
`NEXT_PUBLIC_*` variable.

## Pilot contract boundary

[Current pooled freight](../../domain/pooled-freight.md) uses strict preview and
claim schemas in `routes/active-pooling-schema.ts`. The client sends trip/request/
business identifiers for calculation, then preview ID, expected versions,
accepted price ID and physical-fit confirmation for claim. Obsolete detour/wait
inputs are not part of this contract. A travelling insertion preserves the active
assignment; ordinary assignment availability checks still prevent creating a
second overlapping trip. Fleet variance-resolution backend support does not
mean the assignment page has implemented complete review controls.
