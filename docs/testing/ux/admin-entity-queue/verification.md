# Admin Driver/vehicle queue — 14 December 2026

Implementation: Lakshay. [Implementation card](https://trello.com/c/fLt1W9kf).
Independent [Rohan QA](https://trello.com/c/oCq1m7aA) is in Review with his owner
label. Actual member assignment remains pending because the requested browser
profiles are unavailable in this chat; a label is not proof of assignment.

## Delivered behavior

The queue presents identity first: Driver name/vehicle registration, business,
source status, type/reference and registration time. Each card has one Open
review action. Required-document shortcuts and current/missing/outdated/manual
decision states are retained in a keyboard-operable disclosure. Controls are
grouped in one search/filter panel with explicit labels, comfortable targets,
bounded pagination and visible page context. Received server ordering is retained;
the existing API orders newest registration first. Page counts are still page
counts, not a claim about the full backlog.

Recorded Approved/Verified and Rejected states stay distinct from pending
document progress. Unknown status codes are displayed as unavailable with their
original diagnostic value. Pending subjects can show Ready for final approval
only for positive, nonnegative/in-range integer document counts that are complete.
If document states are supplied, their number and current/uploaded/manual-review
flags must also confirm completeness. Contradictory evidence shows guidance to
check the workspace. Zero/zero, missing, negative, fractional, overflowing or
otherwise invalid counts do not imply readiness. Ready remains advisory: existing
workspace evidence, eligibility, explicit approval and server policy stay final.
Historical subject approval is not automatically revoked by this presentation.

Search, kind/status filters, newest-first reads, cancellation, scope validation,
empty/error states and exact document/subject return links remain in use. A
refresh is disabled while the current read is pending; failed reads hide earlier
cards and allow explicit retry. Filter changes reset the page. Unsent search
drafts and an open document disclosure survive language changes without another
queue read. Existing document navigation still focuses the exact document and
restores supported search/kind/status/page on return.

No API, migration, dependency, environment variable, staff permission or approval
policy changed. New interface copy uses the existing EN/HI/KN catalogs. Existing
tests now explicitly open the new disclosure before using document shortcuts;
their resource identity, focus, scope and no-extra-read assertions remain.

## Verification

All 57 selected production-build browser scenarios passed. Local checks include
two passing progress tests, 30 shared/Admin i18n tests, Admin typecheck,
zero-warning lint, localization guard and documentation links. Browser coverage
includes four new queue journeys and existing entity, unified review and language
regressions: source row order, ready/approved/rejected/unknown distinctions,
zero/contradictory counts, exact document return context, failed search/retry,
empty results, mobile/keyboard disclosure and serious/critical axe checks.

An initial run caught the new disclosure requiring explicit expansion in existing
shortcut tests. A later language-filter failure exposed the new select-wrapper
label containing option text; standalone labels with explicit `htmlFor`/`id`
associations corrected that markup. Tests retain their exact translated-label
assertions rather than relaxing the expected label.

New browser fixtures assert GET-only requests and use controlled identities,
counts and documents. They make no real approval or evidence mutation. Before
images use main `ea80cbc8`; after images use this implementation with the same
controlled Driver fixture. The registered time remains source data, not a new
freshness claim. The browser row-order check verifies preservation of the supplied
order; it is not a new live database ordering test.

| View                   | Before                       | After                           |
| ---------------------- | ---------------------------- | ------------------------------- |
| Desktop 1280 × 900     | [Before](before-desktop.png) | [After](after-desktop.png)      |
| Mobile 390 × 844       | [Before](before-mobile.png)  | [After](after-mobile.png)       |
| Small mobile 320 × 740 | —                            | [After](after-small-mobile.png) |

Rohan's independent card covers the matching hosted build, real registrations,
role/account retirement, fluent EN/HI/KN, screen-reader and zoom usability. Record
build/API revisions and PASS/FAIL/NOT RUN evidence there. Existing Vercel account
restrictions still block previews. Local tests and images do not certify hosted
acceptance or a 10/10 usability score.
