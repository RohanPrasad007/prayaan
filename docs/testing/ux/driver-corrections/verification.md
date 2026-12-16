# Driver corrections — card 427

Branch: `rohan/427-driver-corrections`, stacked on Pickup Quantities PR 632.

Previously, pickup and delivery corrections had different reason fields and no persistent saved-versus-edited comparison. Delivery's primary save appeared before its editable values, while the bottom continuation remained disabled.

Both screens now show Edit saved measurement in the header and reuse a presentation-only comparison panel: each product with its purchased unit, actual kg and outer packages, plus an accessible multiline required reason, length guidance and counter. Delivery's footer switches to one Save correction action with Cancel; review refresh no longer distracts while editing. Existing event IDs, expected revision, proof/PIN associations, server correction eligibility and immutable history are untouched. Empty values display Not entered, not zero. Names/item units remain as supplied.

## Evidence

- PASS: 72 Driver component suites / 528 tests, typecheck, lint, production Expo web export.
- PASS: pickup and delivery component consumer assertions for visible old/new item values, multiline reason and exactly one delivery correction save.
- PASS: existing 100→1000 explicit confirmation; missing reason refuses writes; audited expectedRevision/eventId and evidence reuse; cancellation restores server values; stale-write rejection keeps the draft; completed/ineligible pickup stays read-only; selected delivery scope and handover bindings remain covered by existing regressions.
- NOT RUN: authenticated E2E, before/after native/desktop/mobile screenshots, Android keyboard and screen-reader checks, fluent Hindi/Kannada review. No 10/10 certification or backend data repair is claimed.

## Manual checks

1. Open an editable saved pickup/delivery and choose its correction action. Verify exact consignment and Edit saved measurement header.
2. Change a mistyped purchased quantity from 100 to 1000. Verify saved 100 remains alongside current 1000, with its purchased unit; kg and outer packages stay separate.
3. Leave reason empty or under five characters: inline length guidance stays visible and Save refuses the request. Enter a clear valid reason and review the confirmation.
4. Cancel: saved values return without a write. Retry a server revision conflict: edited values/reason remain; no success or new PIN is invented.
5. Save a valid correction once. Verify the new server values, audit revision and previous history, then continue the same delivery with current proof linkage. Server-invalidated proof/PIN still requires its existing recovery; UI cannot authorize it.
6. Verify completed or server-ineligible records remain read-only. Repeat on pooled second pickup/drop and after account switching.
