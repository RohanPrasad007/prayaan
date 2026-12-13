# Backend plan gap audit — 2026-11-02

> Historical record — current status: [VT status](../../status.md). Results, owners, paths and configuration below describe the recorded revision/date. Recheck current source and the release guide before executing old commands.

**Historical snapshot.** This audit predates the November 4–5 integration work.
For current implementation, migrations, credentials, and verification status,
use [the backend integrations guide](../../api/integrations/implementation.md)
and [the endpoint reference](../../api/endpoint-reference.md). Counts and open
items below describe the state on the audit date.

The frontend team's current integration review is tracked separately in
[team integration review](team-integration-review.md). Its buyer-started
offers, whole-order cancellation, wholesale units, notification reads, current
subscription, and explicit demo-freight fallback are implemented. The supplied
Vercel `/health` returned 200 and the deployed preflight returned a matching
`Access-Control-Allow-Origin` for a local browser origin on 2026-11-02. A
full authenticated browser journey remains unverified.
The driver-app review is tracked in [team driver review](team-driver-review.md):
self-submitted synthetic KYC, an on-site delivery code, and clearly simulated
e-way records are implemented in the current working tree.

This compares the committed route/migration design and current working tree
against [VT Backend Master Plan v1.3](../plans/backend-master-plan-v1.3.md),
phases 0–9. The plan predates the approved pivot from phone/SMS OTP to
open email OTP sign-in and email confirmations for sensitive actions; its SMS
and phone activation acceptance checks should be read with that change.
The configured team Git remote contains vendor and fleet frontend source, but
the driver app directory is empty; see [client integration audit](client-integration.md).
An API implementation does not imply a working UI integration. Phase 10 (live money) and phase 11
(advanced logistics) are explicitly future scope in the plan.

| Phase              | Implemented and verified in this repo                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | Work still needed for the plan gate                                                                                                                                                                                                                                                   |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0 — foundation     | Express app, request IDs, CORS, Better Auth, RLS actor bridge, ordered migrations, runtime DB role, fake integration job and worker; generated 146-operation OpenAPI route inventory with typed request bodies.                                                                                                                                                                                                                                                                                                                                                   | Fresh database migration replay; typed response and Better Auth OpenAPI schemas and generated-client check; device cookie/auth test; provider webhook/callback foundation; CI gates across clean clone.                                                                               |
| 1 — identity       | Email OTP for any valid address, business creation/capability checks, owner-created driver, one-time activation, exclusive driver session with first-request binding, production console OTP guard; sender mailbox received an SMTP test message.                                                                                                                                                                                                                                                                                                                 | Verify deployed OTP round trip; production KYC onboarding/manual review; invitation and membership acceptance flow if multiple staff per business are required.                                                                                                                       |
| 2 — reference data | Read endpoints for units, commodities, packaging and vehicle taxonomy/models; optional active IDs on listings/vehicles.                                                                                                                                                                                                                                                                                                                                                                                                                                           | Reviewed seed/reference coverage, category spec validation and conversions; location/corridor references; versioned non-demo rate foundation.                                                                                                                                         |
| 3 — catalogue      | Seller lots, publication entitlement, stock ledger, price versions and two changes per IST day, buyer discovery/filtering.                                                                                                                                                                                                                                                                                                                                                                                                                                        | Product image upload/association; market benchmark ingestion and freshness; richer location/package/category/quantity filtering and category specs.                                                                                                                                   |
| 4 — procurement    | Cart, multi-supplier order/consignments, server totals/advance, demo payments and subscriptions, RFQs/bids, multi-item versioned offers for up to 20 same-seller lots.                                                                                                                                                                                                                                                                                                                                                                                            | Fuller commercial terms/quality snapshots; broader payment demo state transitions/refunds; subscription lifecycle and entitlement policy; documentable package selection. Live financial integration is future phase 10.                                                              |
| 5 — freight        | Demo rate cards/estimates, quote history with supersession and buyer reapproval before payment, explicit stops/legs, per-leg cargo/cost allocation, capacity and declared body/refrigeration/hazmat/length fit, multiple consignment trip.                                                                                                                                                                                                                                                                                                                        | Authoritative route/distance and rate source; equipment, regional restrictions and time-window rules; FTL/PTL policy; material-change reapproval after payment/dispatch; two-truck scenario.                                                                                          |
| 6 — fleet          | Vehicle/driver roster and edit/archive routes, separate duty/account status, standing vehicle, request detail/rejection, assignment roster, metrics, subscription reads, atomic assignment/reservation, 30-minute acknowledgement, reassignment history, buyer/seller approval of mid-trip driver or truck replacement, guarded breakdown and unavailable-driver exception resolution, private vehicle RC/fitness/insurance/PUC uploads with audited owner `DEMO_VERIFIED` review and dispatch gating, and fleet review of submitted synthetic driver KYC images. | Candidate rejection reasons and approval of changed price, ETA and documents. KYC/RC/DL remain simulated by product decision. The plan's one-hour deadline differs from the current 30-minute implementation and needs a product decision.                                            |
| 7 — driver         | Driver read model, self-uploaded synthetic KYC and `SUBMITTED` state, start/load/unload/evidence/delivery state, private evidence uploads, on-site buyer code verification, per-order-line cargo records and variance review, unloading against approved loaded quantities, permissioned location with seven-day retention, replay-safe location batches and eligible commands, trip exception reporting, buyer final confirmation.                                                                                                                               | Bilateral readiness handshake; device-side offline queue implementation and physical device integration test; commercial outcome for item-level shortages.                                                                                                                            |
| 8 — integrations   | Durable outbox, worker tick, in-app notifications, provider config/jobs/attempt records with fake health adapter, private evidence Storage, a separate private 10 MiB fleet-document bucket, and clearly labelled demo e-way records with audited vehicle updates.                                                                                                                                                                                                                                                                                                | Official invoice/challan/e-way bill and trip manifest registry; live EWB/GSP, routing, market adapters; push token/ticket/receipt flow; private Realtime auth bridge; operator health/replay dashboard. KYC/RC/DL remain intentionally simulated. Fake adapter result remains `DEMO`. |
| 9 — release        | Participant-scoped incident reads/updates, RLS policies, unit and integration tests, development smoke journey, protected operator status endpoint, read-only load probe and release runbook.                                                                                                                                                                                                                                                                                                                                                                     | Full dispute outcome/audit visibility; race/authorization/Storage coverage; repeatable **email-based** three-client journey; external alert wiring, backup/restore and fresh migration rehearsal, device tests and production approval.                                               |

