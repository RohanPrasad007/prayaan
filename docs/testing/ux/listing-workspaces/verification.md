# Guided listing workspaces — Trello #396

## Delivered

Create uses five steps: Product → Price & stock → Packing → Pickup → Review. Searchable taxonomy/custom choices remain supported; commercial units and outer shipping packages are distinct. Inputs survive step changes and cancelled close attempts. Pickup leads with the shared saved-gate/address search. Review shows actual entered commercial values, the selected packing profile/version and confirmed gate.

Creation has a synchronous duplicate lock, exact Seller/record/value confirmation, explicit retained success, and full reset through Create another. Publication blockers survive a successful draft creation. The existing create endpoint has no idempotency contract: an ambiguous response pauses this form and directs the Seller to reconcile My listings instead of blindly issuing another POST.

Manage Listing uses Stock, Price, Packing, Pickup and read-only Product sections. Visited sections remain mounted, preserving unsaved edits. Saving stock no longer closes other work. Price uses server allowances without a hard-coded quota. Stock/price readback mismatch or network ambiguity blocks another write until an explicit section reload. Existing packing/sale-pack versions, snapshot semantics and separate endpoints are retained. Gate save confirms the exact listing and selected location version before showing success. Closing dirty work asks for discard; in-flight section saves block closure.

## Evidence

An isolated preview tab used a synthetic Seller/session, catalogue row, packing library and saved gate. All non-GET calls were rejected; the recorded workflow sent none. Interception was removed and the tab closed. No live business records, payments or dispatches changed.

Before images are the real main-branch creation UI. After images show this branch. Inventory behind the dialog is main's UI; #395 owns its separate redesign.

- [Before Create desktop](before-create-desktop.png), [before mobile](before-create-mobile.png)
- [After Product mobile](after-create-mobile.png)
- [Review desktop](after-review-desktop.png), [review mobile](after-review-mobile.png)
- [Manage desktop](after-edit-desktop.png), [manage mobile](after-edit-mobile.png)

## PASS

- 104 Vendor test files / 769 tests; Vendor typecheck/lint; diff whitespace check.
- Step validation and focus; hierarchy/category-ID wiring; decimal quantities/price; required selected packing and confirmed gate; duplicate creation; retained success/reset; ambiguous create pause; business-scope retirement.
- Zero/negative/unchanged stock; stock stays in workspace after save; dirty stock survives section navigation and cancelled discard; ambiguous stock write blocks retry.
- Exact management readback/Seller match; successful draft retains publication blocker; gate readback mismatch never claims success.
- Existing packing, sale-pack, locations, price and other Vendor tests passed as part of the full suite.
- Browser 390px/1280px: real component journey through taxonomy, KG quantities, saved packing, saved gate and Review; cancelled close retained title/stock/packing; edited stock survived opening Packing. No horizontal overflow in checked dialogs.
- A browser-discovered step scroll/focus issue was fixed and focus regression assertions pass.
- Existing E2E scripts updated for guided steps, saved-gate fixture and section navigation.

## NOT RUN / limits

- Real OTP-authenticated creation/updates and complete Buyer purchase journey; live provider gate search/save; live quota/concurrency/lost-response tests. Mock tests exercise the changed contracts.
- Playwright E2E suite, real mobile keyboard, physical devices and screen-reader usability.
- No incomplete-draft API was invented. Required inputs are collected before create; a server publication block can leave an existing complete draft.
- Title/classification/sale unit/MOQ have no connected edit endpoint, so they remain read-only. No silent commercial-unit conversion, packing relinking or rewriting booked snapshots.
- Unsaved input is kept in this mounted workspace, not persisted across reloads or shared between users. Gates/profiles explicitly saved to their libraries remain there after a listing draft is discarded.
- The optional commercial declaration remains separate from physical packing. The connected API stores variety in description; the former unsupported editable grade input is removed.
- 10/10 is the design target, not a measured usability certification.

## Independent merge review — 14 December 2026

Merged current mainb0a466a5 into source069c8401 and resolved four conflicts,retaining both publication notice/status,all management tests and the three inventory publication regressions. Review also changed the management price allowance to the shared authenticated-user/business Query key. A fresh-cache cross-account test proves another viewer in the same business cannot reuse the previous allowance.

PASS:full Vendor110files/814tests,normal typecheck,lint and production build after the scope correction. PASS:all five affected Playwright journeys in vendor-packing.spec.ts/vendor-taxonomy.spec.ts (19.9 seconds),including stock-preserving packing revision/relink/archive,desktop/mobile catalogue filters,guided creation/custom taxonomy payload and taxonomy failure/retry. First run found two ambiguous Add listing locators because header and empty state both expose the action; scoping them to the My listings header fixed the failures. These browser journeys use intercepted synthetic sessions/API data and owned local production servers; they do not establish live authenticated writes or bank/provider acceptance.

Still NOT RUN:the entire Playwright suite,real authentication/writes/live gate provider,physical device,screen reader and complete live Buyer purchase. Vercel deployment checks remain account-blocked.
