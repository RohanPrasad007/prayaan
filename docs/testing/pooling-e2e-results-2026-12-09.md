# Pooling acceptance execution — 9 December 2026

> Historical record — current status: [VT status](../status.md). Results, owners, paths and configuration below describe the recorded revision/date. Recheck current source and the release guide before executing old commands.

## Result

**Partial interactive acceptance; full signed-in two-order/Android acceptance remains incomplete.** The live-road/PostgreSQL pooling journey passed. Real browser sign-in, onboarding, a listing, checkout/advance, Fleet onboarding/subscription and quote invitation were exercised using disposable synthetic test identities. Do not mark the whole manual procedure passed from these results.

## Full-guide audit and ratings follow-up

Current engineering assessment for the approved MVP: **code 9/10; end-to-end flow 8/10**. The [full guide](./pooling-account-to-delivery.md) defines the five 0–2 criteria for each score, per-stage assessments, a run worksheet and an explicit 10/10 acceptance gate. Scores are not test pass percentages. Real inbox/native/hosted/worker proof remains incomplete; no 10/10 end-to-end claim is made.

Verified gaps fixed during this audit:

1. Route selection previously chose the fastest drop order before checking its detour/deadline feasibility. It now evaluates both directed alternatives and returns the fastest feasible one. Domain tests cover deadline fallback, distance-limit fallback, neither-fit and unexpected validator errors.
2. On-route discovery previously included ready cargo without an accepted price. It now requires positive versioned packing/readiness and Buyer-accepted freight applicable to that Fleet. Already-inserted trips leave the first-insertion selector. Connected RLS tests check before/after acceptance and after claim.
3. A lost claim response previously cleared the preview and prevented a natural retry using its retained idempotency key. Network/server/in-progress outcomes now retain the exact claim; the original key is reused. Reconciliation-required outcomes explain how to inspect the original booking without reporting success. HTTP errors preserve the backend outcome code alongside existing conflict classification.
4. The claim success copy previously stated the Driver was notified although only an outbox event had committed. It now says notification queued. Empty candidate lists and disabled route checks explain the missing prerequisites.
5. Binary floating-point residue could turn 4.4 m³ into 1,101 instead of 1,100 basis points on the Large basis: over 100 km this charged ₹660.60 instead of ₹660. Capacity shares now use exact decimal arithmetic with genuine fractional shares still rounded upward. New price snapshots include calculation version 2; accepted old prices stay fixed.
6. Sequential routing alone did not guarantee avoiding the shared four-request/second window. Budget reservation now waits/retries at most twice for second-bucket contention, while enforcing the original daily cap and failing closed on missing database state. Dedicated tests cover contention, daily exhaustion, retry bounds and database failure.

Guide corrections include creating B **after A departs**, server-confirmed arrival separate from Seller handover, Seller code before the loading transition, the pre-load checklist, consistent carried weight/package inputs, actual native photo upload, exact-paise price/ETA checks, same-request retry/reconciliation, independent final receivers and explicit notification delivery checks. Optional goods negotiation and multi-business/two-Fleet extensions are separated from the primary six-identity run.

Verification for this follow-up:

| Check                                               | Result                                                                                |
| --------------------------------------------------- | ------------------------------------------------------------------------------------- |
| API unit suite                                      | 40 files / 189 tests passed                                                           |
| Fleet suite                                         | 58 files / 365 tests passed                                                           |
| Connected PostgreSQL/RLS with fixture routing       | 3 tests passed                                                                        |
| Final connected real Geoapify/PostgreSQL/RLS run    | 3 tests passed, 84.14 seconds                                                         |
| Transactional runtime-role routing-budget SQL check | 1 test passed; all budget mutations rolled back                                       |
| API/Fleet production builds; Fleet typecheck/lint   | Passed                                                                                |
| Generated contract, docs and environment checks     | Passed                                                                                |
| Vendor / Driver areas not changed by this audit     | Previous 233 Vendor /194 Driver test evidence retained; not labelled a new native run |

Earlier attempts in this audit are retained as failures: a companion packing test exceeded the default five-second remote-database budget, and later live runs returned `ROUTE_UNAVAILABLE` (503), creating no false route/price/claim. The runner now has bounded 30-second companion-test/hook limits; the full journey retains its own longer timeout. Routing diagnostics record redacted provider status/error type without keys or request URLs. A direct provider/path diagnostic returned HTTP 200 with valid road geometry, and the final full live run passed; that does not establish the exact cause of every earlier provider failure or guarantee external uptime.

The timed-out packing test left two uniquely identified synthetic businesses from that run. Both were verified by exact UUID, actor name/email and creation window, then their isolated fixture rows were removed in a guarded transaction. No existing business data, unrelated notifications or worker jobs were reset/replayed. No schema migration was needed for this follow-up.

