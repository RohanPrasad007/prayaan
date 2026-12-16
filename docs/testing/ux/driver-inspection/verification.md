# Inspection — card 425

Save inspection is separate from loading authorization. Removed automatic loading attempts during initial read, draft save and final checklist submission. Finalization still validates required items and asks explicitly about optional unchecked items. A saved inspection remains locked and visible when the later loading check fails. Quantity entry still requires the existing repository/server authorization and preserves exact trip/consignment/pool mode.

The explicit loading check has a synchronous duplicate lock, disabled busy state and recoverable errors. Progress copy no longer claims a complete checklist alone authorizes loading. Existing required/optional item badges and progress remain. Content width is constrained for larger screens; English/Hindi/Kannada use the current catalogue.

PASS: 72 Driver suites / 525 tests, TypeScript, warning-free Expo lint and production web export. Tests cover scoped pooled pickup, rejection retaining saved inspection, pre-PIN save without loading, reopen without mutation, required validation, optional confirmation, and quantity routing after successful explicit authorization.

NOT RUN: authenticated/native visual acceptance, real handover/loading operations, device keyboard/screen reader and fluent-language usability. Device access remains disabled. No 10/10 or native certification claimed from component/source checks.

Manual device acceptance:

1. Inspect a selected pooled Seller before receiving a PIN. Save inspection; it must report saved, not Transition Error, without opening quantities.
2. Reopen/save a draft: neither may attempt loading automatically.
3. Leave required items unchecked: refuse finalization. Leave optional items unchecked: ask before saving.
4. Press Check loading authorization with missing PIN/readiness. Keep the saved checklist; explain loading pending.
5. Meet server requirements and check authorization again. Open quantities only for the selected trip/consignment, preserving pool mode.
6. Rapidly repeat the loading action: no duplicate request. Fail transport and retry without replacing the saved checklist.
