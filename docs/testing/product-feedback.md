# Product feedback

## Scope

Vendor (Buyer/Seller), Fleet Owner and Driver can submit bug reports, suggestions and general feedback. Admin has a separate feedback inbox with app/category/status/date filters, assignment, public replies, private notes and versioned status changes. A submitter's reply sets In progress, reopening a resolved report. Existing Driver support, disputes, incidents, SOS and fulfilment/payment state are untouched.

Entry points:

- Vendor: account menu → Feedback (`/feedback`).
- Fleet: sidebar → Feedback (`/feedback`), including an expired subscription's locked sidebar.
- Driver: Profile → Feedback (`/(app)/feedback`).
- Admin: sidebar → Feedback (`/feedback`).

Forms keep drafts on failed writes and reuse their request IDs for identical retries. Scope changes retire old-account UI and pending reads. Driver calls additionally bind to the expected Driver identity. There is no polling. Refresh reads current server state. Only pathnames are captured from web navigation; query parameters/fragments are not sent. Order/trip references are optional text context and confer no resource access. New UI copy is provided in English, Hindi and Kannada; user-written messages and names remain unchanged.

## Rollout

Deploy `20261215170222_product_feedback.sql` through the existing owner migration workflow before enabling these screens against a database. The canonical shared database received its corrected migration on 16 December during the [fresh hosting move](../operations/fresh-hosting-2026-12-16.md). The migration adds private tables, indexes and restricted-role RLS; it does not rewrite existing support data.

The web Admin page uses existing platform authentication, access audit and assignee roster. Submitters can read only their own reports within their app/business, even if another member belongs to the same business. Private Admin notes are filtered by RLS and excluded again on every user API response, including a replayed creation by a submitter who also has Admin access. Public updates require the current thread version; replayed action keys do not append a second event. Intake limits are 10 submissions/account/hour and 60 updates/account/hour; exact retries still replay.

The migration targets whichever supported restricted runtime roles actually exist: `prayaan_api` and/or transitional `vt_api`. Canonical VT has only `prayaan_api`. It does not create roles or grant owner/RLS bypass access. An unconditional reference to the absent transitional role was caught during shared rollout, rolled back, and corrected before the first successful shared application. Subsequent SQL changes require a forward migration.

## Merge review — 16 December 2026

Review of PR #663 fixed two issues before merge: creation replay now excludes private notes for dual Admin/user submitters, and feedback RLS/grants include the actual configured runtime role. The HTTP/database regression covers the replay after a private note is added and retains the same feedback ID with no private events.

The updated migration and HTTP test passed on a separate loopback PostgreSQL database copied from the existing isolated test schema through migration201, then migrated with the new feedback SQL. The shared VT database was untouched. This verifies the actual restricted runtime login, all three app sources, business/account isolation, public/private responses, assignment, stale versions, retries, throttling and audit. Earlier test evidence below remains dated implementation evidence.

Review checks passed: Vendor939, Fleet758, Driver580 and API766 tests; all four app typechecks/lint, full API typecheck,31 shared/Admin language tests, OpenAPI/generated contract and documentation checks. The first API run timed out importing the server while concurrent suites were loading; its complete rerun passed. Driver typecheck initially used stale ignored Expo route types; regenerating them through an offline Expo startup fixed the check without route casts or tracked config changes. No authenticated browser/device acceptance or shared-database rollout is inferred.

## Verification

- Vendor full suite: 123 files / 939 tests passed.
- Fleet full suite: 109 files / 758 tests passed.
- Driver full suite: 82 files / 580 tests passed.
- API unit suite: 132 files / 766 tests passed.
- Final feedback component tests: 5 web and 3 native passed after final UI changes.
- HTTP → real PostgreSQL integration passed on a disposable loopback PostgreSQL 17 instance. Applied the new migration and its actual prerequisite migrations, not a mock schema. The complete repository migration replay requires the existing PostGIS CI service and was not run locally.
- HTTP coverage: all three app submissions; source/business isolation; another member of the same business cannot read a report; Admin-only inbox; private-note exclusion through API and direct restricted-role SQL; public reply; assignment; stale-version rejection; resolve/reopen; audit; concurrent duplicate intake; changed-key conflicts; paging; rate limit and retry after limit.
- Vendor, Fleet, Driver and Admin typechecks and lint passed. Contract typecheck and generation checks passed. Localization source guards passed; shared language/catalog tests passed.
- Full API typecheck is blocked by the pre-existing untracked `apps/api/src/auto-consignment-packing.ts` (`nonStackableFloorMm2` versus `nonStackableFloorM2`). Typecheck including all tracked API sources and this feature, excluding only that unrelated file, passed.
- The shared i18n compiler configuration now includes DOM.Iterable, matching the web applications and allowing its existing NodeList iteration to typecheck. This is a type-library declaration only; no runtime behavior changes. The complete shared-language typecheck, package tests and Admin catalogue tests passed.
- Authenticated live browser journeys, physical-device acceptance and production builds were not run. Component tests use the actual feedback UI with mocked transports; the separate HTTP/database test exercises real routing, RLS and persistence with controlled authenticated actor fixtures.

Docker Desktop was unavailable. A disposable test-only PostgreSQL installation outside the repository was used instead; it adds no product dependency. The Android emulator process identified in the user's Docker warning was not terminated.

## Manual acceptance after migration/deployment

1. In each user app, open Feedback without opening a shipment/order. Verify the selected account/business and language.
2. Submit a bug with a 5–160 character subject and 10–4,000 character description. Confirm the returned reference and history entry. Repeat for Suggestion and General feedback.
3. Disconnect before submitting another report. Verify the draft remains and no success is claimed. Reconnect and retry unchanged; verify exactly one stored report.
4. Switch account/business while a read or submission is pending. Verify the previous report/draft never appears under the new identity.
5. As Admin, open Feedback. Verify app, reporter/business names, category, original description, source pathname and optional reference. Filter the inbox and page through results.
6. Assign to an active Admin. Add a private note; verify the private hint and note styling. Refresh the user's thread: the note must be absent.
7. Send a public reply and set Awaiting user response. Refresh in the originating app: verify the reply and status appear in the selected language.
8. Resolve the report. Reply as its original submitter; verify it returns to In progress in both views.
9. Open the same thread as two Admins. Save from one, then submit an outdated version from the other. Verify a conflict, preserved reply draft and explicit refresh before retrying.
10. Attempt to read another account's report and submit a user-side private note/status/assignment change. Verify rejection. Repeat with another member of the same business.
11. Verify existing Driver Help, incident/SOS, orders, pickups, deliveries, payments and other navigation still operate independently.
