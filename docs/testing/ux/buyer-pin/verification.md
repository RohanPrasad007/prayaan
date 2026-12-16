# Buyer delivery PIN / receipt — card 405

Branch: `rohan/405-clear-buyer-handover`; stacked on card 404.

## Changes

Selected delivery shows Seller, destination, Buyer and public reference before technical IDs. Multi-delivery orders require an explicit selection. Evidence readiness stays beside the action. Private PIN values remain component-local and disappear when selection changes; refresh/reopen reads only non-secret challenge state. Server-derived cooldown and expiry distinguish active, expired, revoked, exhausted and verified challenges. Verified completed receipts replace issuance controls. Receipt remains separate from payment.

The authenticated Buyer order GET adds no-store and a Buyer-only latest-challenge timing projection, using the existing consignment/recent-code index. It selects neither PIN nor hash. Issuance/verification policy, permissions and historical records are unchanged. Deploy the API projection with the UI for reload cooldown visibility; legacy/invalid metadata remains unknown and server request checks remain authoritative.

## Verification

- PASS: full Vendor suite, 116 files / 869 tests; Vendor typecheck and lint.
- PASS: final affected fulfilment tests after fixing the client directive, 29 tests.
- PASS: API HTTP unit tests, 23 tests; Buyer-only projection and no-store, no secret fields.
- PASS: eight pooled HTTP/PostgreSQL/PostGIS journeys in an isolated disposable database, including timing, expired/revoked/exhausted/verified state and existing exact-delivery receipt gates.
- PASS: tracked API snapshot typecheck. The working tree has a pre-existing unrelated untracked auto-consignment-packing.ts type error; that file was excluded from the committed snapshot and left untouched.
- PASS: Next dev browser compilation and actual Order Details / Fulfilment navigation. Browser caught an import above the client directive; corrected and rechecked.
- PASS: synthetic two-delivery Buyer fixture at desktop 1280px and mobile 390px; explicit selection, correct Seller/destination, no horizontal overflow, 44px action heights, timer live announcements off.
- PASS: one locally intercepted synthetic issuance (000000 is a demonstration value, never a real credential), disabled resend during server cooldown, switching to another delivery hides PIN without a write, switching back does not restore private value, expired readback hides PIN, verified readback removes issuance actions.
- PASS: expiry/status refresh did not generate another code; only one synthetic local POST was observed. All browser API responses were intercepted locally; no real payment, delivery, dispatch or PIN mutation occurred.
- NOT RUN: authenticated real-account/device delivery, physical goods handover, real screen-reader session or user usability certification. 10/10 remains a design target.

## Evidence

- before-desktop.png / before-mobile.png: baseline single-delivery card.
- after-desktop.png: explicit selection and selected-delivery card.
- after-mobile-cooldown.png: active synthetic PIN / disabled resend (scroll viewport).
- after-mobile-reopened.png: private PIN not restored after switching selection.
- after-desktop-expired.png: expired server readback.
- after-verified.png: both delivery receipts confirmed, no PIN actions.

## Manual acceptance

1. Open a Buyer order with two pending deliveries; choose the matching Seller/destination.
2. Without complete proof, confirm generation stays blocked. After server proof is ready, generate once.
3. Verify the PIN only in the assigned Driver app for that exact delivery; a different delivery PIN must fail.
4. During cooldown confirm replacement is disabled; refresh must not issue a code. Reopen: no private PIN is restored.
5. Replace explicitly after cooldown; old challenge must no longer be presented as usable. Check expiry and revoked/attempt-limited state.
6. After successful Driver verification, refresh Buyer state: received replaces PIN controls; other Buyer deliveries remain independent. Payment records remain separate.