Remaining 10/10 gates: current-revision real OTP receipt and final email confirmation, fresh Driver activation and complete signed-in native camera/storage handovers, actual worker/inbox delivery without unresolved queue failures, and usable hosted deployments. These cannot be counted as passed from the HTTP/database fixtures.

## Current revision: VT prices and delivery estimates

The earlier interactive quote results below describe the previous revision. New bookings now use **VT-calculated freight**, not Fleet bidding. Historical accepted quotes and their business records remain intact.

Implemented and checked:

- Seller-final packing/ready weight and volume plus booked gates feed real road routing. Buyer calculates/accepts a versioned demo tariff; no client-entered distance or amount is trusted. Fleet claims the fixed accepted amount atomically. The manual quote-submission endpoint rejects new bids.
- Approved configurable capacity bases/minimums and larger weight/volume share determine each order's own road-distance price. The lowest fitting published amount avoids downward price jumps at capacity boundaries. Accepted prices survive tariff changes and added pickups.
- Initial dispatch now uses actual directed road routing and accepted freight allocations. Fixed the Fleet client's missing route idempotency header and added a regression assertion. Physical-fit/access review remains required.
- Travel estimates include 20% buffer and 30 minutes per pickup/drop, plus explicit extra pooling waiting. Initial and revised per-receiver ETAs must fit cargo deadlines and the trip window. Vendor, Fleet and Driver display the resulting estimates.
- Applied additive migrations 154/155 to the configured test database. No existing business records were reset. Platform carrier binding and bank beneficiary reads keep participant/claim authorization; no broad price-update policy was added.

Baseline verification before the full-guide audit:

| Check                                                                    | Result                                               |
| ------------------------------------------------------------------------ | ---------------------------------------------------- |
| API unit suite                                                           | 38 files / 169 tests passed                          |
| Vendor suite                                                             | 54 files / 233 tests passed                          |
| Fleet suite                                                              | 58 files / 361 tests passed                          |
| Driver suite                                                             | 43 suites / 194 tests passed                         |
| Connected real Geoapify + PostgreSQL/RLS                                 | 3 tests passed                                       |
| API, Vendor and Fleet production builds                                  | Passed                                               |
| Web/Driver typechecks and lint                                           | Passed; Driver has existing warnings and zero errors |
| Generated OpenAPI/type contract, documentation and environment templates | Passed                                               |

The expanded connected test calculates and accepts **both** order prices through actual HTTP handlers, rejects wrong Buyer/unready or changed cargo, claims A's fixed-price job, commits A's initial road route, then races B claims, checks unchanged independent freight allocations and updated receiver ETAs, and completes separate handovers/buyer sign-offs. Initial A departure, identity/authentication and evidence rows remain synthetic test preconditions. This is not a real inbox, camera/upload or complete signed-in native test.

Current acceptance blocker: after browser control recovered, Guerrilla Mail listed VT messages but rendered empty bodies; Show Original returned email-not-found. Another disposable provider returned an OTP-send error and a further provider timed out. The user confirmed no controlled inbox is available. **Real OTP receipt/sign-in and final Buyer email sign-off remain blocked**; no codes were extracted from the database and no authentication gate was bypassed. Full new-Driver activation and native two-delivery camera/storage acceptance remain incomplete. Vercel checks still report **Account is blocked** on the last checked PR head. Earlier worker backlog findings below have not been certified resolved. Trello stays in Review, not Done.

## Interactive results

