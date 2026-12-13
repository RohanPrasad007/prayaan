# Demo removal audit — 3 December 2026

> Historical record — current status: [VT status](../status.md). Results, owners, paths and configuration below describe the recorded revision/date. Recheck current source and the release guide before executing old commands.

Scope: source tree at `main` commit `245f135`, local configuration, migrations, generated API contract, automated tests, and project documentation. This is an inventory and removal plan; no product behavior or database records were changed. Hosted Vercel variables and current `vt-staging` row counts were **not** independently inspected, so deployment and data cleanup remain verification tasks.

This is historical evidence from that commit. Later changes removed some
listed seed scripts and restricted runtime mock paths to tests; use the
[current status](../status.md) and [tooling plan](../development/tooling-implementation-plan.md)
for present behavior.

## Conclusion

Demo behavior is part of VT's active business flow. A deletion of files named `demo` would break publication, payment, freight, dispatch, driver activation, document review, and some driver screens. Removing it completely requires real replacements where the product must continue operating, and explicit unavailable states for integrations VT cannot yet provide. It also requires a forward database migration and a controlled cleanup of synthetic records in the single `vt-staging` database.

## First removal batch completed on 3 December

- Fleet and vendor application builds now reject local/mock mode outside isolated
  tests. Fleet users cannot switch modes, reset demo data, or bypass onboarding
  through a local workspace. Connected fleet sessions no longer initialize
  seeded browser records.
- Vendor public search routes to the connected catalogue through sign-in.
  Fabricated public products, suppliers, prices, market-rate ticker, sample
  cart action, and the fake offline queue were removed.
- The `seed:demo` and verifier commands were removed. CI now validates only the
  reference catalogue through `seed:catalogue`; the historical seed details
  remain in `docs/archive/` to support later database cleanup.
- The bundled integration fake was removed. A forward migration disabled its
  old provider configuration in `vt-staging`; a readback confirmed
  `mode=DISABLED` and `enabled=false`. Integration smoke now creates and cleans
  up its own test adapter/configuration.
- Generic fleet and vendor Vercel Preview settings now select connected API
  mode and include the API URL and server proxy upstream values. The existing
  staging branch values were preserved. Fresh deployment verification remains
  necessary because old deployments keep their built configuration.

The remaining API commerce, KYC, vehicle, freight, route, and e-way simulations
are still active and must retain honest demo labels until replacements exist.
Previously seeded database records were not deleted. The Android app was not
changed in this batch.

## Operational follow-up on 3 December

The driver SOS screen now opens the native dialer for 112 or 1033 and can
record a connected in-app fleet alert. It no longer fabricates an SOS event,
driver, trip, or GPS position. The alert confirms inbox insertion, not that a
fleet member saw it or that an emergency call was completed. The seller-only
cargo readiness and pickup-code API checks replaced the buyer stand-in. A
forward RLS migration removed buyer insert access while preserving historical
`DEMO_BUYER_CONFIRMED` records. The payment, entitlement, verification, and
official e-way decisions remain open under [ADR 0008](../decisions/0008-zero-budget-operational-integrations.md).

## Inert code cleanup on 3 December

The unused vendor demo banner and uncalled driver trip-reset handler were
deleted. The hidden driver specimen gallery and in-app visual test route were
removed from the shipped app; the legacy driver script and component tests
remain. The four product tabs and all active driver journeys were retained.

A follow-up audit found more unreferenced demo scaffolding. The vendor mock
showcase route and obsolete header, driver placeholder component and unlinked
modal example, and fleet design-token landing page and its unused hook were
removed. The old fleet app-config service/repository and their tests remain
because they are part of a separate local test scaffold. Active routes and
connected adapters were not removed.

## Findings

