# Project overview

[Profile-confirmed cargo readiness](architecture/profile-confirmed-readiness.md) derives saved physical totals after explicit Seller confirmation, with shipment-only edits, atomic assigned-capacity checks and separate Driver measurement provenance. Legacy measured readiness remains available; physical packages have no invented legacy-equivalent conversion. Migrations183–185 are applied; independent Rohan/hosted acceptance remains separate.

VT supports a B2B marketplace and logistics workflow across four client applications and one API runtime:

- **Vendor web** lets buyers and sellers browse catalogues, manage listings,
  carts, RFQs, negotiations, orders, fulfilment, notifications, and profiles.
- **Fleet owner web** manages vehicles, compliance documents, drivers,
  transport requests, assignments, pooling, subscriptions, and fleet metrics.
- **Driver app** handles sign-in, activation, permissions, KYC, assigned trips,
  checklists, navigation, pickup/load events, evidence, incidents, delivery,
  synchronization, and alerts.
- **Admin web** gives verified platform staff bounded cases, lookup, audit, operational visibility and independent document/entity review. The [Admin audit](operations/admin-audit-2026-12-11.md) records access drift, reliability defects and missing e-way/moderation workflows; this is not a complete operations console.
- **API** owns identity integration, business authorization, commerce and fleet
  rules, persistence, media intents, notifications, realtime tokens, scheduled
  work, and provider adapters.

## Primary actors

| Actor       | Main client | Responsibilities                                                                                         |
| ----------- | ----------- | -------------------------------------------------------------------------------------------------------- |
| Buyer       | Vendor web  | Discover supply, request quotes, negotiate, order, and confirm delivery                                  |
| Seller      | Vendor web  | Publish supply, respond to RFQs/offers, fulfil orders, and manage inventory                              |
| Fleet owner | Fleet web   | Maintain fleet capacity, submit compliance evidence for Admin review, assign work, and monitor execution |
| Driver      | Driver app  | Accept and execute assigned transport work and submit evidence                                           |
| Operator    | API tooling | Apply migrations, seed controlled data, configure providers, and rehearse releases                       |

## Current delivery state

The repository is an npm workspace using Node 26 and npm 11. Five application
workspaces live under `apps/`; two shared workspaces live under `packages/`, including admin at `apps/admin-web` and API at `apps/api`.
Database migrations live under `infra/database/`, versioned reference data
under `data/reference/`, repository and operator tools under `scripts/`, and
API-specific operator/reference and controlled-fixture tools under `apps/api/scripts/`.

Fresh `vt-*` Vercel projects and the single `vt-staging` Supabase project now
exist. Earlier deployment records report API reachability and protected web previews; recheck current provider health and artifact revisions. Client journeys
are not release-certified. The [current status](status.md) distinguishes
verified local checks from hosted and Android gaps. The
[deployment guide](deployment/README.md) names the target and release process.

## Important boundaries

- Better Auth owns user identity and sessions. Business memberships and driver
  permissions remain application rules enforced by the API and PostgreSQL RLS.
- PostgreSQL migrations under `infra/database/migrations` are the schema
  authority. Application ORM representations must not generate migrations.
- Monetary values cross the API as integer paise or decimal strings where
  PostgreSQL `bigint` is involved. Clients must not use floating-point rupees
  for authoritative calculations.
- Legacy demo verification grants no Driver/Vehicle access; Admin review is nonofficial. Simulated e-way records are not
  regulatory verification or official documents.
- Each client owns its platform-specific transport, session storage, retries,
  and user experience. The API contract is shared; runtime client code is not.

## Current branch workflow

The [pooled-freight pilot](domain/pooled-freight.md) is the current demonstration
path: buyer-accepted VT cargo-share × road-distance prices, one on-route pickup
on the same truck/Driver assignment, independent receiver evidence/receipt codes
and buyer sign-offs. Legacy carrier-quote APIs remain available and must be
labelled separately. [Status](status.md) records branch-specific verification;
a locally built artifact is not evidence of a deployed or device-tested revision.