| Step                                                 | Observed result                                                                                                                                                                                                                                                       |
| ---------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Isolated Vendor sign-in                              | Passed: real VT OTP email arrived in the controlled disposable inbox and its code authenticated through the UI. No database OTP extraction was used.                                                                                                                  |
| New Seller onboarding                                | Passed: QA Pool Seller Alpha 1209 business created, persisted after reload, Seller workspace selected.                                                                                                                                                                |
| Seller subscription                                  | Passed: simulated ₹899 subscription recorded; entitlement active after reload. No real payment.                                                                                                                                                                       |
| Canonical listing                                    | Passed: FMCG and grocery products → Grains → Rice → Kilogram; 2,000 KG stock, 50 KG MOQ, ₹10/KG.                                                                                                                                                                      |
| Pickup gate                                          | Passed: manual synthetic Mumbai gate explicitly confirmed, version 2.                                                                                                                                                                                                 |
| Publication                                          | Passed: published listing `5bd23419-9bf5-43c6-bc95-9fc62054756e`, correct Seller name, price and city visible to another account.                                                                                                                                     |
| Separate Buyer sign-in/onboarding                    | Passed with another real inbox OTP and distinct Vendor business, QA Pool Buyer Alpha 1209. Buyer workspace selected explicitly.                                                                                                                                       |
| Cart and delivery pin                                | Passed: 1,000 KG cart, ₹10,000 goods, synthetic Navi Mumbai delivery gate confirmed at version 2.                                                                                                                                                                     |
| Booking/advance                                      | Passed: order `ed502414-95b9-4987-a9e2-7f8e9bfd482b` / `ORD-E6E054F4-E93`, ₹2,000 demo advance receipt and transport request created.                                                                                                                                 |
| Same identity across apps                            | Passed for initial selection: opening Fleet under the Buyer identity led to Fleet onboarding rather than reusing the Vendor business. This deliberately tests a dual-business user; it does not substitute for the remaining separate Buyer B/Seller B/Driver checks. |
| Fleet subscription                                   | Passed: QA Pool Fleet Alpha 1209, business `72b8ccd1-bd80-4b65-87cf-a0a928c9fb45`, separate ₹899 demo subscription active.                                                                                                                                            |
| Freight invitation                                   | Passed: Buyer requested this Fleet; Fleet saw the matching order and consignment `CON-EE0DC8B9-CC2`.                                                                                                                                                                  |
| Carrier quote controls after advance                 | Initially failed: the form was hidden for a CONFIRMED order. Fixed to support PLACED and CONFIRMED; the corrected live page visibly rendered price, expiry and terms controls after reload.                                                                           |
| Submit and accept quote                              | Passed on resume: Fleet submitted ₹1,000; Buyer selected and accepted the exact quote. Buyer ledger showed ₹11,000 total, ₹2,000 unchanged advance and ₹9,000 balance. Fleet showed buyer accepted.                                                                   |
| Truck onboarding                                     | Passed: MH-01-QA-1209 saved with 5 t payload, 20 m³ usable volume and 100 package slots. Four explicitly synthetic PNG compliance records uploaded, then individually demo approved; vehicle showed 4/4 verified. No official compliance verification.                |
| Driver onboarding                                    | Passed: separate QA Pool Driver Alpha 1209 registered as `065450d3-d126-4781-b80b-890ca9b9ba19`, a single-use activation code generated, and labelled demo KYC saved. Still off duty and pending mobile activation.                                                   |
| Packing, dispatch and two complete native deliveries | Not completed interactively. Do not count database harness evidence as real camera/upload or signed-in Driver proof.                                                                                                                                                  |

The synthetic listing/order/subscription records above were left intact for review. Existing business data and the user's unrelated Fleet `next-env.d.ts` edit were preserved. Temporary inbox codes are deliberately absent from this record.

## Fixes found during the run

- Fleet quote page only rendered its form for PLACED orders, although the API permits current CONFIRMED orders after an advance. Added the missing state, a reason for closed/dispatched orders and regression coverage.
- Catalogue claimed every lot was verified, immediately dispatch-ready and pool-eligible on Odisha/Delhi–Jaipur corridors. Replaced those hardcoded claims with availability and explicit route/readiness checks; unrecorded grade remains unavailable.
- The listing's saved free-text packaging notes were hidden from Buyers. Display the existing description as Seller listing notes, without treating it as a measured packing declaration.
- Unassigned orders displayed a fake verified Driver/platform assignment. Show unassigned state until actual assignment fields exist.
- Order detail lacked Buyer/Seller business display names. Return the participating public business names under existing RLS; connected tests verify names and reject an unrelated Buyer.

## Automated evidence

Commands/logs from this acceptance run:

- `node scripts/test-pooling-mvp.mjs --live-routing`: all three connected tests passed. Includes real Geoapify, PostgreSQL/runtime RLS, atomic competing claims, saved/stale previews, packing profiles/snapshots, independent handovers and buyer confirmation. Its actors and evidence rows are synthetic.
- `node scripts/test-pooling-mvp.mjs`: all three tests passed after adding real order-display-name and unrelated-Buyer isolation assertions.
- `npm test --workspace=@vt/driver`: all 43 suites / 194 tests passed.
- `npm run test:api:unit`: all 35 files / 135 tests passed.
- Final Vendor/Fleet suites, typechecks, lint and production builds are recorded in PR #420 after the fixes. API production build and generated OpenAPI/type contract checks also ran.

## Control/environment limitations

T3 preview status/open both returned **Authentication required**. Native Chrome fallback allowed the successful steps above. It then repeatedly returned **elementHasNoFrame**, **noWindowsAvailable**, **input_required did not complete within 10 MRTR rounds**, and eventually **native pipe closed before response**. Rebinding the app and reducing the disposable test tab's zoom recovered some controls, but the connection failed again at the native date/time picker. These are computer-control errors, not evidence that the VT quote submission endpoint rejected a request.

