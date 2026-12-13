# Active Trip action cleanup — 11 December 2026

Implementation: [remove Corridor Screens shortcuts](https://trello.com/c/8PvoUbe7).

The entire Corridor Screens card is removed from Active Trip, including its
duplicate navigation, pickup, quantity, unload-proof and buyer-code shortcuts.
The existing HANDOFF SHEET and NAVIGATE (MAPS) controls remain the guarded
navigation entry points. Permitted Operations and the current pooled stop own
execution progression; underlying pickup/quantity/evidence/code screens are
unchanged.

Immediately below Permitted Operations, compact shared buttons expose E-Way
Bill Availability, Report Incident / Dispute and Emergency SOS Escalation for
single and pooled trips. They pass the current trip ID to the existing screens.
SOS uses the existing emergency style; opening that screen is not an emergency
service dispatch or a sent alert. Existing API authorization remains authoritative.

## Verification

- Full Driver suite: 320 tests / 51 suites passed.
- Active Trip/navigation suite: 8 cases passed. Confirms shortcut removal,
  all three support destinations for single/pooled trips with exact trip ID,
  retained handoff/current-stop navigation, fresh pooled cargo selection,
  failed refresh denial and the single-order delivery action.
- Driver typecheck passed. Lint: zero errors, 196 pre-existing warnings after
  unused imports were removed. No API/schema/env/dependency change.

Rohan independent QA: use matching installed Driver/API revisions, inspect the
action placement and tap all three destinations in a single and pooled trip.
Confirm no Corridor Screens/direct execution shortcuts; preserve permitted
pickup/load/delivery ordering, pooled current-stop proof and guarded navigation.
Check narrow phone/large font layout and accessibility labels. Do not send a real
SOS or imply official e-way issuance merely to test navigation. Record exact
revision, target, expected/actual results and sanitized screenshots. Hosted
checks remain deferred to 13 December; local tests are not device acceptance.
