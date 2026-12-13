# Admin review queue verification — 12 December 2026

[Implementation](https://trello.com/c/JM98s4gZ) · [Rohan QA](https://trello.com/c/AT8U9daF) · [Contract and workflow](../architecture/admin-review-queue-navigation.md)

## Connected evidence

The queue HTTP/SQL test creates 31 synthetic vehicles, 2 Drivers and 31 vehicle document records in a single owner transaction on the guarded canonical database. Every fixture is rolled back. No grants/roster changes, real KYC objects, saved decisions, approval writes or bucket changes are made.

The test executes the actual queue route SQL through a transaction-bound query adapter. It verifies 33 subjects across 25/8 pages; descending global order before pagination; equal-timestamp kind/ID ties; separate Driver/Vehicle filters; registration search finding the oldest subject beyond page 1; business-name search; literal quote/wildcard inputs; 100-character validation; typed metadata-only response; newest legacy submissions; replacement selection without old review inheritance; and the same document UUID across Driver/Vehicle tables. This isolates ordering/contract behavior, not authentication.

The separate existing restricted-role platform workspace test covers actual staff-scoped reads and denial of outsiders/extras. Final focused API checks passed 23 tests across 4 files, including queue SQL, platform workspace and request schemas. API/Admin typechecks, Admin lint and generated OpenAPI integration/type checks pass. No migration or new environment keys are required.

## Browser evidence

The production Admin Chromium suite exercises existing staff/session, case, private image/PDF, expiry, review, revision and retry behavior, plus queue guidance/navigation. The first run found a genuine mobile overflow in the newly added next-document button; it now wraps. Three new assertions were scoped to the page content to avoid matching Next.js's separate route announcer. The final affected workspace suite passed 10/10 with no retries, including both entity types, exact document expansion/focus, filter/search/page return, empty/error/retry, invalid/foreign targets, external return rejection and legacy bookmarks. The final full production suite passed **57/57**, one worker and zero retries, including the rebuilt Admin application. API production build, 290-file documentation check and staged secret scan also pass.

Controlled API/browser fixtures are distinct from the connected SQL test. They do not prove normal Admin OTP enrollment, issuer authenticity, real document/provider availability, hosted deployment or independent device acceptance.

## Rohan acceptance

Use the assigned Review card and matching merged API/Admin. Check newest registration and newest submission separately, including more than 25 matching subjects, equal timestamps and replacement. Refresh from a later page must show page 1. Search registration/Driver/business across pages; changing type/status/search resets pagination and returning from review preserves context.

Open the whole subject and every named document shortcut. Verify the exact private image/PDF and form, keyboard focus, missing/replaced/foreign target warning, empty/error recovery and mobile layout. Review all documents, confirm progress, then explicitly approve independently. Last document save must not auto-approve. Exercise existing self-review, revoked/nonstaff access, forgery, expiry, changed revision and exact lost-response retry. Keep evidence sanitized; never attach KYC images, signed URLs, OTPs, credentials or unrelated business details.

The implementation card may be Done after merge; independent Rohan QA stays Review/incomplete. Hosted acceptance remains deferred to 13 December 2026 behind the Vercel account gate.
