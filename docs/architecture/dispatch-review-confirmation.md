# Dispatch review confirmation and optional schedule editing

[Implementation card](https://trello.com/c/r7KLPGmn). Assign Driver requires an initially unchecked **I confirm truck road access and physical cargo fit** checkbox, plus the existing booked stop-order confirmation. The note is optional, trimmed and limited to1000 characters. Text length is not evidence of consent: the service/adapter require the actual boolean before creating a trip or planning a route. A long note without affirmative consent is rejected. No new automatic dispatch or physical-fit calculation is introduced.

For a new trip, schedule defaults remain departure now and delivery24hours later unless valid booked windows populate them. An existing unfinished trip instead restores its authoritative saved window through [dispatch recovery](unfinished-dispatch-recovery.md); it never adopts a later clock-based default. Both effective times are always shown in a summary and submitted even when **Edit schedule** is collapsed. Opening/hiding the editor preserves edits. Invalid dates/order still fail validation and reopen the editor. The schedule is a planning input, not a confirmed ETA or recorded vehicle hold.

`POST /trips/:tripId/route/road` retains `operatorReviewConfirmed:true` and, where physical packing requires it, `cargoFitReview.confirmed:true`. Both human notes are optional/max1000; omitted/blank notes store null. Reviewer and reviewed time remain server-derived per leg. Provider geometry/provenance, booked gates, current versions, compliance, independent capacity and overlap locks remain required. The API response still reports `truckSafe:false`; car-profile routing is not truck certification. Route preview/commit OpenAPI input bodies now derive from the same runtime Zod module.

Migration `20261211017400_dispatch_review_optional_notes.sql` removes only the text-length requirements in existing road/cargo-review CHECK constraints. Road provenance, positive version/duration and actual reviewer/time remain required; cargo reviewer/time must be paired and a note without that evidence is rejected. It is applied to **vt-staging / tester / akshaytester5280@gmail.com / aqziacloliklfqxvtzjj**. Older clients sending long notes remain compatible. No env/dependency change is needed.

Preflight found migration172's applied SHA differed because Git had normalized its originally mixed line endings. Exact applied source bytes were recovered by SHA-256 comparison; the SQL statements are unchanged. Its path now has `-text` in `.gitattributes` to preserve those immutable bytes. Neither ledger checksum nor applied SQL was overwritten/replayed. The normal runner then passed preflight and applied174 under its advisory lock. This is exact source restoration, separate from the older documented external-source exception.

[Verification and independent acceptance](../testing/dispatch-review-confirmation-2026-12-11.md) separate implementation evidence from actual Rohan/hosted/Driver acceptance. The implementation card was subsequently moved to Done on Lakshay's explicit instruction; independent QA remains separate.

## Long-route geometry and recovery

The [shared geometry policy](road-geometry-limits.md) sets bounded full-line read/save/render limits and documents provider errors, cache upgrades and exact-trip recovery. Driver uses canvas; actual Android acceptance remains separate.
