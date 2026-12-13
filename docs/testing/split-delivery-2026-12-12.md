# Split delivery verification — 12 December 2026

**Receipt policy superseded:** [ADR 0019](../decisions/0019-buyer-pin-final-receipt.md) makes successful Buyer PIN verification final carrier receipt. Separate email/sign-off statements below describe the earlier tested contract. Preserve these dated results as history; use [current verification](delivery-pin-final-receipt-2026-12-13.md) for rollout.

[Implementation](../architecture/split-delivery.md), [implementation card](https://trello.com/c/lDpNvPDm), [independent Rohan QA](https://trello.com/c/q2JEHUm9).

## Local evidence

- Fresh isolated PostgreSQL replay applies migration193 after pickup timing/correction/capacity migrations190–192. Restricted `prayaan_api` HTTP/RLS checks pass: **75 tests across10 files** on the combined changes; the four end-to-end split journeys were rerun with audited pre-handover corrections and stale-revision rejection and all pass.
- Four production-authorization journeys cover exact40/60 delivery; actual short loading90 delivered40/50 while retaining the pickup review; loaded100/unloaded90 plus explicit Fleet-accounted10 shortage; and four25/25/25/25 gates. Each reaches separate final Buyer confirmation and idempotent e-POD/PDF generation. Synthetic preverified action-confirmation rows establish prerequisites; they do not establish real SMTP delivery.
- Checks include full road distance/ETA and ordered provider legs, failed final-leg lookup producing no partial quote, plan approval/removal/reapproval/version history, paid lock, wrong account, stale route, out-of-order and excessive unloading, same-key replay, independent codes/proofs, signed immutability, Fleet receipt visibility without raw hash access, exact physical conservation and separate shortage. Existing whole-consignment pooling/release journeys pass with the V4 split-aware policy.
- Vendor: **755 tests /103 files**; Fleet: **536 tests /80 files**; combined Driver: **399 tests /59 suites**. These include scoped Buyer allocation/lost-reply recovery, Fleet shortage acknowledgement, Driver split navigation/summary, durable allocation-specific replay and the pickup progress/correction PRs526/527.
- Browser: both new desktop1280px/mobile390px approval/lost-reply/removal journeys pass. The full23-test Vendor fulfilment run initially found an unrelated operational-contact screenshot mismatch caused by retained keyboard focus. The test now checks keyboard focus before Enter and clears it before the existing unfocused visual baseline; its focused rerun passes without updating snapshots. The final full23-test rerun passes. These tests use controlled API responses against production-built clients.
- Full API unit suite: **597 tests /93 files** pass after updating the new correction-permission mock; an additional initial split-route preview regression passes with all15 road-route tests. The preview reads approved allocations before spending provider credits and rejects omitted drops.
- API/Driver types, Vendor/Fleet types and lint, API/Vendor/Fleet builds and Android export pass. Driver localization covers59 route/component sources. Driver lint has **0 errors /201 warnings**; warning cleanup is not claimed. No dependency or environment variable is added.
- OpenAPI describes347 operations,156 typed request bodies and335 typed responses; the existing single operation without a reference row remains recorded by the generator. Generated contract checks pass; all339 Markdown documents pass link checks and the staged secret scan reports no leaks.

All database fixtures are synthetic and cleaned or rolled back on loopback PostgreSQL. No real bank, official bill, production upload or native-device acceptance is claimed.

## Publication and rollout

Implementation: [PR528](https://github.com/LaKsHaY5280/vt/pull/528), based on merged pickup PRs525-527. Generated contracts, all339 Markdown link checks and Gitleaks pass. The reviewed committed migration193 was applied through the guarded runner on12December2026; runtime preflight passes. All four new tables enforce RLS, are owned by postgres rather than prayaan_api, and expose no rows to an unscoped restricted runtime. The only shared target is **vt-staging / tester / akshaytester5280@gmail.com / `aqziacloliklfqxvtzjj`**. Its read-only pre-rollout ledger confirms migrations190–192 match committed history and193 is pending. Hosting remains deferred to13December2026 under the existing Vercel account restriction.

[Rohan QA](https://trello.com/c/q2JEHUm9) is in Review, incomplete, with actual Rohan membership and API/Driver/Fleet/Vendor/Quality/Owner labels. Implementation completion is separate from independent acceptance.

## Rohan independent acceptance

Use one controlled Seller, one Buyer with two confirmed delivery gates and one Fleet/Driver, plus an unrelated account. Book packed cargo with explicit 40/60 item/weight/package allocations before the advance. Check full freight/ETA includes both road legs and all service stops; approve the full price. Confirm paid/bank-instructed/booked plans cannot change. Test prepayment edit/removal and price invalidation separately.

Fleet must see and confirm both gates and retain allocation IDs through route planning. Driver must see the backend current stop, record loading, then measure/prove/sign each gate separately. Gate A's receipt must leave the parent in transit and unlock only B. A different account, wrong Driver, stale version, reused proof and excessive unload must fail. Compare visible actual loading, each unload and physical remainder on all clients.

On Android, switch apps/reload, disconnect after uploading evidence and save the quantity mutation. Reconnect as the same Driver and replay once with the original key. Change route/version or account before replay and verify an explicit retained conflict; no blind rebind or duplicate unload. Offline photos must remain honest local drafts; receipt OTP must require an online response. Capture actual camera/upload and real inbox evidence separately.

Exercise a short-loaded trip and a true remaining shortage: manual drop review is separate from pickup review; final completion must block until physical totals balance or Fleet explicitly accounts for the exact shortage with a reason. It must remain labelled not physically unloaded. After the last receiver code, require final Buyer email confirmation, then inspect/download the e-POD: both receipts, sum of all physical unloads and separate shortage. Trip/assignment closure must wait for all parents, including another pooled order.

Vercel activation is deferred to 13 December 2026. Keep independent QA in Review until evidence is supplied; do not equate implementation Done with real acceptance.