The emulator was connected and API readiness returned 200. Maestro was not installed in PATH. No current user Driver trip was mutated to fabricate acceptance evidence. Hosted Vercel availability and the initial dispatch wizard's legacy demo-route limitation remain outside the passed checks.

Resume the [full procedure](./pooling-account-to-delivery.md) at QA Driver mobile activation/availability and Seller A packing/staging, then verify the original departure, on-route B insertion, actual per-consignment uploads, both receiver codes and both buyer email sign-offs. New independent Seller B/Buyer B identities are still required. The QA Driver email is `vtpooldriver1209fvh@sharklasers.com`; activation credentials are deliberately excluded from this record.

After the user confirmed Chrome was visible and the Mac unlocked, rebinding Chrome and opening a fresh Buyer tab restored enough control to complete the additional steps above. Later native account-menu and vehicle-selector actions stopped changing the UI; coordinate input returned **noWindowsAvailable**, and browser discovery returned **The browser access host is unavailable**. No assignment or new real Driver session was fabricated to bypass this blocker. The QA truck remains available; standing Driver association was not saved.

## Runtime health follow-up

API readiness remained HTTP 200, but protected operator status was **degraded**: 51 delayed pending outbox events and 37 dead letters, with the last worker heartbeat at 2026-12-08 05:36 UTC. The 37 older dead letters comprise 26 LOAD_RECORDED and 11 E_POD_AVAILABLE events, recorded only as generic Error. The current worker recognizes these kinds; the recorded generic error does not establish their exact historical cause. No unrelated events were replayed or discarded. Continuous/scheduled worker operation and a review of older failed jobs remain runtime acceptance requirements; route notifications must not be marked inbox-delivered merely because their outbox event committed.

## Audited delivery-correction regression

A connected synthetic PostgreSQL/HTTP run passed all three pooling/packing tests after adding delivery corrections (fixture road provider; this follow-up does not claim live-routing or native UI proof). For each pooled order it saves Rice=100 KG, corrects to 900 KG and confirms review remains required, then corrects to 1,000 KG and confirms the item mismatch clears. It checks both previous snapshots, mandatory reason, original evidence, wrong-order item rejection, unauthorized access, stale revision and duplicate-key replay; rejects direct Driver Fleet-resolution and unaudited child-row changes; rejects correction after handover and completes both buyer confirmations. The tests clean their synthetic rows.

Driver component/repository coverage verifies editing, old/new confirmation, preserved 1,020 KG scale weight/20 packages, no new photo upload, cancellation, stale-save feedback, revised readback and locked confirmed values. All 276 Driver tests/49 suites and 219 API unit tests/43 files pass. API build, Driver typecheck/lint and generated OpenAPI/contract checks pass. Migrations 157/158 add revision history and audit guards to the configured database. Existing business measurements are unchanged until an authorized Driver explicitly submits a correction. Native device interaction remains unverified.

## Receipt codes require complete delivery evidence

Kept the buyer code as confirmation of receipt after unloading, with separate buyer account sign-off. Added a boolean-only database readiness check under the existing buyer/Driver authorization, without broadening evidence/media RLS. Both issuance and verification recheck saved LOAD/UNLOAD item quantities, resolved measurement status, READY cargo photo and READY signed proof. Missing prerequisites return `DELIVERY_EVIDENCE_NOT_READY` without consuming a code.

The connected PostgreSQL/HTTP pooling test invalidates measurement review status, removes saved item counts, and invalidates each photo in controlled synthetic rows. It verifies blocked issuance and a post-issuance verification rejection, then restores valid evidence and completes both receiver handovers and buyer confirmations. It verifies Driver and buyer order API readiness/verification fields, no duplicate code after verification, and unrelated-buyer isolation. All three connected pooling/packing tests pass (fixture routing; not a new live-road test).

Driver shows saved receipt state, per-order summaries and accurate trip completion; verified receipts never return to the code form after refresh. Buyer UI explains the code’s purpose, disables issuance before prerequisites, refreshes server status, and restores buyer sign-off after reload without requesting another receiver code. Validation: 281 Driver tests/49 suites, 224 API unit tests/44 files and 243 Vendor tests/54 files pass. Driver/Vendor typecheck and lint pass (208 Driver warnings and one Vendor warning, no errors), API/Vendor production builds and generated contract checks pass. Migration 159 is applied. Read-only checks of the user’s current trip confirm both orders DELIVERED with ready and verified receipts; no real records were changed. Interactive native/browser click-through remains unverified.
