# Fleet Operating Areas — card 417

## Integration review — 14 December 2026

The five Fleet PRs #639–#643 are reviewed as a dependency stack. The cumulative
production build exposed an inherited Request queue directive after an import;
the integration fix restores `'use client'` to the first statement. No dispatch,
payment, membership or gate-confirmation policy is altered by that fix. Final
local gates passed: 746 Fleet tests across 109 files, Fleet production build,
typecheck/lint, nine API dispatch-recovery tests, localization source guards and
links in 388 Markdown documents. The database-backed assignment HTTP suite refused
the shared database because it requires an isolated loopback test database; that
suite is NOT RUN and its safety guard was not bypassed. Controlled local
checks do not establish independent hosted or device acceptance.

Branch `rohan/417-fleet-operating-areas`, stacked after Freight Prices / Carrier Payments PR 642. User explicitly confirmed ownership; corrected the conflicting Owner label to Rohan before implementation.

Bases and directed corridors now have separate labelled sections and navigation. Base creation puts name/city/exact address and explicit provider search first. Coordinates and optional address/access fields remain mounted in disclosures. Selected address/pin and user confirmation stay visible beside Save; source/recovery details are expandable. Provider results are validated and bound to the entered query; changing an address hides older results, including a response that arrives late. No provider call is automatic.

Base cards distinguish user-confirmed gates from drafts. Corridor cards prioritize direction, endpoint radius and saved snapshot status; technical gate references are expandable. Changed-base warnings remain visible and do not move snapshots. The selected road preview identifies direction, distinguishes straight-line endpoint matching from actual road distance and truck-access certification, and keeps provider errors/stale warnings beside Retry. Existing interactive numbered endpoint map and provider provenance remain unchanged.

Existing base-create/confirm idempotency, confirmation invalidation, confirmed distinct-base versions, 1–200 whole-km radius validation, owner/business scope, versioned corridor saves/removal and historical booking immutability remain intact. No new planning/permission policy or API/schema change.

## Verification

- PASS: initial focused editor/operating-area tests, 19 tests, before final removal-confirmation regression. Covers query-bound/late/malformed suggestions, no automatic geocoding, idempotent lost-response retries, gate confirmation invalidation, same-city distinct gates, radius limits, changed-version review invalidation, failed-save draft retention, owner-only editing and provider failure without invented geometry.
- PASS: full Fleet suite 109 files / 746 tests, typecheck and lint. Final affected editor/operating-area suite after accessibility/search-reset refinements: 20 tests PASS; final typecheck/lint PASS. Commit localization guards run before push.
- NOT RUN: authenticated before/after desktop/mobile screenshots/E2E, keyboard/screen-reader/fluent acceptance and production build against shared dev .next. The preceding Fleet browser attempt stayed on session initialization. No actual base, corridor, dispatch or payment mutation was performed for visual QA. No 100%/10/10 certification.

## Manual acceptance

1. Under a valid Fleet session, inspect loading, empty, failed-read and saved bases/corridors. Unknown or failed reads must not imply empty, confirmed or broad coverage. Navigate sections by keyboard on narrow/desktop layouts.
2. Add two bases using real address search. Pick a suggestion, inspect exact pin/address and explicitly confirm. Search results are suggestions, not official gate or truck-access verification. Changing address/pin/extra fields requires renewed confirmation; old/late suggestions must disappear.
3. Test no results/provider failure/manual-coordinate fallback. Error fields remain reachable inside disclosures. Retry a failed create/confirm using the same attempt, without duplicate draft/version. Reload stale versions deliberately.
4. Create a directed corridor between distinct confirmed bases, including two gates in the same city. Check explicit versions and 1/200 km boundary values; 0, 201, fractional and same-gate values cannot save. Radius is endpoint straight-line matching, not a road detour limit.
5. Edit a base after saving a corridor. Its previous snapshot stays fixed, changed-base warning remains visible and renewed version review is required. Failed saves retain the current inputs; stale conflicts do not rewrite bookings.
6. Preview a selected corridor: correct direction/numbered endpoints/saved geometry; provider failure or stale cached reference is explicit beside Retry. Missing geometry is not joined by invented lines. Check mobile map/table/card overflow and keyboard focus.
7. Removal requires explicit corridor/version confirmation; Keep corridor cancels. Existing bookings, trips and documents stay unchanged. Switch Fleet business/account and check prior drafts/maps/data are cleared through the existing workspace key.
