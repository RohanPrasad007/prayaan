# VT — BACKEND MASTER PLAN

> Historical record — current status: [VT status](../../status.md). Results, owners, paths and configuration below describe the recorded revision/date. Recheck current source and the release guide before executing old commands.

**Project context:** HackOdisha B2B Procurement & Freight Coordination Platform  
**Document type:** Backend architecture, database, API, integration, delivery and operations master plan  
**Plan revision:** 1.3  
**Status:** Revised planning baseline with expanded integration architecture and complete proposed database blueprint; final SQL migrations, provider choices and API contracts require repository/provider validation  
**Product surfaces:** Vendor web application · Fleet-owner web application · Driver mobile application

**Implementation decision, 1 November 2026:** The team has replaced the plan's
phone/SMS/WhatsApp OTP channel with email OTP for all three clients. Sections
below that prescribe phone OTP or an SMS provider are historical planning
material and are superseded by the implemented email contract in
`FRONTEND_INTEGRATION_HANDOFF.md` and `FRONTEND_MODEL_ADAPTERS.md`. Phone
numbers remain operational contacts and the old phone route remains only for
development compatibility. Production email delivery uses configurable SMTP;
settings are populated locally. SMTP connection/authentication passed and the
server accepted a test message on 1 November 2026, and the mailbox owner
confirmed receipt; a deployed OTP sign-in round trip remains unverified.
Sensitive business actions begin with an email confirmation bound to actor,
resource, action, and current version; offer acceptance and delivery
confirmation are the first enforced production transitions. The SQL migrations
are the current executable schema; the teammate's separate `data.md` was not
available in this checkout during this update.

**Integration verification decision, 1 November 2026:** Until an authorized
driver/vehicle verification service or a reviewed manual process is available,
`VERIFICATION_MODE=simulated` may be enabled explicitly for a labelled
integration/demo deployment. Fleet owners can mark their own drivers and
vehicles `DEMO`, and dispatch accepts those statuses only in that mode.
`VERIFICATION_MODE=strict` remains the default. Simulation is not an identity,
driving licence, RC, insurance, or fitness verification claim. The three
frontends should show `GET /api/v1/verification-mode` notice when enabled.

**Revision 1.3 decisions:** Expanded the integration plan into a provider catalogue, adapter architecture, runtime flows, webhook/polling contracts, secrets handling, data/credential boundaries, provider-specific implementation notes, rollout map and integration acceptance checklist. Added current official-source findings for Better Auth, Supabase, TRAI SMS onboarding, Google truck-routing limits, UIDAI OVSE, EWB API onboarding, OGD/AGMARKNET and Expo Push. No previously unapproved provider is silently selected.

**Revision 1.2 decisions:** Better Auth replaces Supabase Auth; Supabase PostgreSQL remains the application database. The ₹899/month subscription is for vendor and fleet-owner business accounts, not drivers. Backend delivery is tracked by phase-based micro-module identifiers (`v0.0`, `v0.1`, …; `v1.0`, `v1.1`, …), independently from API and database migration versioning.

---

## Document purpose

This document establishes the proposed backend plan for VT across all three application surfaces. It consolidates the current product decisions, PRD requirements, the three backend handoff documents, the earlier technical-stack and architecture proposals, and the agreed driver-authentication decision.

It is intended to become the shared reference for:

- Backend architecture and module boundaries.
- Database domain model, relationships and migration strategy.
- Authentication, account provisioning, authorization and session rules.
- API organization and contracts for all three applications.
- Core workflows, state transitions and deterministic business calculations.
- External integration boundaries, provider adapters and fallback behaviour.
- Versioning, phased implementation, testing, deployment and operations.
- Open decisions and dependencies that must not be silently invented.

**This is a plan, not evidence that any endpoint, migration, provider account or integration already exists.** The table and route names are proposed canonical names. Before implementation, compare them with the actual repository, existing database and UI/UX specifications. Preserve existing working code unless a reviewed migration plan says otherwise.

## Contents

