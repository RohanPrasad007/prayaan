# Driver delivery PIN — card 429

Branch `rohan/429-driver-delivery-pin`, stacked on Delivery Preparation PR 635.

The screen now uses the selected delivery reference above its gate/contact, with bounded 720px content and preserved keyboard taps. Its PIN input explicitly enables six-character native paste while other OTP consumers retain their existing default. During verification every box is disabled and a synchronous guard coalesces duplicate presses.

Known proof errors, invalid codes and ambiguous outcomes have distinct recovery guidance. Check delivery status performs a read instead of replaying the PIN; a subsequently confirmed receipt renders the verified summary. The evidence link opens the exact trip/consignment's preparation screen rather than a potentially unrelated navigation Back. Missing selected pooled destination does not borrow another Buyer's gate. Latest signed proof selection, receipt contract checks, explicit server confirmation and pooled entry redirect are preserved.

## Verification

- PASS: 72 component suites / 534 tests, Driver typecheck, lint and production Expo web export.
- PASS: added proof mismatch recovery with exact evidence navigation; invalid-code guidance without false success; lost response followed by confirmed status read with exactly one verification submission; opted-in native maxLength/paste sanitization and unchanged shared defaults.
- PASS: existing current-delivery scope, earlier verified receipt reopen/no repeat PIN, account changes, pooled redirect and repository current-proof/corrected-proof receipt validations.
- NOT RUN: authenticated wrong/expired/reissued code E2E, before/after screenshots, native Android paste/autofill/keyboard/screen reader and fluent Hindi/Kannada checks. No 10/10/native certification.

## Manual acceptance

1. From a prepared single delivery, confirm exact Buyer/gate/reference. Pooled links must open per-Buyer pooled controls instead.
2. Paste six numeric digits and verify all boxes populate. Double press while checking: only one attempt; input remains disabled until resolved.
3. Wrong/expired/different-delivery PIN: show server error and ask this Buyer for the correct current PIN. Never generate a replacement code from Driver.
4. Missing or stale proof: open this exact delivery evidence. Corrected quantities continue to use current authoritative signed proof through the repository.
5. Drop the verification response after server completion. Use Check delivery status; confirmed receipt hides PIN inputs without another verification or Buyer email sign-off.
6. Reopen a verified delivery. It stays a summary; other Buyer stops and payment remain separate.
