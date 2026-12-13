# Exact receipt trip verification — 12 December 2026

Implementation: [exact consignment trip](https://trello.com/c/MSt6cTNw).
[Policy and contract](../architecture/consignment-trip-resolution.md).

## Evidence and boundaries

The API resolver tests cover exact identity, cancelled/replaced history,
deduplicated join rows, multiple live trips, unknown status, terminal eligibility,
seller-managed dispatch and trip/cargo evidence isolation. Vendor resolver,
adapter/page and receipt component tests cover the same projection, missing
second-cargo trip, explicit ambiguous response, stale flattened IDs, resource
mismatch and no-write guidance. Receipt fixtures now use valid UUID identities.

A controlled HTTP/database test runs only against canonical `vt-staging` in
`tester` (`aqziacloliklfqxvtzjj`). It creates UUID-scoped synthetic users,
businesses, an order, two consignments and historical/current trips, reads through
the real restricted runtime role (asserting non-owner/no RLS bypass), verifies
exact trip projection, foreign-account404, ambiguity and null tracking, then
explicitly deletes only those fixture IDs. Initial fixture kind and unsupported
owner SET ROLE attempts failed and rolled back; the corrected runtime-connection
run passed. No permission grants, migrations or real shipment changes occurred.

Production-build browser scenarios use controlled authenticated API responses.
They verify missing/ambiguous second-cargo targeting blocks all receipt writes,
cancelled history resolves only the exact current trip, and reassignment during
a pending code retires the late old code. Existing Seller readiness, buyer email
sign-off, contact, bank-consent, onboarding, mobile and accessibility coverage
remains relevant. Synthetic codes and fixtures do not establish real Driver,
SMTP, bank settlement or deployed acceptance.

Final counts, merged revision and independent Rohan QA are recorded on Trello.
Hosted activation remains the existing separately deferred13December2026 gate.
[Pending delivery selection](../architecture/buyer-delivery-selection.md) is implemented separately with its own independent QA. Fleet assignment-display work remains separate.

## Completed local verification

Passed 650 Vendor tests across 94 files and 456 API tests across 83 files; subsequent
focused adapter coverage also preserves duplicate seller-managed journey rows.
Thirteen production-build Chromium scenarios passed, including the four exact-trip
cases. The canonical connected HTTP/runtime-RLS fixture passed with scoped cleanup.
Backend build, type checks for all affected workspaces, Vendor lint and OpenAPI contracts
(335 operations, 148 typed request bodies, 323 typed responses), docs covering 313 Markdown files, dependency
and environment checks passed. The final staged secret scan accompanies the PR.
Independent [Rohan QA](https://trello.com/c/mlByDcnl) remains Review/incomplete.
