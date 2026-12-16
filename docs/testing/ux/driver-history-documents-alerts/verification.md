# Driver history, documents and alerts — card 431

Branch `rohan/431-driver-history-documents-alerts`, stacked on PIN PR 636.

History no longer claims every record is a device-only offline archive. Lists use route/date/status, shortened labelled trip references, public consignment references and accessible 48px filters. Detail scale readings come only from confirmed records for the displayed consignment, normalized from KG/MT to kg. The old fabricated 38,000 kg/planned-quantity fallback, copied delivered weight and updatedAt-as-completion date were removed. Missing readings/variance are Not recorded; actual zero is retained. Photo badges reflect confirmed versus local state.

Documents remain grouped by consignment, now with explicit empty, expired and unavailable-file guidance. Issuer/source/version metadata sits behind an accessible Document details disclosure; existing open/refresh authorization and 24-hour scoped-cache policy remain unchanged. Files still open through the existing authorized viewer/share flow, not a new embedded viewer.

Alerts use the explicit target for action copy (a general-type trip notice still says View trip), include unread words, use accessible filters and keep one mark-all control. Loading/error does not claim All read. All four screens remount their private UI state when Driver identity changes.

## Verification

- PASS: 73 component suites / 539 tests, Driver typecheck, lint and production Expo web export.
- PASS: new scale-history tests cover absent measurements/variance, actual zero, MT-to-kg normalization and rejection of another cargo/local drafts/BAG as scale readings.
- PASS: alert action matches explicit target; account switch drops a late old-account response. Existing unread/read, failed mark-read, scoped deep link and Hindi notification cases pass.
- PASS: existing packet service tests cover expired/missing/restricted documents, interrupted download, revision purging, denied access, account switch, cache lease and MIME handling.
- NOT RUN: authenticated history/document/alert E2E, before/after screenshots, Android viewer/share/keyboard/screen reader and fluent Hindi/Kannada review. No native or 10/10 certification.

## Manual acceptance

1. Filter completed/current/all history. Verify route/date/status and public references; open details. Missing measurements and completion dates must not become planned/default values. Zero delivery is a real recorded zero, with variance only when both readings exist.
2. Open a pooled trip history. The weight summary identifies the displayed consignment and never borrows another cargo's reading. Pending local milestones/proofs remain labelled separately from confirmed records.
3. Open documents per consignment. Empty or missing files explain availability. Expired links prompt Refresh documents; refresh/open still reauthorize before accessing current versions. Check revoked access and offline cache expiry.
4. Open unread and read alerts of different display types. Action wording follows the explicit related record; failed mark-read does not falsely clear unread. Verify Hindi copy without altering original business notice text.
5. Switch Driver accounts during reads and downloads. Previous UI state must clear and no old file/alert may open for the new account.
