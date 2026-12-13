# Dispatch confirmation — 11 December 2026

**Subsequent disposition — 11 December:** Lakshay explicitly approved closure of the implemented cards; the original implementation was moved to Done. Independent Rohan QA remains open unless separately evidenced. This does not change the recorded test results or establish hosted/device acceptance. See [current status](../status.md).

[Implementation](https://trello.com/c/r7KLPGmn), [design](../architecture/dispatch-review-confirmation.md).

## Verified implementation

- Full Fleet suite:462 tests /72 files pass. The actual Assign Driver form rejects unchecked consent, retains schedule order validation and successful empty-note dispatch, supports schedule expansion and prevents duplicate submits. Adapter tests require consent before any trip/route side effect and verify no fabricated note is sent. Existing exact dispatch recovery tests still pass.
- 14 road-route HTTP tests pass, including omitted/false confirmation denial before provider use, optional/short/blank notes, physical-packing consent and actor/time persistence. OpenAPI bodies use the actual runtime Zod schemas and generated client contract.
- The full API unit suite passes348 tests /61files. The production-build Chromium dispatch journey passes collapsed/editable schedule, preserved edited values, empty optional note, unchecked-consent denial with zero writes and390px serious/critical axe checks. Fleet/Vendor artifacts build. Fleet/API typechecks, Fleet lint, OpenAPI/generated contract and central doc checks pass. Browser API replies are controlled fixtures, not real dispatch acceptance.
- Migration174 is applied to the canonical VT database. Its connected catalog-expression test accepts absent/short notes with real reviewer/time, denies unpaired/missing reviewer/time and retains provider-provenance checks. The test is read-only; it does not alter a real shipment or manufacture review evidence. Full fresh-database replay has not been performed here.
- Initial migration preflight blocked on172's mixed-EOL checksum. Recovered exact original bytes match its recorded SHA-256; normalized SQL statements match the Git source. `.gitattributes` freezes that file's bytes. No ledger value was edited, no old SQL was replayed and no checksum guard was bypassed. A subsequent normal migration status/apply succeeded.

No environment variable or dependency is added. Hosted rollout remains deferred to13December2026 under the existing Vercel account block. Local synthetic API/browser fixtures do not prove actual road access, physical fit or installed Driver delivery.

## Rohan acceptance

1. Use matching merged Fleet/API revisions and installed migration174 in the canonical VT database. Select an explicitly Admin-approved Driver/vehicle and controlled Seller-ready request with confirmed gates/packing.
2. Confirm the physical/road checkbox starts unchecked, the note is empty/optional and both effective planning times remain visible in the summary while editing is collapsed. Existing booked stop-order review is still required.
3. Attempt dispatch without physical confirmation, including with a long note: no trip/route/assignment write may occur. Then explicitly confirm and leave the note blank; complete the normal supported dispatch and verify server actor/time records with null notes.
4. Expand schedule, edit both times and hide/reopen it: values must persist. Delivery before departure and invalid dates still block dispatch. Check default/booked windows and local-time-to-ISO conversion.
5. Add a short note; verify it persists accurately. Test over1000 characters through API and require validation. False/missing road or required cargo consent must fail. Retest actual road/provider failure, booked-gate/cargo mismatch, compliance and schedule conflict; no fallback route or fabricated success is permitted.
6. Test lost create/route/assignment responses and retry the exact supported recovery flow. Do not create duplicate trips or change idempotency identity to bypass an unknown outcome. Check account/business replacement cannot resume another Fleet's dispatch.
7. Record browser/mobile/client/API SHAs and redacted actual evidence in the independent Review QA card. Keep QA uncompleted until observed. Original implementation remains In Progress awaiting Lakshay's Done approval.