| Area                    | Current behavior and evidence                                                                                                                                                                                                                                                                                                                                      | Effect of immediate removal                                                                                                                                                                                                                               |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| API verification        | `apps/api/src/verification-mode.ts` enables simulation via `VERIFICATION_MODE=simulated` or nonproduction `ALLOW_DEMO_KYC=true`. `routes/driver-kyc.ts`, `fleet.ts`, and `documents.ts` issue simulated KYC, vehicle, and document decisions; `dispatch.ts` admits `DEMO` statuses.                                                                                | Drivers and vehicles cannot become eligible for new assignments through the existing user workflow. Approval needs a genuine review process and trusted status provenance.                                                                                |
| API commerce            | `routes/commercial.ts` issues `ACTIVE_DEMO` subscriptions and `SUCCEEDED_DEMO` order payments. `catalogue.ts` requires the former to publish; `seller-dispatch.ts` and downstream order/offer logic require the latter. The payment route can auto-accept invented freight.                                                                                        | Listings cannot publish and orders cannot reach dispatch without a replacement entitlement and a real payment or carefully specified no-payment policy. Existing demo receipts cannot be treated as real transactions.                                    |
| API freight and routing | `routes/freight.ts` still offers illustrative `DEMO` rate cards and estimates for testing and `routes/pooling.ts` stores a demo route. Carrier invitation, fixed-price submission, expiry, revision, and buyer acceptance are now implemented. The fixed 100 km / ₹20 per km fallback and automatic acceptance were removed; demo estimates cannot unlock payment. | Carrier commercial terms can now be entered and accepted in VT. Route planning remains separate from the accepted price.                                                                                                                                  |
| API e-way bill          | `routes/demo-eway.ts` creates `DEMO-EWB-*` records and vehicle updates. `EWAY_BILL_MODE` allows `disabled` or `simulated`; no official issuance path is present in this code.                                                                                                                                                                                      | The current e-way screen and update action cannot claim a valid transport document. The feature must be disabled until an official integration or verified manual document workflow exists.                                                               |
| Buyer stand-in          | `consignment-handoff-access.ts` lets a buyer stand in for a seeded seller only when simulation is enabled; the source is recorded as `DEMO_BUYER_CONFIRMED`.                                                                                                                                                                                                       | Seller readiness and pickup-code issuance need the actual seller in connected journeys. This shortcut must be retired after seller flows are verified.                                                                                                    |
| Integration worker      | `integrations.ts` includes a fake provider, `DEMO` mode, and a synthetic provider reference; the integration migration seeds `VT_FAKE`.                                                                                                                                                                                                                            | Fake integration jobs and statuses must be removed from product configuration while keeping test-only fakes in isolated tests.                                                                                                                            |
| Vendor web              | `src/services/index.ts` selects a browser-local mock service graph using `NEXT_PUBLIC_USE_MOCK`. Connected payment and subscription services still call the demo API. Some connected pages use mock service types or data; the connected freight preview imports a mock estimator. The sync context provides a simulated offline toggle.                           | The connected UI needs real domain types, connected freight/payment/entitlement behavior, and honest empty or unavailable states. Deleting `src/mock` now would fail compilation and leave several routes unusable.                                       |
| Fleet owner web         | `src/repositories/repositoryRegistry.ts` exposes local and API repositories; the sidebar lets a user switch modes and reset demo data. Connected repositories still call demo KYC, vehicle, subscription, and route endpoints. `src/data/persistenceManager.ts` seeds local businesses, vehicles, drivers, assignments, and billing.                               | Local mode, reset controls, and seeded workspaces can be removed once connected screens and tests no longer depend on them. Connected compliance, billing, and route actions still need replacements.                                                     |
| Driver Android          | `src/repositories/index.ts` defaults to mock unless `EXPO_PUBLIC_USE_MOCK=false`. E-way bill, sync, SOS, and help repositories are always local mock implementations. `app/(app)/kyc.tsx` can auto-request demo self-approval after 30 seconds; SOS uses fallback `TRP-DEMO`.                                                                                      | A connected build still exposes local-only behavior. Remove self-approval and simulated emergency actions; implement connected services where viable, otherwise hide/disable the actions with clear user guidance. Preserve real incident and trip flows. |
| Database                | Core migration `20261030000100_app_core.sql` embeds `DEMO` verification, freight, subscription, and payment states and demo-only constraints. Later migrations add demo KYC assets, e-way tables, document review states, payment adjustments, and buyer handoff provenance.                                                                                       | Existing rows and foreign keys require a forward migration and data decision. Never rewrite applied historical migrations or relabel demo payments/approvals as real.                                                                                     |
| Seed and verification   | `apps/api/scripts/seed-demo-marketplace.mjs` can create 17 synthetic businesses and 108 sample listings plus drivers/vehicles and subscriptions. The verifier and API smoke scripts exercise these records. The seed also loads a legitimate reference catalogue.                                                                                                  | Split reference catalogue migration from synthetic marketplace seeding. Replace demo smoke journeys with connected, isolated test fixtures. Inventory live rows before deleting anything.                                                                 |
| API contract and docs   | `scripts/generate-openapi.mjs`, `packages/api-contract/src/index.ts`, and generated types expose demo routes and statuses. PRD, TRD, state machines, hosting, domain, and app guides describe demo as current behavior.                                                                                                                                            | Regenerate contracts only after routes and schemas change. Revise all current docs together, preserving historical audit records as dated evidence.                                                                                                       |

