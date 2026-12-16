# Listings UX verification — Trello #395

## Delivered

Readable desktop inventory table and mobile cards, with search, explicit sort, status filters and distinct inventory/filter empty states. Stock and publication remain independent facts. Linked packing version and sale-unit contents are visible, with an immediate packing action; the library is fetched only on opening the selected listing.

Subscription/quota errors keep inventory readable and block only dependent actions. Publication preserves specific server errors, locks duplicate submissions, verifies the exact server record, then refreshes inventory. An uncertain outcome requires a successful refresh before another attempt. Existing stock/price/packing/gate endpoints and policies are unchanged.

## Evidence

Screenshots use the same synthetic Seller session and three read-only lot fixtures. Before screenshots render the actual main-branch Listings page/table; after screenshots render this branch. API interception exists only in the isolated preview tab, rejects every non-GET request, and was removed after checking. No real business data was written.

- [Before desktop](before-desktop.png), [before mobile](before-mobile.png)
- [After desktop](after-desktop.png), [after mobile](after-mobile.png), [mobile inventory card](after-mobile-card.png)
- [Account-check failure](account-failure.png)

## PASS

- Vendor suite: 106 files / 775 tests; typecheck; lint; git diff --check.
- Tests cover publication/stock consistency, unknown versus missing packing, linked-version summaries, deterministic sorting/search, selected-row lazy packing, scope retirement, independent account failures, genuine versus filtered empty states, duplicate publication taps, failed readback, server blockers and refresh-before-retry.
- Browser: 1280px desktop and 390px mobile; no document horizontal overflow; selected Premium Rice packing action fetched only that lot and the profile library. The synthetic empty library correctly reported the linked library profile unavailable instead of inventing a newer version.
- Browser: controlled subscription/quota failures retained all three inventory records, with actionable retry and disabled dependent controls.
- Filtered-empty browser state checked before final visual polish; equivalent behaviour covered by component tests.
- Existing E2E selectors updated for Add listing / Manage listing wording.

## NOT RUN / limits

- Real OTP-authenticated backend, actual publish/stock/price/packing writes, complete Buyer checkout, live concurrency and lost-response recovery: automated mocks exercise these contracts, not production services.
- E2E Playwright suite, physical devices, screen-reader usability, real large-inventory performance.
- API loads up to 100 recently updated listings. Sort/filter apply to that bounded view and the UI says so; no unsupported full-dataset pagination was invented.
- Packing and management editors are reused; their guided workspace redesign belongs to #396.
- A 10/10 experience is the design target, not a measured usability result or a guarantee.

## Independent merge review — 14 December 2026

Reviewed after merging current main49ee4dd2 into original source7b0dada7 (review revision09f8cc7e). Full Vendor suite109files/804tests passed; normal typecheck,lint and production build passed. Reviewed business-scoped query retirement, independent entitlement/allowance reads, exact publication readback/recovery, linked packing facts and selected-listing actions. The screenshots above remain the author's synthetic read-only browser evidence. Live authenticated writes, physical-device, screen-reader and Playwright E2E acceptance were not run by this review. Vercel checks remain blocked by the account limit.
