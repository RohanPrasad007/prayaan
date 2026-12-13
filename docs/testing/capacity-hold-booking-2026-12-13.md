# Capacity holds verification — 13 December 2026

[Contract and workflow](../architecture/capacity-hold-booking.md) · [implementation](https://trello.com/c/DT9H7Oxl) · [PR #534](https://github.com/LaKsHaY5280/vt/pull/534).

Implementation and local verification are complete. Independent [Rohan QA](https://trello.com/c/ZIXjd2pZ) is actually assigned to Rohan and remains Review/incomplete. No hosted/device/live routing acceptance is claimed from controlled fixtures.

- API unit: **622/622** across 97 files; Fleet: **571/571** across 85 files, including 13 hold-panel cases and existing dispatch recovery.
- Isolated PostgreSQL/PostGIS + restricted-runtime HTTP suites: **14/14** across three files (eight whole/hold/reconciliation flows, four split-delivery flows and two scheduling/RLS checks). Final focused reruns verify open-request acceptance plus hold creation atomically, stale cargo requalification, expiry conversion refusal, immutable qualification and booking conversion.
- Production-build Fleet Playwright: **11/11**, including explicit reservation, reload/held-window restore, dropped reply, mobile overflow/accessibility, advisory fit and existing dispatch/reopen/schedule/provider-failure recovery.
- API and Fleet builds/typechecks, zero-warning Fleet lint, OpenAPI/generated contract checks and links for all **351 Markdown documents** pass. No dependency or env change.

## Canonical shared rollout

Migration `20261213019700_capacity_hold_qualification.sql` is applied to **vt-staging / tester / akshaytester5280@gmail.com** (`aqziacloliklfqxvtzjj`) after isolated replay. Migration151 and previous checksums remain unchanged. A read-only check through actual `prayaan_api` confirms access to the qualification column, enabled immutable trigger and zero unscoped hold rows. Shared verification created, released or converted **no real customer holds/bookings**. New mutations in the fixtures used only the guarded loopback `*_test` database.

The API/Fleet paired hosted release is still gated by Vercel's account deployment block. GitHub Actions budget remains unavailable; no branch protection or security rule was changed. Logs are under `../output/holds-*` outside Git; fixture state is cleaned after tests. Rohan must supply independent real-account evidence before QA acceptance.

## Controlled acceptance

The loopback HTTP/runtime-RLS fixture exercises private read/no auto-reservation, wrong account, reviewed exact cargo/window, reserve replay, explicit repeat-safe release, expired readback and replacement, concurrent reservation/conversion, conflicting requests, legacy booking bypass denial, changed window/capacity, atomic planned-vehicle protection, route then Driver assignment and two real resource reservations. UI checks cover reload, stale/expired/released state, missing review/packing, selected-business isolation, lost reserve response and exact hold handoff. Browser checks exercise normal and lost-reply reservation/dispatch at desktop/mobile size, alongside existing dispatch recovery paths.

## Independent Rohan acceptance

Use authorized Fleet/Buyer/Seller accounts and matching API/Fleet builds. Reserve a specific reviewed truck/window, reload and verify no reissue; release and reserve again; wait actual expiry, race dispatchers for one vehicle, change capacity/documents/cargo/window, and retry a lost response. Confirm no reservation on page/invitation read. Convert to the exact trip; route failure must preserve the protected planned vehicle and recoverable trip, not recreate it. Complete route/Driver assignment; Driver acknowledgement, cargo, freight and payment remain separate. Check another Fleet business/account cannot read or release the hold. Capture revision, exact IDs/timestamps and screenshots without secrets. Keep QA Review/incomplete until evidence is attached.

## Release/expiry recovery follow-up

Final review found and corrected a release-to-combined-dispatch trap: terminal hold history must not force a new single-request hold before unheld dispatch. A live/stale active commitment still cannot be bypassed; released/expired requests can continue explicitly without reserved capacity, with normal locked route/assignment checks. A supplied old hold ID is refused. Added real runtime HTTP regressions exercise released and expired requests creating an unheld trip and attaching a second approved consignment. Fleet presents these as unreserved, permits combined dispatch and keeps consumed/stale commitments blocked. The final follow-up runs pass 571 Fleet tests, 14 connected database/HTTP checks, 11 production-build browser journeys, types/lint/contracts/docs and API build. The first release remains PR #534; [PR #535](https://github.com/LaKsHaY5280/vt/pull/535) records the release/expiry recovery follow-up.
