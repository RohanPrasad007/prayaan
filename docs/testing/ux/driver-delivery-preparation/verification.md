# Driver delivery preparation — card 428

Branch `rohan/428-driver-delivery-preparation`, stacked on Corrections PR 634.

The screen now identifies the selected consignment instead of a technical trip/D11 subtitle. A compact progress card separates actual quantities, required checks, attached photos, server-confirmed photos and that Buyer's PIN. Content is bounded at 720px and preserves keyboard taps. The selected pooled delivery's missing gate displays unavailable instead of the route's final Buyer's destination.

A confirmed scoped UNLOAD is reused when continuing after a later preparation failure or reopening. It is not posted again as an immutable quantity record. The original server assessment remains authoritative; preparation, current pooled stop/version, signed-proof and handover checks remain in place. Once the UNLOAD is saved, photo controls cannot silently replace its proof. Quantity correction still uses the audited correction workflow. No server approval or receipt is inferred from progress counts.

## Verification

- PASS: 72 Driver component suites / 530 tests, typecheck, lint and production Expo web export.
- PASS: accepted saved unload resumes preparation without any recordQuantity call; saved proof cannot be retaken via this form; required-photo progress separates attachment and confirmation.
- PASS: missing selected pooled destination never displays the final Buyer's gate.
- PASS: existing mixed-unit/zero unload, wrong-current-stop rejection, selected pooled proof, reviewed correction and latest proof binding, completed Buyer summary/reopen, saved quantities and server review regressions.
- NOT RUN: authenticated E2E, before/after native and desktop/mobile screenshots, Android keyboard, screen reader and fluent Hindi/Kannada review. These remain review acceptance work, not a 10/10 certification.

## Manual acceptance

1. Open each Buyer independently from a pooled route. Check reference, gate and contact. A missing destination must show unavailable rather than another Buyer.
2. Record actual kg, purchased item quantities and outer packages separately. Complete required checks and attach unloaded-cargo and signed-challan photos. Compare attached versus confirmed counts; local files are not server proof.
3. Save once. Interrupt a later preparation request, reopen and retry. Verify the existing UNLOAD/evidence remains linked and no replacement quantity event is created; current route and server preparation checks still run.
4. If a quantity was mistyped, use the explicit correction mode/reason. Old history remains and the handover uses current proof linkage.
5. Reopen a prepared or handed-over Buyer. Continue to that Buyer's PIN or summary rather than entering quantities/photos again. Another Buyer's delivery must remain separate.
6. Test partial upload/offline, account change and route-version conflicts. No UI counter may authorize delivery or consume a PIN locally.
