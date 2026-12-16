# Catalogue and Product Details — Trello #397

## Delivered

Catalogue prioritizes product, Seller, asking price per sale unit, minimum order, stock/on-demand supply and the exact linked packing version. View & order is the primary action; negotiation is secondary. Own-business, unavailable and stale states remain explicit. Product Details places procurement first on mobile and alongside packing/pickup facts on desktop; references, reviews and longer specifications remain accessible in disclosures.

Search, filters, sort and page are preserved in a sanitized Catalogue URL and the product return link. Origin/stock filters and sorting now actually apply to loaded results, with deterministic ties. Prices/quantities are sorted within each sale unit, never treated as equivalent across KG/BAG. Pagination clamps changed results and scrolls the next page into view. The UI states its existing limit of 50 matching records; it does not claim a full-market total.

Quantity is labelled in the agreed sale unit. Goods totals are estimates; no inaccurate 20%/80% payment amount is invented before checkout. Cart writes retain the existing PUT/upsert semantics: entered quantity replaces the listing's cart quantity. Success requires exact listing/Seller/unit/quantity readback, and duplicate taps are locked. A lost response keeps input and directs the Buyer to inspect current cart state before retrying.

Pickup facts project the existing server snapshot only. Missing gate confirmation or packing remains unknown. No vehicle fit, carrier availability, Seller identity certification or stock reservation is inferred. Market references show source/date/unit separately without an unsupported percentage comparison.

## Visual evidence

All browser images use the same synthetic read-only Seller/Buyer context and nine synthetic catalogue records; no real business data changed. Before images render actual main-branch page/card code. Main's procurement component was temporarily restored for the before-detail captures, then the implementation was restored. Final source is the implementation.

- [Catalogue before desktop](before-catalogue-desktop.png), [before mobile](before-catalogue-mobile.png)
- [Catalogue after desktop](after-catalogue-desktop.png), [after mobile](after-catalogue-mobile.png)
- [Product Details before desktop](before-detail-desktop.png), [before mobile](before-detail-mobile.png)
- [Product Details after desktop](after-detail-desktop.png), [after mobile](after-detail-mobile.png)

The desktop Catalogue capture precedes a final tightening of responsive card padding; record content/actions are unchanged. Product Details captures show the final compact procurement layout. No product imagery was fabricated for listings whose API supplies none.

## PASS

- Full Vendor suite: 106 files / 772 tests; Vendor typecheck/lint; diff whitespace checks. A final URL-price regression verifies exact decimal parsing (including 0.29) without binary-float rejection.
- Tests cover unit-aware sort/filter, safe return URLs, page restoration/clamping, scope and purchase blockers, linked packing/version interpretation, exact cart readback, double taps, retained input on failure, API errors/404 and reference provenance.
- Browser: desktop 1280px and mobile 390px; checked views had no horizontal document overflow. Search + KG filter survived Product Details and Back to Catalogue. Page 2 was preserved in return context.
- Browser pagination moved results to 96px from the viewport top, keeping the new first record visible below navigation.
- Browser search-aware fixture returned zero records for NoSuchProduct; Reset All Filters restored nine records. The fixture simulates server search/unit filtering; it is not a live search-provider test.
- Browser controlled rejected cart PUT retained 1000 KG, showed the server rejection and no success. The only recorded mutation request was rejected by the read-only fixture (403); it never reached the backend. Interception was removed and the tab closed.
- Original implementation updated taxonomy E2E selectors without running them; the integration review below records the actual focused browser gate.

## NOT RUN / limits

- Real OTP-authenticated cart/order writes, live complete checkout, real simultaneous Buyer/Seller sessions or network-loss concurrency. Automated contract-shaped mocks exercise the changed behaviour.
- The complete Playwright suite, physical devices/mobile keyboards and screen-reader usability. The focused taxonomy browser gate was subsequently run as recorded below.
- The existing list API adapter loads up to 50 matching records. Pickup/stock filters and sort operate on this bounded view, as disclosed. Full-dataset origin filtering/global sort and server pagination are not claimed.
- Cart PUT is an existing quantity replacement, not an increment. No backend permission, pricing, payment, packing, readiness or booking policy changed.
- Exact gate fields can only be displayed when present in the server snapshot. This change does not manufacture a missing gate or change its confirmation.
- A 10/10 UX score is the design ambition, not a measured usability certification.

## Integration review against current main · 14 December 2026

PR609 was reviewed against main78c241ad. Its product type conflict was resolved by
retaining both new pickup facts and main's publication notice/status fields.
No publication policy was removed. Full current Vendor suite:113files/826tests
PASS85.82s; Vendor types/lint pass. Initial packing-editor lookup occasionally
arrived before the dependent library query rendered. The test now awaits the
exact controlled current library response before asserting the same version2
button, old/new measurements, explicit save and exact expected-version payload;
no assertion or query scope was removed.

Both production app builds and all four `vendor-taxonomy.spec.ts` browser cases
PASS (1.0min), including desktop/mobile cascades, full source options, keyboard
search/cancel/custom fallback, explicit publication payload, error retry and axe.
The helper now explicitly opens its combobox and awaits the exact filtered option
before pressing Enter. The original immediate fill could select Piece while the
unit list was opening; the exact requested-value and KG-payload assertions remain.
No app combobox behavior, timeout, skip or accessibility rule was weakened.

Logs in `project-VT/output`: `pr609-vendor-unit-final-20261214.log`,
`pr609-vendor-taxonomy-browser-final-20261214.log` and type/lint review logs.
The independent [Rohan QA](https://trello.com/c/qGidxhhK) is actually assigned in
Review. Real authenticated successful writes, full checkout/concurrency, physical
device and screen-reader acceptance remain pending; read-only screenshots and
controlled HTTP fixtures do not replace them.
