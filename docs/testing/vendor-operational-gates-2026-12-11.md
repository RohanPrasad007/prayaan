# Vendor operational gates verification — 11 December 2026

[Implementation](https://trello.com/c/5eXjiWCx) ·
[Rohan independent QA](https://trello.com/c/4EoBa7W0) ·
[Workflow/API](../architecture/vendor-operational-gates.md)

## Automated and database coverage

Picker tests cover mounted identity during typing, exact saved versions, confirmed
same-business/purpose/pin filtering, invalid coordinates, stable create and confirm
retry keys, business/actor retirement, text changed during confirmation, debounced
search and old replies, unavailable reverse lookup, manual correction during a
delayed reverse read, and saved-library error recovery.

HTTP tests verify server-side resolution and persistence of RFQ delivery/pickup
gates, stale selection denial before insertion and rejection of invented provenance.
The installed-schema database check stores synthetic location/RFQ/bid fixtures,
verifies current owner access, outsider denial and stale-version denial, and rolls
back everything, including temporary SET ROLE membership. It makes no real business
gate or shipment change. Provider tests cover optional structured city and retain
country/coordinate/budget/fallback safeguards.

The production Chromium journey uses the actual dynamically loaded Leaflet map,
controlled local API replies and synthetic tile images. It selects a saved gate,
edits address text, uses keyboard autocomplete, clicks/drags the marker, records
explicit create/confirm operations, checks attribution and mobile Axe/overflow.
It does not fetch public tiles or consume provider quota to prove rendering.
Existing Vendor identity/session/form/checkout/address-review tests remain relevant.

## Recorded local results

- Full Vendor unit/component regression: **533/533 passed**, 84 files, including
  12 shared-picker regressions. Typecheck and lint pass without warnings.
- Production Vendor browser: **8/8 passed**, one worker, zero retries, including
  the real Leaflet click/drag, saved gate, keyboard and mobile Axe/overflow journey.
  The initial map assertion incorrectly targeted a zero-sized Leaflet pane;
  correcting it to assert the visible map/loaded tiles made the actual interaction
  check pass. API replies and tile pixels are controlled fixtures.
- API unit regression: **395/395 passed**, 73 files. Latest RFQ/geocode contract
  checks passed 23 cases; runtime/HTTP focused checks passed 7 cases. The final
  participant-only gate guard is covered by the installed-schema check below.
- Installed-schema RFQ gate test: **1/1 passed**, including a separate synthetic
  buyer whose normal seller-library read is denied while awarded-bid validation
  succeeds; outsider and stale-version validation fail. All fixtures and temporary
  SET ROLE membership roll back. No real shipment or bid is changed.
- Production Vendor/Fleet builds (browser harness), API build, affected typechecks,
  runtime privilege preflight, generated OpenAPI/client, docs, env coverage and
  central dependency checks pass. Migrations 181/182 are applied only to canonical VT.

Detailed results and matching PR are also recorded on the linked Trello cards.

## Independent acceptance still required

Rohan must repeat the six detailed QA journeys on matching revisions with authorized
accounts and controlled addresses. Check every surface, real provider availability,
mobile touch/keyboard, cross-business privacy, interrupted requests and a genuine
booked-gate reapproval before handover. Do not create production shipment changes,
duplicate accounts or approvals merely to obtain screenshots.

Local mocks and rollback tests do not prove real Better Auth cookies, actual map
coverage/entrances, bank/e-way behavior, installed Android, SMTP or hosted activation.
Vercel remains behind its separate account release gate until 13 December. Keep
precise private gates, credentials, cookies and signed URLs out of QA attachments.
