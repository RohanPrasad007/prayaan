# Listing packing corrections — 12 December 2026

Implementation [card](https://trello.com/c/vxngGFaE); independent [Rohan QA](https://trello.com/c/uOmerNLK) remains Review/incomplete. The [listing packing contract](../api/listing-packing-handoff.md) defines the current workflow.

## Delivered

Library revision and listing adoption are explicit separate actions. The editor shows selected/linked and current library versions, dimensions, sale units per outer package and gross weight. **Use version N for this listing** stages that exact version while preserving its default flag; **Save listing packing** commits it with the original listing revision. The response must confirm a newer listing revision. No deselect/reselect workaround, silent rebasing or automatic updates of other listings/orders.

An existing valid, active, same-seller/unit historical link can remain pinned during a listing save. New or changed links require the current active profile version. The API holds the listing lock and sorted profile share locks while validating and replacing links. Stale listing/profile selection, wrong owner/unit, missing profile and archive remain blockers.

Dimension fields identify their selected units and show normalized mm/cm, per-pack volume and a warning for sides at least three metres long. Values are never silently divided or rescaled. An optional quantity preview is a display estimate, not a stock write or shipment approval. Actual checkout retains exact server-side arithmetic and limits. The Buyer sees server-computed package count, volume, gross allowance and profile versions when freight preview succeeds.

Offer acceptance now computes physical packing as well as checking that a default exists. Checkout and acceptance use the same provider-free validation. An oversized line reports its listing/profile/version and metric/calculated value/limit; aggregate overflow reports the contributing links. Every seller is validated before any route-provider call. Existing package, weight and volume limits remain unchanged. Structured error details contain only already authorized listing declarations and calculated limits.

The connected test also exposed a valid-preview response-schema mismatch: the low-level calculator's `finalPackedMeasurementRequired:false` flag was being returned inside a pre-order preview whose contract requires `true`. The freight adapter now explicitly reports final measurements required, without changing the calculator's unrelated consumers.

## Verification

- 44 focused API packing calculation/unit-input/link/preflight tests pass, including pinned oversized v1, corrected versions, aggregate load overflow, exact scope/default retention and wrong owner/unit rejection.
- The rollback-only HTTP/PostgreSQL/runtime-RLS fixture passes against canonical `vt-staging` in `tester`, account `akshaytester5280@gmail.com`, project `aqziacloliklfqxvtzjj`, using installed migrations. It covers oversized checkout and offer acceptance with structured error details and zero road calls, library correction without auto-relink, explicit apply, fresh preview, accepted-offer conversion and repeat conversion reusing one order, intentionally retained historical links, stale writes, outsider isolation and immutable booked snapshots. Fixture users/orders/profile versions and role grants are rolled back; no DDL or customer mutation is performed.
- Production-build Chromium verifies explicit version adoption with no checkbox workaround, preserved default and unsaved stock, a physical quantity preview, confirmation before archive, no horizontal overflow at 390px, and no serious/critical axe violations. Browser API replies are controlled fixtures, not an actual authenticated hosted session.
- The broad API unit regression passes 413 tests across 75 files. The full Vendor suite passes 621 tests across 92 files; both workspace typechecks, Vendor lint, API build, production-build browser test, docs and generated contract checks pass. No new dependency, migration, environment variable or hosted deployment is required.

## Correct example and consent boundary

Use sale unit **KG**, `unitsPerPack:"50"`, actual outer dimensions **80 × 50 × 25 cm** (equivalently 800 × 500 × 250 mm), and **51 kg gross per full package**. An order of 1000 KG is 20 packages, 2.0000 m³ and 1020.000 kg gross allowance. Partial packages consume a full outer package. This is seller-declared planning, not measured loading or truck fit approval.

Read-only inspection of the private reported record still finds an accepted BAG agreement and an oversized pinned version, with no order. Correcting its dimensions alone does not make BAG mean KG. The authorized parties must create the correct KG listing/profile and explicitly accept a replacement offer, recording its relationship to the original in their trade conversation. The existing withdrawal endpoint allows only DRAFT/OPEN/COUNTERED offers, so it cannot cancel this accepted agreement. Leave the original unconverted; formal cancellation of accepted terms needs a separately agreed policy, not a direct database edit. No accepted quantity/unit/price snapshot was edited. Private references and actual participant evidence belong in Rohan's QA card, not public documentation. No targeted data-repair script was executed or approved.

Actual sign-in, participant consent, hosted acceptance, real packing measurements and operational truck-fit checks remain pending. Hosting is deferred until 13 December; local tests do not certify those gates.
