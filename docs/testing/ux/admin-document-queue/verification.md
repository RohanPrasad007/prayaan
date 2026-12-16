# Admin document queue and legacy detail — 14 December 2026

Implementation: Lakshay. [Implementation card](https://trello.com/c/78EPBgH4).
[Rohan QA](https://trello.com/c/2qQq0ZcO) remains in Review with his owner label.
Actual card membership awaits a browser-profile connection; the connector does
not support adding members. Labels do not establish assignment or acceptance.

## Delivered behavior

The document queue groups review-status and submission-type filters with refresh.
Each card prioritizes document type and human subject identity, with business,
submitted time, latest recorded document decision and review expiry (India).
Absent expiry/name remains explicitly unrecorded. An absent business association
remains unlinked; technical document, subject and business references are available
in a disclosure rather than replacing human labels.

Document links open the exact Driver/vehicle workspace and select the intended
document. The secondary complete-subject link opens the same workspace without
assuming which document to inspect. Status/kind/page return context is retained.
The queue explicitly directs staff to check current submission and final approval
eligibility there: a manual document decision is not final subject approval.
It does not infer expiry/currentness from an old passing decision or invent a
subject-approval status absent from the queue response.

Legacy document bookmarks retain private preview and append-only manual reviews,
show recorded review/expiry and distinct historical/current and subject approval
state, and prominently link to the same subject workspace and exact document.
Metadata and history remain accessible in secondary disclosures. Invalid legacy
references perform no document read and now retain only sanitized local queue
return filters; arbitrary external return URLs remain rejected.

No API, database migration, dependency, environment, access or approval policy
changed. Existing self-review, suspected-forgery, historical/replaced/expired
evidence, current loaded private-preview, actor retirement, version/idempotency
and uncertain exact-retry controls remain authoritative. EN/HI/KN extend the
existing typed catalogs; fluent review is independent QA.

## Verification and evidence

Browser scenarios cover both document kinds from filtered/paged queue through
the exact focused private preview and back, without decision writes; invalid
references and external return targets; metadata/decision/expiry context;
empty/failure/recovery and locale behavior; existing manual-review, preview and
separate final-approval guards. New responsive checks cover keyboard focus,
horizontal overflow and serious/critical main-content axe findings.

The first selected run passed 73 scenarios; the new axe check caught its scan
during an enabled pagination button's loading-opacity transition. The test now
waits for that control's computed opacity to finish before scanning, retaining
the contrast check. No accessibility rule is excluded.

The expanded run passed 76 of 77 scenarios; the remaining unrelated internal-case
localization test switched language before its English form was loaded and timed
out waiting for Kannada. It now explicitly waits for the loaded form before
selecting Kannada, retaining exact raw action/body/key assertions. The final
focused run passed all six scenarios: that failed test, invalid-reference return,
responsive queue/axe, both exact Driver/vehicle queue journeys, and legacy detail
return/workspace navigation. These six overlap the broader run; they are not six
additional distinct scenarios or a clean single-run 77-test gate.

Shared/Admin i18n tests passed 30/30. Admin typecheck, zero-warning lint,
localization source guard and the link check for 420 Markdown files passed.

Visual inspection also caught the decision column squeezing document details at
320px. Cards now stack their identity and decision columns on mobile; the layout
test checks a usable document-link width in addition to total page overflow.

Before captures use main `6e47751a`, after captures use this implementation.
Both use the same controlled two-document queue (one rejected vehicle document,
one manually reviewed Driver document with a past expiry). These are fixtures,
not actual staff/customer records. Captures do not establish hosted acceptance,
issuer authenticity or a 10/10 usability rating.

| View                    | Before                       | After                           |
| ----------------------- | ---------------------------- | ------------------------------- |
| Desktop, 1440 × 1000    | [Before](before-desktop.png) | [After](after-desktop.png)      |
| Mobile, 390 × 844       | [Before](before-mobile.png)  | [After](after-mobile.png)       |
| Small mobile, 320 × 740 | Not captured                 | [After](after-small-mobile.png) |

Rohan must record the matching hosted build/API revision, actual staff sessions,
current/replaced submissions, screen-reader/zoom and fluent EN/HI/KN results.
Use authorized controlled data and sanitized evidence. Existing Vercel account
restrictions block preview deployments; local production-build tests do not
establish hosted or independent usability acceptance.