## Configuration observed locally

- `apps/api/.env` selects simulated verification and e-way mode.
- `apps/vendor-web/.env.local` selects `NEXT_PUBLIC_USE_MOCK=true`.
- `apps/fleet-owner/.env.local` selects `NEXT_PUBLIC_DATA_MODE=local`.
- `apps/driver/eas.json` sets `EXPO_PUBLIC_USE_MOCK=false` but enables `EXPO_PUBLIC_DEMO_KYC=true` for `vt-test`.
- Example env files mostly default toward connected or strict mode, so local behavior and documented defaults differ. GitHub backend smoke CI explicitly enables simulation. Deployment variable values were not verified in this audit.

## Removal order

1. **Define the real policy:** decide whether VT will collect real money now, grant free entitlements, or pause paid features; choose a trusted KYC/vehicle review process. Payment, subscriptions, publication, dispatch, and claims must use one consistent policy.
2. **Establish connected replacements:** implement or scope out entitlement and payment confirmation; real seller handoff; carrier rate acceptance and route planning; driver/vehicle review with audit trail. Keep official e-way and emergency alert actions unavailable until a provider or accountable operator process exists.
3. **Remove product simulation paths:** delete API demo endpoints and fake provider; remove app mock switches, local seeded stores, demo approval controls, simulated payments, sample cart/listings, and local-only safety actions. Update contracts and UI states together, app by app.
4. **Migrate data forward:** query `vt-staging` for `BUS-DEMO-*`, `LOT-DEMO-*`, `DRV-DEMO-*`, `VEH-DEMO-*`, `DEMO` statuses, related orders/payments, and `app.demo_eway_*`. Export an audit snapshot, then delete synthetic records in dependency order or archive what is legally/operationally needed. Add new constraints after rows are reconciled. Preserve legitimate reference taxonomy data.
5. **Rebuild tests and docs:** use test-scoped fixtures/MSW and disposable database fixtures to verify real paths. Replace demo-dependent smoke and Playwright journeys. Update OpenAPI, PRD/TRD, architecture, operations, onboarding, and release checklist. Validate connected vendor → fleet → driver → seller delivery flow.

## Acceptance criteria for “demo removed”

- No user-selectable local/mock mode, seeded identities/listings, demo OTP, auto-approval, or simulated money/compliance/emergency actions in shipped apps.
- No active API route, integration provider, entitlement, or database status can create or accept a `DEMO` business outcome.
- Existing historical demo records are accounted for and cannot be mistaken for real payments, approvals, or transport documents.
- The connected journey has evidence from all three clients against the single VT target. Tests may still use isolated mocks and fixtures; those are verification tools, not product behavior.
- Current docs and environment templates describe the resulting product truth; dated historical reports remain clearly historical.

## Audit limits

This was a static source and local configuration audit. It did not change or query `vt-staging`, inspect Vercel secrets, run the Android app, or perform hosted signed-in journeys. The next pass should verify deployed modes and count synthetic rows before any destructive database work.