## Immediate handoff blockers

1. **Email delivery:** local `EMAIL_OTP_MODE=smtp` and all five `SMTP_*`
   variables are populated. On 2026-11-01, SMTP connection/authentication
   passed and the server accepted a test message to the configured sender
   mailbox; its owner confirmed receipt. An actual OTP sign-in against a
   new email account on the deployed API still needs verification.
2. **Simulated driver/vehicle verification:** the integration/demo deployment can
   explicitly set `VERIFICATION_MODE=simulated`, so `DEMO` driver and vehicle
   states permit dispatch. Drivers can upload synthetic images and submit a
   review packet, but no authoritative document check occurs. In default
   `strict` mode, production dispatch still requires approved driver KYC and
   verified vehicle status; there is no real approval/provider workflow yet.
3. **Deployment:** the API has Vercel entry points, a responding deployed URL,
   and env guidance, but no verified configured worker, production migration verification, CORS/
   cookie test across the three real frontend origins, or live signed Storage
   round trip has been shown in this workspace.
4. **Contract integration:** [the endpoint reference](../../api/endpoint-reference.md)
   documents existing routes, and `docs/api/openapi.yaml` inventories all 146
   operations. Every application request body has a typed schema, but response
   envelopes remain broad and Better Auth routes are outside the inventory, so
   generated clients are not yet safe as the sole source of response typing. The three frontend
   codebases are outside this checkout, and the team remote lacks driver app
   source; adapter and three-client screen integration cannot be validated here.

## Sequence for the next backend increments

1. Verify OTP sign-in and action confirmation in a
   production-like deployment, then update the testing record.
2. Keep KYC/RC/DL explicitly simulated as approved; add a real verification
   path only if that product decision changes.
3. Finish typed API payload contracts and an email-based, cross-role end-to-end suite;
   replay migrations on an isolated fresh database and run concurrency/RLS
   checks.
4. Implement remaining authoritative business rules: material-change approvals
   after dispatch, readiness handshake, commercial shortage outcomes, and real
   route/rate sources.
5. Add document/market/location/push integrations as providers and product
   decisions become available, then complete observability, restore and
   release rehearsal.

## Decisions that affect scope

The master plan's section 20 still asks for commercial and operational
decisions. In particular, confirm the assignment acknowledgement window
(currently 30 minutes), FTL/PTL and pool acceptance rules, cancellation and
material-change approval, KYC/RC authority and manual fallback, driver
location/offline policy, and which external routing/market/EWB providers will
be used. The backend should preserve `DEMO`/`UNAVAILABLE` status until an
authoritative provider is configured and verified.
