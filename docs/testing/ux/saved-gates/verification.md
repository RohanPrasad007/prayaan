# Saved Gates UX verification — card 393

Trello: https://trello.com/c/RYLfwjue
Separate QA: https://trello.com/c/v1mbvk7Q (Rohan coordinator; live acceptance remains open).

This change builds on the location handoff in merged PR #567. The review merges
current main and resolves the two Profile conflicts by retaining focused location
setup plus a link to the normal Profile/contact workspace.

## 14 December merge review

After conflict resolution, reran all 104 Vendor files / 772 tests, normal Vendor
typecheck and lint, and the production build: PASS. Initial pre-resolution checks
failed on conflict markers; they were discarded and rerun on the resolved
revision. Central auth/location docs are updated. Browser observations below
are the author's isolated fixture evidence, not a second live acceptance run.

## Observed results

- PASS: 104 Vendor test files / 772 tests, Vendor typecheck and lint, and diff whitespace checks.
- PASS: purpose switching preserves pickup and delivery drafts; changing account/business retires both.
- PASS: confirmed saved cards reuse their existing ID/version without creating another record.
- PASS: address search fills city/address and opens the entrance map without implying confirmation.
- PASS: optional friendly name uses the existing location label API.
- PASS: library save requires a matching confirmed location readback. Lost readback/confirmation responses reuse the previous idempotency keys; no false success is shown.
- PASS: invalid address details retain the search draft and focus the missing field.
- PASS: existing inline picker tests cover listing/checkout selection, debounce, stale search/reverse responses, scope retirement, and create/confirmation retry behaviour.
- PASS: isolated browser journey selected a synthetic Sachin address, adjusted the actual Leaflet map, saved, confirmed and read back one location, then reused it. Exactly one synthetic create and one synthetic confirmation occurred. No backend records were written.
- PASS: desktop two-column form and narrow mobile single-column map/cards inspected. Mobile document width did not exceed the viewport. Real OpenStreetMap tiles rendered and attribution remained visible.

The browser used synthetic session, business, contact, geocoder and location API responses installed only in an isolated tab. This is UI integration evidence, not live authentication or geocoder/storage acceptance. No test authentication bypass was added to the application.

## Remaining acceptance

NOT RUN: live signed-in new-business journey, live geocoder/location persistence and reload, physical-device interaction, assistive-technology walkthrough, and live tile outage. Unit/integration tests cover relevant failure handling. No before screenshots were captured in this run; existing card review documents the previous dense Profile/form presentation. Screenshots show the resulting UI only. A 10/10 usability ambition is not a measured user-testing score.

## Resulting interface

![Desktop search and entrance confirmation](desktop-search-map.png)

![Mobile entrance map](mobile-map.png)

![Mobile saved-location cards](mobile-saved.png)

![Confirmed save result](saved-success.png)