1. [Executive architecture decision](#1-executive-architecture-decision)
2. [Source-of-truth and scope rules](#2-source-of-truth-and-scope-rules)
3. [Authentication, account provisioning and authorization](#3-authentication-account-provisioning-and-authorization)
4. [Technology and repository architecture](#4-technology-and-repository-architecture)
5. [Backend domain modules](#5-backend-domain-modules)
6. [Complete database architecture and canonical schema](#6-complete-database-architecture-and-canonical-schema)
7. [Core business workflows and state ownership](#7-core-business-workflows-and-state-ownership)
8. [Deterministic calculation services](#8-deterministic-calculation-services)
9. [API architecture and contract standards](#9-api-architecture-and-contract-standards)
10. [State machines and event contracts](#10-state-machines-and-event-contracts)
11. [Background work, events and realtime](#11-background-work-events-and-realtime)
12. [External integrations and adapter contracts](#12-external-integrations-and-adapter-contracts)
13. [Versioning strategy](#13-versioning-strategy)
14. [Implementation phases and exit criteria](#14-implementation-phases-and-exit-criteria)
15. [Testing strategy](#15-testing-strategy)
16. [Deployment and environments](#16-deployment-and-environments)
17. [CI/CD and team development workflow](#17-cicd-and-team-development-workflow)
18. [Observability, reliability and operational controls](#18-observability-reliability-and-operational-controls)
19. [Privacy, compliance and data-retention planning](#19-privacy-compliance-and-data-retention-planning)
20. [Open decisions and dependencies](#20-open-decisions-and-dependencies)
21. [Major risks and mitigations](#21-major-risks-and-mitigations)
22. [Required backend documentation set](#22-required-backend-documentation-set)
23. [Initial implementation backlog by workstream](#23-initial-implementation-backlog-by-workstream)
24. [Definition of backend readiness](#24-definition-of-backend-readiness)
25. [Glossary](#25-glossary)
26. [Source documents and technical references](#26-source-documents-and-technical-references)
27. [Final recommendation](#27-final-recommendation)

---

## Revision 1.3 change log

- Expanded Section 12 from concise provider notes into a complete integration blueprint: integration classification, provider matrix, runtime architecture, adapter contracts, synchronous/asynchronous decision rules, webhook verification, polling, retries, secrets, database records, security and go-live acceptance.
- Added specific Better Auth/SMS/Indian TRAI onboarding, Supabase PostgreSQL/Storage/Realtime/PostGIS, routing/maps, OGD/AGMARKNET, KYC/UIDAI OVSE, RC, EWB/GSP, Expo location/push and mock financial integration procedures.
- Added a critical routing limitation: Google's Large Vehicle Routing availability is currently limited to the contiguous United States and Japan; it must not be presented as truck-safe routing for Indian freight.
- Added the SMS Principal Entity/header/template checks required by TRAI guidance before enabling live OTP delivery.
- Clarified that Supabase Realtime client subscriptions are conditional on a tested Better Auth identity/JWT authorization bridge; API refresh/polling remains the safe fallback.
- Added `integration_provider_configs` and `integration_job_attempts` as proposed database support tables; provider secrets remain outside PostgreSQL.
- Added integration-specific rollout mapping and provider selection/operational acceptance checklists.

## Revision 1.2 change log

- Replaced the prior logical-only database inventory with a field-level canonical database blueprint covering schema namespaces, Better Auth-managed tables, VT application tables, relationships, cardinalities, status catalogue, constraints, indexes, RLS/Better Auth boundary, data lifecycle, migration sequence, seed data and database acceptance checks.
- Made explicit that this is a proposed complete schema design, not an executed migration or verified description of the current repository database. Existing schema must be audited before applying migrations.
- Added a specific warning that Supabase Realtime private-channel auth cannot be assumed to work automatically with Better Auth sessions; use backend-mediated notifications/polling until the bridge is validated.

## Revision 1.1 change log

- Replaced Supabase Auth with Better Auth for application identity, OTP and sessions; Supabase PostgreSQL remains the database, and Supabase Storage/Realtime remain available.
- Added Better Auth PostgreSQL adapter, dedicated `better_auth` schema, Express integration, Expo client integration, phone OTP and account-provisioning validation requirements.
- Added an explicit Better Auth ↔ PostgreSQL/RLS identity-context technical spike; Supabase `auth.uid()` must not be assumed to represent Better Auth users.
- Corrected subscription audience: ₹899/month applies to vendor and fleet-owner business accounts, not individual drivers.
- Changed delivery planning from conventional release checkpoints to phase-based micro-module versioning (`vN.M`) with a detailed module release ledger. API `/api/v1` and SQL migration versions remain independent.

## Decision-status vocabulary

| Label                        | Meaning                                                                                                                    |
| ---------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| **CONFIRMED**                | Explicitly established by the current PRD or a direct user decision.                                                       |
| **RECOMMENDED**              | Proposed architecture or engineering choice in this plan; adopt unless the team identifies a concrete reason to change it. |
| **PENDING PRODUCT DECISION** | A commercial or workflow policy that the team has not approved. Do not hard-code it.                                       |
| **EXTERNAL DEPENDENCY**      | Requires provider eligibility, credentials, onboarding, commercial approval, official access or device testing.            |
| **DEMO / SIMULATED**         | Seeded or simulated behaviour; it must never be represented as a live/official result.                                     |
| **FUTURE**                   | Product vision, not a current implementation commitment.                                                                   |

---

# 1. Executive architecture decision

## 1.1 The central principle

**One business event, one authoritative backend record, multiple role-specific views.**

VT has three applications, but it must not have three competing systems of record:

1. **Vendor web application:** buyers and sellers manage catalogue, procurement, orders, commercial terms, subscriptions and order visibility.
2. **Fleet-owner web application:** fleet owners manage their vehicles and drivers, review transport requests, choose eligible vehicles/drivers, make assignments and handle operational exceptions.
3. **Driver mobile application:** assigned drivers acknowledge work, execute trips, record loading/unloading quantities, submit evidence, report incidents and update permitted trip milestones.

All three applications communicate with one backend and use the same business records. The vendor application does not allocate vehicles. The driver application does not reserve fleet capacity. The fleet-owner application does not rewrite an accepted seller price. The backend owns authorization, validation, calculation and accepted state transitions.

## 1.2 Recommended architecture

Use a **modular monolith**:

- One TypeScript Node.js + Express API application.
- One Supabase PostgreSQL database as the sole application database.
- One web codebase for the vendor and fleet-owner experiences, with distinct role-specific route areas.
- One React Native / Expo driver application.
- Shared TypeScript contracts and deterministic domain logic where it is genuinely reusable.
- A persistent worker process in the same backend codebase for outbox delivery, acknowledgement timeouts and other durable background work.

Do not split into microservices for the initial implementation. Domain boundaries should be clear in code, but deployment and operational complexity should remain low.

## 1.3 Confirmed product and stack constraints

| Area                      | Current decision                                                                                                                                                                                                                                                                                                                                   |
| ------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Backend runtime/framework | **CONFIRMED:** Node.js + Express.                                                                                                                                                                                                                                                                                                                  |
| Database                  | **CONFIRMED:** Supabase PostgreSQL only; Better Auth stores its auth records in the same database under a separate schema. Do not add MongoDB or a second application database.                                                                                                                                                                    |
| Web                       | **CONFIRMED:** React / Next.js web experiences for vendor and fleet owner.                                                                                                                                                                                                                                                                         |
| Driver app                | **CONFIRMED:** React Native / Expo.                                                                                                                                                                                                                                                                                                                |
| API style                 | **RECOMMENDED:** REST under `/api/v1`, with shared OpenAPI and TypeScript contracts.                                                                                                                                                                                                                                                               |
| Backend organization      | **RECOMMENDED:** Modular monolith.                                                                                                                                                                                                                                                                                                                 |
| Language                  | **RECOMMENDED:** TypeScript across backend, web, mobile and shared packages.                                                                                                                                                                                                                                                                       |
| Repository                | **RECOMMENDED:** pnpm workspace monorepo, subject to repository inspection.                                                                                                                                                                                                                                                                        |
| Database access / ORM     | **RECOMMENDED:** No ORM initially. Use a PostgreSQL `pg` Pool for backend repository/transaction access, Supabase CLI-generated database types, SQL migrations and reviewed PostgreSQL functions/RPC for atomic operations. Use Supabase JS for Storage/Realtime where appropriate, not Supabase Auth. Reconsider only if a concrete need emerges. |
| Background work           | **RECOMMENDED:** Persistent worker using PostgreSQL outbox/leases; no dedicated workflow engine.                                                                                                                                                                                                                                                   |
| Realtime                  | **RECOMMENDED:** Supabase Realtime for authorized notifications/events; PostgreSQL remains the source of truth.                                                                                                                                                                                                                                    |
| Geospatial                | **RECOMMENDED:** PostGIS in PostgreSQL where geographic indexing/querying is needed.                                                                                                                                                                                                                                                               |
| Storage                   | **RECOMMENDED:** Supabase Storage with private buckets and controlled signed access.                                                                                                                                                                                                                                                               |
| AI                        | **CONFIRMED:** No AI agents, agent runtime, mandatory LLM dependency or dedicated workflow engine for the current build. Business calculations and decisions are deterministic.                                                                                                                                                                    |
| Platform administration   | **CONFIRMED:** No platform administrator role or super-admin console. This does not remove business records, event history or participant-visible audit history.                                                                                                                                                                                   |
| Order payments            | **CONFIRMED:** Mock/simulated UPI, NEFT and RTGS-labelled states only; no real funds move. Razorpay is not an option.                                                                                                                                                                                                                              |
| Subscription payments     | **CONFIRMED:** Separate mock payment context from order payments. No live gateway, AutoPay, mandate or real recurring billing.                                                                                                                                                                                                                     |

## 1.4 System context

```mermaid
flowchart TB
  VW[Vendor Web<br/>Buyer + Seller]
  FW[Fleet Owner Web]
  DA[VT Driver App]
  API[Node.js + Express API<br/>Modular Monolith]
  DOM[Domain Modules<br/>Commerce · Freight · Fleet · Dispatch · Trips]
  DB[(Supabase PostgreSQL)]
  AUTH[Better Auth]
  STORE[Supabase Storage]
  RT[Supabase Realtime]
  WORKER[Persistent Worker<br/>Outbox · Timeouts · Integration Jobs]
  EXT[External Provider Adapters<br/>Routing · Market Data · KYC/RC · EWB · Push]

  VW --> API
  FW --> API
  DA --> API
  API --> AUTH
  API --> DOM
  DOM --> DB
  API --> STORE
  DB --> WORKER
  WORKER --> RT
  WORKER --> EXT
  RT --> VW
  RT --> FW
  RT --> DA
```

The diagram describes logical responsibilities, not a requirement that every request pass through every service. For example, a client may upload a file directly to a short-lived signed Storage URL after the API authorizes the upload intent; the backend still verifies and associates the completed file.

---

# 2. Source-of-truth and scope rules

## 2.1 Requirement precedence

Use the following precedence when documents conflict:

1. The current approved PRD and direct user decisions define product behaviour and event scope.
2. The meeting decisions incorporated into the PRD define confirmed business rules where the PRD records them.
3. The vendor, fleet-owner and driver backend handoffs describe proposed application capabilities and possible data/API needs. Their screen inventories and endpoint examples are not automatically approved policy or contracts.
4. Earlier TRD/architecture documents provide technical proposals, but rejected or superseded choices must not be carried forward.
5. Provider documentation defines what an external integration actually supports; it cannot silently change VT's business policy.

## 2.2 Application responsibility boundaries

| Business capability                   | Vendor web                                   | Fleet-owner web                         | Driver app                           | Backend authority                                                      |
| ------------------------------------- | -------------------------------------------- | --------------------------------------- | ------------------------------------ | ---------------------------------------------------------------------- |
| Browse wholesale products             | Primary                                      | No                                      | No                                   | Catalogue/listing domain                                               |
| Create/manage listings                | Seller actions                               | No                                      | No                                   | Catalogue/listing domain                                               |
| Buyer procurement/order               | Primary                                      | Read permitted request details          | Read assigned trip summary only      | Procurement/order domain                                               |
| Seller offer/RFQ response             | Primary if enabled                           | No                                      | No                                   | Offer/RFQ domain                                                       |
| Freight estimate                      | Display                                      | Review/quote                            | Read trip-specific summary if needed | Freight/pricing domain                                                 |
| Vehicle/driver registration           | No                                           | Primary                                 | No                                   | Fleet domain                                                           |
| Vehicle/driver allocation             | No                                           | Primary                                 | Cannot self-allocate                 | Dispatch domain                                                        |
| Driver trip acknowledgement           | Read status only                             | Monitor                                 | Primary                              | Trip/assignment domain                                                 |
| Loading/unloading quantities          | Read permitted result                        | Monitor/review                          | Primary                              | Trip execution domain                                                  |
| Trip photos/evidence                  | Read authorized evidence                     | Read authorized evidence                | Capture/submit                       | Evidence domain                                                        |
| Official e-way bill generation/update | Read status/documents as allowed             | Operations/owner workflow as authorized | Read/download/report issue           | Documents/compliance domain and authorized provider/operations process |
| Mock order advance                    | Buyer-facing flow                            | Read status if permitted                | No payment collection                | Order-payment domain                                                   |
| Vendor platform subscription          | Vendor-facing; buyer/seller business account | No                                      | No                                   | Subscription/entitlement domain                                        |
| Fleet-owner platform subscription     | No                                           | Fleet-owner business account            | No                                   | Subscription/entitlement domain; not a driver subscription             |
| Dispute evidence                      | Submit/respond                               | Submit/respond where a party            | Submit driver evidence               | Incident/dispute domain                                                |

## 2.3 Consolidated confirmed decision register

| Decision                                 | Current canonical rule                                                                                                                                                                         | Status                                               |
| ---------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------- |
| Driver account creation                  | Fleet owner creates the driver record before activation; unknown drivers cannot self-register through OTP.                                                                                     | **CONFIRMED**                                        |
| Driver first activation                  | One-time owner-issued activation code + OTP to the registered phone; code is consumed once after successful verification.                                                                      | **CONFIRMED**                                        |
| Driver subsequent login                  | Registered phone OTP; activation code is not required again.                                                                                                                                   | **CONFIRMED**                                        |
| Driver session                           | One active VT application session per driver; backend registry rejects requests from replaced sessions.                                                                                        | **CONFIRMED**                                        |
| Driver KYC                               | Driver can access KYC status/workflow while pending; trip actions remain gated until required approval. Authorized provider or honest demo/manual fallback.                                    | **CONFIRMED**                                        |
| Dispatch authority                       | Fleet owner selects/assigns vehicles and drivers; driver executes and reports.                                                                                                                 | **CONFIRMED**                                        |
| Reassignment                             | Owner can reassign, including mid-trip exception handling, after technical/document checks; material accepted-term changes require affected-party acceptance.                                  | **CONFIRMED**                                        |
| Availability override                    | Owner may change availability but cannot bypass active booking conflicts, capacity or cargo hard constraints.                                                                                  | **CONFIRMED**                                        |
| Payments                                 | Order and subscription payments are mock-only; UPI/NEFT/RTGS are simulated labels; no real money moves. Razorpay is excluded.                                                                  | **CONFIRMED**                                        |
| Order advance                            | One aggregate order-level mock advance of 20% of goods + allocated freight + approved charges; not split per payee.                                                                            | **CONFIRMED**                                        |
| Platform subscription audience and price | ₹899/month mock subscription applies to vendor and fleet-owner business accounts; it does not apply to individual drivers.                                                                     | **CONFIRMED**                                        |
| Vendor subscription entitlement          | Active vendor subscription gates new listing publication only; it does not block buying/browsing existing listings or interrupt accepted orders.                                               | **CONFIRMED**                                        |
| Fleet-owner subscription entitlement     | Fleet-owner business accounts are subscription customers at the same ₹899/month plan; exact gated features and account billing unit must be finalized before access restrictions are enforced. | **PARTIALLY CONFIRMED / PENDING ENTITLEMENT DETAIL** |
| KYC/RC/EWB integration                   | Best effort only if authorized access/credentials are actually available; demo/manual fallback is mandatory.                                                                                   | **CONFIRMED**                                        |
| EWB authority                            | Backend/authorized operations owns official generation/attachment/update; driver reads/downloads/reports issues.                                                                               | **CONFIRMED**                                        |
| Platform administrator                   | No platform-admin role or super-admin console.                                                                                                                                                 | **CONFIRMED**                                        |
| AI/workflow engine                       | No AI agents, agent runtime or dedicated workflow engine in the current build.                                                                                                                 | **CONFIRMED**                                        |
| Disputes                                 | Evidence-backed; parties record mutually agreed outcome; no automatic liability adjudication; 48 hours is a response/triage target.                                                            | **CONFIRMED**                                        |

These decisions override conflicting proposals in older screen/backend handoffs. In particular, the fleet-owner handoff label “driver subscription” is superseded: ₹899/month is for vendor and fleet-owner business accounts, not drivers. Better Auth supersedes all references to Supabase Auth as the application identity provider. Proposed endpoint examples, screen labels and authentication variants in those handoffs must be reconciled to this register before implementation.

## 2.4 Scope boundaries that must remain explicit

- Bulk B2B procurement and freight coordination; small consumer-parcel delivery is not the initial product focus.
- A business can act as both buyer and seller. Do not create separate global buyer and seller identities by default.
- Fleet-owner allocation authority is owner-first. Drivers execute assigned work; they do not allocate vehicles or accept unrelated work.
- No platform-admin/super-admin console is included. Any exceptional verification/review process must be defined as an authorized business/provider process, not an implicitly reintroduced global admin role.
- Event payments are simulated only. Payment methods shown in UI are labels for simulation, not connected bank rails.
- KYC, RC and official e-way-bill integrations are best-effort only when an authorized access path is actually available. A demo/manual fallback is mandatory.
- AI assistants, agents, audio/voice processing, advanced self-learning optimization and dedicated workflow engines are not current backend dependencies.
- Global expansion, franchises, dealer networks, advanced fleet optimization, production payment orchestration and advanced telemetry remain future capabilities.

---

# 3. Authentication, account provisioning and authorization

## 3.1 Identity provider and identity model

**CONFIRMED:** Use **Better Auth** for application authentication, sessions and phone-based OTP. Supabase Auth is not the VT authentication provider. Supabase PostgreSQL remains the database, and Supabase Storage/Realtime may still be used for their respective infrastructure capabilities.

Recommended separation:

- Better Auth owns authentication identities, phone-verification records and authentication sessions.
- Better Auth tables live in a dedicated PostgreSQL schema such as `better_auth`. Do **not** place Better Auth tables in Supabase's managed `auth` schema, and do not assume Supabase `auth.users` or `auth.uid()` represents a Better Auth identity.
- `profiles` stores application-facing identity details and references the Better Auth user ID.
- `businesses` represents a vendor business or a fleet-owning business.
- `business_memberships` connects a Better Auth user to a business and grants scoped capabilities.
- `drivers` represents a driver record created by a fleet owner before driver activation.
- `driver_business_associations` links a driver to the owning/engaging fleet business and preserves association history.
- `driver_sessions` is a VT application-level registry used to enforce one active driver session, in addition to Better Auth's own session records.

The backend must not use user-editable profile metadata as an authorization source. Business membership, driver association and permissions are server-controlled application records.

## 3.2 Better Auth and PostgreSQL integration

Recommended technical approach:

- Run Better Auth inside the existing Node.js + Express backend.
- Use Better Auth's PostgreSQL adapter against the existing Supabase PostgreSQL database.
- Keep Better Auth persistence in a dedicated schema (`better_auth`) to isolate it from VT business tables and Supabase-managed schemas.
- Use the Better Auth Phone Number plugin for OTP only after the account-provisioning and no-self-registration flow has been proven in a technical spike.
- Mount Better Auth's handler under a dedicated route such as `/api/auth/*`; protect the route with exact trusted origins/CORS settings. For Express, mount the Better Auth handler before a global `express.json()` parser or scope JSON middleware to non-auth routes, following the current integration guide.
- Better Auth sessions are the authentication proof. Express middleware resolves the session, maps the Better Auth user ID to `profiles`, business membership or driver association, then enforces VT permissions.
- Web clients use the approved secure cookie/session configuration. The Expo driver client uses the Better Auth Expo integration and secure native cookie/session storage, subject to compatibility testing against the team's Expo SDK.

**Database migration ownership:** Supabase CLI migrations remain the single committed migration history for the project. Generate the Better Auth schema using the Better Auth CLI/configuration, review the generated SQL, then incorporate it into a versioned Supabase migration. Do not independently mutate shared environments through two competing schema-migration histories. Re-run Better Auth schema validation after changes to its configuration/plugins.

**Schema isolation warning:** Supabase already uses a managed `auth` schema. Use a separate schema name such as `better_auth`; create/grant it through a reviewed migration and keep it out of public Data API exposure unless a specific reason is approved.

## 3.3 Vendor and fleet-owner authentication

**Proposed:** phone-number OTP through Better Auth, followed by server-side resolution of the user's active business membership and permissions.

The authentication provider does not decide business access. After OTP verification, VT must resolve:

1. The authenticated Better Auth user.
2. The linked VT profile.
3. The business memberships and each membership's status/capabilities.
4. Whether the user must choose an active workspace when associated with more than one business.
5. The allowed role-specific actions in the requested workspace.

Still to be finalized:

- Whether vendor self-registration is enabled or uses an invitation/provisioning process.
- Whether fleet-owner onboarding is invitation-only or has a controlled registration workflow.
- Duplicate business detection and membership approval.
- How a person belonging to multiple businesses selects the active workspace.
- Which profile/business fields can be changed by the user.

A phone number being valid or receiving an OTP is not proof that the user is permitted to access a particular business. Every protected request must resolve active membership and resource scope.

## 3.4 Confirmed driver authentication model

The accepted design combines owner-issued provisioning with phone OTP. **The driver cannot self-register an unknown account.**

### A. Driver provisioning by fleet owner

1. The fleet owner creates a driver record in their authorized fleet workspace.
2. The owner supplies the driver's registered phone number and minimum profile details required by the product.
3. The backend creates a pending driver identity and provisions/links the corresponding Better Auth identity through a trusted server-side provisioning path. The exact supported Better Auth account-creation mechanism must be proven in Phase 0; do not hand-write Better Auth tables or expose an unrestricted signup endpoint.
4. The backend generates a high-entropy, one-time activation code. Only a secure hash/HMAC is stored; the raw code is displayed once to the owner or delivered through an approved channel.
5. The activation code has configurable expiry, attempt limits and one-time-use semantics. It can be revoked/reissued by the authorized fleet owner.
6. The driver receives the activation code from the fleet owner through the chosen handover method.

### B. First-time driver activation

1. Driver opens the app and enters the registered phone number and one-time activation code.
2. The backend checks that a pre-created driver record exists, the phone matches, the driver is associated with the requesting fleet, the code hash matches, it is not expired/revoked/consumed and attempts remain.
3. Only after this pre-check does the system initiate OTP verification through Better Auth's phone-number flow and the configured SMS/test delivery adapter.
4. The driver submits the OTP. Better Auth verifies phone control for the pre-provisioned identity.
5. The backend verifies that the authenticated Better Auth user/verified phone matches the pre-created driver record and finalizes activation in a database transaction.
6. The transaction consumes the activation code atomically, records activation history and creates/replaces the active VT driver-session record.
7. The app receives the authenticated driver profile and next allowed action. KYC may remain pending; trip actions remain locked until the authoritative/approved KYC state meets dispatch policy.

**Better Auth implementation constraint:** do not enable general phone self-sign-up for drivers. Better Auth's Phone Number plugin has sign-up-on-verification functionality and a server-side OTP-consumption flow for custom account-linking; the implementation must use a guarded pre-provisioned-account flow. Its documented OTP-consumption method does not itself guarantee stronger concurrent single-use semantics, so the activation code must be independently consumed atomically by VT and the OTP implementation must be tested for concurrent verification attempts.

### C. Subsequent driver login

1. Driver enters the already registered phone number.
2. Backend checks that a linked, active driver identity exists and may initiate OTP.
3. Better Auth verifies the OTP and issues the session using the approved native session transport.
4. Backend validates that the authenticated Better Auth identity is linked to an active driver record and creates/replaces the active VT driver session.
5. The app retrieves its own driver profile and assigned/current trips.

The activation code is **not** requested on every login.

### D. One-active-session enforcement

Better Auth owns its authentication session records; VT additionally owns the operational one-active-driver-session rule through `driver_sessions`:

- Store driver ID, Better Auth user ID, Better Auth session identifier where available, app session/device identifier, issued time, last seen, revoked time and active state.
- On a new successful driver login, atomically revoke the previous VT driver session and register the new active session.
- Driver API middleware validates the Better Auth session and confirms that it maps to the currently active VT driver session.
- A request using a previous/revoked application session is rejected with stable `DRIVER_SESSION_REPLACED` error and the app returns to sign-in.
- Do not rely solely on a client-supplied device ID; it is diagnostic metadata, not identity proof.
- Do not use a Better Auth multi-session configuration that permits multiple simultaneous driver sessions unless the product rule changes.

### E. Driver KYC gate

- Driver can authenticate and view/complete the permitted KYC process while KYC is pending.
- Trip-sensitive actions are blocked until the configured authoritative approval state is present.
- `PENDING`, `UNAVAILABLE`, `MANUAL_REVIEW`, inconclusive or provider failure must never be treated as verified.
- Do not store Aadhaar images/numbers by default. Use an eligible authorized provider flow and retain the minimum reference/status/consent evidence permitted by the approved process.
- The handoff's front/back image capture is a proposal, not automatic permission to store raw Aadhaar documents in VT Storage.

## 3.5 Authorization model and Better Auth ↔ PostgreSQL boundary

Authorization is enforced at three layers:

1. **API/domain layer:** validate Better Auth session; resolve VT profile, active business membership or driver association; check the requested action and resource relationship.
2. **Database layer:** least-privilege database roles, grants, constraints and RLS provide defense in depth. RLS policy design must explicitly account for Better Auth identity rather than assuming Supabase Auth JWT claims.
3. **Storage layer:** private buckets and scoped upload/download authorization protect files independently from ordinary row access.

**Important technical spike:** Supabase RLS examples commonly use Supabase Auth JWT claims and `auth.uid()`. Better Auth sessions are separate and do not automatically populate those claims. Do not copy Supabase Auth RLS policies unchanged. Phase 0 must choose and test one of: (a) backend-only database access with an explicit request context and database policies/custom transaction-local settings; or (b) a carefully designed server-issued trusted token/claims bridge where justified. The chosen approach must be tested against cross-business and cross-driver access. Never expose the database service credential or Better Auth secrets to clients.

Never trust `user_id`, `business_id`, `owner_id`, `driver_id`, role, price, payment state, assignment status, vehicle eligibility, storage path or file URL supplied by a client without server-side verification.

# 4. Technology and repository architecture

## 4.1 Proposed monorepo

```text
vt/
├── apps/
│   ├── api/                     # Node.js + Express + TypeScript
│   ├── web/                     # Next.js: vendor and fleet-owner route areas
│   └── driver/                  # Expo + React Native + Expo Router
├── packages/
│   ├── contracts/               # Zod request/response schemas and API types
│   ├── domain/                  # Pure deterministic business logic
│   ├── config/                  # Environment/config parsing and shared constants
│   ├── api-client/              # Typed client generated/consumed from OpenAPI
│   └── test-utils/              # Factories, fixtures and test helpers
├── supabase/
│   ├── config.toml
│   ├── migrations/              # Immutable SQL migration history
│   ├── seed.sql                 # Reference and repeatable demo data
│   └── tests/                   # pgTAP/RLS/database tests where adopted
├── docs/
│   ├── architecture/
│   ├── database/
│   ├── api/
│   ├── integrations/
│   ├── decisions/
│   └── runbooks/
├── .github/workflows/
├── pnpm-workspace.yaml
├── package.json
└── pnpm-lock.yaml
```

This is a proposed target. If the existing repository already has a different layout, map the same responsibilities into its current structure rather than forcing a risky wholesale move.

## 4.2 Backend internal layering

```text
HTTP route
  └── middleware (auth, request ID, rate limit, validation)
      └── application use case / command handler
          └── domain service (business rules)
              └── repository / `pg` pool / SQL RPC
                  └── PostgreSQL transaction
```

- **Routes:** map HTTP verbs/paths, parse validated inputs and return response envelopes. No business formula in route files.
- **Middleware:** authentication, actor resolution, authorization helpers, request IDs, rate limiting and common error mapping.
- **Use cases:** orchestrate a business action such as `CreateMultiSupplierOrder`, `AssignVehicleAndDriver`, `AcknowledgeTrip`, `CancelUnloadedConsignment`.
- **Domain:** deterministic calculations, eligibility, validation, allowed state transitions and policies. No UI or provider SDK dependencies.
- **Repositories:** query/persist records and map database rows into domain contracts.
- **RPC/SQL:** atomic operations that require database-level consistency, such as committing fleet reservations and consuming activation codes.
- **Adapters:** wrap provider APIs. Provider response formats must not leak into business-domain records.

## 4.3 Package and dependency rules

- UI packages may import API contracts and the API client, but not server secrets or privileged database clients.
- Domain packages must not import React, Next.js, Expo, provider SDKs or route handlers.
- API handlers call application use cases; provider adapters are injected into use cases where needed.
- Vendor, fleet-owner and driver screens share the same canonical types/status definitions.
- Do not import web UI components into React Native.
- Pin dependency versions and commit the lockfile. Update dependencies through reviewed pull requests and tests.

## 4.4 Stack choices to verify at implementation start

| Technology                            | Use                                                       | Status / notes                                                                                                      |
| ------------------------------------- | --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| TypeScript                            | API, web, mobile and shared packages                      | Recommended; confirm version compatibility across workspace                                                         |
| pnpm workspaces                       | Monorepo                                                  | Recommended; inspect current repo before adopting                                                                   |
| Node.js + Express                     | API                                                       | Confirmed direction                                                                                                 |
| Next.js + React                       | Vendor/fleet web                                          | Confirmed direction; likely one web app with separate route groups                                                  |
| Expo + React Native                   | Driver app                                                | Confirmed direction; background capabilities require real-device tests                                              |
| Supabase PostgreSQL                   | Application database                                      | Confirmed direction                                                                                                 |
| Better Auth                           | Identity, sessions and phone OTP                          | **CONFIRMED provider choice**; Phone Number plugin, SMS delivery and provisioning flow require implementation spike |
| Supabase Storage                      | Private files/evidence                                    | Recommended                                                                                                         |
| Supabase Realtime                     | Targeted live updates                                     | Recommended; database state remains authoritative                                                                   |
| PostGIS                               | Geographic indexing/querying                              | Recommended if proximity/radius queries are used                                                                    |
| Zod                                   | Runtime schemas                                           | Recommended for request and shared package validation                                                               |
| React Hook Form                       | Complex form state                                        | Web UI choice; not backend requirement                                                                              |
| TanStack Query                        | Remote client-state cache                                 | Use where server freshness/refetch is needed, not every component                                                   |
| `pg` + Better Auth PostgreSQL adapter | Server-side PostgreSQL access and Better Auth persistence | Recommended; use the same managed Supabase PostgreSQL project, with separate schema/roles                           |
| SQL migrations                        | Schema source of truth                                    | Required; Supabase CLI migration history is canonical, including reviewed Better Auth schema SQL                    |
| ORM                                   | None initially                                            | Do not add Prisma/Drizzle without a demonstrated need                                                               |
| Redis                                 | Not in initial stack                                      | Revisit only if measured cache/queue/locking need exists                                                            |
| Microservices                         | Not in initial architecture                               | Revisit only after clear scale/team/deployment boundaries emerge                                                    |
| Workflow engine                       | Excluded                                                  | Durable outbox worker is enough initially                                                                           |

---

# 5. Backend domain modules

Each module owns its tables, application use cases, validation and allowed state transitions. Modules may call other modules through explicit service interfaces; avoid circular imports.

| Module                       | Responsibility                                                                                                                   | Main outputs                                                                   |
| ---------------------------- | -------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| Identity & Access            | User profiles, businesses, memberships, driver provisioning, sessions and permission resolution                                  | Actor context, scoped access decisions                                         |
| Reference Data               | Commodity categories, units, package catalogue, vehicle catalogue, body/equipment types, route corridors and rate cards          | Validated reference IDs and versioned configuration                            |
| Catalogue & Market Data      | Seller lots/listings, available quantity, asking-price versions, market benchmark observations                                   | Search results, listing snapshots and benchmark context                        |
| Procurement & Negotiation    | Carts, multi-supplier orders, line items, offers, counteroffers, RFQs/bids and accepted terms                                    | Versioned commercial commitments                                               |
| Freight & Pricing            | Route inputs, rate cards, quote calculation, occupancy and per-leg allocation                                                    | Freight estimate and allocation snapshot                                       |
| Fleet Management             | Fleet owner workspace, vehicles, vehicle documents, drivers, associations and availability                                       | Eligible fleet resources                                                       |
| Compatibility & Capacity     | Hard-fit validation, cargo/body/equipment checks, route-leg capacity and reservations                                            | Eligibility result with explicit rejection reasons                             |
| Dispatch                     | Transport requests, plans, owner decisions, assignments, reassignment and acknowledgement deadline                               | Confirmed reservation and driver assignment                                    |
| Trip Execution               | Trip state, milestones, pickup/drop events, quantity records, driver acknowledgements and delivery confirmation                  | Authoritative trip progress                                                    |
| Evidence & Documents         | Upload intent, evidence association, individual consignment documents, trip manifests, EWB references and document status        | Controlled file/document access                                                |
| Verification                 | Owner/driver/vehicle verification case and provider/manual status                                                                | Verified/DEMO/PENDING/MANUAL_REVIEW/UNAVAILABLE results                        |
| Payments                     | Aggregate order mock-payment records, simulated attempts/results/refunds                                                         | Clearly labelled demo financial state                                          |
| Subscriptions & Entitlements | Vendor-business and fleet-owner-business subscription products/plans, mock transactions and entitlements; no driver subscription | Vendor listing-publication entitlement; fleet-owner entitlement detail pending |
| Incidents & Disputes         | Issue creation, evidence, party responses and mutually agreed outcomes                                                           | Evidence-backed open/resolved case                                             |
| Notifications                | In-app notification records and delivery attempts                                                                                | User-scoped notification state                                                 |
| Integration & Outbox         | Durable event delivery, provider jobs, webhook/integration event deduplication                                                   | Retryable integration status                                                   |
| Audit & Observability        | Actor/action/event history, safe reason codes and request correlation                                                            | Operationally useful, privacy-safe traceability                                |

---

# 6. Complete database architecture and canonical schema

> **Status:** This section is the proposed complete logical/physical database blueprint for implementation planning. It is substantially more detailed than an entity inventory, but it is not yet an executed SQL migration. Before applying it, inspect the live repository/database, compare existing tables and data, validate Better Auth's generated schema for the pinned package/plugin versions, and turn the approved design into ordered migrations. Do not drop or rename existing data to match this document without a migration plan.

## 6.1 Database ownership and schema namespaces

Use one Supabase PostgreSQL database. Organize it into isolated PostgreSQL schemas:

| Schema                               | Owner                                    | Contents                                                                                                                | Exposure                                                         |
| ------------------------------------ | ---------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| `better_auth`                        | Better Auth                              | Better Auth core user/session/account/verification tables and fields/tables required by enabled plugins                 | Not exposed through Supabase Data API; backend only              |
| `app`                                | VT backend                               | All VT business, marketplace, fleet, dispatch, trip, payment-simulation, subscription, document, event and audit tables | Backend-only by default; no browser/mobile direct table access   |
| `extensions`                         | PostgreSQL/Supabase extension management | PostGIS and approved extensions where supported                                                                         | Not an application API                                           |
| `storage` / Supabase-managed schemas | Supabase                                 | Storage metadata and platform internals                                                                                 | Managed by Supabase; do not alter platform-owned tables directly |

`better_auth` and `app` are separate schemas in the same PostgreSQL database—not separate databases. Do not use or modify Supabase's managed `auth` schema for Better Auth. The Better Auth CLI/configuration owns the exact authentication schema. Its current core schema includes `user`, `session`, `account` and `verification`; the Phone Number plugin adds unique phone-number and phone-verification fields to `user`. Generate and review the exact schema using the pinned Better Auth version rather than hand-authoring these tables. [Better Auth database documentation](https://better-auth.com/docs/concepts/database) · [PostgreSQL adapter](https://better-auth.com/docs/adapters/postgresql) · [Phone Number plugin](https://better-auth.com/docs/plugins/phone-number).

The application schema uses `app` as its namespace so domain tables are not casually mixed with authentication or Supabase-managed objects. If PostgREST/Data API exposure is later required, expose only selected views/functions deliberately, grant only necessary roles, and enable RLS. The initial architecture assumes all business reads/writes pass through Express.

### 6.1.1 Migration ownership

There must be **one committed migration history** for the whole database. Use Supabase CLI migration files as the repository source of truth. Better Auth's CLI may generate/validate its schema, but generated SQL must be reviewed and incorporated into the coordinated migration workflow. Do not independently migrate shared environments from Better Auth CLI and Supabase CLI with competing histories. At each upgrade, run Better Auth schema validation against the configured schema.

### 6.1.2 Extension baseline

Evaluate and enable only extensions required by the actual schema:

- `postgis` for geography points, indexed proximity queries and route/map-related spatial filtering.
- `btree_gist` only if using GiST exclusion constraints that combine UUID equality with time-range overlap for reservations.
- `pgcrypto` only if an approved cryptographic database function genuinely requires it; activation-code hashes should preferably be produced in the application using a modern password/token hashing construction and server secret, not stored as plaintext.

Extension installation schema and Supabase support must be verified in the target project. Do not assume an extension is installed because it exists in local PostgreSQL.

## 6.2 Canonical database conventions

| Concern                      | Canonical rule                                                                                                                                                                                            |
| ---------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Internal primary key         | `uuid` generated by PostgreSQL (`gen_random_uuid()`) unless an external system requires its own opaque string ID.                                                                                         |
| Better Auth user/session IDs | Preserve the exact ID type generated by Better Auth; current default schema commonly uses string IDs. Do not force UUID conversion.                                                                       |
| Public/reference IDs         | Human-readable, non-secret references such as `ORD-000123`, `CON-000123`, `TRP-000123`, `PAY-000123`. Generate atomically from database sequences/counters. Never use public IDs as authorization tokens. |
| Foreign keys                 | Explicit FK constraints for relational ownership. Avoid unvalidated polymorphic `entity_type/entity_id` links for core business relations.                                                                |
| Money                        | `bigint` integer minor units (INR paise) + `char(3)`/text currency code. Never use float/double for money. `₹899.00 = 89900` paise.                                                                       |
| Measurement                  | `numeric` with explicit unit/reference to `measurement_units`; canonical calculation units: kg, m³, m, km internally as agreed. Preserve source value/unit when conversion provenance matters.            |
| Distance/time                | Integer metres and seconds for stored route results; display conversion in application.                                                                                                                   |
| Timestamps                   | `timestamptz` in UTC. Store separate `date` for business-day accounting where required, calculated using `Asia/Kolkata` in a transaction.                                                                 |
| Geospatial                   | `geography(Point, 4326)` for coordinates if PostGIS is enabled; also retain structured address text.                                                                                                      |
| Statuses                     | Use `text` with named `CHECK` constraints or controlled lookup tables for statuses that are expected to evolve. Do not scatter ad hoc strings through clients.                                            |
| JSONB                        | Only for bounded metadata, provider payload snapshots, immutable terms snapshots and flexible category attributes. Do not place order lines, amounts, assignments or reservations in opaque JSON.         |
| Soft deletion                | Use `archived_at`/status for commercial records whose history matters. Do not hard-delete accepted orders, payments, documents or trip evidence.                                                          |
| Audit                        | Store actor, action, resource, time, outcome and safe reason code. Never log OTPs, session tokens, activation codes, Aadhaar numbers/images or provider secrets.                                          |
| Unknown values               | `NULL`/explicit unknown state—not zero, empty string or fabricated default. A missing toll/rate/capacity value must not silently become zero.                                                             |
| Versioning                   | Mutable operational rows use `version integer` or `updated_at` optimistic concurrency. Accepted terms/rate cards/calculation snapshots are immutable versions.                                            |
| Naming                       | `snake_case`, plural table names, singular FK names such as `business_id`, explicit names for constraints and indexes.                                                                                    |

Every table described below is in the `app` schema unless explicitly marked `better_auth`. Fields marked `(PK)` are primary keys; `(FK → table.column)` are foreign keys; `UQ` is unique; `NN` is not null. `created_at` and `updated_at` are required on mutable business tables unless a table is append-only/event-only. Audit/event tables are append-only and normally have `created_at`/`occurred_at` without `updated_at`.

## 6.3 Better Auth-managed database objects

Do not manually define Better Auth's full schema as VT-owned tables. The following is the integration contract to expect and verify against the installed Better Auth release:

| Better Auth table           | Core responsibilities                                                                                   | VT relationship                                                                                |
| --------------------------- | ------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `better_auth.user`          | Authenticated identity; includes the configured phone-number fields when Phone Number plugin is enabled | Referenced by `app.profiles.auth_user_id` and `app.drivers.auth_user_id`                       |
| `better_auth.session`       | Authentication sessions/tokens and expiry metadata                                                      | Referenced by `app.driver_sessions.auth_session_id` when compatible with the generated ID type |
| `better_auth.account`       | Provider/account linkage and any plugin-supported account credentials                                   | Managed by Better Auth; not a VT business membership table                                     |
| `better_auth.verification`  | Verification/OTP challenges as supported by the configured plugin/adapter                               | Better Auth owns OTP lifecycle; VT separately owns driver activation-code consumption          |
| Plugin-added columns/tables | Phone number, verification state and any additional enabled plugin data                                 | Generated and validated by Better Auth CLI; never guessed from a different version's schema    |

The Phone Number plugin's documented `user` additions are a unique `phoneNumber` and `phoneNumberVerified` flag. Its OTP settings, expiry, attempts and send function must be configured and tested. Better Auth's documented OTP-consumption operation does not by itself establish the complete VT pre-provisioning/one-time activation transaction; VT's activation code is an additional gate.

## 6.4 Application database: complete table catalogue

The following table groups form the proposed VT application schema. The fields listed are the minimum canonical fields to support the current product model and all three application surfaces. Additional optional columns should be added only when a defined feature requires them.

### A. Identity, businesses and memberships

#### `profiles`

Application-facing profile mapped one-to-one to Better Auth identity.

- `auth_user_id text` (PK, FK → `better_auth.user.id`, NN).
- `display_name text` (NN); `avatar_media_id uuid` (FK → `media_assets.id`, nullable); `locale text` (default `en-IN`); `timezone text` (default `Asia/Kolkata`).
- `profile_status text` (`ACTIVE`, `RESTRICTED`, `DEACTIVATED`); `created_at`, `updated_at`.
- Constraint: profile cannot exist for an unknown Better Auth identity. Do not copy password, OTP or Better Auth token fields here.

#### `businesses`

Legal/trading/fleet business identity. A business can buy and sell; capabilities are separate.

- `id uuid` (PK); `public_ref text` (UQ, NN); `business_name text` (NN); `legal_name text`; `business_type text` (`SOLE_PROPRIETOR`, `PARTNERSHIP`, `LLP`, `PRIVATE_LIMITED`, `OTHER`, `UNKNOWN`).
- `primary_phone_e164 text`; `primary_email text`; `website_url text`; `gstin text`; `pan_reference text` (reference/token only—avoid plain sensitive PAN where not necessary).
- `business_status text` (`PENDING`, `ACTIVE`, `SUSPENDED`, `CLOSED`); `verification_status text` (`UNVERIFIED`, `PENDING`, `VERIFIED`, `REJECTED`, `MANUAL_REVIEW`, `UNAVAILABLE`, `DEMO`).
- `created_by_auth_user_id text` (FK → `better_auth.user.id`); `created_at`, `updated_at`, `archived_at`.
- Constraint: `public_ref` unique; status values constrained; sensitive tax identifiers need encryption/access policy if retained.

#### `business_capabilities`

Allows one business to act as vendor, buyer and/or fleet operator without duplicating its identity.

- `business_id uuid` (PK part, FK → `businesses.id`); `capability_code text` (PK part; `BUYER`, `SELLER`, `FLEET_OPERATOR`); `status text` (`ACTIVE`, `SUSPENDED`); `enabled_at`, `created_at`.
- Unique `(business_id, capability_code)`.

#### `business_memberships`

Connects Better Auth users to businesses with business-scoped roles.

- `id uuid` (PK); `business_id uuid` (FK → `businesses.id`, NN); `auth_user_id text` (FK → `better_auth.user.id`, NN).
- `membership_role text` (`BUSINESS_OWNER`, `BUSINESS_MANAGER`, `PROCUREMENT`, `SALES`, `DISPATCH`, `FINANCE`, `VIEWER`); `membership_status text` (`INVITED`, `ACTIVE`, `SUSPENDED`, `REVOKED`).
- `invited_by_auth_user_id text`; `invited_at`, `accepted_at`, `starts_at`, `ends_at`, `created_at`, `updated_at`.
- Unique active membership per `(business_id, auth_user_id)`; authorization is always scoped to business and action. No `PLATFORM_ADMIN` role.

#### `business_addresses`

- `id uuid` (PK); `business_id uuid` (FK); `address_kind text` (`REGISTERED`, `WAREHOUSE`, `OFFICE`, `PICKUP`, `BILLING`); `label text`; address lines, locality, city, district, state, postal code, country code; `location geography(Point,4326)` nullable; `is_primary boolean`; `created_at`, `updated_at`.
- Index `(business_id, address_kind)`; multiple addresses per business.

### B. Driver identity and activation

#### `drivers`

A fleet-managed driver profile; not a vendor subscription account.

- `id uuid` (PK); `public_ref text` (UQ); `auth_user_id text` (FK → `better_auth.user.id`, nullable until activation, UQ when non-null); `full_name text` (NN); `phone_e164 text` (NN); `email text`; `profile_media_id uuid` (FK → `media_assets.id`).
- `driver_status text` (`INVITED`, `PENDING_ACTIVATION`, `ACTIVE`, `SUSPENDED`, `DEACTIVATED`); `kyc_status text` (`NOT_STARTED`, `PENDING`, `VERIFIED`, `REJECTED`, `MANUAL_REVIEW`, `UNAVAILABLE`, `DEMO`).
- `created_by_business_id uuid` (FK → `businesses.id`, NN); `created_by_auth_user_id text` (FK → `better_auth.user.id`); `created_at`, `updated_at`, `archived_at`.
- Index on normalized phone and owning business. Uniqueness policy for a driver phone across fleets must be confirmed; do not duplicate active identities silently.

#### `driver_business_associations`

Effective-dated relationship between a driver and a fleet-owning business.

- `id uuid` (PK); `driver_id uuid` (FK); `business_id uuid` (FK); `association_status text` (`PENDING`, `ACTIVE`, `ENDED`, `REVOKED`); `starts_at timestamptz`; `ends_at timestamptz`; `created_by_auth_user_id text`; `created_at`, `updated_at`.
- Index `(driver_id, association_status)` and `(business_id, association_status)`. Preserve old associations for historic trip access; do not rewrite prior assignment ownership.

#### `driver_activation_codes`

Owner-issued, one-time first-activation credential.

- `id uuid` (PK); `driver_id uuid` (FK, NN); `business_id uuid` (FK, NN); `code_hash bytea` (NN); `issued_by_auth_user_id text` (FK); `issued_at timestamptz`; `expires_at timestamptz`; `consumed_at timestamptz`; `revoked_at timestamptz`; `attempt_count integer` (default 0); `max_attempts integer`; `last_attempt_at timestamptz`; `created_at`.
- Never store or log raw code. Only one unconsumed/unrevoked code should be current per driver; use a partial unique index. Consume atomically after phone OTP succeeds and the phone/driver match is verified.

#### `driver_sessions`

VT's extra session registry enforcing one active driver session.

- `id uuid` (PK); `driver_id uuid` (FK, NN); `auth_user_id text` (FK → `better_auth.user.id`, NN); `auth_session_id text` (Better Auth session ID); `client_session_id text` (app-generated opaque identifier); `device_id_hash text`; `device_platform text`; `device_label text`.
- `issued_at timestamptz`; `last_seen_at timestamptz`; `revoked_at timestamptz`; `revocation_reason text`; `is_active boolean`; `created_at`.
- Partial unique index: one row per `driver_id` where `is_active = true AND revoked_at IS NULL`. New login revokes previous app session transactionally. API middleware verifies both Better Auth session and current driver session.

#### `driver_availability_windows`

- `id uuid` (PK); `driver_id uuid` (FK); `starts_at timestamptz`; `ends_at timestamptz`; `availability_status text` (`AVAILABLE`, `UNAVAILABLE`, `ON_LEAVE`, `BLOCKED`); `reason_code text`; `created_by_auth_user_id text`; `created_at`, `updated_at`.
- `ends_at > starts_at`; overlapping active assignments remain blocked regardless of availability toggle.

### C. Shared reference data and catalogues

#### `measurement_units`

- `id uuid` (PK); `unit_code text` (UQ; e.g. `KG`, `TONNE`, `M3`, `BOX`, `SACK`, `PALLET`, `PIECE`); `unit_name text`; `dimension text` (`MASS`, `VOLUME`, `COUNT`, `LENGTH`, `AREA`, `CURRENCY`); `canonical_unit_code text`; `decimal_scale integer`; `active boolean`; `created_at`, `updated_at`.

#### `unit_conversions`

- `id uuid` (PK); `from_unit_id uuid` (FK); `to_unit_id uuid` (FK); `conversion_factor numeric(24,12)`; `valid_from`, `valid_to`; `source_note text`; `approved boolean`; `created_at`.
- Unique effective conversion per ordered unit pair/version; conversion applies only within compatible dimensions.

#### `commodity_categories`

- `id uuid` (PK); `parent_id uuid` (self FK); `category_code text` (UQ); `name text`; `description text`; `active boolean`; `sort_order integer`; `created_at`, `updated_at`.

#### `commodities`

- `id uuid` (PK); `category_id uuid` (FK); `commodity_code text` (UQ); `name text`; `variety/grade_schema_key text`; `default_unit_id uuid` (FK); `perishable boolean`; `active boolean`; `created_at`, `updated_at`.

#### `commodity_specification_fields`

- `id uuid` (PK); `category_id uuid` (FK); `field_code text`; `label text`; `value_type text` (`TEXT`, `NUMBER`, `BOOLEAN`, `ENUM`); `unit_id uuid` (FK, nullable); `required_for_listing boolean`; `validation_rules jsonb`; `schema_version integer`; `active boolean`.
- Unique `(category_id, field_code, schema_version)`.

#### `packaging_types`

- `id uuid` (PK); `package_code text` (UQ); `package_name text`; `package_family text` (`SACK`, `BOX`, `CRATE`, `PALLET`, `DRUM`, `OTHER`); `outer_length_mm integer`; `outer_width_mm integer`; `outer_height_mm integer`; `tare_weight_kg numeric(14,3)`; `max_gross_weight_kg numeric(14,3)`; `nominal_net_capacity numeric(18,4)`; `capacity_unit_id uuid` (FK); `stackable boolean`; `returnable boolean`; `source_label text`; `verification_status text`; `catalogue_version integer`; `active boolean`; `created_at`, `updated_at`.
- Unknown dimensions/capacity remain null; never convert missing fields to zero.

#### `product_categories` / `product_catalogue_items`

- `product_categories`: product taxonomy for browse/search, with `id`, `parent_id`, `code`, `name`, `active`.
- `product_catalogue_items`: `id`, `category_id`, `commodity_id`, `product_code`, `display_name`, `specification_schema_version`, `default_unit_id`, `active`, timestamps. Separate standardized catalogue definition from a seller's actual lot.

#### `vehicle_categories`

- `id uuid` (PK); `category_code text` (UQ); `category_name text`; `payload_class_min_kg numeric(14,3)`; `payload_class_max_kg numeric(14,3)`; `capacity_notes text`; `active boolean`; `catalogue_version integer`.
- Category ranges are discovery defaults only; actual vehicle payload controls eligibility.

#### `vehicle_models`

- `id uuid` (PK); `manufacturer text`; `model_name text`; `variant_name text`; `category_id uuid` (FK); `reference_payload_kg numeric(14,3)`; `reference_internal_length_mm integer`; `reference_internal_width_mm integer`; `reference_internal_height_mm integer`; `reference_usable_volume_m3 numeric(14,4)`; `source_label text`; `source_url text`; `verified_at timestamptz`; `active boolean`.
- Unique `(manufacturer, model_name, variant_name)` where normalized values are present. Reference specs never replace vehicle-specific data.

#### `vehicle_body_types`

- `id uuid` (PK); `body_code text` (UQ); `body_name text`; `base_multiplier numeric(8,4)`; `description text`; `active boolean`; `version integer`.
- Multipliers are configurable, versioned pricing inputs, not official tariffs.

#### `vehicle_equipment_types`

- `id uuid` (PK); `equipment_code text` (UQ); `name text`; `description text`; `active boolean`.

#### `cargo_compatibility_rules`

- `id uuid` (PK); `commodity_category_id uuid` (FK); `required_body_type_id uuid` (FK, nullable); `required_equipment_type_id uuid` (FK, nullable); `forbidden_with_category_id uuid` (FK, nullable); `temperature_min_c numeric(6,2)`; `temperature_max_c numeric(6,2)`; `segregation_group text`; `handling_notes text`; `rule_status text`; `version integer`.
- Each rule must be deterministic, explainable and reviewed. Unknown restrictions are flagged provisional rather than silently passed.

#### `locations`

- `id uuid` (PK); `location_type text` (`MARKET`, `WAREHOUSE`, `CITY`, `PICKUP`, `DELIVERY`, `OTHER`); `display_name text`; address components; `postal_code text`; `country_code char(2)`; `geo_point geography(Point,4326)` nullable; `source text`; `verified_at`; `created_at`, `updated_at`.

#### `corridors`

- `id uuid` (PK); `corridor_code text` (UQ); `name text`; `origin_location_id uuid` (FK); `destination_location_id uuid` (FK); `default_distance_m integer`; `active boolean`; `source_status text`; `created_at`, `updated_at`.
- Corridor distance is a fallback/configuration, not a live route result.

### D. Fleet vehicles, vehicle documents and verification

#### `vehicles`

- `id uuid` (PK); `public_ref text` (UQ); `owner_business_id uuid` (FK → `businesses.id`, NN); `registration_number_normalized text` (NN); `registration_number_display text` (NN); `category_id uuid` (FK); `model_id uuid` (FK, nullable); `body_type_id uuid` (FK); `propulsion_type text`.
- `usable_payload_kg numeric(14,3)` (NN); `usable_volume_m3 numeric(14,4)`; `internal_length_mm integer`; `internal_width_mm integer`; `internal_height_mm integer`; `max_stack_height_mm integer`; `temperature_min_c numeric(6,2)`; `temperature_max_c numeric(6,2)`.
- `availability_status text` (`AVAILABLE`, `UNAVAILABLE`, `RESERVED`, `IN_SERVICE`, `RETIRED`); `rc_verification_status text`; `verification_case_id uuid` (FK → `verification_cases.id`, nullable); `vehicle_status text`; `created_at`, `updated_at`, `archived_at`.
- Unique normalized registration number within the appropriate jurisdiction/active fleet rule; positive payload; volume/dimensions cannot be negative. A saved vehicle is not automatically verified.

#### `vehicle_equipment`

- `vehicle_id uuid` (PK part, FK); `equipment_type_id uuid` (PK part, FK); `installed_at`, `removed_at`, `notes text`.

#### `vehicle_availability_windows`

- `id uuid` (PK); `vehicle_id uuid` (FK); `starts_at`, `ends_at`; `availability_status text`; `reason_code text`; `created_by_auth_user_id text`; timestamps.
- Availability changes cannot override active reservations or hard compatibility.

#### `driver_vehicle_associations`

- `id uuid` (PK); `driver_id uuid` (FK); `vehicle_id uuid` (FK); `business_id uuid` (FK); `association_status text`; `starts_at`, `ends_at`; `created_by_auth_user_id text`; timestamps.
- This is an owner-managed regular association, not a trip assignment. Preserve historic associations.

### E. Vendor listings, inventory, market data and commercial offers

#### `product_lots`

Canonical seller listing/lot; do not create a second shadow `listings` table unless the product later needs a separate marketing page and inventory lot model.

- `id uuid` (PK); `public_ref text` (UQ); `seller_business_id uuid` (FK → businesses, NN); `catalogue_item_id uuid` (FK → product_catalogue_items); `commodity_id uuid` (FK); `title text`; `description text`; `grade_or_variety text`; `origin_location_id uuid` (FK); `asking_price_minor bigint`; `currency char(3)`; `price_unit_id uuid` (FK); `minimum_order_qty numeric(18,4)`; `available_qty numeric(18,4)`; `quantity_unit_id uuid` (FK); `listing_status text` (`DRAFT`, `PUBLISHED`, `PAUSED`, `SOLD_OUT`, `EXPIRED`, `ARCHIVED`); `valid_until timestamptz`; `created_at`, `updated_at`, `archived_at`.
- Check price/quantities are non-negative; publication requires active listing entitlement, complete package/unit and validated fields.

#### `product_lot_packages`

- `id uuid` (PK); `product_lot_id uuid` (FK); `packaging_type_id uuid` (FK); `package_count integer`; `net_quantity_per_package numeric(18,4)`; `quantity_unit_id uuid` (FK); `gross_weight_per_package_kg numeric(14,3)`; `outer_length_mm`, `outer_width_mm`, `outer_height_mm`; `created_at`, `updated_at`.
- Allows one lot to use one or more approved package configurations where product rules permit.

#### `product_lot_images`

- `product_lot_id uuid` (PK part, FK); `media_asset_id uuid` (PK part, FK); `sort_order integer`; `alt_text text`; `created_at`.

#### `listing_price_versions`

- `id uuid` (PK); `product_lot_id uuid` (FK); `seller_business_id uuid` (FK); `version_number integer`; `price_minor bigint`; `currency char(3)`; `price_unit_id uuid` (FK); `valid_from timestamptz`; `valid_until timestamptz`; `changed_by_auth_user_id text`; `change_kind text` (`MANUAL_LISTING_UPDATE`, `INITIAL_PUBLICATION`, `SYSTEM_EXPIRY`); `created_at`.
- Unique `(product_lot_id, version_number)`; immutable after insert. Counteroffers/RFQ bids do not count as manual listing price updates.

#### `business_price_change_counters`

Atomic enforcement of two manual asking-price updates per seller business per IST calendar day.

- `seller_business_id uuid` (PK part, FK); `ist_business_date date` (PK part); `updates_used smallint` (NN, CHECK 0–2); `updated_at timestamptz`.
- In the same transaction as the new `listing_price_versions` row, lock/update the counter only when `updates_used < 2`; otherwise reject with a stable limit error. The date is computed on the server in `Asia/Kolkata`.

#### `market_price_sources`

- `id uuid` (PK); `source_code text` (UQ); `source_name text`; `source_url text`; `source_type text`; `active boolean`; `terms_note text`; timestamps.

#### `market_price_observations`

- `id uuid` (PK); `source_id uuid` (FK); `commodity_id uuid` (FK); `variety text`; `market_location_id uuid` (FK); `min_price_minor bigint`; `modal_price_minor bigint`; `max_price_minor bigint`; `currency char(3)`; `unit_id uuid` (FK); `observed_on date`; `retrieved_at timestamptz`; `freshness_status text` (`LIVE`, `CACHED`, `STALE`, `DEMO`, `UNAVAILABLE`); `source_record_ref text`; `raw_snapshot jsonb`.
- Store benchmark data separately from seller asking prices and accepted contract prices.

#### `offers`

- `id uuid` (PK); `public_ref text` (UQ); `product_lot_id uuid` (FK); `buyer_business_id uuid` (FK); `seller_business_id uuid` (FK); `created_by_auth_user_id text` (FK); `current_version integer`; `offer_status text` (`DRAFT`, `OPEN`, `COUNTERED`, `ACCEPTED`, `REJECTED`, `WITHDRAWN`, `EXPIRED`); `expires_at`; timestamps.

#### `offer_versions`

- `id uuid` (PK); `offer_id uuid` (FK); `version_number integer`; `offered_qty numeric(18,4)`; `unit_id uuid` (FK); `price_minor bigint`; `currency char(3)`; `price_unit_id uuid` (FK); `delivery_terms jsonb`; `created_by_auth_user_id text`; `created_at`; `accepted_at`.
- Unique `(offer_id, version_number)`; accepted response points to exact version.

#### `rfqs`

- `id uuid` (PK); `public_ref text` (UQ); `buyer_business_id uuid` (FK); `rfq_status text` (`DRAFT`, `OPEN`, `CLOSED`, `AWARDED`, `CANCELLED`, `EXPIRED`); `origin_location_id uuid` (FK); `destination_location_id uuid` (FK); `response_due_at`; `published_at`; `created_at`, `updated_at`.

#### `rfq_items`

- `id uuid` (PK); `rfq_id uuid` (FK); `catalogue_item_id uuid` (FK); `commodity_id uuid` (FK); `quantity numeric(18,4)`; `unit_id uuid` (FK); `packaging_type_id uuid` (FK); `specifications jsonb`; `created_at`.

#### `rfq_bids`

- `id uuid` (PK); `rfq_id uuid` (FK); `seller_business_id uuid` (FK); `bid_status text`; `version_number integer`; `valid_until timestamptz`; `created_at`, `updated_at`.

#### `rfq_bid_items`

- `id uuid` (PK); `rfq_bid_id uuid` (FK); `rfq_item_id uuid` (FK); `quantity numeric(18,4)`; `unit_id uuid` (FK); `price_minor bigint`; `currency char(3)`; `price_unit_id uuid` (FK); `delivery_terms jsonb`.

### F. Cart, aggregate orders and consignments

#### `carts`

- `id uuid` (PK); `buyer_business_id uuid` (FK); `cart_status text` (`ACTIVE`, `CHECKED_OUT`, `ABANDONED`, `EXPIRED`); `currency char(3)`; `expires_at`; timestamps.
- One active cart per buyer business and currency can be enforced with a partial unique index if that is the intended UX.

#### `cart_items`

- `id uuid` (PK); `cart_id uuid` (FK); `product_lot_id uuid` (FK); `seller_business_id uuid` (FK); `quantity numeric(18,4)`; `unit_id uuid` (FK); `selected_offer_version_id uuid` (FK, nullable); `created_at`, `updated_at`.
- Revalidate listing visibility, stock and price at checkout; cart contents do not reserve inventory unless an explicit reservation is created.

#### `orders`

One buyer-facing aggregate order; it can contain multiple sellers and multiple consignments.

- `id uuid` (PK); `public_ref text` (UQ); `buyer_business_id uuid` (FK, NN); `order_status text` (`DRAFT`, `PLACED`, `AWAITING_CONFIRMATION`, `CONFIRMED`, `FULFILMENT_IN_PROGRESS`, `PARTIALLY_DELIVERED`, `DELIVERED`, `CANCELLED`, `CLOSED`, subject to final status matrix).
- `currency char(3)`; `goods_subtotal_minor bigint`; `freight_total_minor bigint`; `approved_charges_minor bigint`; `order_total_minor bigint`; `advance_due_minor bigint`; `balance_due_minor bigint`; `amount_paid_demo_minor bigint` (or derive from payment ledger); `current_terms_version integer`; `version integer`; `placed_at`; `created_at`, `updated_at`, `cancelled_at`.
- All totals are backend-derived; no commission/platform fee is inserted unless approved. Aggregate mock advance is one payment record.

#### `order_participants`

- `id uuid` (PK); `order_id uuid` (FK); `business_id uuid` (FK); `participant_role text` (`BUYER`, `SELLER`, `FLEET_OWNER` when authorized/needed); `participation_status text`; `joined_at`; `created_at`.
- Unique `(order_id, business_id, participant_role)`. This supports multi-supplier privacy/participant checks.

#### `order_items`

Accepted product and price snapshot for each purchased line.

- `id uuid` (PK); `order_id uuid` (FK); `seller_business_id uuid` (FK); `product_lot_id uuid` (FK, nullable if archived reference retained); `listing_price_version_id uuid` (FK, nullable when negotiated); `catalogue_item_id uuid` (FK); `product_name_snapshot text`; `specification_snapshot jsonb`; `quantity numeric(18,4)`; `unit_id uuid` (FK); `unit_price_minor bigint`; `currency char(3)`; `line_total_minor bigint`; `accepted_offer_version_id uuid` (FK, nullable); `created_at`.
- Historical commercial facts are snapshots; never recalculate accepted item price from current listing.

#### `consignments`

Physical shipment unit under an aggregate order, usually supplier-associated.

- `id uuid` (PK); `public_ref text` (UQ); `order_id uuid` (FK); `seller_business_id uuid` (FK); `consignment_status text` (`PENDING`, `READY`, `TRANSPORT_REQUESTED`, `ASSIGNED`, `LOADING`, `LOADED`, `IN_TRANSIT`, `PARTIALLY_DELIVERED`, `DELIVERED`, `CANCELLED_BEFORE_LOADING`, `EXCEPTION`).
- `origin_location_id uuid` (FK); `destination_location_id uuid` (FK); `origin_address_snapshot jsonb`; `destination_address_snapshot jsonb`; `planned_weight_kg numeric(14,3)`; `planned_volume_m3 numeric(14,4)`; `package_count integer`; `ready_at timestamptz`; `delivery_deadline timestamptz`; `commodity_constraints jsonb`; `created_at`, `updated_at`, `version integer`.
- A consignment is not a trip: it may be mapped to a trip/vehicle plan and route legs.

#### `consignment_items`

- `id uuid` (PK); `consignment_id uuid` (FK); `order_item_id uuid` (FK); `quantity numeric(18,4)`; `unit_id uuid` (FK); `package_count integer`; `planned_weight_kg numeric(14,3)`; `planned_volume_m3 numeric(14,4)`; `package_snapshot jsonb`; `created_at`.
- Quantities allocated across consignments cannot exceed the relevant order-item quantity.

#### `order_charge_items`

- `id uuid` (PK); `order_id uuid` (FK); `consignment_id uuid` (FK, nullable); `charge_code text` (`FREIGHT`, `TOLL`, `HANDLING`, `INSURANCE_SIMULATION`, `OTHER_APPROVED`); `description text`; `amount_minor bigint`; `currency char(3)`; `payable_by_business_id uuid` (FK, nullable); `demo_flag boolean`; `created_at`.
- Use only for explicit approved charges; allocated freight should reconcile with `freight_allocations`. Insurance sample is not included in buyer total by default.

#### `order_terms_versions`

- `id uuid` (PK); `order_id uuid` (FK); `version_number integer`; `terms_snapshot jsonb` (immutable structured snapshot of quantities, seller price, packages, freight, route/ETA commitment, cancellation terms and approved fees); `snapshot_hash text`; `created_by_auth_user_id text`; `accepted_by_auth_user_id text`; `accepted_at timestamptz`; `created_at`.
- Unique `(order_id, version_number)`; changes require new version and approval events rather than rewriting the accepted snapshot.

#### `order_events`

- `id uuid` (PK); `order_id uuid` (FK); `consignment_id uuid` (FK, nullable); `event_type text`; `from_status text`; `to_status text`; `actor_auth_user_id text`; `actor_business_id uuid`; `source_app text`; `event_payload jsonb`; `occurred_at timestamptz`; `received_at timestamptz`.
- Append-only timeline; payload contains safe event facts, not secrets.

#### `readiness_confirmations`

- `id uuid` (PK); `consignment_id uuid` (FK); `trip_id uuid` (FK, nullable); `party_business_id uuid` (FK); `confirmation_type text` (`BUYER_READY`, `SELLER_READY`, `CALL_COMPLETED`, `OTHER_APPROVED`); `confirmation_status text`; `confirmed_by_auth_user_id text`; `confirmed_at timestamptz`; `note text`.
- Loading-start transition validates required readiness confirmations according to the approved workflow.

#### `inventory_reservations`

- `id uuid` (PK); `product_lot_id uuid` (FK); `order_item_id uuid` (FK, nullable); `quantity numeric(18,4)`; `unit_id uuid` (FK); `reservation_status text` (`HELD`, `COMMITTED`, `RELEASED`, `EXPIRED`); `expires_at`; `created_at`, `updated_at`.
- Activation/timing policy is pending; implement only after stock reservation semantics are approved.

#### `inventory_movements`

- `id uuid` (PK); `product_lot_id uuid` (FK); `movement_type text` (`OPENING`, `RESERVE`, `RELEASE`, `SALE`, `ADJUSTMENT`, `RETURN`); `quantity_delta numeric(18,4)`; `unit_id uuid` (FK); `order_id uuid` (FK, nullable); `reason_code text`; `actor_auth_user_id text`; `created_at`.
- Append-only stock ledger. Do not implement decrement logic without the agreed inventory policy.

### G. Rate cards, freight estimates, plans, trips and pooling

#### `rate_cards`

- `id uuid` (PK); `rate_card_code text` (UQ); `corridor_id uuid` (FK); `vehicle_category_id uuid` (FK); `rate_card_status text` (`DRAFT`, `ACTIVE`, `RETIRED`); `current_version integer`; `created_at`, `updated_at`.

#### `rate_card_versions`

- `id uuid` (PK); `rate_card_id uuid` (FK); `version_number integer`; `base_rate_value numeric(18,6)` (rate in the explicitly named rate unit); `currency char(3)`; `base_rate_unit text` (`VEHICLE_KM`, `TONNE_KM`, another explicitly named unit); `body_multiplier_set jsonb` or normalized child rows; `effective_from`, `effective_to`; `source_label text`; `source_reference text`; `demo_flag boolean`; `approved_by_auth_user_id text`; `created_at`.
- Immutable. Never assume disputed ₹3.78/km or ₹3.78/tonne-km as a universal rate.

#### `rate_card_body_multipliers`

- `id uuid` (PK); `rate_card_version_id uuid` (FK); `body_type_id uuid` (FK); `equipment_type_id uuid` (FK, nullable); `multiplier numeric(10,5)`; `created_at`.
- Unique rate version + body + equipment combination (using a defined null-equivalence strategy).

#### `rate_card_extras`

- `id uuid` (PK); `rate_card_version_id uuid` (FK); `extra_code text`; `calculation_kind text` (`FIXED`, `PER_KM`, `PER_STOP`, `PER_HOUR`, `MANUAL_QUOTE`); `rate_value numeric(18,6)`; `currency char(3)`; `unit_id uuid` (FK, nullable); `included_by_default boolean`; `description text`.

#### `freight_estimates`

- `id uuid` (PK); `public_ref text` (UQ); `order_id uuid` (FK, nullable); `consignment_id uuid` (FK, nullable); `transport_plan_id uuid` (FK, nullable); `rate_card_version_id uuid` (FK); `formula_version text`; `route_version integer`; `source_status text` (`LIVE`, `CACHED`, `DEMO`, `MANUAL_QUOTE`, `UNAVAILABLE`); `currency char(3)`; `total_minor bigint`; `estimate_status text`; `input_snapshot jsonb`; `created_at`; `created_by_auth_user_id text`.
- At least one of order/consignment/plan scope must be present; accepted quote snapshot is immutable.

#### `freight_estimate_legs`

- `id uuid` (PK); `freight_estimate_id uuid` (FK); `trip_id uuid` (FK, nullable); `route_leg_id uuid` (FK, nullable); `leg_sequence integer`; `distance_m integer`; `base_rate_value numeric(18,6)`; `base_rate_unit text`; `body_multiplier numeric(10,5)`; `movement_cost_minor bigint`; `tolls_minor bigint`; `shared_fees_minor bigint`; `shipment_specific_total_minor bigint`; `leg_total_minor bigint`; `input_snapshot jsonb`.

#### `freight_allocations`

- `id uuid` (PK); `freight_estimate_leg_id uuid` (FK); `consignment_id uuid` (FK); `trip_leg_consignment_id uuid` (FK, nullable); `occupancy_factor numeric(14,8)`; `allocation_share numeric(14,10)`; `allocated_shared_cost_minor bigint`; `shipment_specific_fees_minor bigint`; `allocated_total_minor bigint`; `rounding_adjustment_minor bigint` (default 0); `created_at`.
- Sum of allocated amounts plus adjustments must equal the relevant route-leg shared cost exactly. One consignment gets no allocation for a leg on which it is not aboard.

#### `transport_requests`

- `id uuid` (PK); `public_ref text` (UQ); `consignment_id uuid` (FK); `target_fleet_business_id uuid` (FK); `request_status text` (`PENDING_OWNER_REVIEW`, `ACCEPTED`, `REJECTED`, `ASSIGNMENT_PENDING`, `ASSIGNED`, `CANCELLED`, `EXPIRED`); `requested_pickup_at`, `delivery_deadline`; `freight_estimate_id uuid` (FK); `created_at`, `updated_at`, `version integer`.
- Owner-first dispatch; request privacy scoped to the target fleet and relevant order participants.

#### `transport_request_events`

- `id uuid` (PK); `transport_request_id uuid` (FK); `event_type text`; `actor_auth_user_id text`; `reason_code text`; `details jsonb`; `occurred_at`.

#### `transport_plans`

- `id uuid` (PK); `public_ref text` (UQ); `created_for_order_id uuid` (FK); `plan_status text` (`DRAFT`, `PROPOSED`, `AWAITING_APPROVAL`, `ACCEPTED`, `REPLACED`, `CANCELLED`, `COMPLETED`); `version integer`; `created_by_business_id uuid` (FK); `algorithm_version text`; `input_snapshot jsonb`; `created_at`, `updated_at`.
- One order can have a revised plan; accepted plan changes require explicit version/approval handling.

#### `transport_plan_trips`

- `id uuid` (PK); `transport_plan_id uuid` (FK); `trip_id uuid` (FK); `trip_sequence integer`; `created_at`.
- Unique `(transport_plan_id, trip_id)` and `(transport_plan_id, trip_sequence)`.

#### `trips`

One physical truck execution run. A plan may contain more than one trip/truck.

- `id uuid` (PK); `public_ref text` (UQ); `owner_business_id uuid` (FK); `planned_vehicle_id uuid` (FK → `vehicles.id`, nullable; initial-plan convenience only); `trip_status text` (`PLANNED`, `ASSIGNMENT_PENDING`, `ASSIGNED`, `ACKNOWLEDGED`, `IN_PROGRESS`, `DELAYED`, `ARRIVED`, `COMPLETED`, `CANCELLED`, `EXCEPTION`); `planned_start_at`, `planned_end_at`, `actual_start_at`, `actual_end_at`; `route_summary jsonb`; `last_location_at`; `version integer`; `created_at`, `updated_at`.
- Driver assignment is in `driver_assignments`, not a mutable `driver_id` field on trip.

#### `trip_vehicle_segments`

Tracks which physical vehicle is operating each part of a trip, including a vehicle replacement after a breakdown. This avoids treating a trip as permanently tied to one truck.

- `id uuid` (PK); `trip_id uuid` (FK); `vehicle_id uuid` (FK); `owner_business_id uuid` (FK); `start_route_stop_id uuid` (FK → `route_stops.id`, nullable); `end_route_stop_id uuid` (FK → `route_stops.id`, nullable); `start_route_leg_id uuid` (FK → `route_legs.id`, nullable); `end_route_leg_id uuid` (FK → `route_legs.id`, nullable); `segment_status text` (`PLANNED`, `ACTIVE`, `COMPLETED`, `CANCELLED`); `starts_at timestamptz`; `ends_at timestamptz`; `created_by_auth_user_id text`; `created_at`, `updated_at`.
- The first segment represents the initially assigned truck. A mid-trip replacement creates a new segment; do not overwrite the previous vehicle segment. No two active vehicles may occupy the same trip leg unless explicitly modelled as a trans-shipment operation.

#### `route_stops`

- `id uuid` (PK); `trip_id uuid` (FK); `stop_sequence integer`; `stop_type text` (`PICKUP`, `DROP`, `WAYPOINT`, `REST`, `OTHER`); `location_id uuid` (FK, nullable); `address_snapshot jsonb`; `geo_point geography(Point,4326)` nullable; `planned_arrival_at`, `planned_departure_at`, `actual_arrival_at`, `actual_departure_at`; `service_time_seconds integer`; `stop_status text`; `created_at`, `updated_at`.
- Unique `(trip_id, stop_sequence)`.

#### `route_stop_consignments`

- `route_stop_id uuid` (PK part, FK); `consignment_id uuid` (PK part, FK); `stop_action text` (`PICKUP`, `DROP`, `INSPECTION`); `planned_quantity_snapshot jsonb`; `created_at`.
- A stop may handle multiple consignments.

#### `route_legs`

- `id uuid` (PK); `trip_id uuid` (FK); `vehicle_segment_id uuid` (FK → `trip_vehicle_segments.id`, nullable until assigned); `from_stop_id uuid` (FK); `to_stop_id uuid` (FK); `leg_sequence integer`; `distance_m integer`; `duration_seconds integer`; `route_source text`; `route_source_reference text`; `route_status text` (`LIVE`, `CACHED`, `DEMO`, `MANUAL`, `UNAVAILABLE`); `route_snapshot jsonb`; `restriction_status text`; `created_at`, `updated_at`.
- Unique `(trip_id, leg_sequence)` and distinct from/to stop.

#### `trip_consignments`

- `id uuid` (PK); `trip_id uuid` (FK); `consignment_id uuid` (FK); `pickup_stop_id uuid` (FK → route_stops); `drop_stop_id uuid` (FK → route_stops); `planned_quantity_snapshot jsonb`; `association_status text`; `created_at`, `updated_at`.
- Unique active trip/consignment association; pickup stop must precede drop stop.

#### `trip_leg_consignments`

Explicitly records which consignments are physically aboard each route leg.

- `id uuid` (PK); `route_leg_id uuid` (FK); `trip_consignment_id uuid` (FK); `planned_weight_kg numeric(14,3)`; `planned_volume_m3 numeric(14,4)`; `package_equivalent numeric(18,5)`; `load_state text`; `created_at`.
- Unique `(route_leg_id, trip_consignment_id)`. This is the authoritative relation for per-leg capacity and pooled cost allocation.

#### `vehicle_capacity_reservations`

- `id uuid` (PK); `vehicle_id uuid` (FK); `trip_id uuid` (FK); `route_leg_id uuid` (FK); `consignment_id uuid` (FK); `reserved_weight_kg numeric(14,3)`; `reserved_volume_m3 numeric(14,4)`; `reserved_package_equivalent numeric(18,5)`; `reservation_status text` (`HELD`, `COMMITTED`, `RELEASED`, `EXPIRED`, `CONFLICTED`); `created_at`, `released_at`.
- Unique active vehicle/leg/consignment reservation. Validate aggregate capacity for every leg; no global percentage-only availability check.

#### `driver_assignments`

- `id uuid` (PK); `trip_id uuid` (FK); `driver_id uuid` (FK); `vehicle_id uuid` (FK); `owner_business_id uuid` (FK); `assigned_by_auth_user_id text`; `assignment_status text` (`PENDING_ACKNOWLEDGEMENT`, `ACKNOWLEDGED`, `REASSIGNMENT_PENDING`, `REPLACED`, `COMPLETED`, `CANCELLED`, `TIMED_OUT`); `assigned_at`; `acknowledgement_due_at`; `acknowledged_at`; `starts_at timestamptz`; `ends_at timestamptz`; `replaced_at`; `version integer`; `created_at`, `updated_at`.
- One active driver assignment per trip and no overlapping active driver/vehicle reservations. Enforce transactionally and with time-range constraints where appropriate.

#### `assignment_history`

- `id uuid` (PK); `trip_id uuid` (FK); `previous_assignment_id uuid` (FK, nullable); `new_assignment_id uuid` (FK, nullable); `previous_driver_id uuid` (FK, nullable); `new_driver_id uuid` (FK, nullable); `previous_vehicle_id uuid` (FK, nullable); `new_vehicle_id uuid` (FK, nullable); `change_reason text`; `changed_by_auth_user_id text`; `changed_at`; `approved_by_party_business_ids uuid[]` or normalized approval rows.
- Append-only. Do not overwrite the prior assignment.

#### `reassignment_cases`

- `id uuid` (PK); `trip_id uuid` (FK); `current_assignment_id uuid` (FK); `proposed_vehicle_id uuid` (FK, nullable); `proposed_driver_id uuid` (FK, nullable); `requested_by_auth_user_id text`; `reason_code text`; `case_status text` (`OPEN`, `VALIDATING`, `AWAITING_PARTY_APPROVAL`, `APPROVED`, `REJECTED`, `APPLIED`, `CANCELLED`); `validation_snapshot jsonb`; `created_at`, `updated_at`, `resolved_at`.
- `reassignment_approvals`: `id uuid` (PK); `reassignment_case_id uuid` (FK); `business_id uuid` (FK); `decision text`; `decided_by_auth_user_id text`; `decided_at`; `reason text`.

#### `vehicle_time_reservations`

- `id uuid` (PK); `vehicle_id uuid` (FK); `trip_id uuid` (FK); `starts_at timestamptz`; `ends_at timestamptz`; `reservation_status text`; `created_at`, `released_at`.
- If using exclusion constraints, create a `tstzrange` generated/stored or construct range in the exclusion index; install `btree_gist`; apply overlap exclusion only to active/committed states. Validate exact Supabase/PostgreSQL support before migration.

#### `driver_time_reservations`

- Same pattern as vehicle time reservations but `driver_id` is the constrained resource. Prevent overlapping assignments even when driver is associated with multiple vehicles/business contexts.

### H. Driver execution, quantities, delivery and evidence

#### `trip_events`

- `id uuid` (PK); `trip_id uuid` (FK); `assignment_id uuid` (FK, nullable); `event_type text`; `from_status text`; `to_status text`; `actor_type text`; `actor_auth_user_id text`; `source_app text`; `client_operation_id text`; `client_captured_at timestamptz`; `server_received_at timestamptz`; `event_payload jsonb`; `created_at`.
- Append-only. Unique `(actor_auth_user_id, client_operation_id)` where client operation ID exists.

#### `load_events`

- `id uuid` (PK); `trip_id uuid` (FK); `route_stop_id uuid` (FK); `driver_assignment_id uuid` (FK); `event_type text` (`LOAD_STARTED`, `LOAD_COMPLETED`, `UNLOAD_STARTED`, `UNLOAD_COMPLETED`, `COUNT_VERIFIED`, `DISCREPANCY_REPORTED`); `captured_at`; `received_at`; `note text`; `created_at`.

#### `load_event_items`

- `id uuid` (PK); `load_event_id uuid` (FK); `consignment_id uuid` (FK); `order_item_id uuid` (FK, nullable); `package_type_id uuid` (FK, nullable); `expected_quantity numeric(18,4)`; `actual_quantity numeric(18,4)`; `unit_id uuid` (FK); `package_count integer`; `actual_weight_kg numeric(14,3)`; `actual_volume_m3 numeric(14,4)`; `discrepancy_code text`; `note text`; `created_at`.

#### `quantity_discrepancies`

- `id uuid` (PK); `load_event_item_id uuid` (FK); `consignment_id uuid` (FK); `expected_value numeric(18,4)`; `actual_value numeric(18,4)`; `unit_id uuid` (FK); `discrepancy_type text` (`SHORTAGE`, `OVERAGE`, `DAMAGE`, `UNIT_MISMATCH`, `OTHER`); `reported_by_auth_user_id text`; `status text`; `created_at`, `updated_at`.
- Tolerance and post-submit edit policy remain product decisions; retain original submissions and corrections as events.

#### `media_assets`

Generic private/public file metadata; binaries live in Supabase Storage.

- `id uuid` (PK); `bucket_name text`; `storage_key text` (UQ); `original_filename text`; `mime_type text`; `size_bytes bigint`; `sha256 text`; `media_status text` (`UPLOAD_INTENT`, `UPLOADED`, `SCANNED`, `REJECTED`, `DELETED`); `privacy_class text` (`PUBLIC_PRODUCT`, `PRIVATE_BUSINESS`, `SENSITIVE_KYC`, `TRIP_EVIDENCE`, `LEGAL_DOCUMENT`); `uploaded_by_auth_user_id text`; `uploaded_at`; `created_at`; `deleted_at`.
- Do not store permanent public URLs; return authorized short-lived access URLs through API.

#### `evidence_records`

- `id uuid` (PK); `media_asset_id uuid` (FK); `trip_id uuid` (FK); `consignment_id uuid` (FK, nullable); `load_event_id uuid` (FK, nullable); `incident_id uuid` (FK, nullable); `evidence_stage text` (`PICKUP`, `LOADING`, `IN_TRANSIT`, `DELIVERY`, `INCIDENT`, `OTHER`); `evidence_type text`; `captured_at`; `uploaded_at`; `captured_location geography(Point,4326)` nullable; `accuracy_m numeric(10,2)`; `uploader_auth_user_id text`; `created_at`.
- Require at least one valid parent context; access follows the trip/order participant scope.

#### `delivery_confirmations`

- `id uuid` (PK); `trip_id uuid` (FK); `consignment_id uuid` (FK); `receiver_name text`; `receiver_contact_masked text`; `confirmation_method text` (`OTP`, `SIGNATURE`, `PHOTO`, `NAME_CONFIRMATION`, `OTHER_APPROVED`); `confirmation_status text`; `verified_at`; `verified_by_auth_user_id text`; `evidence_record_id uuid` (FK, nullable); `provider_reference text`; `created_at`.
- OTP expiry/retry/fallback rules remain pending; never treat a driver-side button as authoritative receiver verification.

#### `location_pings`

- `id uuid` (PK); `driver_id uuid` (FK); `trip_id uuid` (FK); `driver_session_id uuid` (FK); `position geography(Point,4326)`; `latitude numeric(10,7)`; `longitude numeric(10,7)`; `accuracy_m numeric(10,2)`; `captured_at timestamptz`; `received_at timestamptz`; `source text` (`DEVICE_GPS`, `DEMO`, `MANUAL`); `is_mock boolean`.
- Index by `(trip_id, captured_at DESC)` and spatial index if radius queries are used. Retention/partition policy required before production. Never label stale location live.

#### `incidents`

- `id uuid` (PK); `public_ref text` (UQ); `order_id uuid` (FK); `consignment_id uuid` (FK, nullable); `trip_id uuid` (FK, nullable); `reported_by_auth_user_id text`; `reporter_business_id uuid` (FK, nullable); `incident_category text` (`BREAKDOWN`, `DELAY`, `SHORTAGE`, `OVERAGE`, `DAMAGE`, `QUALITY`, `DOCUMENT`, `SAFETY`, `OTHER`); `description text`; `incident_status text` (`OPEN`, `AWAITING_RESPONSE`, `UNDER_REVIEW`, `RESOLUTION_PROPOSED`, `MUTUALLY_RESOLVED`, `ESCALATED`, `CLOSED`); `response_due_at`; `created_at`, `updated_at`, `closed_at`.
- Forty-eight hours is a response/triage target, not a guaranteed adjudication outcome.

#### `incident_updates`

- `id uuid` (PK); `incident_id uuid` (FK); `actor_auth_user_id text`; `actor_business_id uuid` (FK, nullable); `update_type text`; `message text`; `status_snapshot text`; `created_at`.

#### `incident_evidence`

- `incident_id uuid` (PK part, FK); `evidence_record_id uuid` (PK part, FK); `linked_by_auth_user_id text`; `created_at`.

#### `vehicle_change_reports`

- `id uuid` (PK); `trip_id uuid` (FK); `assignment_id uuid` (FK); `driver_id uuid` (FK); `reported_vehicle_id uuid` (FK); `proposed_replacement_vehicle_id uuid` (FK, nullable); `reason_code text`; `description text`; `report_status text` (`SUBMITTED`, `OWNER_REVIEW`, `REASSIGNMENT_PENDING`, `DOCUMENT_REVIEW`, `RESOLVED`, `REJECTED`); `reported_at`; `resolved_at`; `resolved_by_auth_user_id text`.
- Driver report does not mark official vehicle or e-way-bill update complete.

### I. Documents and verification records

#### `documents`

- `id uuid` (PK); `document_type text` (`INVOICE`, `CHALLAN`, `EWAY_BILL`, `CONSOLIDATED_MANIFEST`, `RC`, `KYC_SUPPORTING`, `DELIVERY_PROOF`, `INSURANCE_REFERENCE`, `OTHER`); `document_number text`; `issuer_name text`; `issue_date date`; `valid_from timestamptz`; `valid_to timestamptz`; `document_status text` (`DRAFT`, `PENDING`, `VALID`, `EXPIRED`, `CANCELLED`, `REJECTED`, `DEMO`, `UNAVAILABLE`); `authoritative_source text`; `provider_reference text`; `media_asset_id uuid` (FK, nullable); `demo_flag boolean`; `created_by_auth_user_id text`; `created_at`, `updated_at`.

#### `consignment_documents`

- `id uuid` (PK); `consignment_id uuid` (FK); `document_id uuid` (FK); `document_role text` (`INVOICE`, `CHALLAN`, `INDIVIDUAL_EWB`, `OTHER`); `responsible_business_id uuid` (FK, nullable); `created_at`.
- Individual consignment invoice/e-way-bill records remain separate.

#### `trip_documents`

- `id uuid` (PK); `trip_id uuid` (FK); `document_id uuid` (FK); `document_role text` (`CONSOLIDATED_MANIFEST`, `TRIP_SHEET`, `OTHER`); `created_at`.

#### `trip_manifest_items`

- `id uuid` (PK); `trip_document_id uuid` (FK → `trip_documents.id`); `consignment_document_id uuid` (FK → `consignment_documents.id`); `created_at`.
- A consolidated trip manifest groups individual document references; it does not replace individual document validity/obligations.

#### `document_change_requests`

- `id uuid` (PK); `trip_id uuid` (FK); `consignment_id uuid` (FK, nullable); `document_id uuid` (FK, nullable); `change_type text` (`VEHICLE_CHANGE`, `ROUTE_CHANGE`, `TRANSSHIPMENT`, `CANCEL`, `REISSUE`, `OTHER`); `requested_by_auth_user_id text`; `request_status text`; `provider_reference text`; `authoritative_confirmed_at`; `created_at`, `updated_at`.

#### `verification_cases`

One case table with exactly one target, using explicit nullable FKs rather than a polymorphic target ID.

- `id uuid` (PK); `business_id uuid` (FK, nullable); `driver_id uuid` (FK, nullable); `vehicle_id uuid` (FK, nullable); `verification_type text`; `provider_code text`; `provider_reference text`; `verification_status text` (`NOT_STARTED`, `PENDING`, `VERIFIED`, `REJECTED`, `MANUAL_REVIEW`, `UNAVAILABLE`, `DEMO`); `consent_version text`; `consented_at`; `safe_reason_code text`; `submitted_at`; `decided_at`; `demo_flag boolean`; `created_at`, `updated_at`.
- Check exactly one of `business_id`, `driver_id`, `vehicle_id` is non-null. Provider-specific raw data is minimized and protected.

#### `verification_events`

- `id uuid` (PK); `verification_case_id uuid` (FK); `event_type text`; `from_status text`; `to_status text`; `actor_auth_user_id text`; `provider_reference text`; `safe_payload jsonb`; `occurred_at`.
- Append-only; no raw Aadhaar number/image in event payload.

#### `verification_case_documents`

- `verification_case_id uuid` (PK part, FK); `document_id uuid` (PK part, FK → `documents.id`); `document_purpose text` (`RC_FRONT`, `RC_BACK`, `AADHAAR_FRONT`, `AADHAAR_BACK`, `BUSINESS_PROOF`, `OTHER`); `created_at`.
- Only create Aadhaar image records if the chosen eligible provider/legal flow requires VT to handle them. Provider-hosted verification or a minimal verification reference is preferred where available.

### J. Order payment simulation, subscriptions and entitlements

#### `order_payment_records`

One aggregate order-level mock payment record/obligation—not one payment per supplier/payee.

- `id uuid` (PK); `public_ref text` (UQ); `order_id uuid` (FK, NN); `payment_purpose text` (`ADVANCE`, `BALANCE`, `ADJUSTMENT`); `method_label text` (`UPI_SIMULATED`, `NEFT_SIMULATED`, `RTGS_SIMULATED`); `amount_minor bigint`; `currency char(3)`; `payment_status text` (`CREATED`, `PENDING`, `SIMULATED_SUCCESS`, `SIMULATED_FAILED`, `CANCELLED`, `REFUND_SIMULATED`); `demo_flag boolean` (CHECK true for current scope); `created_by_auth_user_id text`; `created_at`, `updated_at`.
- Aggregate advance is 20% of aggregate goods + allocated freight + explicitly approved charges. No real money moved and no payee split.

#### `order_payment_events`

- `id uuid` (PK); `order_payment_record_id uuid` (FK); `event_type text`; `from_status text`; `to_status text`; `simulated_reference text`; `result_payload jsonb`; `actor_auth_user_id text`; `created_at`.
- Append-only and idempotent. `result_payload` contains only synthetic data.

#### `order_payment_adjustments`

- `id uuid` (PK); `order_id uuid` (FK); `order_payment_record_id uuid` (FK); `adjustment_type text` (`REVISED_ADVANCE_DUE`, `SIMULATED_REFUND`, `ADDITIONAL_AMOUNT_DUE`); `amount_minor bigint`; `reason text`; `related_consignment_id uuid` (FK); `demo_flag boolean` (CHECK true); `created_at`.
- Used when one unloaded consignment is cancelled and the aggregate amount/advance is recalculated. No real refund/collection.

#### `subscription_products`

- `id uuid` (PK); `product_code text` (UQ; `VENDOR_BUSINESS`, `FLEET_OWNER_BUSINESS`); `display_name text`; `subscriber_type text`; `active boolean`; `created_at`, `updated_at`.
- Drivers are not subscriber types. Vendor and fleet-owner business subscriptions are separate product/entitlement contexts even if they use the same demo plan price.

#### `subscription_plans`

- `id uuid` (PK); `plan_code text` (UQ); `display_name text`; `amount_minor bigint` (default/current demo value 89900); `currency char(3)` (`INR`); `billing_interval text` (`MONTH`); `billing_interval_count integer` (1); `demo_flag boolean`; `plan_status text`; `valid_from`, `valid_to`; `created_at`, `updated_at`.
- ₹899/month is the configured mock plan for vendor and fleet-owner business accounts. Production pricing/tax/renewal is not approved. Billing scope for a hybrid business must not be guessed.

#### `subscription_product_plans`

- `subscription_product_id uuid` (PK part, FK); `subscription_plan_id uuid` (PK part, FK); `created_at`.
- Allows the same ₹899 demo plan to be offered to both business subscription products.

#### `subscriptions`

- `id uuid` (PK); `public_ref text` (UQ); `business_id uuid` (FK); `subscription_product_id uuid` (FK); `subscription_plan_id uuid` (FK); `subscriber_type_snapshot text`; `plan_name_snapshot text`; `amount_minor_snapshot bigint`; `currency char(3)`; `interval_snapshot text`; `subscription_status text` (`PENDING`, `ACTIVE`, `PAYMENT_FAILED`, `CANCELLED`, `EXPIRED`, `SUSPENDED`); `starts_at`; `expires_at`; `demo_flag boolean`; `created_at`, `updated_at`.
- Unique active subscription per `(business_id, subscription_product_id)` unless approved policy requires another model. Whether a hybrid business pays once or separately for both capability products remains open.

#### `subscription_transactions`

- `id uuid` (PK); `subscription_id uuid` (FK); `business_id uuid` (FK); `transaction_reference text` (UQ); `purpose text` (`INITIAL`, `RENEWAL`, `ADJUSTMENT`); `method_label text` (`MOCK`); `amount_minor bigint`; `currency char(3)`; `transaction_status text` (`PENDING`, `SIMULATED_SUCCESS`, `SIMULATED_FAILED`, `CANCELLED`); `demo_flag boolean` (CHECK true); `created_at`, `resolved_at`.
- Separate from order payment records. No real gateway/AutoPay/mandate.

#### `entitlement_definitions`

- `id uuid` (PK); `feature_code text` (UQ); `description text`; `subscriber_type text`; `default_policy jsonb`; `active boolean`.

#### `entitlement_grants`

- `id uuid` (PK); `business_id uuid` (FK); `subscription_id uuid` (FK); `entitlement_definition_id uuid` (FK); `entitlement_status text` (`ACTIVE`, `INACTIVE`, `EXPIRED`, `SUSPENDED`); `valid_from`, `valid_to`; `grant_source text`; `created_at`, `updated_at`.
- Vendor confirmed entitlement: active vendor subscription permits new listing publication only. It does not block browsing/purchasing existing listings or accepted orders. Fleet-owner entitlements must not block core dispatch/fleet operations until exact gated feature set is approved.

#### `subscription_events`

- `id uuid` (PK); `subscription_id uuid` (FK); `event_type text`; `from_status text`; `to_status text`; `actor_auth_user_id text`; `event_payload jsonb`; `occurred_at`.
- Append-only activation/expiry/mock payment history.

### K. Notifications, events, integrations and operational records

#### `notifications`

- `id uuid` (PK); `recipient_auth_user_id text` (FK to Better Auth user by application validation); `recipient_business_id uuid` (FK, nullable); `notification_type text`; `title text`; `body text`; `related_resource_type text`; `related_resource_id uuid`; `priority text`; `created_at`; `read_at`; `expires_at`.
- Notification is a signal; fetch the linked canonical resource for current state. Validate recipient relationship before returning.

#### `push_tokens`

- `id uuid` (PK); `auth_user_id text` (FK logically validated); `driver_id uuid` (FK, nullable); `platform text` (`ANDROID`, `IOS`, `WEB`); `provider text`; `push_token_encrypted text`; `device_label text`; `last_seen_at`; `revoked_at`; `created_at`, `updated_at`.
- Encrypt/restrict token; support token rotation/revocation. Do not log token values.

#### `outbox_events`

- `id uuid` (PK); `event_id uuid` (UQ); `aggregate_type text`; `aggregate_id uuid`; `event_type text`; `event_version integer`; `payload jsonb`; `created_at`; `available_at`; `locked_at`; `locked_by text`; `attempt_count integer`; `delivered_at`; `last_error_code text`.
- Insert in the same transaction as the business state transition. Worker claims with row locks/`SKIP LOCKED`; retries with bounded backoff; events must be idempotent. This is the internal durable event handoff, not an external provider queue by itself.

#### `integration_provider_configs` (proposed canonical operational configuration)

- `id uuid` (PK); `provider_code text`; `integration_type text`; `environment text` (`LOCAL`, `DEV`, `STAGING`, `PRODUCTION`); `mode text` (`LIVE`, `SANDBOX`, `DEMO`, `DISABLED`); `enabled boolean`; `config_version integer`; `secret_reference text`; `public_config jsonb`; `capabilities jsonb`; `last_health_status text`; `last_health_checked_at timestamptz`; `created_at`, `updated_at`.
- Unique `(provider_code, integration_type, environment)`.
- `secret_reference` points to a deployment secret name/reference only. Actual API keys, OTP/SMS credentials, certificates, private keys, webhook secrets and database passwords must not be stored here or in any application table. `public_config` holds non-secret values only, such as a region, sender/template identifier, configured timeout or quota threshold.

#### `integration_jobs`

- `id uuid` (PK); `provider_config_id uuid` (FK, nullable for internal/demo adapters); `provider_code text`; `integration_type text`; `environment text`; `mode text`; `related_resource_type text`; `related_resource_id uuid`; `job_status text` (`PENDING`, `RUNNING`, `SUCCEEDED`, `FAILED`, `RETRY_WAIT`, `UNAVAILABLE`, `DEMO`); `provider_reference text`; `request_correlation_id text`; `idempotency_key text`; `attempt_count integer`; `next_attempt_at`; `locked_at`; `locked_by text`; `last_error_code text`; `safe_result jsonb`; `created_at`, `updated_at`, `completed_at`.
- No provider secret or unnecessary raw response in database. Keep raw snapshots only when justified and privacy-reviewed. Commands sent externally must carry an idempotency key where the provider supports it; where it does not, VT must reconcile status before retrying an uncertain command.

#### `integration_job_attempts` (proposed canonical attempt history)

- `id uuid` (PK); `integration_job_id uuid` (FK); `attempt_number integer`; `started_at timestamptz`; `finished_at timestamptz`; `http_status integer`; `provider_request_id text`; `outcome text`; `safe_error_code text`; `safe_error_summary text`; `duration_ms integer`; `request_hash text`; `response_hash text`; `created_at`.
- Unique `(integration_job_id, attempt_number)`. Do not store unredacted authorization headers, OTP values, Aadhaar data, private document bytes or payment credentials. Store a redacted payload snapshot only when a specific troubleshooting/audit requirement has been approved.

#### `provider_event_receipts`

- `id uuid` (PK); `provider_code text`; `provider_account_key text`; `provider_event_id text`; `event_type text`; `received_at`; `signature_status text` (`NOT_REQUIRED`, `VERIFIED`, `FAILED`, `UNKNOWN`); `processed_at`; `processing_status text` (`RECEIVED`, `QUEUED`, `PROCESSED`, `DUPLICATE`, `REJECTED`, `FAILED`); `payload_hash text`; `safe_metadata jsonb`; `failure_reason_code text`.
- Unique `(provider_code, provider_account_key, provider_event_id)` when provider supplies a stable event ID. This is the idempotent webhook/event receipt ledger. Do not process an unverified callback as a domain state transition.

#### `audit_events`

- `id uuid` (PK); `actor_auth_user_id text`; `actor_business_id uuid` (FK, nullable); `actor_driver_id uuid` (FK, nullable); `action_code text`; `resource_type text`; `resource_id uuid`; `outcome text`; `reason_code text`; `request_id text`; `before_version integer`; `after_version integer`; `occurred_at`; `safe_metadata jsonb`.
- Append-only; no platform-admin console is implied. Relevant parties may see permitted activity history; global audit administration is not part of the product.

#### `idempotency_records`

- `id uuid` (PK); `actor_auth_user_id text`; `operation_scope text`; `idempotency_key text`; `request_hash text`; `response_status integer`; `response_body jsonb`; `resource_type text`; `resource_id uuid`; `created_at`; `expires_at`.
- Unique `(actor_auth_user_id, operation_scope, idempotency_key)`. Avoid storing sensitive data in cached response body; use a bounded retention period.

#### `support_requests`

- `id uuid` (PK); `public_ref text` (UQ); `business_id uuid` (FK); `created_by_auth_user_id text`; `related_order_id uuid` (FK, nullable); `topic text`; `message text`; `support_status text`; `created_at`, `updated_at`, `closed_at`.
- Only implement if configured support ownership/contact is real; do not invent SLA or staffed emergency coverage.

## 6.5 Relationship model and ER diagrams

### 6.5.1 Identity and business relationships

```mermaid
erDiagram
  BETTER_AUTH_USER ||--o| PROFILES : maps_to
  BETTER_AUTH_USER ||--o{ BUSINESS_MEMBERSHIPS : member_of
  BUSINESSES ||--o{ BUSINESS_MEMBERSHIPS : has
  BUSINESSES ||--o{ BUSINESS_CAPABILITIES : supports
  BUSINESSES ||--o{ BUSINESS_ADDRESSES : has
  BUSINESSES ||--o{ DRIVERS : provisions
  DRIVERS ||--o{ DRIVER_BUSINESS_ASSOCIATIONS : associated_with
  DRIVERS ||--o{ DRIVER_ACTIVATION_CODES : receives
  DRIVERS ||--o{ DRIVER_SESSIONS : authenticates
  BUSINESSES ||--o{ VEHICLES : owns
  VEHICLES ||--o{ VEHICLE_EQUIPMENT : has
  VEHICLES ||--o{ VEHICLE_VERIFICATION_CASES : verified_by
```

### 6.5.2 Catalogue, procurement and orders

```mermaid
erDiagram
  BUSINESSES ||--o{ PRODUCT_LOTS : publishes
  PRODUCT_CATALOGUE_ITEMS ||--o{ PRODUCT_LOTS : classifies
  COMMODITIES ||--o{ PRODUCT_LOTS : describes
  PRODUCT_LOTS ||--o{ PRODUCT_LOT_PACKAGES : packed_as
  PRODUCT_LOTS ||--o{ LISTING_PRICE_VERSIONS : priced_by
  MARKET_PRICE_SOURCES ||--o{ MARKET_PRICE_OBSERVATIONS : supplies
  COMMODITIES ||--o{ MARKET_PRICE_OBSERVATIONS : observed_for
  PRODUCT_LOTS ||--o{ OFFERS : receives
  OFFERS ||--o{ OFFER_VERSIONS : versioned_as
  RFQS ||--o{ RFQ_ITEMS : contains
  RFQS ||--o{ RFQ_BIDS : receives
  RFQ_BIDS ||--o{ RFQ_BID_ITEMS : quotes
  BUSINESSES ||--o{ ORDERS : buys
  ORDERS ||--o{ ORDER_ITEMS : contains
  ORDERS ||--o{ CONSIGNMENTS : groups
  CONSIGNMENTS ||--o{ CONSIGNMENT_ITEMS : contains
  ORDERS ||--o{ ORDER_TERMS_VERSIONS : snapshots
  ORDERS ||--o{ ORDER_EVENTS : emits
```

### 6.5.3 Fleet, dispatch, trips and pooling

```mermaid
erDiagram
  BUSINESSES ||--o{ TRANSPORT_REQUESTS : receives
  CONSIGNMENTS ||--o{ TRANSPORT_REQUESTS : requests
  TRANSPORT_PLANS ||--o{ TRANSPORT_PLAN_TRIPS : groups
  TRIPS ||--o{ TRANSPORT_PLAN_TRIPS : belongs_to
  TRIPS ||--o{ TRIP_VEHICLE_SEGMENTS : uses_vehicle_over_trip
  VEHICLES ||--o{ TRIP_VEHICLE_SEGMENTS : operates_segment
  TRIPS ||--o{ ROUTE_STOPS : has
  ROUTE_STOPS ||--o{ ROUTE_LEGS : starts_or_ends
  TRIP_VEHICLE_SEGMENTS ||--o{ ROUTE_LEGS : assigned_to_segment
  TRIPS ||--o{ TRIP_CONSIGNMENTS : carries
  CONSIGNMENTS ||--o{ TRIP_CONSIGNMENTS : assigned_to
  ROUTE_LEGS ||--o{ TRIP_LEG_CONSIGNMENTS : carries
  TRIP_CONSIGNMENTS ||--o{ TRIP_LEG_CONSIGNMENTS : occupies
  VEHICLES ||--o{ VEHICLE_CAPACITY_RESERVATIONS : reserves
  ROUTE_LEGS ||--o{ VEHICLE_CAPACITY_RESERVATIONS : for_leg
  TRIPS ||--o{ DRIVER_ASSIGNMENTS : assigned
  DRIVERS ||--o{ DRIVER_ASSIGNMENTS : drives
  VEHICLES ||--o{ DRIVER_ASSIGNMENTS : uses
  TRIPS ||--o{ TRIP_EVENTS : records
  TRIPS ||--o{ LOAD_EVENTS : loads
```

### 6.5.4 Commercial, finance, documents and events

```mermaid
erDiagram
  ORDERS ||--o{ ORDER_PAYMENT_RECORDS : has_aggregate_mock_payment
  ORDER_PAYMENT_RECORDS ||--o{ ORDER_PAYMENT_EVENTS : records
  ORDERS ||--o{ ORDER_PAYMENT_ADJUSTMENTS : adjusts
  BUSINESSES ||--o{ SUBSCRIPTIONS : subscribes
  SUBSCRIPTION_PRODUCTS ||--o{ SUBSCRIPTIONS : product
  SUBSCRIPTION_PLANS ||--o{ SUBSCRIPTIONS : plan
  SUBSCRIPTIONS ||--o{ SUBSCRIPTION_TRANSACTIONS : records
  SUBSCRIPTIONS ||--o{ ENTITLEMENT_GRANTS : grants
  CONSIGNMENTS ||--o{ CONSIGNMENT_DOCUMENTS : has_individual_documents
  DOCUMENTS ||--o{ CONSIGNMENT_DOCUMENTS : referenced_by
  TRIPS ||--o{ TRIP_DOCUMENTS : has_trip_documents
  DOCUMENTS ||--o{ TRIP_DOCUMENTS : referenced_by
  TRIP_DOCUMENTS ||--o{ TRIP_MANIFEST_ITEMS : contains
  CONSIGNMENT_DOCUMENTS ||--o{ TRIP_MANIFEST_ITEMS : grouped_into
  TRIPS ||--o{ INCIDENTS : may_have
  INCIDENTS ||--o{ INCIDENT_UPDATES : updated_by
  OUTBOX_EVENTS ||--o{ INTEGRATION_JOBS : may_trigger
```

## 6.6 Relationship and cardinality rules

| Relationship                       | Cardinality/rule                                                                                                                |
| ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Better Auth user → profile         | 1:0..1; every application actor that uses business features has one profile.                                                    |
| User ↔ business                    | Many-to-many through active/historic `business_memberships`.                                                                    |
| Business → capabilities            | One-to-many; one business can buy, sell and operate a fleet.                                                                    |
| Business → driver                  | One-to-many via `driver_business_associations`; preserve historic association.                                                  |
| Business → vehicle                 | One-to-many; vehicle has one current owning fleet business unless a formal transfer process changes it.                         |
| Business → listing/lot             | One-to-many; listing belongs to seller business.                                                                                |
| Order → order items                | One-to-many; aggregate buyer order may include multiple sellers.                                                                |
| Order → consignments               | One-to-many; each consignment is supplier/physical-shipment scoped.                                                             |
| Order item ↔ consignment           | Many-to-many through `consignment_items`; allocated quantities cannot exceed accepted order-item quantity.                      |
| Consignment ↔ trip                 | Many-to-many over time through `trip_consignments`; a consignment may be moved/reassigned only through controlled plan changes. |
| Trip → route stops/legs            | One-to-many; ordered route legs connect route stops.                                                                            |
| Trip consignment ↔ route leg       | Many-to-many through `trip_leg_consignments`; authoritative list of cargo physically aboard each leg.                           |
| Trip → assignment                  | One-to-many history, but only one current active assignment for a trip.                                                         |
| Driver ↔ vehicle                   | Association may be many-to-many over time; trip assignment is the authoritative vehicle/driver pairing for a particular trip.   |
| Order → order payment              | One-to-many payment obligations/events over time; current demo advance is one aggregate record and is not split per payee.      |
| Business → subscription            | One-to-many history; one active subscription per business/product unless approved commercial rules require another structure.   |
| Consignment → individual documents | One-to-many; separate individual invoices/e-way bills as applicable.                                                            |
| Trip → consolidated manifest       | One-to-many history; each manifest groups constituent individual documents but does not replace them.                           |

## 6.7 Status and enum catalogue

The exact names must be aligned with the UI and PRD before OpenAPI/DDL lock. These are canonical proposed values, not a license for clients to submit arbitrary statuses.

| Domain               | Proposed values                                                                                                                                                       |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Business             | `PENDING`, `ACTIVE`, `SUSPENDED`, `CLOSED`                                                                                                                            |
| Membership           | `INVITED`, `ACTIVE`, `SUSPENDED`, `REVOKED`                                                                                                                           |
| Driver               | `INVITED`, `PENDING_ACTIVATION`, `ACTIVE`, `SUSPENDED`, `DEACTIVATED`                                                                                                 |
| Driver KYC           | `NOT_STARTED`, `PENDING`, `VERIFIED`, `REJECTED`, `MANUAL_REVIEW`, `UNAVAILABLE`, `DEMO`                                                                              |
| Vehicle availability | `AVAILABLE`, `UNAVAILABLE`, `RESERVED`, `IN_SERVICE`, `RETIRED`                                                                                                       |
| Listing              | `DRAFT`, `PUBLISHED`, `PAUSED`, `SOLD_OUT`, `EXPIRED`, `ARCHIVED`                                                                                                     |
| Offer                | `DRAFT`, `OPEN`, `COUNTERED`, `ACCEPTED`, `REJECTED`, `WITHDRAWN`, `EXPIRED`                                                                                          |
| Order                | `DRAFT`, `PLACED`, `AWAITING_CONFIRMATION`, `CONFIRMED`, `FULFILMENT_IN_PROGRESS`, `PARTIALLY_DELIVERED`, `DELIVERED`, `CANCELLED`, `CLOSED`                          |
| Consignment          | `PENDING`, `READY`, `TRANSPORT_REQUESTED`, `ASSIGNED`, `LOADING`, `LOADED`, `IN_TRANSIT`, `PARTIALLY_DELIVERED`, `DELIVERED`, `CANCELLED_BEFORE_LOADING`, `EXCEPTION` |
| Transport request    | `PENDING_OWNER_REVIEW`, `ACCEPTED`, `REJECTED`, `ASSIGNMENT_PENDING`, `ASSIGNED`, `CANCELLED`, `EXPIRED`                                                              |
| Trip                 | `PLANNED`, `ASSIGNMENT_PENDING`, `ASSIGNED`, `ACKNOWLEDGED`, `IN_PROGRESS`, `DELAYED`, `ARRIVED`, `COMPLETED`, `CANCELLED`, `EXCEPTION`                               |
| Assignment           | `PENDING_ACKNOWLEDGEMENT`, `ACKNOWLEDGED`, `REASSIGNMENT_PENDING`, `REPLACED`, `COMPLETED`, `CANCELLED`, `TIMED_OUT`                                                  |
| Reservation          | `HELD`, `COMMITTED`, `RELEASED`, `EXPIRED`, `CONFLICTED`                                                                                                              |
| Document             | `DRAFT`, `PENDING`, `VALID`, `EXPIRED`, `CANCELLED`, `REJECTED`, `DEMO`, `UNAVAILABLE`                                                                                |
| Payment simulation   | `CREATED`, `PENDING`, `SIMULATED_SUCCESS`, `SIMULATED_FAILED`, `CANCELLED`, `REFUND_SIMULATED`                                                                        |
| Subscription         | `PENDING`, `ACTIVE`, `PAYMENT_FAILED`, `CANCELLED`, `EXPIRED`, `SUSPENDED`                                                                                            |
| Incident             | `OPEN`, `AWAITING_RESPONSE`, `UNDER_REVIEW`, `RESOLUTION_PROPOSED`, `MUTUALLY_RESOLVED`, `ESCALATED`, `CLOSED`                                                        |
| Integration job      | `PENDING`, `RUNNING`, `SUCCEEDED`, `FAILED`, `RETRY_WAIT`, `UNAVAILABLE`, `DEMO`                                                                                      |

Do not make `DELAYED` a mutually exclusive terminal trip status if delay is better represented as an exception/event flag while the trip remains `IN_PROGRESS`. Finalize that point with the UI state model.

## 6.8 Critical constraints, indexes and concurrency controls

### 6.8.1 Mandatory constraints

- All core entities have UUID PKs and unique public refs where exposed.
- `business_memberships` unique on active `(business_id, auth_user_id)`.
- `profiles.auth_user_id` unique and FK to Better Auth user.
- `drivers.auth_user_id` unique when linked; activation code hash not raw code.
- One active VT driver session per driver (partial unique index).
- Listing price versions unique by lot/version; seller price-change counter cannot exceed 2 per IST day.
- `order_terms_versions` unique by order/version and immutable after acceptance.
- Consignment item allocation cannot exceed order item accepted quantity.
- One active assignment per trip; no overlapping active reservation for a vehicle or driver.
- `trip_leg_consignments` unique per route-leg/trip-consignment pair.
- Vehicle payload/volume and package fit are positive/non-negative and validated independently.
- Freight allocation shares reconcile exactly to route-leg costs, including deterministic paise rounding remainder.
- `order_payment_records.demo_flag = true` in current scope; methods must be simulated labels only.
- Subscription transactions must carry `demo_flag = true` in current scope and use purpose-specific records separate from order payments.
- `verification_cases` must reference exactly one verified subject (business, driver or vehicle).
- Documents/evidence and accepted order/trip records are not hard-deleted through ordinary user operations.

### 6.8.2 Recommended indexes

| Table                           | Index                                                                                                                                                            |
| ------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `business_memberships`          | `(auth_user_id, membership_status)`; `(business_id, membership_status)`                                                                                          |
| `business_capabilities`         | `(capability_code, status)`                                                                                                                                      |
| `drivers`                       | `(phone_e164)`; `(created_by_business_id, driver_status)`                                                                                                        |
| `driver_sessions`               | Partial unique `(driver_id) WHERE is_active AND revoked_at IS NULL`; `(auth_session_id)`                                                                         |
| `vehicles`                      | `(owner_business_id, availability_status)`; unique normalized registration per required scope                                                                    |
| `product_lots`                  | `(seller_business_id, listing_status, updated_at DESC)`; category/unit/origin filter indexes                                                                     |
| `listing_price_versions`        | Unique `(product_lot_id, version_number)`; `(seller_business_id, created_at DESC)`                                                                               |
| `market_price_observations`     | `(commodity_id, market_location_id, observed_on DESC)`; `(source_id, retrieved_at DESC)`                                                                         |
| `orders`                        | `(buyer_business_id, created_at DESC)`; `(order_status, created_at DESC)`                                                                                        |
| `order_participants`            | `(business_id, order_id)` unique per participant role                                                                                                            |
| `consignments`                  | `(order_id, consignment_status)`; `(seller_business_id, consignment_status)`                                                                                     |
| `transport_requests`            | `(target_fleet_business_id, request_status, created_at DESC)`                                                                                                    |
| `trips`                         | `(owner_business_id, trip_status, planned_start_at)`; `(vehicle_id, planned_start_at)`                                                                           |
| `route_stops`                   | Unique `(trip_id, stop_sequence)`                                                                                                                                |
| `route_legs`                    | Unique `(trip_id, leg_sequence)`                                                                                                                                 |
| `trip_leg_consignments`         | Unique `(route_leg_id, trip_consignment_id)`                                                                                                                     |
| `vehicle_capacity_reservations` | `(vehicle_id, route_leg_id, reservation_status)`; `(consignment_id, reservation_status)`                                                                         |
| `driver_assignments`            | `(driver_id, assignment_status, assigned_at DESC)`; `(vehicle_id, assignment_status, assigned_at DESC)`                                                          |
| `trip_events`                   | `(trip_id, created_at DESC)`; unique actor/client operation ID when present                                                                                      |
| `location_pings`                | `(trip_id, captured_at DESC)`; spatial GiST index only if needed                                                                                                 |
| `incidents`                     | `(order_id, incident_status, created_at DESC)`; `(trip_id, created_at DESC)`                                                                                     |
| `notifications`                 | `(recipient_auth_user_id, read_at, created_at DESC)`                                                                                                             |
| `outbox_events`                 | `(delivered_at, available_at)` or partial pending-work index; claim with `FOR UPDATE SKIP LOCKED`                                                                |
| `integration_provider_configs`  | Unique `(provider_code, integration_type, environment)`; `(enabled, environment, mode)`                                                                          |
| `integration_jobs`              | `(job_status, next_attempt_at)`; `(provider_code, provider_reference)`; `(provider_config_id, created_at desc)`; unique/partial idempotency key where applicable |
| `integration_job_attempts`      | `(integration_job_id, attempt_number)` unique; `(started_at desc)` for operational review                                                                        |
| `provider_event_receipts`       | Unique `(provider_code, provider_account_key, provider_event_id)`; `(processing_status, received_at)`                                                            |
| `audit_events`                  | `(resource_type, resource_id, occurred_at DESC)`; `(actor_auth_user_id, occurred_at DESC)`                                                                       |

Add indexes only after reviewing actual query patterns and `EXPLAIN (ANALYZE, BUFFERS)` results. Avoid redundant indexes on every FK if another composite index already covers the access path.

### 6.8.3 Atomic assignment and reservation rules

A candidate list is not a reservation. At owner confirmation, run one database transaction that:

1. Locks or version-checks the request/plan and candidate resources.
2. Validates owner authority and current assignment/request state.
3. Recomputes vehicle payload, volume and dimension compatibility on every route leg.
4. Validates cargo/body/equipment and timing constraints.
5. Checks active vehicle and driver time reservations for overlap.
6. Checks private capacity and platform/other committed reservations.
7. Inserts/updates capacity reservations, trip/assignment and assignment history.
8. Inserts the audit and outbox event in the same transaction.
9. Commits all or rolls back all with a specific `409` conflict code.

An implementation may use `tstzrange` + GiST exclusion constraints with `btree_gist` for active vehicle and driver time reservations, plus application/domain checks for per-leg capacity. Validate that the selected Supabase PostgreSQL environment supports the required extension and predicate syntax before migration.

### 6.8.4 Better Auth and RLS strategy

Because Better Auth is not Supabase Auth, do **not** write RLS policies that assume `auth.uid()` returns the Better Auth identity. Supabase RLS policies commonly use Supabase JWT claims; those claims are not automatically populated by Better Auth.

Recommended initial security model:

- All application clients call Express; they do not directly query privileged `app` tables through Supabase Data API.
- Express validates Better Auth session and VT memberships/driver associations before every protected operation.
- The backend uses a dedicated database role with only the required schema/table/function permissions. Do not use a connection that bypasses RLS for every ordinary request unless explicitly reviewed and justified.
- If RLS defense-in-depth is enabled for backend database calls, establish a transaction-local trusted actor context (for example, a validated Better Auth user ID and active business scope) inside a server-owned transaction wrapper, then use narrowly scoped RLS policies that read that context. Never allow browsers/mobile clients to set this context directly.
- Do not expose `better_auth` through PostgREST. Do not put Better Auth credentials/tables in `public`.
- Test cross-business denial, driver-to-other-driver denial and session replacement. Run RLS tests with the actual backend database role, not only with an owner/service role.

This bridge is a Phase 0 security spike. Until it has been proven, Express authorization is the mandatory enforcement boundary and direct client database access is disabled.

### 6.8.5 Realtime boundary with Better Auth

Supabase Realtime private-channel authorization commonly relies on Supabase Auth JWT context. Better Auth sessions do not automatically provide `auth.uid()` or a Supabase Auth JWT. Therefore, do not assume private Supabase Realtime channels are secured merely because the user is authenticated with Better Auth. Initial approach: notifications are persisted in `app.notifications`; clients retrieve them through Express and may poll/revalidate. Add backend-mediated realtime or a reviewed Better Auth→Realtime JWT bridge only after a security spike proves identity/authorization end to end.

### 6.8.6 Resource access matrix (policy design input)

| Data family                             | Who may read                                                                                                  | Who may mutate                                                                                | Important restriction                                                                                               |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `profiles`                              | The profile owner; limited display fields to authorized related users                                         | Profile owner for whitelisted fields; backend for protected fields                            | Phone/auth identity changes are handled by Better Auth's verified flow.                                             |
| `businesses`, addresses, capabilities   | Active business members; limited public display fields where approved                                         | Authorized business owner/manager; backend for verification state                             | No cross-business private contact or verification data.                                                             |
| `business_memberships`                  | Active members with relevant management permission                                                            | Business owner/manager or controlled invitation flow                                          | No global platform-admin role. A user cannot grant themselves membership.                                           |
| Driver profile/session/activation       | Driver for own profile/session; associated fleet owner for permitted operational profile fields               | Fleet owner provisions/updates; backend owns activation/session state                         | Driver cannot self-create or access another fleet's drivers. Activation hash and session tokens are never returned. |
| Vehicles and vehicle documents          | Owning fleet business; authorized counterparties see only approved summary                                    | Fleet owner for editable specs/status; backend/provider for verification state                | Private RC files never become public listing data. Availability cannot override hard reservations.                  |
| Product lots/listings                   | Public/eligible buyers for published fields; seller business for full details                                 | Seller membership for own lot; backend validates entitlement and price-limit counter          | Draft/paused listings and internal stock data are not public.                                                       |
| Market price observations               | Public or authenticated users according to licence/terms                                                      | Data adapter/backend only                                                                     | Preserve source/freshness; never make benchmark an accepted seller price.                                           |
| Offers/RFQs                             | Exact participants and authorized business memberships                                                        | Offer/RFQ participants within allowed state transitions                                       | Cannot inspect competitor bids/private offers.                                                                      |
| Orders/items/consignments               | Buyer and recorded order participants; each seller sees its own relevant consignment/item fields              | Buyer/seller only for explicitly permitted actions; backend owns totals and state transitions | Avoid exposing another supplier's unrelated line pricing or private details.                                        |
| Freight plans/estimates/allocations     | Relevant buyer, seller participant and assigned fleet owner for permitted breakdown                           | Backend calculation service; owner can accept quote/plan within policy                        | Calculation snapshots are immutable; no client-supplied price/allocations.                                          |
| Fleet requests/reservations/assignments | Target fleet owner; assigned driver sees only own trip slice; order participants see permitted progress       | Fleet owner commands assignment; backend validates and commits                                | No driver self-allocation; no unrelated fleet visibility.                                                           |
| Trips/events/locations                  | Assigned driver own trip; fleet owner for its fleet trips; order participants get approved public progress    | Driver may submit permitted events; owner may reassign; backend controls state machine        | Precise location has purpose-limited access and retention; do not expose fleet-wide GPS to vendors.                 |
| Evidence/documents                      | Parties with a legitimate link to the order/trip/verification case                                            | Authorized uploader; backend controls link/verification state                                 | Private buckets, scoped signed access and access logging.                                                           |
| Payments/subscriptions                  | Buyer/order participants for aggregate order payment state; business owner/finance roles for its subscription | Backend simulation service; authorized business manager starts subscription                   | No real-money state, no payee split, no raw bank/card credentials.                                                  |
| Incidents/disputes                      | Involved order/trip parties                                                                                   | Authorized parties submit evidence/responses; backend records transitions                     | No automated liability decision or platform-admin adjudication.                                                     |
| Notifications                           | Recipient only; authorized related-resource link                                                              | Backend creates; recipient marks read                                                         | Notification is not the source of truth.                                                                            |
| Outbox/integration/audit/idempotency    | Backend workers and restricted operational roles only                                                         | Backend/worker only                                                                           | No end-user listing of global internal infrastructure events.                                                       |

The access matrix is a policy blueprint. Each table still needs concrete SQL grants and RLS policies or an explicit backend-only/non-exposed designation. Test with a non-owner application DB role and with real Better Auth actor context.

## 6.9 Data lifecycle and deletion policy

| Data class                             | Lifecycle rule                                                                                                                                                                                      |
| -------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Auth identities/sessions               | Better Auth lifecycle; revoke sessions before deactivation/deletion where required.                                                                                                                 |
| Business/member/driver/vehicle records | Prefer status/archive/association end dates; retain references required by accepted orders/trips.                                                                                                   |
| Listings and price versions            | Listing can pause/archive; historical price versions remain immutable.                                                                                                                              |
| Orders/terms/payment simulations       | Do not hard-delete after placement; use status and append-only events.                                                                                                                              |
| Reservations/assignments               | Release/expire with timestamp and reason; keep assignment history.                                                                                                                                  |
| Location pings                         | Purpose-limited retention and access; production retention duration is an open privacy decision. Do not retain indefinitely by default.                                                             |
| KYC/RC documents                       | Private storage and restricted access; retention/deletion must follow provider, legal and consent requirements. Avoid raw Aadhaar storage where provider-hosted/limited reference flow is possible. |
| Trip photos/evidence                   | Keep private; retention based on dispute, contract and legal requirements to be reviewed.                                                                                                           |
| Outbox/provider jobs                   | Retain operational metadata long enough for diagnosis/retry; redact sensitive payloads.                                                                                                             |
| Audit events                           | Append-only with access restricted to relevant operational/legal need; no platform-admin UI implied.                                                                                                |

## 6.10 Proposed migration order for the database

This is the schema dependency sequence. Each item becomes one or more reviewed SQL migrations; it is not a single giant migration.

| Migration set | Creates/changes                                                                                            | Depends on                                               |
| ------------- | ---------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- |
| `db-000`      | Extensions, `app` schema, roles/grants, common timestamps/reference sequence helpers                       | Supabase project and PostgreSQL version check            |
| `db-001`      | Better Auth-generated schema in `better_auth`; phone plugin fields; schema validation                      | Better Auth pinned version, connection and plugin config |
| `db-002`      | Profiles, businesses, capabilities, memberships, addresses, base verification cases/events                 | `db-001`                                                 |
| `db-003`      | Driver profiles, business associations, activation codes, driver session registry                          | `db-002`                                                 |
| `db-004`      | Units/conversions, commodity/product/packaging and vehicle reference catalogues                            | `db-000`                                                 |
| `db-005`      | Locations, corridors, rate cards and versioned configuration                                               | `db-004`                                                 |
| `db-006`      | Media assets, file metadata and private storage access metadata                                            | `db-002`                                                 |
| `db-007`      | Product lots, packages, images, price versions/counters, market observations                               | `db-004`, `db-006`                                       |
| `db-008`      | Offers, offer versions, RFQs and bids                                                                      | `db-007`                                                 |
| `db-009`      | Carts, orders, participants, items, consignments, terms versions, events, readiness                        | `db-007`, `db-008`                                       |
| `db-010`      | Inventory reservations/movements if approved                                                               | `db-009` plus stock policy                               |
| `db-011`      | Vehicles, equipment, availability, vehicle/document/verification links                                     | `db-002`, `db-004`, `db-006`                             |
| `db-012`      | Freight estimates, estimate legs, allocations                                                              | `db-005`, `db-009`, `db-011`                             |
| `db-013`      | Transport requests, plans, trips, vehicle segments, stops/legs, consignment-trip/leg mapping               | `db-009`, `db-011`, `db-012`                             |
| `db-014`      | Capacity reservations, driver assignments, time reservations, history/reassignment                         | `db-003`, `db-011`, `db-013`                             |
| `db-015`      | Trip events, load events, quantities, evidence, delivery confirmations, locations                          | `db-006`, `db-013`, `db-014`                             |
| `db-016`      | Documents, consignment/trip links, manifests, change requests, verification events                         | `db-006`, `db-011`, `db-015`                             |
| `db-017`      | Order payment simulations and adjustments                                                                  | `db-009`                                                 |
| `db-018`      | Subscription products/plans, subscriptions, transactions, entitlement definitions/grants                   | `db-002`                                                 |
| `db-019`      | Incidents/updates/evidence links, notifications, push tokens, audit, outbox, idempotency, integration jobs | Relevant domain migrations                               |
| `db-020`      | Final RLS, grants, helper functions, constraint validation and indexes                                     | All approved application tables                          |

Do not create all tables before product contracts are stable. Use this order to reduce dependency churn. For each migration: apply locally, seed test fixtures, run SQL tests/advisors, inspect RLS, review data diff, commit, then deploy to shared/staging environments.

## 6.11 Core PostgreSQL DDL skeleton (reviewable starting point)

The following SQL is a structural starting point for the most integrity-sensitive VT tables. It is not a substitute for the table dictionary above, Better Auth's own generated SQL, or the ordered migration plan. Review naming, enums/checks, FK delete behaviour, indexes, grants and RLS against the actual repository before running it. Do not run it directly against a shared/production database.

```sql
create schema if not exists app;

-- Better Auth owns and generates the `better_auth` schema/tables.
-- Do not create Better Auth tables from this application DDL.

create table app.profiles (
  auth_user_id text primary key references better_auth.user(id) on delete restrict,
  display_name text not null,
  avatar_media_id uuid,
  locale text not null default 'en-IN',
  timezone text not null default 'Asia/Kolkata',
  profile_status text not null default 'ACTIVE',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_status_ck check (profile_status in ('ACTIVE','RESTRICTED','DEACTIVATED'))
);

create table app.businesses (
  id uuid primary key default gen_random_uuid(),
  public_ref text not null unique,
  business_name text not null,
  legal_name text,
  business_type text not null default 'UNKNOWN',
  primary_phone_e164 text,
  primary_email text,
  gstin text,
  business_status text not null default 'PENDING',
  verification_status text not null default 'UNVERIFIED',
  created_by_auth_user_id text not null references better_auth.user(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz,
  constraint businesses_status_ck check (business_status in ('PENDING','ACTIVE','SUSPENDED','CLOSED'))
);

create table app.business_capabilities (
  business_id uuid not null references app.businesses(id) on delete restrict,
  capability_code text not null,
  status text not null default 'ACTIVE',
  enabled_at timestamptz not null default now(),
  primary key (business_id, capability_code),
  constraint business_capability_code_ck check (capability_code in ('BUYER','SELLER','FLEET_OPERATOR'))
);

create table app.business_memberships (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references app.businesses(id) on delete restrict,
  auth_user_id text not null references better_auth.user(id) on delete restrict,
  membership_role text not null,
  membership_status text not null default 'INVITED',
  invited_by_auth_user_id text,
  invited_at timestamptz,
  accepted_at timestamptz,
  starts_at timestamptz,
  ends_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint business_membership_status_ck check (membership_status in ('INVITED','ACTIVE','SUSPENDED','REVOKED'))
);
create unique index business_membership_active_uq
  on app.business_memberships (business_id, auth_user_id)
  where membership_status = 'ACTIVE';

create table app.drivers (
  id uuid primary key default gen_random_uuid(),
  public_ref text not null unique,
  auth_user_id text unique,
  full_name text not null,
  phone_e164 text not null,
  driver_status text not null default 'PENDING_ACTIVATION',
  kyc_status text not null default 'NOT_STARTED',
  created_by_business_id uuid not null references app.businesses(id) on delete restrict,
  created_by_auth_user_id text not null references better_auth.user(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz,
  constraint driver_status_ck check (driver_status in ('INVITED','PENDING_ACTIVATION','ACTIVE','SUSPENDED','DEACTIVATED'))
);
create index drivers_owner_status_idx on app.drivers (created_by_business_id, driver_status);

create table app.driver_activation_codes (
  id uuid primary key default gen_random_uuid(),
  driver_id uuid not null references app.drivers(id) on delete restrict,
  business_id uuid not null references app.businesses(id) on delete restrict,
  code_hash bytea not null,
  issued_by_auth_user_id text not null references better_auth.user(id) on delete restrict,
  issued_at timestamptz not null default now(),
  expires_at timestamptz not null,
  consumed_at timestamptz,
  revoked_at timestamptz,
  attempt_count integer not null default 0,
  max_attempts integer not null,
  last_attempt_at timestamptz,
  constraint driver_activation_expiry_ck check (expires_at > issued_at),
  constraint driver_activation_attempts_ck check (attempt_count >= 0 and max_attempts > 0)
);
create unique index driver_activation_one_open_uq
  on app.driver_activation_codes (driver_id)
  where consumed_at is null and revoked_at is null;

create table app.driver_sessions (
  id uuid primary key default gen_random_uuid(),
  driver_id uuid not null references app.drivers(id) on delete restrict,
  auth_user_id text not null references better_auth.user(id) on delete restrict,
  auth_session_id text,
  client_session_id text not null,
  device_id_hash text,
  device_platform text,
  issued_at timestamptz not null default now(),
  last_seen_at timestamptz,
  revoked_at timestamptz,
  revocation_reason text,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
create unique index driver_one_active_session_uq
  on app.driver_sessions (driver_id)
  where is_active and revoked_at is null;
create unique index driver_session_client_id_uq
  on app.driver_sessions (client_session_id);

create table app.product_lots (
  id uuid primary key default gen_random_uuid(),
  public_ref text not null unique,
  seller_business_id uuid not null references app.businesses(id) on delete restrict,
  catalogue_item_id uuid,
  commodity_id uuid,
  title text not null,
  description text,
  origin_location_id uuid,
  asking_price_minor bigint not null,
  currency char(3) not null default 'INR',
  price_unit_id uuid not null,
  minimum_order_qty numeric(18,4) not null,
  available_qty numeric(18,4),
  quantity_unit_id uuid not null,
  listing_status text not null default 'DRAFT',
  valid_until timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz,
  constraint product_lot_price_ck check (asking_price_minor >= 0),
  constraint product_lot_min_qty_ck check (minimum_order_qty > 0),
  constraint product_lot_available_qty_ck check (available_qty is null or available_qty >= 0)
);
create index product_lots_seller_status_idx
  on app.product_lots (seller_business_id, listing_status, updated_at desc);

create table app.orders (
  id uuid primary key default gen_random_uuid(),
  public_ref text not null unique,
  buyer_business_id uuid not null references app.businesses(id) on delete restrict,
  order_status text not null default 'DRAFT',
  currency char(3) not null default 'INR',
  goods_subtotal_minor bigint not null default 0,
  freight_total_minor bigint not null default 0,
  approved_charges_minor bigint not null default 0,
  order_total_minor bigint not null default 0,
  advance_due_minor bigint not null default 0,
  balance_due_minor bigint not null default 0,
  current_terms_version integer not null default 0,
  version integer not null default 1,
  placed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  cancelled_at timestamptz,
  constraint order_amounts_nonnegative_ck check (
    goods_subtotal_minor >= 0 and freight_total_minor >= 0 and
    approved_charges_minor >= 0 and order_total_minor >= 0 and
    advance_due_minor >= 0 and balance_due_minor >= 0
  ),
  constraint order_total_reconcile_ck check (
    order_total_minor = goods_subtotal_minor + freight_total_minor + approved_charges_minor
  ),
  constraint order_advance_balance_ck check (
    advance_due_minor + balance_due_minor = order_total_minor
  )
);

create table app.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references app.orders(id) on delete restrict,
  seller_business_id uuid not null references app.businesses(id) on delete restrict,
  product_lot_id uuid references app.product_lots(id) on delete set null,
  product_name_snapshot text not null,
  specification_snapshot jsonb not null default '{}'::jsonb,
  quantity numeric(18,4) not null,
  unit_id uuid not null,
  unit_price_minor bigint not null,
  currency char(3) not null default 'INR',
  line_total_minor bigint not null,
  created_at timestamptz not null default now(),
  constraint order_item_quantity_ck check (quantity > 0),
  constraint order_item_money_ck check (unit_price_minor >= 0 and line_total_minor >= 0)
);

create table app.consignments (
  id uuid primary key default gen_random_uuid(),
  public_ref text not null unique,
  order_id uuid not null references app.orders(id) on delete restrict,
  seller_business_id uuid not null references app.businesses(id) on delete restrict,
  consignment_status text not null default 'PENDING',
  origin_address_snapshot jsonb not null,
  destination_address_snapshot jsonb not null,
  planned_weight_kg numeric(14,3),
  planned_volume_m3 numeric(14,4),
  package_count integer,
  ready_at timestamptz,
  delivery_deadline timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  version integer not null default 1,
  constraint consignment_weight_ck check (planned_weight_kg is null or planned_weight_kg >= 0),
  constraint consignment_volume_ck check (planned_volume_m3 is null or planned_volume_m3 >= 0),
  constraint consignment_package_count_ck check (package_count is null or package_count >= 0)
);
create index consignments_order_status_idx on app.consignments (order_id, consignment_status);

create table app.trips (
  id uuid primary key default gen_random_uuid(),
  public_ref text not null unique,
  owner_business_id uuid not null references app.businesses(id) on delete restrict,
  trip_status text not null default 'PLANNED',
  planned_start_at timestamptz,
  planned_end_at timestamptz,
  actual_start_at timestamptz,
  actual_end_at timestamptz,
  version integer not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table app.route_stops (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references app.trips(id) on delete restrict,
  stop_sequence integer not null,
  stop_type text not null,
  address_snapshot jsonb not null,
  planned_arrival_at timestamptz,
  planned_departure_at timestamptz,
  actual_arrival_at timestamptz,
  actual_departure_at timestamptz,
  service_time_seconds integer,
  stop_status text not null,
  created_at timestamptz not null default now(),
  constraint route_stop_sequence_uq unique (trip_id, stop_sequence)
);

create table app.route_legs (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references app.trips(id) on delete restrict,
  from_stop_id uuid not null references app.route_stops(id) on delete restrict,
  to_stop_id uuid not null references app.route_stops(id) on delete restrict,
  leg_sequence integer not null,
  distance_m integer,
  duration_seconds integer,
  route_source text,
  route_status text not null,
  created_at timestamptz not null default now(),
  constraint route_leg_sequence_uq unique (trip_id, leg_sequence),
  constraint route_leg_distinct_stops_ck check (from_stop_id <> to_stop_id),
  constraint route_leg_distance_ck check (distance_m is null or distance_m >= 0),
  constraint route_leg_duration_ck check (duration_seconds is null or duration_seconds >= 0)
);

create table app.trip_consignments (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references app.trips(id) on delete restrict,
  consignment_id uuid not null references app.consignments(id) on delete restrict,
  pickup_stop_id uuid not null references app.route_stops(id) on delete restrict,
  drop_stop_id uuid not null references app.route_stops(id) on delete restrict,
  association_status text not null default 'PLANNED',
  created_at timestamptz not null default now(),
  constraint trip_consignment_uq unique (trip_id, consignment_id),
  constraint trip_consignment_distinct_stop_ck check (pickup_stop_id <> drop_stop_id)
);

create table app.trip_leg_consignments (
  id uuid primary key default gen_random_uuid(),
  route_leg_id uuid not null references app.route_legs(id) on delete restrict,
  trip_consignment_id uuid not null references app.trip_consignments(id) on delete restrict,
  planned_weight_kg numeric(14,3),
  planned_volume_m3 numeric(14,4),
  package_equivalent numeric(18,5),
  load_state text not null default 'PLANNED',
  created_at timestamptz not null default now(),
  constraint trip_leg_consignment_uq unique (route_leg_id, trip_consignment_id)
);

create table app.driver_assignments (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references app.trips(id) on delete restrict,
  driver_id uuid not null references app.drivers(id) on delete restrict,
  vehicle_id uuid not null references app.vehicles(id) on delete restrict,
  owner_business_id uuid not null references app.businesses(id) on delete restrict,
  assignment_status text not null default 'PENDING_ACKNOWLEDGEMENT',
  assigned_by_auth_user_id text not null,
  assigned_at timestamptz not null default now(),
  acknowledgement_due_at timestamptz not null,
  acknowledged_at timestamptz,
  starts_at timestamptz,
  ends_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index driver_assignment_one_active_per_trip_uq
  on app.driver_assignments (trip_id)
  where assignment_status in ('PENDING_ACKNOWLEDGEMENT','ACKNOWLEDGED','REASSIGNMENT_PENDING');

create table app.order_payment_records (
  id uuid primary key default gen_random_uuid(),
  public_ref text not null unique,
  order_id uuid not null references app.orders(id) on delete restrict,
  payment_purpose text not null,
  method_label text not null,
  amount_minor bigint not null,
  currency char(3) not null default 'INR',
  payment_status text not null default 'CREATED',
  demo_flag boolean not null default true check (demo_flag = true),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint payment_amount_nonnegative_ck check (amount_minor >= 0),
  constraint payment_method_demo_ck check (method_label in ('UPI_SIMULATED','NEFT_SIMULATED','RTGS_SIMULATED'))
);
```

This skeleton deliberately omits circular/late-created foreign keys, several supporting tables and RLS policies to keep the example readable. The full table dictionary above remains the canonical planning inventory; every FK must be added in the appropriate later migration. Do not treat this skeleton as executable in one pass without filling in required reference tables and reviewing delete behaviour.

## 6.12 Seed data and deterministic development fixtures

Create a repeatable seed set separated from production-like data:

- Two vendor businesses (one capable of both buyer and seller actions where useful).
- Two fleet-owner businesses and their sample vehicles/drivers.
- Catalogue items, commodity categories and packaging types with source labels.
- Product lots and clearly labelled market benchmark observations.
- One multi-supplier aggregate order with three consignments.
- Two trucks and three consignments over multiple route legs: Truck 1 carries A+B Delhi→Jaipur, then B continues Jaipur→Ajmer; Truck 2 carries C on its separate route.
- One deliberately incompatible vehicle to test hard-fit rejection.
- Versioned illustrative rate cards and toll inputs; no value represented as a carrier quotation unless supported by an actual quote.
- Mock order payment and mock vendor/fleet-owner subscription transactions only; every payment record `demo_flag=true`.
- KYC/RC/EWB fixture states labelled `DEMO`, `MANUAL_REVIEW`, `PENDING` or `UNAVAILABLE`.

Seed identifiers must be deterministic where tests depend on them, and production deployments must never run destructive demo-reset logic.

## 6.13 Database acceptance checklist

The database design is ready for implementation only when:

1. Every table in the approved ERD has an owner/domain, primary key, foreign keys, required/null fields and retention rule.
2. All three applications use the same order/consignment/trip records; there are no duplicate app-specific order tables.
3. Multi-supplier order and multi-consignment quantities reconcile.
4. A consignment can be mapped to every route leg on which it is aboard; freight allocations reconcile exactly to each leg cost.
5. Vehicle and driver conflict prevention works under concurrent transactions.
6. Listing price update limit is atomic across all listings belonging to the seller business in one IST calendar day.
7. Order amounts and subscription amounts use integer paise and currency codes.
8. Order advance is one aggregate mock record; subscription transactions are separate; both are explicitly demo-only.
9. Better Auth schema is generated/validated using the pinned version and isolated from Supabase managed `auth` schema.
10. Better Auth identity is never assumed to be available through `auth.uid()`; the API/RLS bridge is tested.
11. Every exposed application table has an intentional grant/RLS policy; browser/mobile clients cannot access privileged business tables directly.
12. Documents/evidence are private by default, and access checks follow business/order/trip relationships.
13. Migrations run from a clean local database and on a clone of the current shared schema without destructive surprises.
14. Seed fixtures can replay the bounded end-to-end journey consistently.

---

# 7. Core business workflows and state ownership

## 7.1 Multi-supplier buyer order

1. Buyer selects one or more published bulk-B2B product lots.
2. Backend validates listing visibility, seller ownership, supported units/package SKUs, quantity, availability and accepted commercial terms.
3. Backend creates one aggregate `orders` record with line items and supplier-specific consignments.
4. Accepted item prices and terms are snapshotted in an immutable order-terms version.
5. Freight domain calculates consignment/route estimates and returns the allocation breakdown.
6. Backend calculates the aggregate goods subtotal, allocated freight, approved charges, order total, 20% advance and 80% balance.
7. One aggregate order-level mock advance record may be created. It is not split into seller and transporter advances.
8. Transport requests are created for the consignments requiring dispatch.
9. Vendor web can read the aggregate order and its shipment progress; fleet-owner and driver surfaces see only the permitted logistics data.

## 7.2 Freight estimate and pooling

- Every estimate uses a configured corridor/class rate card and records its version/source label.
- Hard fit rules run before the system presents a valid vehicle/pool: payload, volume, package dimensions, body/equipment, cargo compatibility, route/time, availability and reservations.
- For each route leg, identify the consignments physically aboard.
- Allocate the shared vehicle/toll/shared-route cost by normalized occupancy factor. Do not charge a separate second utilization surcharge on top of this allocation.
- Assign identifiable pickup/drop/handling/waiting/special-equipment costs to the causing consignment; disclose the allocation method when not identifiable.
- Reconcile allocations to the owner-accepted quote. Any residual paise must be assigned deterministically (e.g. largest fractional remainder with a stable consignment ID tie-break) so all allocations sum exactly to the route total.
- FTL reserves a dedicated truck and is not pooled for the committed trip.

## 7.3 Owner-first dispatch and atomic assignment

1. Transport request reaches the relevant fleet-owner workspace.
2. Owner reviews route, cargo, package, weight, volume, time window and freight estimate.
3. Backend calculates candidate vehicles and drivers and supplies explicit rejection reasons.
4. Owner selects vehicle and driver.
5. Backend rechecks current plan version, owner scope, compatibility, capacity, availability and overlapping reservations at commit time.
6. One atomic transaction reserves vehicle/capacity/driver, creates assignment, records history, emits audit and outbox event.
7. Driver receives assignment notification and sees the trip only after authorization and KYC gate checks.
8. Driver acknowledgement is due within one hour from persisted assignment time. Timeout alerts the owner but does not silently cancel the request.

## 7.4 Driver activation and login

Use the process in Section 3.3. The fleet-owner application creates the driver and issues a one-time activation code. First activation binds the pre-created driver record to the verified phone Auth identity; later login uses OTP only. Every driver API call checks the current active application session.

## 7.5 Trip execution

Proposed common event lifecycle (final canonical enum must be agreed with the UI/UX implementation):

```text
ASSIGNED
  -> ACKNOWLEDGED
  -> EN_ROUTE_TO_PICKUP
  -> ARRIVED_AT_PICKUP
  -> LOADING
  -> LOADED
  -> IN_TRANSIT
  -> DELAYED (exception flag or event, not necessarily a terminal state)
  -> ARRIVED_AT_DELIVERY
  -> UNLOADING
  -> DELIVERED
  -> COMPLETED (only if the product distinguishes delivery from closure)
```

The backend controls valid transitions and allowed actors. Do not let the client submit arbitrary status strings. Record the actual actor, client-capture time, server time, source application and evidence association.

### Loading/unloading records

- Driver confirms actual package/item counts and configured quantities at pickup/drop.
- Expected and actual values are separate.
- Discrepancy records include reason and relevant evidence.
- Backend recalculates remaining weight and volume capacity on all affected future legs after load/unload.
- A new cargo opportunity remains owner-approved; affected customer acceptance is required when accepted terms, freight or ETA materially changes.

### Delivery confirmation

The product must select its confirmation method (receiver OTP, signature, name/phone confirmation, photo or combination) before the exact API contract is finalized. Do not invent OTP length, expiry, retries or fallback. Server-confirmed delivery requires the approved evidence/confirmation policy, not only a client button click.

## 7.6 Reassignment, including mid-trip exceptions

- Owner controls reassignment; driver reports breakdown/unavailability.
- Reassignment always creates a new assignment version/history record.
- Mid-trip reassignment enters a controlled exception/pending state while the backend validates replacement vehicle/driver, capacity, cargo fit, route, ETA and affected document requirements.
- The fleet owner authorizes the change after checks. The replacement driver acknowledges. Relevant parties receive notifications.
- The source PRD's agreed rule requires affected-party acceptance when accepted commercial terms materially change. The fleet-owner handoff describes this acceptance boundary as well.
- Do not silently replace an official vehicle/e-way-bill record; official document update remains operations/provider-confirmed.

## 7.7 Pre-loading cancellation of one pooled consignment

1. Confirm that the selected consignment has not started loading.
2. Apply zero cancellation fee by default.
3. Cancel only that unloaded consignment; do not automatically cancel the entire shared trip.
4. Remove that consignment from affected future route legs and re-plan remaining legs.
5. Recalculate the remaining freight allocation, aggregate order total and aggregate 20% advance requirement.
6. Compare the simulated amount already paid with the revised aggregate advance requirement. If paid exceeds revised amount, record simulated refund for the excess; if less, show the remaining amount due.
7. If other parties' accepted price/route/ETA terms materially change, obtain their acceptance before applying the new plan.
8. After loading starts, ordinary cancellation/refund is blocked; use incident/dispute/return/reconsignment workflow.

## 7.8 Payment simulation

Two separate mock contexts:

- **Order payment:** one aggregate mock order-level advance/payment record; methods labelled UPI/NEFT/RTGS; no real payment provider, bank transfer, refund or settlement.
- **Subscription payment:** separate mock subscription transaction and entitlement activation. No order payment record is reused.

Every relevant UI/API record states `DEMO — NO REAL MONEY MOVED`. Backend owns simulated outcome and amount; client cannot submit arbitrary success. Use integer paise.

## 7.9 Subscriptions and entitlements

The ₹899/month platform subscription applies to **vendor and fleet-owner business accounts**, not individual drivers. This direct product clarification supersedes the fleet-owner backend handoff's earlier “driver subscription” label.

Recommended model:

1. Maintain separate subscription audience/product records for `VENDOR_BUSINESS` and `FLEET_OWNER_BUSINESS`, while allowing both to use the same configured demo plan: INR 899 per month (`89900` paise).
2. The vendor entitlement is confirmed: an active vendor subscription gates publication of new listings only. It does not block buying or browsing existing active listings, hide current listings or interrupt accepted orders.
3. Fleet-owner businesses are also subscribers under the ₹899/month plan. The exact fleet-owner entitlement (what capabilities become available or restricted) and whether subscription is billed per business account or another unit must be confirmed before the backend applies access restrictions. Until then, show subscription status and keep dispatch/fleet operations unaffected by an unapproved gate.
4. A business may have one subscription record per applicable subscriber account/product. A person who belongs to both a vendor business and a fleet-owning business does not automatically mean a single subscription covers both; define billing scope explicitly.
5. Keep subscription transactions, order-payment records and entitlements separate. All event transactions are mock-only; no real money moves.

## 7.10 Disputes and incidents

- Vendor, fleet owner and assigned driver can submit permitted evidence for their relationship to the order/trip.
- Record case type, affected consignment, evidence, party responses, status and timestamps.
- A resolution is recorded only when parties mutually agree or an explicitly authorized external process returns an outcome.
- No platform-admin adjudication, automatic liability decision or automatic insurance coverage decision.
- Forty-eight hours is a response/triage target, not a guaranteed final outcome.

---

# 8. Deterministic calculation services

All calculations live in a shared, unit-tested domain package. The backend must store calculation inputs and version identifiers with accepted results.

## 8.1 Freight cost per route leg

For route leg `j`:

```text
MovementCost_j = Distance_j × BaseRate[corridor, vehicle_capacity_class] × BodyEquipmentMultiplier
SharedCost_j   = MovementCost_j + Tolls_j + SharedRouteFees_j
```

Add shipment-specific fees separately where identifiable:

```text
ShipmentCost_i,j = AllocatedSharedCost_i,j + ShipmentSpecificFees_i,j
TotalFreight_i   = Σ ShipmentCost_i,j over legs carrying shipment i
```

Do not use the disputed `₹3.78/km` or `₹3.78/tonne-km` value as a hard-coded universal tariff. The demo uses a configurable, explicitly illustrative corridor rate card. Real fleet-owner/carrier quotes are needed before commercial pricing.

## 8.2 Shipment occupancy factor

For shipment `i` on vehicle `v`:

```text
U_i = max(
  Weight_i / UsablePayload_v,
  Volume_i / UsableVolume_v,
  PackageEquivalent_i / PackageCapacity_v
)
```

`PackageEquivalent` must be based on compatible normalized handling units; raw counts of unlike sacks, crates, cartons and pallets cannot be compared directly.

Hard capacity checks remain separate:

```text
PlannedWeight <= UsablePayload
PlannedVolume <= UsableVolume
Package dimensions and physical fit pass
Cargo/body/equipment restrictions pass
Vehicle/driver availability and reservation checks pass
```

## 8.3 Per-leg pooled allocation

For route leg `j`, let `A_j` be the consignments physically aboard:

```text
Share_i,j = U_i / Σ(U_k for k in A_j)
AllocatedSharedCost_i,j = Share_i,j × SharedCost_j
Freight_i,j = AllocatedSharedCost_i,j + ShipmentSpecificFees_i,j
```

Only shipments on that leg share its costs. When a shipment is unloaded, it stops participating in later legs. FTL pays the dedicated truck quote and is excluded from PTL pooling.

## 8.4 Aggregate order and advance

```text
GoodsSubtotal = Σ accepted order-item line amounts
AllocatedFreight = Σ accepted consignment freight allocations
ApprovedAdditionalCharges = Σ explicitly configured buyer-payable charges
OrderTotal = GoodsSubtotal + AllocatedFreight + ApprovedAdditionalCharges
Advance = round(OrderTotal × 0.20, currency precision)
Balance = OrderTotal - Advance
```

The HackOdisha mock advance is one aggregate payment record. It is not split among payees. If no transaction commission or platform fee has been approved, it must not be silently added to the total.

## 8.5 Cancellation adjustment

```text
RevisedOrderTotal = recomputed goods + recomputed freight + approved extras
RevisedAdvanceDue = round(RevisedOrderTotal × 0.20, currency precision)
Adjustment = AggregateAdvanceAlreadyPaid - RevisedAdvanceDue
```

- If `Adjustment > 0`, record a simulated refund of the excess.
- If `Adjustment < 0`, show `abs(Adjustment)` as remaining advance due.
- If `Adjustment = 0`, no refund/additional advance is due.

## 8.6 ETA calculation

Use deterministic route duration plus configured stop-service inputs. A proposed service-time equation from the product baseline is:

```text
ServiceTime_i = SetupTime_i
              + max(WeightHandlingTime_i, VolumeHandlingTime_i, UnitHandlingTime_i)
              + InspectionTime_i
              + SpecialHandlingTime_i
```

Unknown handling rates or route restrictions are not zero; use labelled conservative defaults or require owner review. Existing draft break/rest, waiting and buffer assumptions are provisional ETA assumptions and must not be presented as legal driving-hours compliance. The final ETA module must identify the routing source, source timestamp, confidence/fallback status and formula version.

## 8.7 Insurance illustration

If the PRD demo includes the optional insurance illustration:

```text
SimulatedInsuranceAmount = DeclaredGoodsValue × 0.0025
```

Display `SIMULATED — NO POLICY ISSUED`. Under the current product assumption, the buyer may request cover and the seller arranges/pays if accepted. Do not add the illustration to buyer payable totals by default.

---

# 9. API architecture and contract standards

## 9.1 API base and route ownership

**Recommended base:** `/api/v1`

Proposed top-level route groups:

```text
/api/v1
  /auth
  /profiles
  /businesses
  /memberships
  /drivers
  /driver-activation
  /driver-sessions
  /catalogue
  /product-lots
  /market-data
  /offers
  /rfqs
  /carts
  /orders
  /consignments
  /freight
  /rate-cards
  /fleet
  /vehicles
  /vehicle-documents
  /transport-requests
  /transport-plans
  /dispatch
  /assignments
  /trips
  /driver/trips
  /route-plans
  /tracking
  /quantities
  /evidence
  /documents
  /verification
  /payments
  /subscriptions
  /entitlements
  /incidents
  /notifications
  /support
```

Route names are proposed. Confirm the existing repository's conventions before implementation. Avoid creating an endpoint simply because a UI screen exists; multiple screens may read the same resource.

## 9.2 REST conventions

- Use resource-oriented paths and explicit action endpoints for commands that represent state transitions.
- JSON request/response bodies; explicit currency and unit fields.
- Return ISO 8601 timestamps with timezone.
- Cursor pagination for potentially large lists.
- Stable machine-readable error codes.
- Do not expose database implementation details to clients.
- The backend is authoritative for allowed actions and computed values.

### Proposed response envelope

```json
{
  "data": {},
  "meta": {
    "requestId": "req_...",
    "serverTime": "2026-01-01T10:00:00Z"
  }
}
```

### Proposed error envelope

```json
{
  "error": {
    "code": "VEHICLE_CAPACITY_CONFLICT",
    "message": "The selected vehicle does not have enough usable capacity.",
    "fieldErrors": [],
    "retryable": false,
    "requestId": "req_..."
  }
}
```

Use the project's actual response conventions if they already exist; do not maintain two response formats.

## 9.3 Request safety and concurrency headers

- `Authorization: Bearer <access_token>` for authenticated requests.
- `Idempotency-Key` for operations that may be retried: order creation, payment simulation, assignment, acknowledgement, evidence completion, incident creation and activation-code consumption.
- `If-Match` or expected `version` for update commands that must reject stale state.
- Correlation/request ID generated by the API and passed to logs/outbox records.

An idempotency key is scoped to actor + operation + request fingerprint. Reusing the same key with a different payload must return a conflict.

## 9.4 API command/query split

Prefer read endpoints for state and explicit command endpoints for mutations:

| Domain                 | Representative endpoints                                                                                                                                                                           |
| ---------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Authentication         | Better Auth handler under `/api/auth/*`; VT-controlled activation endpoints such as `POST /driver-activation/start` and `POST /driver-activation/complete`; `GET /me`; logout via Better Auth      |
| Current user/workspace | `GET /me`, `GET /businesses`, `GET /businesses/:id/workspace`                                                                                                                                      |
| Listings               | `GET /product-lots`, `POST /product-lots`, `PATCH /product-lots/:id`, `POST /product-lots/:id/publish`, `PATCH /product-lots/:id/asking-price`                                                     |
| Orders                 | `POST /carts`, `POST /orders`, `GET /orders/:id`, `GET /orders/:id/timeline`, `POST /orders/:id/readiness`                                                                                         |
| Freight                | `POST /freight/estimates`, `GET /freight/estimates/:id`, `POST /freight/estimates/:id/accept`                                                                                                      |
| Fleet                  | `GET /fleet/vehicles`, `POST /fleet/vehicles`, `PATCH /fleet/vehicles/:id/availability`, `GET /fleet/drivers`, `POST /fleet/drivers`                                                               |
| Dispatch               | `GET /dispatch/requests`, `GET /dispatch/requests/:id/eligible-vehicles`, `GET /dispatch/requests/:id/eligible-drivers`, `POST /dispatch/assignments`, `POST /dispatch/assignments/:id/reassign`   |
| Driver trip            | `GET /driver/trips/active`, `GET /driver/trips/:id`, `POST /driver/trips/:id/acknowledge`, `POST /driver/trips/:id/events`, `POST /driver/trips/:id/quantities`, `POST /driver/trips/:id/evidence` |
| Documents              | `GET /trips/:id/documents`, `POST /documents/upload-intents`, `POST /documents/:id/complete`                                                                                                       |
| Mock payments          | `POST /orders/:id/mock-payment-attempts`, `POST /mock-payments/:id/simulate-result`, `GET /orders/:id/payment-summary`                                                                             |
| Subscriptions          | `GET /subscription-products`, `POST /subscriptions/checkout`, `POST /subscription-transactions/:id/simulate-result`, `GET /subscriptions/:id`                                                      |
| Incidents              | `POST /orders/:id/incidents`, `POST /trips/:id/incidents`, `GET /incidents/:id`, `POST /incidents/:id/updates`                                                                                     |
| Notifications          | `GET /notifications`, `PATCH /notifications/:id/read`                                                                                                                                              |

The endpoint list is illustrative. The OpenAPI contract phase defines exact methods, payloads, statuses and authorization.

## 9.5 API versioning policy

- First stable contract uses `/api/v1`.
- Additive fields and optional endpoints are backward-compatible within v1.
- Do not change the meaning/type of a field or enum in place.
- Breaking changes require `/api/v2` or a documented coordinated migration strategy.
- API version (`/api/v1`) is independent from backend micro-module release identifiers (`v0.0`, `v4.3`, `v8.8`, etc.) and SQL migration filenames.
- Maintain a deprecation window for mobile clients because driver app adoption may lag web deployment.

## 9.6 OpenAPI and shared contracts

- Keep an OpenAPI document in `docs/api/openapi.yaml` or generate it from a reviewed source.
- Keep Zod schemas/request and response types in `packages/contracts`.
- Generate or validate a typed API client from the same contract.
- CI should fail on unreviewed breaking contract changes.
- Driver app may have older installed versions; use explicit compatibility/version headers where needed.

---

# 10. State machines and event contracts

The backend must own canonical states and permitted transitions. UI labels may be friendlier, but must map to canonical backend values.

## 10.1 Order lifecycle (proposed)

```text
DRAFT -> SUBMITTED -> VALIDATING -> CONFIRMED
                         |             |
                         v             v
                       REJECTED     FULFILMENT_PENDING
                                       |
                                       v
                                   IN_FULFILMENT
                                       |
                              +--------+--------+
                              v                 v
                           DELIVERED         EXCEPTION
                              |                 |
                              v                 v
                           COMPLETED       RESOLVED / OPEN
```

The final order status matrix must distinguish aggregate order state from individual consignment state. One consignment can be cancelled or disputed while others continue under revised accepted terms.

## 10.2 Transport request and assignment lifecycle (proposed)

```text
PENDING_OWNER_REVIEW
  -> OWNER_ACCEPTED
  -> PLAN_PROPOSED
  -> VEHICLE_RESERVED
  -> DRIVER_ASSIGNED
  -> DRIVER_ACKNOWLEDGED
  -> IN_EXECUTION
  -> COMPLETED

Alternative outcomes: REJECTED, EXPIRED, REASSIGNMENT_PENDING, CANCELLED_BEFORE_LOAD, EXCEPTION
```

One-hour driver acknowledgement deadline is measured from persisted assignment time. A timeout alerts the owner; it does not silently cancel the booking.

## 10.3 Trip lifecycle (proposed)

Use the trip event lifecycle in Section 7.5. Confirm exact canonical values with the UI/UX specifications before API implementation. `DELAYED` may be an exception flag/event rather than a mutually exclusive trip lifecycle state; finalize this explicitly.

## 10.4 Mock payment lifecycle

```text
CREATED -> PENDING_DEMO -> SUCCEEDED_DEMO
                       -> FAILED_DEMO
                       -> CANCELLED_DEMO

SUCCEEDED_DEMO -> REFUND_PENDING_DEMO -> REFUNDED_DEMO
```

Every row/event must be clearly marked demo. Never use a generic production-looking `SETTLED` state for simulated money.

## 10.5 Subscription lifecycle (proposed)

```text
NOT_SUBSCRIBED -> CHECKOUT_PENDING -> PAYMENT_PENDING_DEMO
                                      |
                       +--------------+--------------+
                       v              v              v
                   ACTIVE_DEMO   FAILED_DEMO   CANCELLED_DEMO
                       |
                       v
                   EXPIRED_DEMO
```

Subscription entitlement state is separate from the payment attempt. The backend calculates start/end and activation only after the mock success transition. Vendor-business and fleet-owner-business subscriptions are distinct subscriber contexts under the ₹899/month demo plan; individual drivers are not subscription payers.

## 10.6 Verification/document states

Suggested common state vocabulary:

- `NOT_SUBMITTED`
- `PENDING`
- `IN_REVIEW`
- `VERIFIED` (only authoritative source or approved reviewer evidence)
- `REJECTED`
- `MANUAL_REVIEW`
- `UNAVAILABLE`
- `DEMO`
- `EXPIRED` where document expiry is authoritative

Do not collapse `UPLOADED` into `VERIFIED`. File upload state and verification state are separate.

## 10.7 Incident/dispute lifecycle

Suggested states:

```text
OPEN -> AWAITING_RESPONSE -> UNDER_REVIEW -> RESOLUTION_PROPOSED
                                              |
                          +-------------------+------------------+
                          v                                      v
                   MUTUALLY_RESOLVED                         ESCALATED
                          |                                      |
                          v                                      v
                        CLOSED                                  OPEN
```

No automatic liability adjudication. Unresolved cases remain open. The 48-hour target is a response/triage target, not a guaranteed final resolution.

---

# 11. Background work, events and realtime

## 11.1 Transactional outbox

Use a transactional outbox for events whose side effects must survive process restarts.

Example: owner assigns driver.

Within one database transaction:

1. Create assignment and capacity reservation.
2. Record assignment history.
3. Record audit event.
4. Insert outbox event `driver.assignment.created`.
5. Commit.

Worker later reads the outbox event, obtains a lease, dispatches the notification/realtime event, records attempt/result and retries safe failures. If the process crashes, the outbox row remains pending.

## 11.2 Background jobs

Initial worker responsibilities:

- Driver acknowledgement timeout check.
- Outbox event delivery.
- Push notification delivery/retry.
- Provider integration job retry/status synchronization when providers exist.
- Expiry of configured temporary records (activation codes, pending quote/offer, demo subscription term) where product rules are approved.
- Cleanup/retention tasks according to approved policies.

Do not use in-memory timers as the authoritative schedule. Store deadlines in PostgreSQL and let a persistent worker query due work. Worker jobs must be idempotent and safe under multiple worker instances (leases/locks/`FOR UPDATE SKIP LOCKED` or equivalent).

## 11.3 Realtime events

Use private, authorized channels or targeted in-app notifications for updates. Realtime payloads should contain minimal event metadata/resource IDs, not full sensitive business records or location histories. The receiving client fetches the authoritative resource through the API.

Realtime messages are not durable truth; database records and notifications are. A missed broadcast must not corrupt the workflow.

## 11.4 Notification catalogue

Initial event types to define:

- New transport request for fleet owner.
- Assignment created/reassigned.
- Driver acknowledgement received.
- Driver acknowledgement timeout.
- Driver reports conflict/unavailability.
- Pickup readiness confirmation missing/completed.
- Loading started/completed and quantity discrepancy.
- Trip status changed/delayed/delivered.
- Vehicle/document verification status changed.
- E-way bill/document needs attention.
- Order/payment mock status changed.
- Subscription mock status/expiry changed.
- Incident created/updated/agreed resolution.

In-app notification is required. Push/SMS/email are optional integrations and must not be claimed operational unless configured and tested.

---

# 12. External integrations — architecture, provider catalogue and execution plan

This section is the implementation blueprint for every integration used by VT. It is deliberately more detailed than a list of possible APIs: it defines which system owns each responsibility, how requests/events move, which credentials are required, what must be persisted, how failures are handled, which integration is live/demo/future, and which backend micro-module introduces it.

**An integration is not considered complete because an HTTP request returned 200.** It is complete only when VT has verified the provider response, mapped it to a canonical internal result, persisted the relevant reference/status, handled retry/duplicate/failure paths, and tested that the three applications show the correct state.

## 12.0 Integration decisions and classifications

### Confirmed decisions

- Better Auth is the identity/session provider. Supabase Auth is not used for VT application authentication.
- Supabase PostgreSQL is the single application database. Supabase Storage, Realtime and PostGIS may be used for their specific infrastructure capabilities, subject to the Better Auth identity/security bridge being proven.
- Phone OTP is the sign-in verification mechanism. Driver activation additionally requires an owner-issued, one-time activation code for a pre-created driver record.
- The driver app uses Expo/React Native. Location and push require real device/build verification.
- Hackathon order payments and vendor/fleet-owner subscription payments are simulated only. UPI/NEFT/RTGS are labels for simulated methods; no money moves. Razorpay is excluded.
- ₹899/month is the demo subscription amount for vendor and fleet-owner business subscriptions, not for drivers. The subscription transaction context is separate from order payment. Exact production billing-unit, payer, entitlement, renewal and tax treatment remain commercial decisions.
- Authorized live KYC/RC/e-way-bill integrations are best-effort only when eligible access and credentials are actually available. An honest demo/manual fallback is mandatory.
- No AI provider, agent runtime, dedicated workflow engine or production payment provider is a dependency for the current backend.

### Integration classes

| Class                             | Meaning                                                                              | VT treatment                                                                                   |
| --------------------------------- | ------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------- |
| Core platform integration         | Infrastructure required for the backend to function                                  | Implement and test during foundation/domain phases                                             |
| Operational provider integration  | External provider supports a real business workflow, such as SMS, route data or push | Provider adapter plus controlled enablement; provider selection/credentials may remain pending |
| Authorized compliance integration | Official or regulated data/document workflow                                         | Attempt only through an eligible authorized path; never simulate official approval             |
| Demo adapter                      | Test implementation that emulates provider outcomes without external side effects    | Use for payments and any unavailable external dependency in demo environments                  |
| Future commercial integration     | Requires product, legal, provider, cost or operational approval                      | Interface may be reserved; no live implementation until approved                               |

### Integration landscape

| Integration                       | Internal owner            | External system/provider                                     | Current state                                                     | Main phase/version                   |
| --------------------------------- | ------------------------- | ------------------------------------------------------------ | ----------------------------------------------------------------- | ------------------------------------ |
| Authentication/session            | Identity                  | Better Auth + PostgreSQL adapter                             | Confirmed; implementation spike required                          | `v0.5–v0.9`                          |
| SMS OTP delivery                  | Identity / communications | SMS gateway/TSP aggregator, provider not selected            | Adapter required; Indian sender onboarding must be checked        | `v0.7`, production enablement `v1.9` |
| PostgreSQL connectivity           | Infrastructure            | Supabase PostgreSQL                                          | Confirmed                                                         | `v0.4`                               |
| File/object storage               | Documents/media           | Supabase Storage                                             | Recommended platform service                                      | `v0.10`, `v3.4`, `v7.5`, `v8.0`      |
| Realtime events                   | Notifications             | Supabase Realtime, subject to Better Auth identity bridge    | Conditional; API polling/SSE fallback first                       | `v0.9` spike, `v8.9`                 |
| Geospatial queries                | Freight/fleet             | PostGIS extension in PostgreSQL                              | Recommended                                                       | `v0.4`, used from `v5.x/v6.x`        |
| Road routing/distance             | Freight/ETA               | Google Routes candidate or another validated route provider  | Candidate only; truck-specific availability for India not assumed | `v5.0`, `v8.6`                       |
| Mandi market benchmarks           | Catalogue/market data     | OGD India / AGMARKNET                                        | Official dataset exists; API/schema access must be tested         | `v3.5`, `v8.7`                       |
| Owner/driver identity KYC         | Verification              | Eligible authorized KYC/OVSE provider path                   | External dependency; no provider selected                         | `v8.3`                               |
| Vehicle RC verification           | Verification              | Authorized RC data source/provider                           | External dependency; no access assumed                            | `v8.4`                               |
| E-way bill                        | Documents/compliance      | GSTN EWB API through eligible taxpayer/transporter/GSP route | External dependency; eligibility/onboarding required              | `v8.5`                               |
| Driver location                   | Driver/trip               | Expo Location + device OS location services                  | Foreground/active-trip first; background separately validated     | `v7.7`                               |
| Driver push notification          | Notifications             | Expo Push Service to APNs/FCM                                | Candidate default for Expo; project credentials required          | `v8.9`                               |
| Order payment                     | Payments                  | `DemoPaymentProvider` internal only                          | Confirmed mock-only                                               | `v4.4`                               |
| Business subscription             | Subscription              | `DemoSubscriptionPaymentProvider` internal only              | Confirmed mock-only                                               | `v4.5–v4.7`                          |
| Live money movement               | Payments                  | Bank/regulated provider to be selected later                 | Future; no gateway, escrow or payouts                             | Phase 10                             |
| Email/WhatsApp/voice/call masking | Communications            | Provider not selected                                        | Not a current dependency                                          | Future only                          |

Provider names in this table are either confirmed technology choices or research candidates. A candidate is not an approved vendor contract. Never hardcode a provider as selected solely because its documentation is available.

## 12.1 Integration architecture and request/event flow

All provider access must go through `apps/api` adapter modules. Domain modules own the business decision; adapters only translate requests/responses and handle provider protocols.

```mermaid
flowchart TD
  CLIENT[Vendor / Fleet Owner / Driver Client] --> API[Express API]
  API --> AUTH[Better Auth session validation]
  AUTH --> DOMAIN[VT domain use case]
  DOMAIN --> DB[(Supabase PostgreSQL)]
  DOMAIN --> SYNC[Required synchronous adapter call]
  SYNC --> ROUTE[Routing / OTP / other immediate provider]
  DB --> OUTBOX[Transactional outbox]
  OUTBOX --> WORKER[Persistent integration worker]
  WORKER --> ADAPTER[Provider adapter]
  ADAPTER --> EXT[External provider API]
  EXT --> CALLBACK[Webhook / status callback]
  CALLBACK --> INGRESS[Verified webhook ingress]
  INGRESS --> RECEIPT[Provider event receipt + integration job]
  RECEIPT --> WORKER
  WORKER --> DB
  DB --> REALTIME[Authorized realtime / API refresh]
  REALTIME --> CLIENT
```

### Choose synchronous versus asynchronous deliberately

| Operation                             | Execution pattern                                                                                       | Reason                                                                                            |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| Better Auth OTP dispatch              | Synchronous provider send inside Better Auth `sendOTP` callback, with strict timeout and attempt record | The auth flow must know whether dispatch could be initiated; never return a fake delivery success |
| Driver activation-code validation     | Synchronous database transaction                                                                        | One-time consumption and driver identity linking must be atomic                                   |
| Route estimate requested during quote | Synchronous bounded call, with cache and deadline; persist input/output snapshot                        | The user needs an estimate before confirming a quote                                              |
| Route matrix for multiple candidates  | Asynchronous or bounded batch job when larger than interactive limits                                   | Avoid blocking the owner UI on large matrices                                                     |
| AGMARKNET ingestion                   | Scheduled/background pull or approved catalog API read; normalize and persist                           | Daily benchmark data does not need to block checkout                                              |
| KYC/RC verification                   | Asynchronous job/callback or polling                                                                    | Provider checks can be slow and may require user action/manual review                             |
| E-way bill generation/update/status   | Asynchronous command plus provider response/callback/poll                                               | Official document creation/update must be tracked and reconciled                                  |
| Push notifications                    | Asynchronous outbox job                                                                                 | Push failures must not roll back business state                                                   |
| Payment/subscription simulation       | Synchronous backend-controlled demo state transition                                                    | No external provider is called in this phase                                                      |
| Future live payment                   | Provider command + verified webhook/status reconciliation                                               | Browser redirects are not trusted proof of payment                                                |

Do not call an external provider from inside a long-running PostgreSQL transaction. Commit the business command and outbox item first, then execute the provider side effect. A user-requested quote can call a route provider before its quote snapshot is committed, but use a short timeout and persist the source/result used.

## 12.2 Standard adapter contracts

Keep provider-specific request/response types within the adapter folder. Domain services depend on VT interfaces and normalized outcomes only.

```ts
export type IntegrationMode = 'LIVE' | 'SANDBOX' | 'DEMO' | 'DISABLED';

export type ProviderOutcome<T> = {
  providerCode: string;
  mode: IntegrationMode;
  status: 'SUCCESS' | 'PENDING' | 'REJECTED' | 'UNAVAILABLE';
  providerReference?: string;
  observedAt: string;
  data?: T;
  safeReasonCode?: string;
  sourceFreshness?:
    | 'LIVE'
    | 'CACHED'
    | 'STALE'
    | 'SANDBOX'
    | 'DEMO'
    | 'MANUAL_REVIEW'
    | 'UNAVAILABLE';
};

export type ProviderError = {
  providerCode: string;
  category:
    | 'TIMEOUT'
    | 'RATE_LIMIT'
    | 'AUTH'
    | 'VALIDATION'
    | 'CONFLICT'
    | 'UNAVAILABLE'
    | 'UNKNOWN';
  retryable: boolean;
  safeCode: string;
  correlationId: string;
};

export interface SmsProvider {
  sendOtp(input: {
    phoneE164: string;
    otp: string;
    challengeId: string;
    templateCode: string;
  }): Promise<ProviderOutcome<{ messageReference?: string }>>;
}

export interface RoutingProvider {
  getRoute(input: RouteInput): Promise<ProviderOutcome<RouteResult>>;
  getRouteMatrix(
    input: RouteMatrixInput,
  ): Promise<ProviderOutcome<RouteMatrixResult>>;
}

export interface MarketDataProvider {
  fetchPrices(
    input: MarketDataQuery,
  ): Promise<ProviderOutcome<MarketPriceObservation[]>>;
}

export interface VerificationProvider {
  createCase(
    input: VerificationRequest,
  ): Promise<ProviderOutcome<{ caseReference: string }>>;
  getCaseStatus(
    reference: string,
  ): Promise<ProviderOutcome<VerificationResult>>;
}

export interface EwayBillProvider {
  generate(
    input: EwayBillGenerateRequest,
  ): Promise<ProviderOutcome<EwayBillResult>>;
  getStatus(reference: string): Promise<ProviderOutcome<EwayBillResult>>;
  updateVehicle(
    input: EwayBillVehicleUpdate,
  ): Promise<ProviderOutcome<EwayBillResult>>;
  cancel(
    input: EwayBillCancelRequest,
  ): Promise<ProviderOutcome<EwayBillResult>>;
}

export interface PushProvider {
  send(
    input: PushMessage,
  ): Promise<ProviderOutcome<{ ticketReference?: string }>>;
  getReceipts(references: string[]): Promise<ProviderOutcome<PushReceipt[]>>;
}
```

The interfaces are examples of internal contracts, not direct copies of any provider API. Exact method availability, idempotency, webhook support and provider payloads must be checked against the chosen vendor before adapter implementation.

### Normalization rule

Every integration result must preserve:

- `provider_code` and `integration_type`;
- `mode` (`LIVE`, `SANDBOX`, `DEMO`, `DISABLED`);
- normalized VT status;
- provider reference where provided;
- request correlation ID;
- event/observation time and server receipt time;
- freshness/provenance label;
- safe reason/error code;
- the related VT business resource ID.

Never store a provider's raw payload as the canonical business record. If retaining a payload snapshot is justified for dispute/audit, redact secrets and unnecessary personal data, encrypt it, restrict access and define retention.

## 12.3 Webhooks, callbacks, polling and job processing

### Inbound callback/webhook flow

1. Provider calls a dedicated webhook route under `/api/v1/integrations/{provider}/webhook` or a provider-specific path.
2. Read the raw request body where the provider signature algorithm requires it. Do not allow `express.json()` to mutate the body before verification.
3. Verify signature/authentication, timestamp/replay window and the provider account/merchant identity according to provider documentation.
4. Insert a `provider_event_receipts` record with a unique `(provider_code, provider_account_key, provider_event_id)` key. If duplicate, return the documented idempotent response and do not process twice.
5. Persist only safe metadata/hash and queue an integration job/outbox event.
6. Return a timely acknowledgement to the provider. Do not perform long business processing inside the webhook request.
7. Worker fetches authoritative provider status where necessary, maps it to VT's canonical state, checks the related business object/version, and applies one valid transition.
8. Record result, actor/source, timestamps and audit event. Notify clients only after canonical state is committed.

A valid signature proves the callback came through the provider's authenticated mechanism; it does not by itself prove that a business action is allowed. Recheck resource association and allowed state transition.

### Polling fallback

If a provider has no usable webhook, use a scheduled status-query job with:

- provider/reference and last successful check;
- bounded polling windows and per-provider rate limits;
- stop conditions for terminal states;
- exponential backoff with jitter for transient errors;
- a manual refresh action where appropriate;
- an expiry/unknown state rather than infinite polling.

Do not poll every record at a constant high frequency. Do not mark an operation successful merely because a provider status endpoint times out.

### Retry policy

- Retry network timeouts, 429 responses and provider 5xx only when the action is safe/idempotent or the provider supports an idempotency key.
- Do not blindly retry invalid input, unauthorized, ineligible or permanent provider rejection.
- Persist every attempt's start/end time, result category, safe error code and next retry time.
- Use bounded exponential backoff with jitter and provider-specific maximum attempts.
- After exhaustion, mark `FAILED` or `MANUAL_REVIEW` and expose a safe recovery action. Never leave a job stuck forever in `RUNNING`.
- Support explicit manual replay by an authorized operator/business process; do not silently replay a financial/statutory command.

## 12.4 Integration database, configuration and secrets

The existing database blueprint already includes `outbox_events`, `integration_jobs`, `provider_event_receipts`, `push_tokens`, `notifications` and `audit_events`. Add/confirm the following operational details before implementation.

### `integration_provider_configs` (new proposed table)

- `id uuid` (PK); `provider_code text`; `integration_type text`; `environment text` (`LOCAL`, `DEV`, `STAGING`, `PRODUCTION`); `mode text` (`LIVE`, `SANDBOX`, `DEMO`, `DISABLED`); `enabled boolean`; `config_version integer`; `secret_reference text`; `public_config jsonb`; `capabilities jsonb`; `last_health_status text`; `last_health_checked_at timestamptz`; `created_at`; `updated_at`.
- Unique `(provider_code, integration_type, environment)`.
- Store a secret-manager/environment variable reference only. **Never store the actual API key, API secret, OTP, webhook signing secret, certificate private key or database password in this table.**
- `public_config` may contain non-secret values such as region, sender/template identifiers, timeout, quota thresholds or feature switches.

### `integration_job_attempts` (new proposed table)

- `id uuid` (PK); `integration_job_id uuid` (FK); `attempt_number integer`; `started_at timestamptz`; `finished_at timestamptz`; `http_status integer`; `provider_request_id text`; `outcome text`; `safe_error_code text`; `safe_error_summary text`; `duration_ms integer`; `request_hash text`; `response_hash text`; `created_at`.
- Unique `(integration_job_id, attempt_number)`.
- No unredacted Authorization headers, OTPs, KYC payloads, document bytes or payment credentials.

### Extend `provider_event_receipts`

Add `provider_account_key text`, `signature_status text`, `received_ip inet` only if security/privacy review approves, `safe_headers jsonb` and `failure_reason_code text` where useful. Unique key should include provider account identity if one provider code can represent multiple registered accounts.

### Secrets handling

- Use separate secrets/configuration per environment; sandbox credentials must never be used as production credentials.
- Prefer the deployment platform's secret manager or a reviewed secrets manager. Environment variables are references at runtime, not source-controlled files.
- Keep `.env.example` placeholder-only. Do not commit live `.env` files or certificates/private keys.
- Rotate credentials, document expiry/owner and test rotation before it is urgent.
- Restrict provider keys by API/product/IP where supported. Restrict Google Maps keys to server usage and only enabled APIs; do not put server keys into `NEXT_PUBLIC_*` variables.
- Separate public client configuration from backend secrets.
- Log only the provider name, operation, resource/public reference, status, duration and safe error code.

## 12.5 Better Auth — identity/session integration

**Selected provider:** Better Auth with PostgreSQL adapter, persisted in the dedicated `better_auth` schema.

### Browser flow

1. Next.js sends phone OTP/sign-in requests to the Express-hosted Better Auth endpoint.
2. Better Auth validates the challenge and issues the configured session/cookie.
3. Express middleware reads the session through Better Auth, resolves the VT `profiles` record and current business membership/permissions, then authorizes the resource/action.
4. Vendor and fleet-owner pages never supply a trusted `business_id`, role or entitlement just because a UI route says so.

### Driver activation and login flow

1. Fleet owner creates a driver record associated with their fleet/business and registered phone number.
2. Backend generates a high-entropy one-time activation code; store only a secure hash, expiry, attempt count and issuer record.
3. Driver enters the registered phone and activation code.
4. Backend checks driver record, owner relationship, phone match, activation-code hash, expiry, attempts and driver status before initiating phone OTP.
5. Better Auth Phone Number plugin's server-side verification flow verifies the OTP. The OTP is not a permanent password.
6. VT atomically consumes the activation code, links the verified Better Auth identity to the pre-created driver and creates/replaces the active `driver_sessions` record.
7. Subsequent logins use phone OTP. A new valid login replaces the former VT driver session; old session requests must fail.

### Version-sensitive implementation notes

- Better Auth's Phone Number plugin uses a configured server `sendOTP` callback. The callback should call the selected `SmsProvider` adapter; it must never return success for a simulated message unless the environment is explicitly demo/test.
- Better Auth's `consumePhoneNumberOTP` helper does not itself add a stronger concurrency guarantee. VT's activation code must be consumed atomically, and the selected OTP provider/verification flow must be tested for parallel attempts.
- Better Auth's current Express guide documents mounting the auth handler before generic body parsing such as `express.json()`. Check the installed Express major version and use its correct catch-all route pattern.
- Better Auth's Expo integration uses the Expo client plugin and secure native storage such as `expo-secure-store`; verify compatibility against the installed Expo SDK. Do not upgrade Expo solely because a newer integration guide exists.
- Better Auth release/plugin schema must be generated and reviewed before committing SQL migrations. Do not hand-write guessed Better Auth columns.

Official implementation references: [Better Auth Phone Number plugin](https://better-auth.com/docs/plugins/phone-number), [Better Auth Express integration](https://better-auth.com/docs/beta/integrations/express), [Better Auth Expo integration](https://better-auth.com/docs/integrations/expo).

## 12.6 SMS OTP delivery integration and Indian sender requirements

**Provider decision:** SMS provider is not selected. Keep an adapter boundary; compare provider delivery in India, OTP latency, DLT support, delivery receipts, API reliability, pricing, support, data handling and contractual terms before selection.

### Runtime flow

- Better Auth creates/verifies the phone challenge.
- Better Auth invokes VT's `sendOTP` callback.
- Callback validates E.164 phone, challenge context, rate limit and template code.
- `SmsProvider` sends the OTP using the approved sender/header/template route.
- Persist provider message reference and safe delivery-attempt state, not the OTP body.
- Auth verification remains the only authority for a correct OTP. SMS accepted/queued/delivered status is not the same as phone verification.

### Indian bulk/A2P SMS onboarding

TRAI's sender guidance states that Principal Entities using telecom resources for bulk OTP/transactional/service/commercial communication have registration and message-structure requirements under TCCCPR, 2018. The published checklist includes Principal Entity registration, header assignment, content template registration and transmission of PE ID/header/content ID to the telecom provider; consent registration/acquisition applies where required. Confirm current rules and the chosen telecom operator/aggregator's Code of Practice before go-live.

- VT legal entity/business registration details must be available for the chosen provider's onboarding.
- Register the required Principal Entity account/header/template with the relevant Access Provider/aggregator.
- Use an approved OTP content template. Do not add unregistered content/marketing text to an OTP template.
- Confirm template variables, sender identity, delivery regions, DLT template/header identifiers and test delivery before enabling live OTP.
- Do not assume that using an SMS aggregator removes VT's Principal Entity obligations.

### Demo and failure behaviour

- Local/dev uses a fixed test OTP only in an isolated test environment or a test delivery sink. Never return the OTP in a production API response or log.
- If SMS dispatch fails, return a safe retryable error and keep the challenge subject to expiry/attempt rules. Do not create an authenticated session.
- Rate-limit by phone, IP/device/session and challenge, with abuse monitoring. Mask phone in logs and UI.
- Do not allow unknown drivers to self-register by OTP; driver must be pre-provisioned and activation code required on first activation.

Reference: [TRAI Advice to Senders](https://www.trai.gov.in/advice-to-senders). Provider and operator onboarding requirements must be checked with the selected vendor; TRAI guidance is not a substitute for telecom/legal review.

## 12.7 Supabase PostgreSQL, connection pooling and migration integration

Supabase PostgreSQL is the only application database. Better Auth and VT tables share the same database but use separate schemas.

- Persistent Express API: choose a direct PostgreSQL connection where the host network supports it; if IPv4-only, evaluate Supabase's session pooler. The exact endpoint/region/credentials must come from the project's Connect settings.
- Serverless or edge workloads, if ever used, generally need transaction pooling; transaction pooler limitations such as prepared statements/session state must be handled. Do not use an edge/serverless connection recipe blindly in the persistent Express API.
- All schema changes enter through canonical Supabase CLI migrations. Better Auth schema generation must be reviewed and consolidated into the same migration history; do not allow Better Auth CLI and Supabase CLI to mutate shared environments independently.
- Run empty-database migration replay and upgrade-path tests.
- Generated TypeScript database types are regenerated after approved schema changes and committed with the migration.
- PostGIS is enabled in the recommended dedicated `extensions` schema, never `public`.
- Do not expose `better_auth` schema through the Supabase Data API.

References: [Supabase PostgreSQL connection methods](https://supabase.com/docs/guides/database/connecting-to-postgres), [Supabase PostGIS](https://supabase.com/docs/guides/database/extensions/postgis), [Supabase database extensions](https://supabase.com/docs/guides/database/extensions).

## 12.8 Supabase Storage — product media, documents and evidence

### Bucket/access design

| Bucket class           | Data                                                                | Access model                                                                                                        |
| ---------------------- | ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `product-media`        | Approved public listing images                                      | Public read only if vendor intentionally publishes image; writes authenticated through backend-issued upload intent |
| `business-private`     | Business documents not intended for public display                  | Private                                                                                                             |
| `vehicle-documents`    | RC and fleet documents                                              | Private                                                                                                             |
| `verification-private` | KYC/provider evidence if lawful/provider flow requires VT retention | Private, highly restricted; minimize retention                                                                      |
| `trip-evidence`        | Loading/unloading photos, proof of delivery, discrepancy evidence   | Private, participant/owner-scoped                                                                                   |
| `statutory-documents`  | Individual e-way bills and consolidated trip documents              | Private                                                                                                             |

### Upload flow

1. Client asks Express for an upload intent with resource type/ID, document type and metadata.
2. Express verifies actor/resource authorization and returns a short-lived signed upload target or controlled multipart flow.
3. Client uploads directly to the target object path; never chooses arbitrary bucket/path owned by another user.
4. Client calls upload-complete with media ID.
5. Express verifies object exists, size, declared/observed MIME, checksum if available, uploader, resource association and allowed file policy.
6. Backend transitions the media record to accepted/attached and emits the business event.
7. Downloads use short-lived signed URLs after current resource authorization; private media is not shared with permanent public URLs.

### Additional controls

- Set bucket-level maximum file sizes and allowed content types.
- Validate file content server-side; client MIME alone is insufficient.
- Define whether malware scanning is needed and select a provider only if approved. Do not mark files `SCANNED` without actual scanning.
- Never expose Aadhaar/RC/evidence public URLs.
- Do not delete source evidence needed for an open dispute; apply approved retention/legal hold.

References: [Supabase Storage buckets](https://supabase.com/docs/guides/storage/buckets/fundamentals), [Supabase signed/private downloads](https://supabase.com/docs/guides/storage/serving/downloads).

## 12.9 Supabase Realtime — important Better Auth boundary

Supabase Realtime can deliver Broadcast/Presence to clients using channel authorization policies. Private channel permissions use RLS policies on `realtime.messages` and an authenticated identity/JWT context. Better Auth sessions do not automatically become Supabase Auth JWT claims.

**Therefore, do not assume browser/mobile clients can immediately connect to protected Supabase Realtime channels using Better Auth cookies.**

### Safe rollout

- Stage 1: PostgreSQL notifications/outbox are canonical. Clients refresh state via Express API; use normal refetch/polling for the initial release.
- Stage 2: backend worker may publish minimal events through a server-side Supabase Realtime integration. Client subscription auth must remain blocked until an identity bridge is designed and tested.
- Stage 3: Phase 0 identity spike evaluates a secure short-lived token/claims bridge or a backend-managed event transport (e.g. authenticated Express SSE) if Realtime authorization cannot be safely bridged.
- Stage 4: when approved, use private channels only, minimal event payloads and resource-scoped topic authorization. Clients always refetch the canonical record after an event.

Do not expose public channels for private orders, fleet records, driver locations or documents. Do not broadcast full location histories. Revocation/token expiry behaviour must be tested; policy changes may not instantly affect already-open subscriptions.

References: [Supabase Broadcast](https://supabase.com/docs/guides/realtime/broadcast), [Supabase Realtime Authorization](https://supabase.com/docs/guides/realtime/authorization).

## 12.10 PostGIS and location search

PostGIS is a database extension, not a third-party route provider.

Use it for:

- Storing normalized pickup/drop-off and fleet/owner coordinates as geographic points.
- Radius/proximity search for candidate fleet owners or service locations.
- Spatial filtering and indexed area queries.
- Spatially relating route stops and location pings where needed.

Do not use straight-line PostGIS distance as a freight distance or road ETA. Road routing is a separate integration. Store coordinate source, capture time and accuracy where coordinates are dynamic. For drivers, collect location only with appropriate permission and operational need, on active trips/approved states.

## 12.11 Routing and maps integration

### Separate three capabilities

1. **Geocoding/place lookup:** turns address/place input into coordinates and standardized display data.
2. **Road routing/route matrix:** supplies road distance/duration and, when supported, route geometry and route legs.
3. **Map display/navigation:** displays the route or launches navigation in the user's map app. This may use a different SDK/provider from the server routing API.

Do not assume one API key/provider gives all three capabilities or that one provider's display SDK has truck-safe routing.

### Google Routes API status

Google Routes API is a candidate for general route distance/duration and route-matrix requests, but usage is pay-as-you-go and Route Matrix is billed by element. Set billing budgets, quotas, field masks and request caching. Keep the route provider replaceable.

**Critical India limitation:** Google's current Large Vehicle Routing documentation says the feature is available only to limited customers and lists geographic availability as the contiguous United States and Japan; it is not listed as available in India. Its documentation also says large-vehicle routes can still be best-effort and may partially ignore restrictions. Do not promise Google truck-restriction-aware routing for Indian VT routes unless Google explicitly confirms future availability for VT's account/region.

For Indian freight:

- General road route distance/duration may be used if validated, but must be labelled as general routing rather than truck-safe/legal routing.
- Truck height/weight/width/length restrictions, local entry bans, permits, hazardous cargo restrictions and time windows need separately validated data or owner-reviewed corridor restrictions.
- If no reliable restriction source exists, mark route as `PROVISIONAL` and require owner review; do not silently claim legal access.
- Toll cost is a separate cost input. Do not assume route API toll coverage is complete or supported for the selected truck/region. Use explicit toll source, owner quote or labelled configured demo value.
- Store route provider, request parameters, route version, retrieved time, distance/duration, geometry reference and any restriction warnings.

### Route adapter flow

1. Dispatch/freight service sends origin, destination, stops and actual vehicle dimensions/weights where supported.
2. Adapter maps VT units to provider units and validates required fields.
3. Provider response is normalized into `route_plans` / `route_legs` candidate data.
4. Deterministic VT ETA engine adds loading/service time, waits, rest/break assumptions, pooling delay and buffers.
5. Compatibility/restriction validation runs separately; the routing provider response is not itself an eligibility approval.
6. Persist provider provenance and accepted route version. Re-fetch only when route inputs materially change or cache expires.

References: [Google Routes API](https://developers.google.com/maps/documentation/routes), [Google Routes pricing/billing](https://developers.google.com/maps/documentation/routes/usage-and-billing), [Google Large Vehicle Routing availability and limitations](https://developers.google.com/maps/documentation/routes/lvr).

## 12.12 Market data integration — OGD India / AGMARKNET

The OGD India catalogue for current daily mandi prices publishes wholesale minimum, maximum and modal prices and identifies the data as generated through AGMARKNET. The catalogue is updated periodically; the existence of a catalogue does not guarantee that VT has an approved API key, complete schema, stable rate limits or every commodity/market mapping needed.

### Ingestion design

1. Market-data worker requests the catalogue/API/download source configured for the environment.
2. Adapter validates response schema and required commodity/market/unit/date/price fields.
3. Normalize commodity/variety/market identifiers against VT reference data.
4. Store source observation date separately from VT retrieval time.
5. Reject malformed/unknown units; do not convert prices without a validated unit mapping.
6. De-duplicate by source record identity or approved composite natural key.
7. Mark freshness (`LIVE`, `CACHED`, `STALE`, `DEMO`, `UNAVAILABLE`) using a documented policy.
8. Expose only as a contextual market benchmark, never as seller asking price, available inventory or binding offer.

### Required fields

- Source code and source record/reference where supplied.
- Commodity, variety/grade, market/mandi and state.
- Minimum/modal/maximum price and price unit.
- Observation/arrival date and retrieval timestamp.
- Raw unit/source label, normalized unit, freshness and validation status.

Use the official OGD catalog/API where access/schema are confirmed. If not, use clearly labelled seed records with source/date metadata if known; do not scrape arbitrary websites or make static values appear live.

References: [OGD India current daily mandi-price catalogue](https://data.gov.in/catalog/current-daily-price-various-commodities-various-markets-mandi), [OGD India resource page](https://data.gov.in/resource/current-daily-price-various-commodities-various-markets-mandi).

## 12.13 Owner/business and driver identity verification (KYC)

KYC is a verification workflow, not a file-upload checkbox. Keep the provider boundary separate from the business/driver domain.

### Normalized workflow

1. VT creates a verification case with subject type, consent requirement and verification purpose.
2. Backend determines the lawful/provider-supported flow and captures required notice/consent evidence.
3. If provider-hosted, backend creates provider session/reference and redirects/launches the user as permitted.
4. If provider callback/webhook exists, verify it and record receipt; otherwise poll provider status using bounded jobs.
5. Normalize provider result to `PENDING`, `VERIFIED`, `REJECTED`, `MANUAL_REVIEW`, `UNAVAILABLE` or `DEMO`.
6. Store provider reference, consent version/time, safe reason code, decision time and permitted verification attributes.
7. Authorization/dispatch checks use canonical verification status, never an uploaded document alone.

### Aadhaar-specific path

UIDAI's OVSE is an offline-verification framework based on consent; it is not a generic unrestricted Aadhaar lookup. UIDAI's published OVSE page lists registration and technical prerequisites, including an organization domain/callback and public certificate requirements, and says offline verification cannot be performed on behalf of another entity. VT must independently establish whether it is eligible to register and perform the intended verification or whether another provider route is legally appropriate. Do not assume an external KYC vendor's access permits VT to act outside the approved arrangement.

- Do not store Aadhaar number or front/back images by default.
- Prefer provider-hosted or consent-based verification and minimal output/reference retention where available.
- If a provider legally requires VT to receive documents, obtain legal/security approval, restrict access, encrypt storage, define retention/deletion and avoid generic profile APIs/logs.
- `DEMO`, `MANUAL_REVIEW`, `PENDING`, `UNAVAILABLE` and inconclusive results never equal `VERIFIED`.

Reference: [UIDAI OVSE registration and requirements](https://uidai.gov.in/pa/ovse), [Aadhaar Authentication and Offline Verification Regulations](https://uidai.gov.in/).

## 12.14 Vehicle Registration Certificate (RC) verification

RC verification is independent of driver KYC and of document upload.

### Required provider contract

- Submit the minimum registration identifier and authorization/consent data required by the approved source.
- Receive provider reference, status and permitted vehicle attributes.
- Normalize match results to `VERIFIED`, `MISMATCH`, `PENDING`, `MANUAL_REVIEW`, `UNAVAILABLE` or `DEMO`.
- Compare returned attributes to the fleet owner's registered vehicle data; surface mismatched registration, class/body or other required fields for owner review.
- Preserve verification timestamp/source and any provider reference permitted by contract.

No direct public Vahan/Parivahan production API access is assumed. Research provider eligibility, permitted use, cost, rate limit and data retention before selection. OCR/manual review may extract/check a document but is not the same as authoritative government RC verification. An uploaded RC file remains `UPLOADED` until a permitted review/verification process updates its status.

## 12.15 E-way bill and GSP integration

E-way bill is a statutory document flow and must not be treated as an ordinary PDF upload.

### VT ownership boundary

- Individual consignment document records remain separate.
- A consolidated vehicle-trip manifest remains a separate trip-level document and does not replace individual consignment records.
- The legally responsible taxpayer/transporter must be determined from the actual transaction and current rules; do not assume driver or platform is the generator.
- Fleet-owner/authorized operations workflow requests generation/attachment/update. Driver app reads/downloads and reports missing/incorrect documents; it does not create official bills.

### Official integration onboarding

The official EWB API onboarding material states that taxpayers/transporters or GSPs seeking API use must qualify/shortlist under the GSTN process, request pre-production access, complete testing and test summaries, then complete production formalities such as IP allowlisting. The published prerequisite page lists automated invoicing, static SSL/TLS domain, pre-production testing and transaction-volume criteria. Another official FAQ surface has a different published volume threshold; the two public descriptions should be confirmed with the EWB helpdesk/GSP before eligibility is assumed. **Do not hardcode an assumed volume threshold as guaranteed eligibility.**

### Adapter operations

- Generate an individual EWB only for an eligible responsible party and complete validated invoice/consignment data.
- Read/get EWB status and validity from authoritative source.
- Update vehicle/Part-B only through an allowed authorized operation.
- Cancel/reject/extend only where the responsible party and current legal rules allow it.
- Generate/attach consolidated trip manifest where applicable and preserve all constituent EWB references.
- Record request/response reference, status, validity, vehicle number, transporter details and source timestamp only from authoritative provider response.
- Use sandbox/pre-production first; production credentials/IP allowlisting and end-to-end acceptance are separate release gates.

### Fallback

When no approved access is available, store a clearly labelled document reference or sample file as `DEMO`, `MANUAL_REVIEW`, `PENDING` or `UNAVAILABLE`. Never invent an EBN, validity period, official Part-B update or government-issued status.

References: [Official EWB API onboarding](https://docs.ewaybillgst.gov.in/apidocs/on-boarding-process.html), [Official EWB API prerequisites](https://docs.ewaybillgst.gov.in/apidocs/pre-requisites.html), [Official EWB developer portal](https://docs.ewaybillgst.gov.in/).

## 12.16 Driver location integration — Expo Location and device OS

Location integration has two parts: device capture and backend ingestion. The mobile app must not claim live tracking unless fresh, permissioned points are being received.

### Initial approach

- Start with foreground/active-trip location capture.
- Request permission contextually and explain the operational purpose.
- Only capture during a permitted availability/active-trip state; avoid continuous idle tracking.
- Each point includes trip/driver association, `captured_at`, server `received_at`, latitude, longitude, accuracy, source, session and sequence/client operation identifier.
- Backend rejects/flags invalid coordinates, implausible timestamps, stale/future points and points from a replaced session.
- Client displays last-known timestamp/freshness. No location point is not interpreted as stationary.

### Background location

Treat background location as a separate capability gate. It requires OS permission/configuration, task registration at module scope and real-device builds/tests; Android and iOS behaviour differ. Validate battery use, app termination/restart, permission downgrade, network loss and upload retries before enabling it for production trips. Do not assume a feature works because Expo Go or a simulator showed a foreground location.

### Privacy and cost controls

- Define sampling cadence through a configurable operational policy; do not choose high-frequency indefinite tracking by default.
- Use a bounded latest-location read model and a retention policy for historical pings.
- Only relevant business participants may view current trip location; never broadcast unrelated fleet locations.
- Use a separate geospatial index and partition/archive strategy if location volume grows.
- Do not use device time alone as authoritative; preserve server receive time and accuracy.

Reference: [Expo Location](https://docs.expo.dev/versions/latest/sdk/location/), [Expo TaskManager](https://docs.expo.dev/versions/latest/sdk/task-manager/).

## 12.17 Push notifications — Expo Push Service, APNs and FCM

### Device registration

1. Driver app requests OS permission at the relevant onboarding/operational moment.
2. App obtains Expo push token for the correct EAS project/application and sends it to Express with authenticated session/device metadata.
3. Backend associates token with Better Auth user/driver and platform, encrypts/restricts it and records token rotation/revocation.
4. On logout, device replacement or token invalidation, VT revokes the token record as appropriate.

### Delivery flow

1. Domain state transition writes canonical record and outbox event.
2. Notification worker creates an in-app `notifications` row first.
3. Push adapter sends a minimal, privacy-safe notification through Expo Push Service using server-side project credentials/access token if enabled.
4. Store Expo push ticket ID/reference and response status.
5. Worker checks push receipts later and handles provider errors; `DeviceNotRegistered` revokes the stale token.
6. User opens notification; client fetches current resource from VT API. Push body is not authoritative.

A successful Expo push ticket only means Expo accepted the message. An Expo receipt reports handoff status to APNs/FCM, not proof that a person saw the notification. Design for best-effort/at-least-once delivery; duplicate notification display is possible. Notification delivery failure must not roll back assignments/trips or change their canonical status.

References: [Expo Notifications](https://docs.expo.dev/versions/latest/sdk/notifications/), [Expo Push Service send and receipt handling](https://docs.expo.dev/push-notifications/sending-notifications/).

## 12.18 In-app notifications, realtime and other communication channels

### In-app notifications (confirmed product channel)

- Create `notifications` rows as part of the durable event processing flow.
- Recipient resolution is domain-specific: order participants, assigned driver, fleet owner or affected business membership.
- Store safe title/body/type/related resource and read time.
- Re-read authoritative resource for current state when opened.
- In-app notification history works even if push/SMS is disabled.

### Realtime

Follow Section 12.9. Until the Better Auth ↔ Supabase Realtime client authorization bridge is proven, prefer authenticated Express fetch/refetch or SSE rather than direct client subscriptions that rely on unverified Supabase Auth claims.

### Email, WhatsApp, voice and call masking

These are not confirmed implementation dependencies. Do not select Resend, SendGrid, WhatsApp Business API, Exotel, Twilio or another provider by assumption. If a future product decision requires a channel, introduce a `CommunicationProvider` interface with channel-specific consent, templates, delivery receipts, privacy rules, rate limits and provider onboarding. For Indian SMS/voice resources, review applicable TRAI/TCCCPR requirements before go-live. Do not send private order, KYC or trip details over a channel without an approved content/privacy policy.

## 12.19 Payments and subscriptions — mock adapters now, real provider later

### Order payment simulation

Use internal `DemoPaymentProvider`; it makes no HTTP call to any bank, UPI rail, payment gateway or escrow service.

- Methods shown to users may be `UPI`, `NEFT` and `RTGS`, but are labels for simulated outcomes only.
- Aggregate order advance is 20% of aggregate goods plus allocated freight; the balance is the remaining 80%.
- One aggregate order-level mock payment record; do not split the advance across individual payees in this build.
- Demo adapter can return backend-controlled `PENDING`, `SIMULATED_SUCCESS`, `SIMULATED_FAILED`, `CANCELLED` and simulated refund/adjustment states.
- `demo_flag=true`; every UI/API response says `DEMO — NO REAL MONEY MOVED`.
- Client must not submit arbitrary success status without backend-controlled scenario validation.
- Razorpay is excluded. No real gateway, bank transfer, escrow, split settlement, payout or refund is enabled.

### Business subscription simulation

- ₹899/month demo plan applies to vendor business and fleet-owner business subscription products, not driver accounts.
- Keep vendor and fleet-owner products/entitlements distinct even when they reference the same price plan.
- Vendor active entitlement allows new listing publication only; it does not block browsing/buying existing listings or accepted orders.
- Fleet-owner subscription entitlement is configurable; do not block core vehicle/fleet/dispatch operations until the exact gated feature is approved.
- Subscription transaction/payment records are separate from order-payment records.
- No AutoPay, mandate, provider checkout, real money, tax invoice claim or production recurring billing.

### Future live financial integration

Phase 10 requires a fresh provider/bank feasibility exercise that defines:

- Whether buyer pays seller and transporter directly, or VT needs an approved marketplace collection/distribution structure.
- Whether funds are collected once or separately, settlement recipients, timing, refund path and dispute handling.
- Eligibility for high-value ₹10 lakh–₹5 crore shipments and supported payment modes/limits.
- All-in fees per collection, beneficiary transfer, split, payout, settlement, refund and recurring subscription.
- Legal, regulatory, KYC, escrow/PA and banking approvals for the chosen model.
- Webhook signature, idempotency, reconciliation, bank statement/UTR validation and provider outage procedure.

Do not route marketplace funds into VT's ordinary operating account for redistribution without a reviewed and approved structure. No live financial integration should be enabled by changing a demo mode flag.

## 12.20 Route/map display provider boundary

The server-side routing provider and map-rendering SDK are separate choices.

- Server adapter computes road route/distance/duration and returns a normalized route snapshot or geometry reference.
- Web and driver clients render a map through a separately selected map SDK or open an external navigation app.
- Map display does not prove navigation compliance or actual arrival.
- Keep provider tokens restricted by platform/API/referrer where supported. A browser map key may be public-restricted; server routing key must remain private.
- Do not add Mapbox, Google Maps SDK, OSM tile provider or a navigation SDK to the stack without choosing a provider, checking licensing/attribution, usage pricing, cache rules and India coverage.

## 12.21 Integration status and fallback vocabulary

Use a consistent source/provenance vocabulary wherever data is displayed or persisted:

| State           | Meaning                                                                              | Permitted user-facing claim                        |
| --------------- | ------------------------------------------------------------------------------------ | -------------------------------------------------- |
| `LIVE`          | Received from provider/authoritative source and validated                            | Live/current only to the timestamp/freshness shown |
| `CACHED`        | Previously verified provider data served from cache within policy                    | Cached; show last retrieval time                   |
| `STALE`         | Data exists but freshness threshold exceeded                                         | Stale; request refresh/review                      |
| `SANDBOX`       | Provider sandbox/pre-production response                                             | Test/sandbox, not production                       |
| `DEMO`          | VT-generated simulated data/state                                                    | Demo/simulated; no external action occurred        |
| `MANUAL_REVIEW` | Human/provider process pending or completed without automated official link          | Manual review; identify source/actor where allowed |
| `PENDING`       | Request accepted but no authoritative final result                                   | Pending; do not infer success                      |
| `UNAVAILABLE`   | Provider not enabled, credentials missing, eligibility absent or service unreachable | Unavailable; show fallback/retry where safe        |
| `ERROR`         | Non-retryable or unresolved failure                                                  | Failed; show safe reason and support path          |

Never translate `SANDBOX`, `DEMO`, `PENDING`, `MANUAL_REVIEW` or `UNAVAILABLE` to `VERIFIED`, `DELIVERED`, `PAID`, `ISSUED` or another authoritative business state.

## 12.22 Integration rollout by backend micro-module

| Module version | Integration work                                                                               | Completion gate                                                                                                              |
| -------------- | ---------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `v0.4`         | PostgreSQL connectivity, migration tooling, connection-pool selection                          | Local/staging connectivity and migration replay pass                                                                         |
| `v0.5–v0.6`    | Better Auth PostgreSQL persistence and Express handler                                         | Session lifecycle works; schema isolated; handler middleware order correct                                                   |
| `v0.7`         | OTP `SmsProvider` interface, test sink, activation flow                                        | Pre-provisioned driver flow works without open sign-up; no OTP logged                                                        |
| `v0.8`         | Better Auth Expo client and secure native storage                                              | Driver test build logs in and preserves approved session behaviour                                                           |
| `v0.9`         | Better Auth ↔ DB/RLS identity bridge, Realtime authorization spike                             | Cross-tenant tests; documented direct Realtime decision/fallback                                                             |
| `v0.10`        | Integration registry, provider adapter package, secrets/env registry, job attempt logging      | No secrets in DB/client; adapter contracts and test doubles work                                                             |
| `v0.11`        | Webhook ingress, provider receipt dedupe, retries and replay controls                          | Duplicate/invalid callbacks cannot duplicate or mutate domain state                                                          |
| `v1.9`         | SMS provider onboarding and live OTP enablement, if business/legal sender requirements are met | TRAI/TSP/aggregator registration/template and end-to-end device delivery validated; otherwise retain approved test sink only |
| `v3.5`         | OGD/AGMARKNET ingestion adapter and seeded fallback                                            | Benchmark mapping, units, dates and freshness validated                                                                      |
| `v3.4`         | Supabase Storage product media integration                                                     | Signed upload, resource association and public/private access tests pass                                                     |
| `v4.4–v4.7`    | Order-payment and business-subscription demo adapters                                          | Demo state transitions and transaction separation pass; no provider calls                                                    |
| `v5.0–v5.2`    | Routing/geocoding adapter spike plus PostGIS proximity                                         | India route accuracy/cost tested; limitations clearly labelled; no false truck-safe claim                                    |
| `v7.5`         | Storage evidence/document integration                                                          | Driver evidence upload/download is private, authorized and idempotent                                                        |
| `v7.7`         | Expo Location capture/ingestion                                                                | Permission, timestamp, accuracy, stale state and device tests pass                                                           |
| `v8.3–v8.4`    | KYC and RC provider adapters                                                                   | Provider eligibility/access confirmed; status mapping and demo fallback tested                                               |
| `v8.5`         | EWB/GSP adapter                                                                                | Pre-production tests and production eligibility/approval complete; otherwise demo/manual state only                          |
| `v8.6`         | Routing provider production hardening                                                          | Provider choice, billing/quota, India behaviour and data provenance approved                                                 |
| `v8.7`         | Market data synchronization hardening                                                          | Monitoring, freshness, dedupe and schema drift alerts work                                                                   |
| `v8.8–v8.9`    | Durable workers, Supabase Realtime if identity bridge passes, Expo push/receipts               | Restart/retry tests; no notification treated as source of truth                                                              |
| `v9.2–v9.7`    | Integration security, load, failure, backup, incident and go-live verification                 | Provider-specific go-live checklist signed off                                                                               |
| `v10.x`        | Live bank/payment/subscription provider integrations                                           | Separate legal, commercial, technical and security approval                                                                  |

## 12.23 Provider selection and procurement checklist

Before selecting any external vendor/provider, record:

1. Business use case and domain owner.
2. Exact provider product/API and official documentation link.
3. Legal entity, onboarding eligibility and required registrations.
4. Sandbox/test credentials and test-case availability.
5. Production credentials, static IP/domain/certificate requirements if any.
6. Pricing, free tiers, usage metering, taxes and minimum commitments.
7. API quotas, rate limits, timeout guidance and concurrency limits.
8. Webhook/callback support, signature method and delivery retry policy.
9. Data categories sent/received, data residency, retention, deletion and processor contract.
10. SLA/status page/support escalation and provider outage procedure.
11. Required secrets, rotation/expiry owner and environment separation.
12. Fallback path and exact UI label when provider unavailable.
13. Test evidence: sandbox, end-to-end, failure/retry, duplicate event and access control.
14. Enablement approval by product/backend/security/legal owner as applicable.

No provider should be marked `LIVE` in VT configuration until required onboarding/production checks are completed and the end-to-end test evidence is stored.

## 12.24 Integration operational acceptance checklist

For each integration, confirm:

- [ ] Provider selected or explicitly left unselected.
- [ ] Correct sandbox/live mode per environment.
- [ ] Credentials stored outside Git, database and client bundles.
- [ ] Network timeouts, retryable errors and rate limits configured.
- [ ] Idempotency strategy defined for commands and callbacks.
- [ ] Webhook signature/verification and duplicate receipt handling tested where applicable.
- [ ] Provider references stored on the correct VT business record.
- [ ] Canonical status is not set by a browser redirect, UI click or unverified callback.
- [ ] Provider outage/failure produces a safe `PENDING`/`UNAVAILABLE`/`ERROR` state and an approved fallback.
- [ ] Logs redact OTPs, tokens, Aadhaar data, private documents, phone numbers and payment details.
- [ ] Health, latency, failure count, quota and cost metrics are recorded.
- [ ] Provider terms, pricing, retention and data-processing requirements are reviewed.
- [ ] Sandbox and production behaviour have separate test evidence.
- [ ] Reconciliation or manual exception procedure exists for the business workflow.

---

# 13. Versioning strategy

VT uses **phase-based micro-module versioning** for backend delivery. This is the planning and completion system requested for the backend: each phase has a major phase number, and each small independently testable module within that phase receives a minor identifier.

## 13.1 The phase-based version format

**Format: `v<phase>.<micro-module>`**

Examples:

- Phase 0 starts at `v0.0`, then `v0.1`, `v0.2`, `v0.3` …
- Phase 1 starts at `v1.0`, then `v1.1`, `v1.2`, `v1.3` …
- Phase 4 starts at `v4.0`, then `v4.1`, `v4.2` …

The first number identifies the phase. The second number identifies a micro-module/milestone within that phase. A version is complete only when its deliverables, tests, documentation and exit conditions pass—not merely when code is committed.

This is **not Semantic Versioning** and must not be confused with the API path or database migration filenames.

## 13.2 What counts as a micro-module release

Every `vN.M` should be a small, reviewable unit of backend capability. For example, `v6.4` may implement transport request intake; `v6.5` may implement eligible vehicle/driver candidates; `v6.6` may implement the atomic assignment command.

A micro-module is complete only when it has:

1. A clear responsibility and domain owner.
2. Its required schema/migration changes, constraints and indexes.
3. API contract or internal service interface, as applicable.
4. Server-side validation and authorization.
5. Unit/integration/API tests for success, failure and conflict paths.
6. Documentation and updated dependency/version status.
7. A repeatable acceptance check against seeded/test data.

Use pull-request labels/milestone metadata such as `phase-6`, `module-v6.6`, and `domain-dispatch`. Keep a small release ledger with status `PLANNED`, `IN_PROGRESS`, `IN_REVIEW`, `DONE`, `BLOCKED` and links to PRs/migrations/tests.

## 13.3 Independent API versioning

The REST API begins at `/api/v1`. This is independent from backend delivery milestones:

- Backend module `v4.3` can add a compatible field or endpoint without changing `/api/v1`.
- Add optional fields and endpoints compatibly within `/api/v1`.
- Do not repurpose existing fields or change enum meanings in place.
- Introduce `/api/v2` only for a breaking public contract or a documented migration strategy.
- Mobile applications may be installed at older versions; preserve compatibility through an agreed deprecation window and capability checks.

## 13.4 Independent database migration versioning

- Every structural change is a SQL migration committed to Git under `supabase/migrations/`.
- Migration filenames are timestamped/descriptive per Supabase CLI conventions; they are not named after `vN.M` module identifiers.
- Each migration header/description and PR must reference the related micro-module(s), for example `module: v6.6 atomic-dispatch-assignment`.
- A micro-module may need one or more migrations. Several small micro-modules may share a migration only when the schema changes are tightly coupled and reviewed together.
- Never rewrite an already-applied shared migration; add a forward migration.
- Better Auth schema changes are generated/reviewed and then committed through the same canonical Supabase migration history. Do not let Better Auth CLI and Supabase CLI independently mutate shared environments.
- Run migration tests on an empty database and an upgrade path before marking the module `DONE`.

## 13.5 Business-data versioning

Maintain immutable/traceable versions for:

- Listing asking-price history.
- Accepted offers and order terms.
- Freight rate card and formula version.
- Freight estimate and route plan.
- Capacity plan/assignment version.
- Reassignment history.
- Payment/subscription transaction history.
- Document and verification update history.

Critical mutable records use `version` or `updated_at` optimistic concurrency and reject stale updates.

## 13.6 Dependency and completion rules

- A micro-module cannot be marked `DONE` while a required predecessor is incomplete.
- A later phase may have planning/design work underway, but implementation must not bypass unfinished schema, identity or domain dependencies.
- The phase number does not imply a release date. The release ledger tracks actual status.
- Bug fixes remain attached to the original micro-module and use Git commits/PRs; do not create a new phase number for every patch.
- A separate document revision (e.g. Master Plan 1.1) is only the version of this planning document, not a backend module release.

# 14. Implementation phases and micro-module release plan

The backend is divided into phases. Each phase is further divided into small versioned micro-modules using the `vN.M` convention in Section 13. The sequence below is the recommended dependency order. It is a complete backend roadmap, not a promise that every future integration must be built during the initial event.

## Phase 0 — Architecture and platform foundation

**Goal:** establish a safe, reproducible codebase, database connection, auth foundation and shared contracts before product domains are implemented.

| Module version | Micro-module                                 | Scope / deliverables                                                                                                                                             | Completion check                                                                                                           |
| -------------- | -------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `v0.0`         | Existing-system and repository audit         | Inspect repos, branches, running services, installed packages, existing migrations/tables, screens, API routes and environments.                                 | No existing working asset is overwritten; inventory and gap report reviewed.                                               |
| `v0.1`         | Workspace and project scaffold               | pnpm workspace decision, app/package skeleton, TypeScript configs, pinned dependencies, lockfile and shared scripts.                                             | API/web/driver/shared packages build from a clean clone.                                                                   |
| `v0.2`         | Express API bootstrap                        | Node/Express app, route mounting, health/readiness, environment validation, CORS/origins, request IDs and structured errors.                                     | API starts in local environment and responds with stable health/error formats.                                             |
| `v0.3`         | Shared contracts and API skeleton            | Zod conventions, common response/error types, OpenAPI base, API client conventions and shared enums.                                                             | Vendor, fleet and driver clients can consume one agreed contract.                                                          |
| `v0.4`         | PostgreSQL connection and migration baseline | Supabase PostgreSQL project/local stack, `pg` pool, database role strategy, Supabase CLI migration history, generated DB types.                                  | Clean database can be created from committed migrations; connectivity and pool handling tested.                            |
| `v0.5`         | Better Auth database foundation              | Better Auth instance, PostgreSQL adapter, `better_auth` schema, schema generation, reviewed migration and schema validation.                                     | Better Auth user/session/verification tables operate in isolated schema; Supabase `auth` schema untouched.                 |
| `v0.6`         | Better Auth + Express integration            | Better Auth catch-all route, cookie/CORS/trusted origins, server session lookup and route middleware.                                                            | Browser login/session test passes; auth handler is mounted with correct middleware ordering.                               |
| `v0.7`         | Better Auth phone OTP technical spike        | Phone Number plugin configuration, SMS `sendOTP` adapter, signup restriction, pre-provisioned identity flow proof.                                               | OTP can verify an existing/pre-provisioned identity without enabling unrestricted driver self-sign-up.                     |
| `v0.8`         | Better Auth + Expo technical spike           | `@better-auth/expo`, secure session storage, native cookie/header handling, trusted app scheme and Expo SDK compatibility.                                       | Driver app authenticates against Express on test device/build; session survives approved app restart behaviour.            |
| `v0.9`         | Authorization/RLS bridge and CI baseline     | Better Auth ID → VT actor context; database role/grant/RLS experiment; lint/typecheck/test CI; migration checks.                                                 | Cross-user/business denial tests pass; RLS does not rely on Supabase Auth JWT claims.                                      |
| `v0.10`        | Integration foundation and provider registry | Provider adapter package conventions, integration mode/config registry, secret references, integration jobs/attempt records, normalized errors and test doubles. | One fake provider can be invoked and observed through a job with safe attempt history; no secrets are stored in DB/client. |
| `v0.11`        | Webhook and callback foundation              | Raw-body route handling, signature-verification interface, provider event receipt dedupe, correlation IDs, async processing and safe replay controls.            | Duplicate/invalid callbacks cannot duplicate or mutate business state; valid callback queues an idempotent job.            |

**Phase 0 gate:** Do not start business-domain endpoint implementation until authentication persistence, Better Auth account provisioning, database migration ownership and the RLS identity-context strategy are proven.

## Phase 1 — Identity, businesses and access control

**Goal:** implement real VT actors and workspace permissions on top of Better Auth.

| Module version | Micro-module                                        | Scope / deliverables                                                                                                                                                                      | Completion check                                                                                                                                                                                  |
| -------------- | --------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `v1.0`         | User profiles                                       | `profiles`, Better Auth user linkage, display/profile preferences and profile lookup.                                                                                                     | Authenticated user resolves to exactly one VT profile.                                                                                                                                            |
| `v1.1`         | Business records                                    | `businesses`, business types/capabilities, status and core contact data.                                                                                                                  | Vendor and fleet-owning businesses can be represented.                                                                                                                                            |
| `v1.2`         | Business memberships                                | Memberships, roles/capabilities, invites/acceptance state and workspace selection.                                                                                                        | A person can act in authorized business workspaces only.                                                                                                                                          |
| `v1.3`         | Vendor/fleet-owner onboarding                       | Controlled onboarding/provisioning for vendor and fleet-owner business accounts; self-registration policy applied.                                                                        | Unknown/unapproved account cannot gain a business workspace.                                                                                                                                      |
| `v1.4`         | Driver record provisioning                          | Fleet owner creates driver record, phone association, minimum profile and ownership relationship.                                                                                         | Driver record exists before driver activation; owner scope enforced.                                                                                                                              |
| `v1.5`         | One-time activation code                            | High-entropy code generation, hashed storage, expiry, attempts, revoke/reissue and atomic consumption.                                                                                    | Expired, reused, revoked or wrong-phone activation cannot succeed.                                                                                                                                |
| `v1.6`         | Driver activation + phone OTP                       | Guarded Better Auth phone verification and server-side linkage to the pre-created driver.                                                                                                 | Valid activation code + OTP activates only the matching driver; no OTP-only self-registration.                                                                                                    |
| `v1.7`         | Driver session registry                             | One active VT driver session, replacement/revocation and `DRIVER_SESSION_REPLACED` handling.                                                                                              | Old device/session requests are rejected after a new session becomes active.                                                                                                                      |
| `v1.8`         | Authorization policies                              | Business/resource/action checks, RLS/grant policies, session/context middleware and permission tests.                                                                                     | Cross-business, cross-fleet and cross-driver access tests fail closed.                                                                                                                            |
| `v1.9`         | Production SMS/OTP channel enablement (conditional) | Select SMS provider, complete required Principal Entity/header/template onboarding, configure production secrets, delivery attempt tracking and provider failover/manual recovery policy. | Live OTP delivery works on test numbers in production-like environment; DLT/provider prerequisites are confirmed. If not approved, keep controlled test sink and mark production SMS unavailable. |

## Phase 2 — Shared reference data and catalogues

**Goal:** establish standardized units, product/packaging and vehicle specifications used by all modules.

| Module version | Micro-module                       | Scope / deliverables                                                                                  | Completion check                                                         |
| -------------- | ---------------------------------- | ----------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| `v2.0`         | Measurement units                  | Unit catalogue, dimensions and deterministic conversions.                                             | Incompatible/unconvertible units are rejected.                           |
| `v2.1`         | Commodity taxonomy                 | Product categories, category-specific attributes and versioned spec schemas.                          | Catalogue data validates against defined product category.               |
| `v2.2`         | Packaging catalogue                | Sack/box/crate/pallet types, dimensions, net/tare weights, capacity and package-equivalent rules.     | Package data carries units and source/review status.                     |
| `v2.3`         | Vehicle taxonomy                   | Seven baseline vehicle classes, body types, equipment and restrictions.                               | Category labels do not replace actual vehicle specs.                     |
| `v2.4`         | Vehicle models and variants        | Validated manufacturer/model references with payload/dimensions as variant-specific data.             | Fit logic consumes actual configured values, not generic class defaults. |
| `v2.5`         | Corridor and location reference    | Locations, corridors, route segments and demo corridor configuration.                                 | Origin/destination/route references resolve consistently.                |
| `v2.6`         | Rate-card configuration foundation | Versioned corridor/class rate-card structures and source metadata, without choosing unverified rates. | Missing inputs remain incomplete rather than zero.                       |

## Phase 3 — Vendor catalogue and market data

**Goal:** allow sellers to manage standardized listings and buyers to discover them.

| Module version | Micro-module                          | Scope / deliverables                                                                              | Completion check                                                                                         |
| -------------- | ------------------------------------- | ------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| `v3.0`         | Product lots and listings             | Seller-owned lots/listings, category fields, package, quantity, asking price and listing state.   | Seller can create and retrieve own listing.                                                              |
| `v3.1`         | Listing publication entitlement check | Connect listing publication to active vendor subscription entitlement.                            | New publication is blocked without required vendor entitlement; existing active listings remain visible. |
| `v3.2`         | Listing inventory/quantity            | Available quantity, minimum order quantity and controlled updates.                                | Invalid quantities/units rejected; stock policy is explicit.                                             |
| `v3.3`         | Asking-price version history          | Immutable price versions and max two manual asking-price updates per seller business per IST day. | Concurrent edits cannot exceed daily limit; accepted snapshots do not change.                            |
| `v3.4`         | Product media                         | Private/public image policy, upload intents, completion and association.                          | Uploaded file ownership/type/size checked server-side.                                                   |
| `v3.5`         | Market benchmark records              | AGMARKNET/OGD data adapter and labelled seeded fallback.                                          | Asking price is separate from benchmark; source/date/unit/freshness visible.                             |
| `v3.6`         | Catalogue search and filters          | Search, filters, pagination, category/package/location/quantity.                                  | Buyer can discover only eligible, published listings.                                                    |

## Phase 4 — Procurement, orders and subscriptions

**Goal:** create aggregate orders with supplier consignments, versioned terms and mock payment/subscription contexts.

| Module version | Micro-module                                     | Scope / deliverables                                                                                                                          | Completion check                                                                        |
| -------------- | ------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| `v4.0`         | Cart foundation                                  | Buyer cart, supplier grouping, item quantities and package selections.                                                                        | Invalid item/quantity/package combinations rejected.                                    |
| `v4.1`         | Multi-supplier order creation                    | One aggregate buyer order with separate supplier line items and consignments.                                                                 | One order can represent multiple suppliers without merging consignment identities.      |
| `v4.2`         | Commercial terms snapshots                       | Accepted price/quantity/unit/quality/delivery terms versioning.                                                                               | Later listing edits cannot silently change an accepted order.                           |
| `v4.3`         | Order totals and payment arithmetic              | Goods subtotal, allocated freight input, disclosed charges, aggregate total, 20% advance and 80% balance.                                     | Server-calculated totals and rounding reconcile exactly.                                |
| `v4.4`         | Aggregate order mock payment                     | UPI/NEFT/RTGS-labelled simulation, pending/success/failure/cancel/refund simulation; one aggregate order-level advance record.                | Every state is labelled `DEMO — NO REAL MONEY MOVED`; no payee split or live payment.   |
| `v4.5`         | Subscription product and plan model              | Shared ₹899/month demo plan for vendor and fleet-owner business subscribers; distinct audience/product contexts; store amount as 89900 paise. | Plan does not attach to individual drivers; transaction is separate from order payment. |
| `v4.6`         | Vendor subscription entitlement                  | Mock subscription lifecycle; active vendor entitlement gates new listing publication only.                                                    | No restriction on buying/browsing existing listings or already accepted orders.         |
| `v4.7`         | Fleet-owner subscription status/entitlement slot | Owner business subscription record and mock payment/status. Fleet-owner gated capabilities remain configurable pending product approval.      | No unapproved dispatch/driver/vehicle restriction is enforced.                          |
| `v4.8`         | Offer/counteroffer and RFQ foundations           | Versioned offers, counteroffers, RFQs and bids if/when included in the approved product increment.                                            | Accepted offer references exact version; no event scope assumed automatically.          |

## Phase 5 — Freight, route planning and pooling

**Goal:** deterministic and explainable route-leg freight, compatibility and multi-truck pooled allocation.

| Module version | Micro-module                      | Scope / deliverables                                                                                                  | Completion check                                                                     |
| -------------- | --------------------------------- | --------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| `v5.0`         | Route plans, stops and legs       | Route-plan version, stop sequence, leg distances/durations and source state.                                          | Every transport plan has explicit ordered stops and legs.                            |
| `v5.1`         | Consignment-to-leg mapping        | `trip_leg_consignments`/equivalent membership and quantities physically aboard each leg.                              | Consignment only shares costs/capacity on legs it traverses.                         |
| `v5.2`         | Vehicle/cargo compatibility       | Weight, volume, physical dimensions, package handling, body/equipment, cargo restrictions and time windows.           | Each hard constraint independently passes; rejection reason returned.                |
| `v5.3`         | Freight base-cost engine          | Corridor/class rate × distance × one body/equipment multiplier + tolls + explicit extras; rate-card/formula snapshot. | Inputs and included/excluded fees are transparent; no ₹3.78 hardcoding.              |
| `v5.4`         | Occupancy factor                  | `U_i = max(weight ratio, volume ratio, compatible package-capacity ratio)`.                                           | Unit conversions/unknown inputs and hard checks are tested.                          |
| `v5.5`         | Per-leg pooled allocation         | Allocate shared vehicle/toll/shared-route cost by `U_i / sum(U)` for shipments aboard; add shipment-specific charges. | Every leg's allocations reconcile to route cost; no double utilization surcharge.    |
| `v5.6`         | FTL and PTL modes                 | Dedicated full-truck exclusion from pool; PTL/pooled rules and owner acceptance.                                      | FTL never enters a pooled cost allocation.                                           |
| `v5.7`         | Multi-truck pooling scenario      | Two trucks, three consignments, multi-leg route chain; deterministic candidate/eligibility and cost calculation.      | Scenario matches PRD acceptance cases and rejects one deliberately incompatible fit. |
| `v5.8`         | Quote snapshot and re-calculation | Owner quote, version/acceptance, material change approval and recalculation after route/pool changes.                 | Accepted freight is versioned; revised quote requires relevant acceptance.           |

## Phase 6 — Fleet management and dispatch

**Goal:** fleet-owner workspace, eligible resource selection, conflict-safe reservations and owner-led assignment/reassignment.

| Module version | Micro-module                           | Scope / deliverables                                                                                                                | Completion check                                                                                                       |
| -------------- | -------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `v6.0`         | Fleet owner workspace                  | Owner/business fleet scope and dashboard aggregates.                                                                                | Owner sees only own fleet and offered requests.                                                                        |
| `v6.1`         | Vehicle registry                       | Vehicle class/body/equipment, payload, usable volume, dimensions, RC state and restrictions.                                        | Invalid/missing units are not treated as zero or verified.                                                             |
| `v6.2`         | Vehicle document metadata              | RC upload state and verification state separated; private storage.                                                                  | Owner-scoped document access; upload does not equal verification.                                                      |
| `v6.3`         | Driver roster and association          | Driver list/detail, owner association and driver status/KYC state.                                                                  | Owner sees only associated drivers and permitted fields.                                                               |
| `v6.4`         | Availability and capacity reservations | Availability override, private/platform reservations and route-leg commitments.                                                     | Override cannot bypass active booking conflicts or hard constraints.                                                   |
| `v6.5`         | Transport request intake               | Owner request queue, details, accept/reject and status.                                                                             | Request state changes only after backend authorization and validation.                                                 |
| `v6.6`         | Eligible vehicle/driver candidates     | Candidate lists with explicit rejection reasons and freshness/version.                                                              | Candidate list is not treated as a reservation.                                                                        |
| `v6.7`         | Atomic assignment command              | Revalidate request, vehicle, driver, capacity, timing, route, pooling and conflicts in one transaction.                             | Concurrent attempts cannot double-book resources or partially commit.                                                  |
| `v6.8`         | Driver acknowledgement deadline        | Persist one-hour deadline, acknowledgement state and overdue event.                                                                 | Timeout alerts owner; does not silently cancel assignment.                                                             |
| `v6.9`         | Owner-led reassignment                 | Reassignment history, replacement eligibility, document/route validation and affected-party acceptance where material terms change. | Previous assignment remains in history; old resource commitment released only after successful replacement transition. |

## Phase 7 — Driver trip execution and evidence

**Goal:** the driver app executes assigned work and writes authoritative operational events.

| Module version | Micro-module                                   | Scope / deliverables                                                                         | Completion check                                                                             |
| -------------- | ---------------------------------------------- | -------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| `v7.0`         | Trip and assignment read model                 | Assigned/current trip detail, cargo, route, documents and next permitted action.             | Driver can read only own assigned trip resources.                                            |
| `v7.1`         | Trip state machine                             | Canonical server-owned milestones, actor permissions and valid transitions.                  | Client cannot submit arbitrary status strings/transitions.                                   |
| `v7.2`         | Assignment acknowledgement and conflict report | Driver acknowledgement, report unavailability/emergency and owner review signal.             | Driver report does not unilaterally cancel the booking.                                      |
| `v7.3`         | Buyer/seller readiness handshake               | Record both parties' readiness before loading starts.                                        | Loading cannot start until readiness requirement is satisfied or approved exception applied. |
| `v7.4`         | Pickup/load/unload events                      | Actual cargo/package counts, weight/volume corrections, evidence and capacity recalculation. | Actuals are distinct from planned values; owner approval required for material plan changes. |
| `v7.5`         | Evidence/media service                         | Upload intents, private media, stage association, timestamps and ownership checks.           | No public permanent links for private evidence; duplicates/retries are safe.                 |
| `v7.6`         | Delivery confirmation                          | Receiver confirmation and approved evidence combination; delivery summary.                   | Trip is not marked delivered solely from client-side success.                                |
| `v7.7`         | Driver location                                | Permissioned active-trip locations, capture/receive time, accuracy and freshness.            | Stale points are not presented as live.                                                      |
| `v7.8`         | Offline/sync model                             | Approved local queue, idempotent replay, optimistic concurrency and conflict state.          | Locally queued action is never shown as server-accepted.                                     |

## Phase 8 — Documents, verification, notifications and integrations

**Goal:** make external data/document services replaceable, auditable and truthfully labelled.

| Module version | Micro-module                                     | Scope / deliverables                                                                                                                                          | Completion check                                                                                                           |
| -------------- | ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `v8.0`         | Document registry                                | Generic private document metadata and business-object links.                                                                                                  | Access is scoped to participant/resource and storage object.                                                               |
| `v8.1`         | Consignment document records                     | Individual invoice/challan/e-way-bill references and authority/status.                                                                                        | Each consignment has its own document record where applicable.                                                             |
| `v8.2`         | Trip manifest records                            | Consolidated vehicle-trip document with constituent consignment references.                                                                                   | Consolidated document never substitutes for individual bill records.                                                       |
| `v8.3`         | KYC adapter boundary                             | Provider interface, consent/evidence references, status normalization and manual/demo fallback.                                                               | No KYC approval claim without authoritative provider result.                                                               |
| `v8.4`         | RC verification adapter                          | Authorized source/provider interface and demo/manual states.                                                                                                  | No automatic RC verification based only on uploaded document.                                                              |
| `v8.5`         | E-way bill/GSP adapter                           | Official generation/update/status where eligible access exists; otherwise demo refs.                                                                          | No fabricated EBN, validity or official update status.                                                                     |
| `v8.6`         | Routing adapter                                  | Google Routes or selected provider, route matrix, vehicle constraints where supported and fixture fallback.                                                   | Live vs seeded route clearly distinguished.                                                                                |
| `v8.7`         | Market-data adapter hardening                    | AGMARKNET/OGD data freshness, normalization, retrieval history and fallback.                                                                                  | Source/date/unit/freshness stored and visible.                                                                             |
| `v8.8`         | Transactional outbox and worker                  | Durable delivery, lease, retry, timeout and expiry jobs.                                                                                                      | Events survive API/worker restart and do not duplicate side effects.                                                       |
| `v8.9`         | Notification and realtime delivery               | In-app notifications, private Realtime events only after auth bridge passes, Expo push token registration, push tickets/receipts and device-token revocation. | Notifications are informational; database remains source of truth; provider acceptance is not represented as user receipt. |
| `v8.10`        | Integration health and reconciliation dashboards | Provider health, latency/error/quota counters, stale-job views, retry exhaustion and controlled manual replay.                                                | Team can see unavailable/degraded provider state and recover a failed job without editing business rows manually.          |

## Phase 9 — Incidents, security, reliability and release readiness

**Goal:** harden the entire system so the three applications can depend on stable backend behaviour.

| Module version | Micro-module                        | Scope / deliverables                                                                                    | Completion check                                                                                          |
| -------------- | ----------------------------------- | ------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| `v9.0`         | Incident/dispute lifecycle          | Incident categories, parties, evidence, responses and mutually agreed outcomes.                         | No automatic liability adjudication; unresolved issue stays open; 48-hour target is response/triage only. |
| `v9.1`         | Activity/audit history              | Append-only actor/action/resource/outcome events; appropriate business/owner visibility.                | No global admin console is created; personal data is minimized.                                           |
| `v9.2`         | Authorization/RLS security suite    | Cross-tenant tests, Better Auth context, DB grants, private Storage policies and secret scanning.       | Unauthorized access fails closed in API, DB and Storage tests.                                            |
| `v9.3`         | Transaction/concurrency suite       | Assignment races, activation code races, idempotency, cancellation/pool recalculation and outbox retry. | No partial writes or duplicate business effects in tested race cases.                                     |
| `v9.4`         | API and end-to-end suite            | Vendor → fleet owner → driver → delivery → vendor visibility across seeded scenarios.                   | Complete journey repeats without manual DB repair.                                                        |
| `v9.5`         | Observability and operations        | Structured logs, metrics, alerts, request correlation, runbooks and error budgets appropriate to scale. | Important failures are diagnosable without logging secrets/private documents.                             |
| `v9.6`         | Backup/restore and release workflow | Database backup, restore rehearsal, migration rollout, rollback/forward-fix and deployment gates.       | Restore and deployment are rehearsed.                                                                     |
| `v9.7`         | Production approval gate            | Provider/legal/commercial approvals, load/device tests and final security review.                       | Only verified and approved integrations are enabled in production.                                        |

## Future phase roadmap — separate from the first stable backend

These are additional phase numbers in the same scheme. They are not prerequisites for the initial modular backend and require separate product approval.

### Phase 10 — Production financial integrations

- `v10.0` Payment-provider and bank integration feasibility, fee model and regulatory review.
- `v10.1` Approved live collection integration, if selected.
- `v10.2` Approved marketplace split/settlement flow, if legally/provider permitted.
- `v10.3` Escrow/milestone release integration, only through an approved arrangement.
- `v10.4` Live recurring vendor/fleet-owner subscription billing and invoice/tax handling.
- `v10.5` Subscription mandates/AutoPay, if commercially and technically approved.

No live payment module is part of the mock-only event payment implementation. Razorpay remains excluded unless the user explicitly reverses that decision.

### Phase 11 — Advanced logistics and scale

- `v11.0` Advanced multi-fleet route optimization and larger constraint sets.
- `v11.1` Validated truck restrictions/permit/road access data integrations.
- `v11.2` Telematics/geofencing and carefully bounded background location.
- `v11.3` Fleet analytics, utilization and service reliability reporting.
- `v11.4` Additional commodity/vehicle/packaging catalogues and regional expansion.
- `v11.5` Franchise/dealer/global account structures after identity, tax, currency and legal expansion design.

# 15. Testing strategy

## 15.1 Unit tests

Test pure domain logic:

- Money arithmetic, paise rounding and aggregate advance/balance.
- Listing price update daily limit in IST.
- Package/unit conversion.
- Weight, volume and dimensional compatibility.
- Cargo/body/equipment constraints.
- Occupancy factor and per-leg pooled allocation.
- FTL exclusion from pooling.
- Freight reconciliation and deterministic residual distribution.
- ETA service time/buffer assumptions.
- State transition actor permissions.
- Cancellation recomputation and simulated refund adjustment.
- Subscription entitlement and expiry logic.
- Driver activation-code hashing/expiry/consume semantics.

## 15.2 Database integration tests

- Foreign keys/check constraints/unique constraints.
- Reservation transaction rollback on failed fit or conflict.
- Concurrent assignment attempts.
- Concurrent activation-code consume.
- One-active-driver-session constraint.
- Outbox insertion atomic with domain transaction.
- Migration from empty database and from previous migration state.
- RLS tests for anonymous, user A, user B, owner A, owner B, driver A and driver B.
- Storage policy tests for correct/wrong business and assigned-trip scope.

## 15.3 API contract tests

For every mutation, test:

- Valid request and expected response.
- Invalid fields/units.
- Unauthorized and forbidden actor.
- Stale version conflict.
- Duplicate idempotency key.
- Missing or wrong relationship/resource ID.
- Provider timeout/unavailable state.
- Safe error message without sensitive data.

## 15.4 End-to-end scenarios

1. Vendor creates a listing; another vendor discovers and orders it.
2. Buyer creates multi-supplier order; backend computes aggregate order and payment simulation.
3. Fleet owner receives requests and assigns two trucks/drivers to the seeded plan.
4. Driver activates using owner code + OTP and acknowledges assignment.
5. Driver records loading quantity/photo; discrepancy appears in fleet-owner/vendor views as permitted.
6. Trip milestones update shared order progress.
7. One unloaded pooled consignment cancels; remaining route freight and aggregate advance recalculate.
8. Mid-trip reassignment exception validates replacement and preserves history.
9. Mock subscription activates only the configured entitlement.
10. Failed notification/provider delivery leaves business state correct.

---

# 16. Deployment and environments

## 16.1 Required environments

| Environment        | Purpose                                    | Data/credentials                                                                  |
| ------------------ | ------------------------------------------ | --------------------------------------------------------------------------------- |
| Local              | Individual development and automated tests | Local Supabase, seeded synthetic data, fake providers                             |
| Shared development | Cross-application integration              | Separate non-production Supabase project, non-production secrets                  |
| Staging            | Rehearsal and release verification         | Production-like configuration, synthetic or approved masked data                  |
| Production         | Real businesses and approved integrations  | Production credentials, monitored access, backup/restore and operational controls |

Do not reuse production Better Auth users, provider credentials, Storage buckets or database between environments.

## 16.2 Hosting topology

Recommended logical deployment:

- Next.js web application hosted on a platform that supports the selected Next.js deployment mode.
- Express API deployed as a persistent Node.js service (not assumed to be a serverless function if a worker/persistent connection is required).
- Worker deployed as a separate process/container from the same backend codebase, sharing database and environment config.
- Supabase managed PostgreSQL/Auth/Storage/Realtime.
- Expo EAS build/distribution for mobile.

Choose the exact API hosting provider only after testing long-running worker support, region/latency, connection pooling, deployment logs, secrets, health checks and cost. Do not put background jobs in a process that may be frozen after each request.

## 16.3 Environment variables and secrets

- Validate all environment variables at startup with a schema.
- Keep separate API, database and provider secrets by environment.
- Never prefix server secrets with `NEXT_PUBLIC_` or expose them to Expo app config/build.
- Do not commit `.env` files; maintain `.env.example` with names and safe placeholders only.
- Rotate credentials and document ownership/rotation process.
- Do not log Authorization headers, OTP, activation code, Aadhaar data, signed URLs or secret values.

## 16.4 Database connectivity

Choose direct/session/transaction pooling based on runtime and connection requirements. Test serverless/long-lived application behaviour and prepared-statement compatibility before selecting a connection string. The `pg` pool used by Better Auth/domain repositories and Supabase JS clients used for Storage/Realtime are different connection paths; document which service uses which.

---

# 17. CI/CD and team development workflow

## 17.1 Pull request checks

Every PR should run:

1. Formatting/lint.
2. TypeScript typecheck.
3. Unit tests.
4. API contract/schema validation.
5. Build for impacted apps/packages.
6. Database migration test against clean local Supabase.
7. Database policy/RLS tests for changed tables.
8. OpenAPI breaking-change check where feasible.

## 17.2 Branching recommendation

Use protected integration branch (`main` or the team's agreed equivalent) and short-lived feature branches. A feature PR should include:

- Module/feature ID.
- Schema migration if required.
- API contract update.
- Tests.
- UI/client compatibility note.
- Rollback/forward-fix note for data/schema changes.

Do not allow separate application teams to merge competing versions of the same API schema without a shared contract review.

## 17.3 Database migration workflow

1. Pull latest migrations and inspect current local/remote schema state.
2. Create migration using the current Supabase CLI's `migration new` command (confirm exact syntax via CLI help).
3. Add tables/columns/constraints/indexes/functions/policies/grants.
4. Apply locally and run SQL/RLS tests.
5. Generate/update database TypeScript types.
6. Review query plans for high-impact indexes.
7. Commit migration and code together.
8. Deploy migration before or in a backward-compatible order with API deployment.
9. Verify migration history and post-deploy health.

Do not use a one-off Dashboard schema edit as the only source of truth. Avoid editing an already shared migration; add a new migration.

---

# 18. Observability, reliability and operational controls

## 18.1 Structured logging

Each API/worker log should include where applicable:

- `request_id` / `correlation_id`
- actor type and actor ID (not raw credentials)
- business ID or driver ID where safe
- domain resource ID (order/trip/assignment/etc.)
- action/command name
- outcome and safe reason code
- duration and retry count
- provider name/status without secrets or raw sensitive payloads

## 18.2 Metrics

Initial useful metrics:

- API request rate, error rate and latency by route/domain.
- Auth OTP request/verify failures and rate-limit counts.
- Driver activation failures/replays and session replacement count.
- Assignment success/conflict rate.
- Acknowledgement timeout count.
- Freight estimate calculation failures/incomplete inputs.
- Outbox queue size/oldest pending age/retry failures.
- Push delivery attempts/failures.
- Storage upload completion/failure.
- Provider adapter latency/availability.
- Database connections, slow queries, locks and transaction retries.

## 18.3 Health checks

- `/health/live`: process is running.
- `/health/ready`: required dependencies are reachable and the service can accept traffic.
- Worker health: last successful poll, queue backlog and failed job state.

Do not expose database secrets, internal stack traces or provider payloads through public health endpoints.

## 18.4 Backups and recovery

- Confirm Supabase backup/PITR capabilities under the selected plan before production.
- Test restoration into a separate environment.
- Document recovery point/recovery time expectations before launch rather than inventing guarantees.
- Keep critical external document/provider references and domain histories exportable.
- Test that migration restore/forward-fix plans are operational.

---

# 19. Privacy, compliance and data-retention planning

This section is engineering planning, not legal advice. Sensitive identity, location, payment and statutory-document flows require suitable legal/provider review before production.

## 19.1 Data minimization

- Store only data needed for the product and operational purpose.
- Prefer provider verification reference/status over raw Aadhaar number/image.
- Keep driver personal data hidden from unrelated vendors and fleets.
- Limit precise driver location to authorized active-trip/operational contexts.
- Use private storage for RC, KYC, delivery proof and dispute evidence.
- Define retention and deletion rules for each file and location data class before production.

## 19.2 Retention classes to define

| Data class                   | Initial approach                                                                                             |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------ |
| Auth/session metadata        | Follow Auth provider controls; VT driver session history kept only as needed for security/support            |
| Activation code hashes       | Delete or irreversibly retire after expiry/consumption, retain non-secret event trace only                   |
| Driver location              | Short, purpose-limited operational retention; exact duration pending                                         |
| KYC/RC records               | Retain minimum approved verification reference/status and required evidence under provider/legal policy      |
| Product images               | Retain while listing/accepted orders require them, subject to deletion policy                                |
| Delivery/dispute evidence    | Retain per contract/legal/operational policy; exact duration pending                                         |
| E-way bills/invoices         | Follow applicable statutory and contractual retention requirements after legal confirmation                  |
| Audit/financial mock records | Preserve history for debugging/demo consistency; do not mistake mock records for statutory financial records |

## 19.3 Consent and transparency

- Explain why location is collected and when tracking is active.
- Ask permission at the relevant user journey, not at irrelevant app startup.
- Identify external verification provider and data flow in the appropriate consent/notice.
- Do not claim emergency monitoring/SOS response unless an actual staffed process exists.
- Give users accurate states when permissions are denied or integrations are unavailable.

---

# 20. Open decisions and dependencies

These items do not invalidate the architecture. They must be resolved before the affected feature is made production-authoritative.

## 20.1 Product/workflow decisions

| Item                                | Current safe treatment                                                                                   | Required decision                                                                                                                                         |
| ----------------------------------- | -------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Vendor registration                 | Phone OTP proposed                                                                                       | Self-registration vs invitation/provisioning; duplicate business and membership rules                                                                     |
| Fleet-owner provisioning            | Owner workspace/phone OTP proposed                                                                       | Eligibility and onboarding process                                                                                                                        |
| Driver activation                   | Owner-created driver + one-time activation code + phone OTP; one active session                          | Confirm expiry/attempt policy values and code handover channel during implementation/security review                                                      |
| Vendor subscription                 | ₹899/month mock plan for vendor business accounts; active entitlement gates new listing publication only | Production billing, tax treatment, term, renewal/refund policy and exact billing account unit                                                             |
| Fleet-owner subscription            | ₹899/month mock plan also applies to fleet-owner business accounts; not a driver subscription            | Exact fleet-owner entitlement/gated features and whether subscription is per fleet business/account or another unit; do not block dispatch until approved |
| Delivery confirmation               | Backend confirmation/evidence required                                                                   | Receiver OTP/signature/photo/authorized confirmation combination, expiry/retry/fallback                                                                   |
| Partial delivery/quantity tolerance | Capture expected vs actual                                                                               | Units, precision, tolerance, edit-after-submit and shortage/overage policy                                                                                |
| Vehicle/driver availability         | Must not override hard bookings/conflicts                                                                | Exact availability calendar and owner override interaction                                                                                                |
| Mid-trip reassignment               | Owner-authorized after validations; relevant party acceptance on material term changes                   | Exact pause/resume events and who must acknowledge in exceptional case                                                                                    |
| GPS cadence/background              | Permissioned active-trip capture                                                                         | Cadence, background scope, battery/freshness and retention                                                                                                |
| Offline support                     | Queue only safe idempotent actions; local queued != server accepted                                      | Exact actions/cache scope, retry order and conflict policy                                                                                                |
| Support/SOS                         | Do not promise response without actual service                                                           | Support ownership, channel/hours and emergency operations                                                                                                 |
| Dispute categories                  | Evidence-backed, mutually agreed outcome, 48h triage target                                              | Detailed category/resolution/retention matrix                                                                                                             |
| Commercial fee                      | No transaction commission/extra fee unless approved                                                      | Future monetization/payer decision                                                                                                                        |

## 20.2 External dependencies

| Dependency                          | Owner/next action                                                                                                                | Fallback                                                    |
| ----------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| Better Auth phone/SMS configuration | Backend/infra: confirm project settings, SMS provider, India delivery and limits                                                 | Demo OTP flow that does not claim SMS delivery              |
| Supabase project and CLI            | Backend/infra: create local and shared projects; pin compatible CLI; verify migrations/RLS and the separate `better_auth` schema | Local PostgreSQL/Supabase stack                             |
| Vehicle/packaging source sheet      | Product/data: compare actual sheet with researched catalogue                                                                     | Labelled demo fixtures; no unsupported capacity claims      |
| Carrier rate quotes                 | Fleet/business: obtain two quotes for the chosen route/class and inclusion terms                                                 | Configurable illustrative rate card clearly marked demo     |
| Routing provider account/billing    | Infra: decide Google Routes or alternative; test truck parameters and costs                                                      | Labelled route distance/duration fixture                    |
| Market-data API/schema              | Data/integration: verify API access and current schema                                                                           | Labelled seeded benchmark data                              |
| UIDAI/KYC eligibility/provider      | Product/legal/integration: identify eligible route and consent/retention model                                                   | `DEMO`, `MANUAL_REVIEW`, `PENDING`, `UNAVAILABLE`           |
| RC source/provider                  | Product/legal/integration: confirm authorized lookup/verification source                                                         | Manual/demo verification label                              |
| E-way bill/GSP                      | Operations/legal/integration: confirm eligible taxpayer/transporter/GSP route and API access                                     | Sample non-official EWB/manifest references marked `DEMO`   |
| Expo push credentials               | Mobile/infra: configure Android/iOS/APNs/FCM/Expo as selected                                                                    | In-app notification state only                              |
| Background location                 | Mobile: physical-device permission/battery tests                                                                                 | Foreground/active-trip location and clear unavailable state |
| Hosting and region                  | Infra: compare persistent Node worker, database region, logs and cost                                                            | Local/shared staging deployment                             |

## 20.3 Technical choices to finalize during Phase 0

- Existing repository layout vs new pnpm monorepo.
- Whether vendor and fleet owner portals share one Next.js app/deployment.
- Better Auth integration, server-side driver identity provisioning flow, phone/SMS provider and the Better Auth ↔ PostgreSQL/RLS identity-context strategy.
- Which backend operations use the application DB role vs narrowly scoped worker/integration roles.
- Exact RLS policy design and exposed schema/grant policy.
- PostGIS extension schema and whether the initial queries require spatial indexes.
- Worker deployment topology and lease strategy.
- API hosting provider and database pool mode.
- File scanning, upload size/MIME limits and retention rules.
- Canonical enum names/status transition matrix with the UI/UX source.

---

# 21. Major risks and mitigations

| Risk                                                          | Impact                                               | Mitigation                                                                                                                                   |
| ------------------------------------------------------------- | ---------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| Three apps create separate definitions of orders/trips/status | Conflicting user experience and data                 | Shared contracts and single domain ownership                                                                                                 |
| Fleet double booking                                          | Financial/operational failure                        | Atomic reservation command, unique/exclusion constraints, concurrency tests                                                                  |
| Driver activation code leaked/reused                          | Account takeover                                     | High entropy, hash only, expiry, rate limit, atomic consume, revoke/reissue                                                                  |
| OTP/provider failure                                          | Login unavailable                                    | Demo OTP fallback; clear provider status; no self-registration bypass                                                                        |
| Session lock only in client                                   | Old device still sends requests                      | Backend driver-session registry checked on every API request                                                                                 |
| RLS/grant misconfiguration                                    | Cross-business data exposure                         | Explicit least-privilege grants + RLS tests for multiple actors; never disable RLS to fix access errors                                      |
| Service role used for every request                           | RLS bypass and broad blast radius                    | Keep service role server-only; use user-scoped client for user operations where possible; isolate trusted worker privileges                  |
| Freight input uncertainty                                     | Incorrect quote                                      | Versioned rate card, clear source/DEMO label, no missing-as-zero rule, carrier quote confirmation                                            |
| Wrong route-leg membership                                    | Incorrect pooling cost/capacity                      | Explicit `trip_leg_consignments`, test the seeded multi-leg example                                                                          |
| Driver offline/stale events                                   | Duplicates or incorrect status                       | Idempotency keys, versions, server acknowledgement, stale conflict handling                                                                  |
| Raw Aadhaar/document leakage                                  | Sensitive data exposure                              | Authorized provider, least data, private storage, short-lived signed access, no raw values in logs                                           |
| Fabricated e-way bill/verification status                     | Compliance and trust risk                            | Authoritative provider result only; otherwise explicit DEMO/MANUAL/PENDING                                                                   |
| Push/realtime delivery failure                                | Missed notification                                  | Durable domain state + outbox retry; UI refetches source of truth                                                                            |
| Background GPS kills battery or fails                         | Bad tracking/battery/privacy                         | Permissioned cadence, foreground-first validation, real-device tests, retention controls                                                     |
| Mock payment mistaken for real                                | Misrepresentation                                    | `demo=true`, `*_DEMO` statuses and persistent DEMO — NO REAL MONEY MOVED label                                                               |
| Fleet-owner subscription entitlement unclear                  | Unapproved subscription rule blocks operational work | ₹899/month applies to fleet-owner business accounts; show status but do not restrict dispatch/fleet operations until entitlement is approved |
| Migration drift                                               | Different dev/staging/prod schemas                   | Git migrations only, CI replay, migration review and drift checks                                                                            |
| Monolith becomes tangled                                      | Slow changes                                         | Domain package boundaries and dependency rules; no microservices until justified                                                             |

---

# 22. Required backend documentation set

This master plan is the umbrella document. It should be supported by implementation artifacts as they are created:

1. **Architecture Decision Records (ADRs):** one decision per file (Auth model, database access, worker, hosting, realtime, storage, routing).
2. **ERD:** canonical entity relationships, cardinality, ownership and lifecycle history.
3. **Data dictionary:** every field, type, unit, nullability, privacy class and authoritative source.
4. **OpenAPI spec:** all routes, request/response schemas, auth requirements, status codes and examples.
5. **State transition matrix:** source state, action, actor, guards, next state and emitted event.
6. **RLS/access matrix:** table/action by anonymous, vendor buyer, vendor seller, fleet owner, driver and trusted worker.
7. **Integration contracts:** provider interface, external schema mapping, error mapping, rate limits and fallback.
8. **Migration catalogue:** ordered migrations, rollback/forward-fix notes and environment state.
9. **Seed-data guide:** repeatable vendor/order/fleet/driver/pooling data; no real personal data.
10. **Runbooks:** deploy, rollback, restore, provider outage, session revocation, stuck outbox and document failure.

---

# 23. Initial implementation backlog by workstream

| Workstream                | First deliverables                                                                                    | Depends on                                      |
| ------------------------- | ----------------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| Architecture/backend lead | ERD, module ownership, API conventions, status matrix, migration workflow                             | Phase 0 review                                  |
| Database                  | Identity/business tables, reference tables, core constraints, RLS/grants and seed framework           | ERD + access matrix                             |
| Auth/security             | Vendor/owner phone OTP, driver provisioning + activation code + OTP, driver session registry          | Identity schema + Auth configuration            |
| Vendor backend            | Catalogue, product lots, price limits, cart, orders, order terms, payment mock                        | Reference data + identity                       |
| Freight                   | Rate cards, route legs, compatibility, occupancy, allocation and quote snapshot                       | Vehicle/package catalogues + order consignments |
| Fleet/dispatch            | Vehicle/driver management, request queue, eligibility, atomic assignment, timeout and reassignment    | Identity + freight + capacity schema            |
| Driver backend            | Assignment list, acknowledgement, trip events, quantities, evidence, delivery confirmation, incidents | Auth + dispatch + Storage                       |
| Integration               | Routing, market data, KYC/RC, EWB, push, Realtime adapters                                            | Provider access and contracts                   |
| QA/DevOps                 | CI, migration replay, RLS tests, E2E scenario, logs, backups and release gates                        | Every phase as it lands                         |

---

# 24. Definition of backend readiness

The backend is ready for a controlled initial release when all of the following are true:

## Architecture and contract

- One backend/API serves all three applications.
- Domain module boundaries and API contracts are documented.
- There is one canonical order/consignment/trip/assignment model.
- No business logic is duplicated as conflicting frontend calculations.

## Database

- ERD and data dictionary are reviewed.
- Migrations can build a clean local database reproducibly.
- RLS and grants are explicitly defined and tested.
- Constraints prevent core double-booking and duplicate actions.
- Accepted commercial/route/rate versions are preserved.

## Identity and access

- Vendor and fleet owner access is scoped to authorized businesses.
- Driver account is pre-created by fleet owner, activation code is one-time, phone OTP proves control, and later login uses OTP only.
- Exactly one active driver application session is enforced by the backend.
- Cross-business/cross-driver access tests pass.

## Business workflows

- Multi-supplier order and aggregate calculation work.
- Freight and multi-leg allocation reconcile exactly.
- Owner-first assignment cannot double-book.
- Driver actions are server-validated and idempotent.
- Cancellation/reassignment/dispute behaviours follow approved rules.

## Integrations and fallback

- Every integration is either end-to-end verified or labelled pending/demo/unavailable.
- The driver app never shows fake live GPS, official EWB or unverified KYC.
- Mock payments cannot be mistaken for real money movement.

## Operations

- Worker survives restart and retries safely.
- Logs/metrics/health checks are available.
- Deployment, migration and restore procedures are rehearsed.

---

# 25. Glossary

| Term                       | Meaning                                                                                                                      |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| Aggregate order            | One buyer-facing order that can contain goods from several sellers/consignments.                                             |
| Consignment                | A physically identifiable shipment unit within an order.                                                                     |
| Trip                       | A vehicle execution run with a route, stops and driver assignment.                                                           |
| Route leg                  | One movement segment between adjacent route stops.                                                                           |
| Trip-leg consignment       | A record that a specific consignment is physically aboard a specific route leg.                                              |
| FTL                        | Dedicated full-truck service; not pooled during its committed trip.                                                          |
| PTL/pooling                | Compatible consignments share one or more route legs.                                                                        |
| Occupancy factor           | Dimensionless maximum of normalized weight, volume and compatible package-capacity ratios.                                   |
| Freight allocation         | The amount of shared route cost assigned to a consignment on a particular leg.                                               |
| Activation code            | One-time secret issued by fleet owner to activate a pre-created driver account. It is not a permanent password.              |
| Application driver session | VT-managed active driver session record used to enforce one active driver session.                                           |
| RLS                        | PostgreSQL Row Level Security, a database-level row access control layer.                                                    |
| Outbox                     | Durable record of a committed domain event awaiting side-effect delivery.                                                    |
| Idempotency key            | Client/server operation identifier that prevents duplicate effects during retries.                                           |
| Rate-card version          | Immutable configuration of the freight rate inputs and their source/effective period.                                        |
| EWB                        | E-way bill, an official goods-movement document where applicable.                                                            |
| Consolidated trip manifest | Vehicle-level trip document grouping applicable individual consignment EWB references; it does not replace individual bills. |
| Demo payment               | Simulated state only; no money moved.                                                                                        |
| Entitlement                | Feature permission activated by a subscription product/plan.                                                                 |

---

# 26. Source documents and technical references

## 26.1 Project source documents used

- **HackOdisha PRD — Team Review:** current product scope, system boundaries, core journeys, formulas, payment simulation, pooling scenario, role boundaries and acceptance criteria.
- **VT Driver App Backend Requirements:** conceptual driver-app capabilities, proposed screen-level needs, driver account/KYC/trip/evidence/document/location/offline requirements. Its routes are examples, not existing API contracts.
- **VT Fleet Owner Website Backend Requirements:** fleet owner workspace, requests, vehicle/driver management, eligibility, assignments, reassignment, pooling view and subscription screen proposal. Its original label of ₹899/month as a driver subscription is superseded by the direct product clarification: ₹899/month applies to vendor and fleet-owner business accounts, not individual drivers.
- **VT Vendor Website Backend Requirements:** buyer/seller catalogue, listing, order visibility, issue/dispute and notification needs; identifies checkout/freight/payment screens missing from the source UI inventory.
- **Technical Requirements Document — Stack Rationale:** TypeScript, pnpm workspace, Next.js, Expo, Express, Supabase PostgreSQL, PostGIS, Realtime, Storage, test and deployment proposals. Its Supabase Auth proposal is superseded by the current Better Auth decision.
- **System Architecture Document:** modular monolith, identity/business model, order/consignment/vehicle/route relationships, atomic assignment, capacity/pooling, ETA, payments, EWB and state-transition proposals. Any Supabase Auth or old payment integration references are superseded by current decisions.
- **MoMs and audit clarification answers:** owner-first dispatch, one-hour driver acknowledgement, weight/volume hard constraints, multi-leg pooling, aggregate order advance, mock-only payment, reassignment, subscription boundaries, no platform admin and no AI/workflow engine.

## 26.2 Official technical references to re-check at implementation time

Product documentation changes. Confirm the current guides/SDK versions and account-specific availability before writing provider integration code.

### Better Auth

- [Better Auth Installation](https://better-auth.com/docs/installation)
- [Better Auth PostgreSQL Adapter](https://better-auth.com/docs/adapters/postgresql)
- [Better Auth Database Schema and Migrations](https://better-auth.com/docs/concepts/database)
- [Better Auth Phone Number / OTP Plugin](https://better-auth.com/docs/plugins/phone-number)
- [Better Auth Express Integration](https://better-auth.com/docs/integrations/express)
- [Better Auth Expo Integration](https://better-auth.com/docs/integrations/expo)
- [Better Auth Session Management](https://better-auth.com/docs/concepts/session-management)

### Supabase

- [Supabase Changelog](https://supabase.com/changelog)
- [Row Level Security](https://supabase.com/docs/guides/database/postgres/row-level-security)
- [Local development and migrations](https://supabase.com/docs/guides/local-development)
- [Database migrations](https://supabase.com/docs/guides/deployment/database-migrations)
- [Generated TypeScript types](https://supabase.com/docs/guides/api/rest/generating-types)
- [Storage access control](https://supabase.com/docs/guides/storage/security/access-control)
- [Realtime Broadcast](https://supabase.com/docs/guides/realtime/broadcast)
- [PostGIS extension](https://supabase.com/docs/guides/database/extensions/postgis)
- [Supabase CLI reference](https://supabase.com/docs/reference/cli/introduction)

### Mobile

- [Expo Location](https://docs.expo.dev/versions/latest/sdk/location/)
- [Expo Notifications](https://docs.expo.dev/versions/latest/sdk/notifications/)
- [Expo TaskManager](https://docs.expo.dev/versions/latest/sdk/task-manager/)

### Routing and data

- [Google Maps Routes API](https://developers.google.com/maps/documentation/routes)
- [Open Government Data Platform India](https://www.data.gov.in/)
- [AGMARKNET](https://agmarknet.gov.in/)

### Integration-specific official references

- [TRAI Advice to Senders — Principal Entity, header and content-template requirements](https://www.trai.gov.in/advice-to-senders)
- [Google Routes API usage and billing](https://developers.google.com/maps/documentation/routes/usage-and-billing)
- [Google Large Vehicle Routing availability and limitations](https://developers.google.com/maps/documentation/routes/lvr)
- [OGD India daily mandi-price catalogue](https://data.gov.in/catalog/current-daily-price-various-commodities-various-markets-mandi)
- [Official EWB API onboarding](https://docs.ewaybillgst.gov.in/apidocs/on-boarding-process.html)
- [Official EWB API prerequisites](https://docs.ewaybillgst.gov.in/apidocs/pre-requisites.html)
- [Expo Push Service: tickets, receipts and delivery handling](https://docs.expo.dev/push-notifications/sending-notifications/)
- [Supabase Realtime authorization](https://supabase.com/docs/guides/realtime/authorization)
- [Supabase Storage private bucket downloads and signed URLs](https://supabase.com/docs/guides/storage/serving/downloads)
- [Supabase PostgreSQL connection methods and poolers](https://supabase.com/docs/guides/database/connecting-to-postgres)

### Identity, KYC and statutory documents

- [UIDAI](https://uidai.gov.in/)
- [E-way bill portal](https://ewaybillgst.gov.in/)
- [GST e-way bill developer portal](https://docs.ewaybillgst.gov.in/)

---

# 27. Final recommendation

Build the backend in this order:

1. **Inspect the current codebase and database.** Do not assume the proposed file layout, table inventory or endpoint names already exist.
2. **Approve the ERD, identity model, access matrix and state transitions.** The Better Auth driver activation-code + OTP + one-active-session model is now the accepted direction.
3. **Create the migration foundation and domain contracts.** Establish generated DB types, explicit grants, RLS tests and the OpenAPI contract.
4. **Implement shared business records before application-specific APIs.** Businesses, product lots, orders, consignments, vehicles, drivers, trips and route legs are the foundation.
5. **Implement deterministic calculations and atomic commands.** Freight, order total, assignment, capacity reservation and trip transitions must be backend-owned.
6. **Connect the three applications through the same API.** They consume shared records and submit role-specific commands.
7. **Add adapters and background processing.** Start with working internal state and labelled fallbacks; enable live providers only after authorization and end-to-end verification.
8. **Harden security, migrations, observability and recovery before production.**

The most important architectural decision is not which API route gets written first. It is that VT has one consistent identity model, one canonical relational data model, one set of deterministic business rules and one authoritative state machine shared by all three applications.

**This master plan is the starting blueprint. The next concrete technical artifact should be the reviewed ERD + data dictionary + RLS/access matrix, followed by the initial migration set.**
