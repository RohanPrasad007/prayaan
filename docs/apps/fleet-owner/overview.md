# Fleet owner web

[Automatic travelling-truck invitations](../../architecture/pool-match-invitations.md) add incremental worker qualification, actual road-approach ranking, Fleet-scoped expiring suggestions and deduplicated notifications. Unknown Seller waiting prevents automatic invitations; manual conditional planning remains available. Suggestions reserve no capacity and use the existing fresh preview, physical-fit review and locked claim. Migrations194–195 are applied to canonical vt-staging; matching API/worker/Fleet hosted revisions remain a separate release gate; see the linked verification record for rollout and independent QA.

[Pickup proximity discovery](../../architecture/pooling-pickup-discovery.md) uses the approved 200 km straight-line range from a selected truck or remaining saved road route. GPS remains within 200 m accuracy and ten minutes; provider preview/locked claim still check actual roads, capacity, timing and accepted prices. See the linked verification record for current evidence and independent QA.

[Fleet interactive route map](../../architecture/fleet-route-map.md) shows saved road legs with numbered booked stops, street tiles, zoom/pan and Fit route across Assignments, Requests and Operating Areas. Shared geometry budgets remain enforced for longer pooled routes; map navigation does not edit freight or dispatch. See the linked verification record for current checks and independent acceptance.

[Profile-confirmed cargo readiness](../../architecture/profile-confirmed-readiness.md) derives saved physical totals after explicit Seller confirmation, with shipment-only edits, atomic assigned-capacity checks and separate Driver measurement provenance. Legacy measured readiness remains available; physical packages have no invented legacy-equivalent conversion. Migrations183–185 are applied; independent Rohan/hosted acceptance remains separate.

[Unified KYC and vehicle review](../../architecture/unified-review-workspace.md) provides a single overall Driver/vehicle approval summary, current final rejection reason and remaining action. Completed documents remain Awaiting Admin approval until the explicit final decision. Document detail is secondary; owners receive no approval controls. Scoped/coalesced refresh preserves email, association and upload drafts. Hosted and Rohan acceptance remain separate.

Request detail and vehicle selection include [advisory fit](../../architecture/fleet-advisory-vehicle-fit.md):
separate kg/m³ and review reasons, cargo/packing revisions and optional recorded
window conflicts. It reserves nothing. The current travelling two-order preview
validates identity/capacity and preserves locked claims; general hold-backed
invitations remain a separate workstream.

The [authorized workspace client](../../architecture/fleet-workspace-identity.md)
resolves Fleet identity after OTP and restore, displays only the API-confirmed
Fleet name, requires an explicit authorized ambiguity choice and isolates
private state during account changes. The [scoped web session/logout companion](../../architecture/fleet-scoped-sessions.md)
is also implemented with local/connected checks; actual cross-app acceptance remains separate.
See [workspace QA](../../testing/fleet-workspace-identity-2026-12-11.md) and [session QA](../../testing/fleet-scoped-sessions-2026-12-11.md).

The add-vehicle form now maps the authoritative duplicate-registration envelope to a focused accessible plate error and consistent privacy-safe banner, retains drafts and supports correction/retry. [Form contract](../../development/fleet-forms.md) and [local evidence](../../testing/fleet-duplicate-registration-2026-12-11.md) separate implementation checks from independent browser/mobile acceptance.

**Gate reviews** (`/operations/address-changes`) supports Fleet-business approvals.
The assignment detail links its booked-gate audit and eligible predeparture route
reset. See the [workflow](../../architecture/booked-gate-corrections.md).

The fleet portal is the Next.js 16 App Router app in `apps/fleet-owner`. It
uses React 19, Tailwind CSS 4, TypeScript, the shared `@vt/ui` package,
Better Auth client sessions, and a service/repository boundary. Use the
[project status](../../status.md) before assuming a connected journey passed.

**Operating areas** (`/service-areas`) configures selected-business confirmed bases and directed corridors. Onboarding leads there; the profile and sidebar link it. Initial dispatch now has an explicit booked-stop editor, and request/assignment/documents retain road provenance. See [the full workflow](../../architecture/fleet-operating-corridors.md).

## User routes

| Area       | Routes                                                                                                                                                                  |
| ---------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Identity   | `/login`, `/verify-otp`, `/onboarding`                                                                                                                                  |
| Operations | `/dashboard`, `/transport-requests`, `/transport-requests/[id]`, `/assignments`, `/assignments/[id]`, `/assignments/[id]/reassign`                                      |
| Fleet      | `/service-areas`, `/vehicles`, `/vehicles/add`, `/vehicles/[id]`, `/vehicles/[id]/edit`, `/vehicles/[id]/upload`, `/vehicles/availability`, `/drivers`, `/drivers/[id]` |
| Account    | `/subscription`, `/subscription/checkout`, `/subscription/result`, `/subscription/billing`, `/notifications`, `/profile`                                                |

The route tree under `apps/fleet-owner/src/app` is authoritative. A
`page.tsx` defines each URL and often loads a colocated client `view.tsx`.
The `/api/*` Next route proxies browser requests to the configured VT API.

## Data and behavior

The fleet portal uses connected API repositories at runtime. The former
local-data mode and browser seed repository have been removed. Vitest uses
explicit mocks and fixtures. Connected failures must surface as errors or retry states,
never as fabricated local success. Better Auth owns the session; the API and
database enforce fleet business membership and resource permissions.

Services and repositories live in `src/services` and `src/repositories`.
TanStack Query handles selected server reads and invalidation; Zustand holds
small client state. High-change forms use React Hook Form and Zod as they
migrate. The shared shadcn package provides reusable controls; application
theme tokens live in `src/assets/index.css` without a JavaScript Tailwind
config. The [architecture](architecture.md), [cleanup scope](cleanup-plan.md), [data model](data-model.md),
[forms guide](../../development/fleet-forms.md), and
[API integration guide](api-integration.md) add detail.

Subscription/payment simulations retain their labels. Driver/Vehicle approval
uses the Admin-only entity/document review workflow; retired self-approval routes
return 410 and human review is not official government verification.
Pilot road routes use provider inputs with explicit provenance and `truckSafe:false`;
they are not truck-certified or live-traffic guarantees. Mandi data remains an
attributed reference, not an agreed commercial price. The connected fleet document,
assignment, checkout, session, and tenant-switch journeys still need a
current-revision browser pass; see [status](../../status.md).

## Work locally

From the repository root:

```sh
npm ci
npm run dev:fleet
npm run typecheck --workspace=@vt/fleet-owner
npm run lint --workspace=@vt/fleet-owner
npm run test --workspace=@vt/fleet-owner
npm run build:fleet
```

Use the [environment guide](../../getting-started/environment.md) for variable
names and the [testing matrix](../../testing/README.md) for other gates. Keep
secrets out of `NEXT_PUBLIC_*` values.

## Travelling truck versus new assignment

For [the current pilot](../../domain/pooled-freight.md), select a travelling
truck on the request's vehicle page and review the automatically calculated
pooling preview. It reuses that Driver and trip; **Assign this vehicle** claims
the additional load atomically. Do not start a second overlapping trip or invent
extra-kilometre/minute limits. Missing GPS/road geometry, opt-out, capacity,
readiness, freight or delivery-window blockers remain explicit.

The owner confirms physical fit/access; preview is not a reservation. One ready
extra whole consignment is supported before the first unload. General hold-based
claiming, scheduled cargo, repeated insertions and splits are separate work.
