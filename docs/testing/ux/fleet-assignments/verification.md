# Fleet Assignments — card 415

Branch `rohan/415-fleet-assignments`, stacked on Assign Driver PR 639.

The list uses one responsive card DOM per assignment: vehicle, Driver, public reference, actual route endpoint cities when supplied, recorded progress, separate trip state, last update and a stage-specific exact-record link. It sorts the loaded snapshot newest first, keeps filter/page in the URL (preserving unrelated parameters), exposes selected filter/page state, provides explicit refresh/stale feedback and bounds pagination controls. Counts explicitly describe the up-to-100-record API snapshot.

The mapper previously defaulted every missing category to ACTIVE and progress to Awaiting acknowledgement. It now groups canonical terminal/waiting/exception statuses correctly, keeps cancelled/reassigned records out of Active/Completed and retains explicit exception classification for nonterminal records. Trip state is kept separate: a completed trip does not turn an acknowledged assignment into released resources locally. Missing dates/stops remain unavailable.

Minimal additive read projection: existing business-scoped assignments SQL also selects first/last booked route-stop cities. No contacts, coordinates, status writes, authorization change or new N+1 HTTP requests. Optional model fields preserve absence. Shared mapper consumers were covered by the Fleet suite.

## Verification

- PASS: full Fleet suite 108 files / 717 tests, then final focused UI/mapper suite 11 tests (including one added stale-refresh case). Fleet/API typecheck, Fleet lint and commit localization guards.
- PASS: API unit dispatch-recovery and order-assignment policy suites, 21 tests.
- PASS: newest-first cards/exact links, URL filter/page/query preservation, compact 100-record pagination, error retry, account switch, stale cached snapshot, terminal/waiting/exception grouping and no inferred release from trip state.
- NOT RUN: isolated live database route-city SQL integration, authenticated browser/E2E and before/after desktop/mobile screenshots, keyboard/screen reader and fluent Hindi/Kannada. Private browser previously reached FLEET_SESSION_UNAVAILABLE. Production build not run against shared dev .next. No 100% or 10/10 certification.

## Manual acceptance

1. Open Assignments. Check vehicle, Driver, route endpoints and public reference. Missing route/update is unavailable, never fabricated current location or time.
2. Check Awaiting acknowledgement, Active, Exceptions and Completed. Completed assignments do not appear Active; cancelled/reassigned remain historical records. A completed trip with an active assignment remains visibly distinct rather than claiming resource release.
3. Filter and paginate; open an assignment and return. URL state stays intact. Newest loaded assignments come first; counts describe only the bounded snapshot.
4. Check mobile cards and compact pagination on 100 rows. Every action targets the exact assignment and its wording matches stage.
5. Fail initial read: retryable error, not empty. Fail refresh after loading: previous snapshot remains with stale warning. Switch business/account: no old assignments leak.
6. With isolated test data, validate first/last booked city projection under existing business authorization; no new current-stop or availability inference.
