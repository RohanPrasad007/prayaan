# Driver pickup quantities — card 426

Branch: `rohan/426-driver-pickup-quantities`, stacked on Inspection PR 630.

The screen previously put actual kg, purchased item quantities and physical package count in one scale card. Its planned-package label always said BAGS. This made commercial BAG/KG units easy to confuse with outer packs.

Changes: three numbered cards; outer-package references use the shipment total before the item fallback, without assuming bag type; selected consignment reference in the header; optional gross/tare details behind an accessible disclosure (saved values open it); inline reviewed summary and differences before saving; persistent photo-upload failure with retained-input guidance; explicit local-versus-confirmed photo copy; bounded 720px content. Server checks, corrections/version/audit, PIN, evidence IDs, actual quantity entry and profile allowance semantics are preserved. Hindi and Kannada keys included; fluent review remains outstanding.

## Verification

- PASS: component suite, Driver typecheck and lint, production Expo web export. See PR for final test count.
- PASS: unit separation regression with purchased 1,000 BAG, scale 1,020 kg and 20 outer packs. Changing 100 to 1,000 updates the inline difference from -900 to 0 without writing a measurement.
- PASS: existing mixed-unit/zero/precision validation, reviewed payload snapshot, server review, accepted measurement, saved correction/recheck, photo pending/failure/reuse and account-change tests.
- PASS: persistent upload error retains fields and cannot claim uploaded/recorded success; optional scale details do not fabricate measurements.
- Preliminary web layout check: read-only synthetic fixture, 390×844, no document horizontal overflow; API mutation count zero. This check preceded the final optional-scale disclosure, so it is not final visual acceptance.
- NOT RUN: final before/after visual comparison, authenticated end-to-end workflow, native Android/device keyboard, screen reader, and fluent Hindi/Kannada review. Browser layout is not native certification; no 10/10 usability claim.

## Manual acceptance

1. Open a loading consignment from Shipments. Check the header reference and selected cargo.
2. Enter actual net kg; optionally expand gross/tare and verify net consistency validation.
3. Enter every product's actual quantity in its displayed purchased unit, separately from outer-package count. Do not prefill from packing allowance.
4. For a 1,000-unit order enter 100 and confirm the inline -900 difference; change to 1,000 and verify it clears. KG and BAG remain different agreements.
5. Attach slip and optional bay photos. Local attachments must remain pending until the server confirms upload. Disconnect during upload: inputs and failure guidance remain; no success is claimed. Retry after connectivity returns.
6. Review summary, save once, then reopen. Confirm saved values are locked, each photo reflects its own state, and the primary action follows pooled versus single-trip navigation. Correct saved quantities only through the existing audited correction action.
7. Matching profile-based first measurements show the server's accepted state; real discrepancies and rejected checks retain their server-required review. No local comparison authorizes loading or departure.
