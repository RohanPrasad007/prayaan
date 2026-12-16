# Admin Overview verification — 14 December 2026

Implementation: Lakshay. [Implementation card](https://trello.com/c/jSM8Btdo).
Independent [Rohan QA](https://trello.com/c/d5qUI1G6) is in Review with his owner
label. Actual member assignment requires an available browser profile; the
connector's label action is not proof of assignment or acceptance.

## Delivered behavior

Customer work comes first: OPEN support, dispute and incident counts have
individual filtered links and an all-open queue action. The Review Desk is
separate, with explicit notice that review counts are absent from the overview
API. No new count or zero-work claim is invented. System health groups the worker
heartbeat, integration pending/retry versus failed/unavailable work, and pending
outbox versus dead letters. Each backlog links to the existing exact type/status
filter. Lookup is a secondary disclosure.

Counts are nonnegative safe integers; missing, negative, fractional, nonnumeric
or otherwise invalid values become Unknown. Available fields remain visible in
a partial response, with a warning; incomplete case counts never become a full
total. A known all-zero OPEN case snapshot has its own empty state. No live
count, successful delivery, staff approval or absence of review work is inferred.

Existing thresholds remain: snapshots older than two minutes need refresh;
heartbeat age over fifteen minutes is stale. The server's explicit stale flag
is preserved, including when it reports no completed heartbeat. Missing/invalid
timestamps or stale flags cannot become Healthy; future timestamps also cannot
establish health. The clock updates presentation every thirty seconds without
polling. Checked-at and last-completed dates use the existing India timezone.
Unknown has a neutral presentation; stale/old states use words and warning colour.

Refresh retires preceding counts and health while loading, blocks duplicate
requests and shows actionable failure/retry. Late responses after unmount cannot
update the retired page. Existing platform session-generation checks and shell
role/account boundaries remain authoritative. Language changes preserve the
snapshot and do not refetch work or identity. EN/HI/KN copy uses typed catalogs.

No backend endpoint/contract, database migration, dependency, environment variable,
staff permission or operational policy changed. The source localization guard
remains unchanged.

## Local evidence

- Admin TypeScript and zero-warning ESLint passed.
- Two pure snapshot tests cover invalid/future/aging timestamps, explicit stale
  flags, partial/corrupt counts, exact zero/high values and incomplete totals.
- All 30 shared/Admin i18n tests passed, including namespace/placeholder parity.
- All 61 selected production-build browser scenarios passed across Overview,
  Admin navigation, remediation and localization. They include five new Overview
  journeys: filtered links, partial/error recovery, known zero counts, locally
  aging health without polling, and desktop/small-mobile keyboard layouts.
- All five focused Overview journeys passed again with an axe main-content check
  reporting zero serious/critical violations and partial/error mobile screenshots.

The first run exposed two incorrect test expectations: Indian English grouping
of 1,234,567 is 12,34,567, and a server-declared stale heartbeat with no completion
time must keep the established Stale label. The expectation and presenter were
corrected respectively; the repeated 61-scenario run passed.

All browser API requests in the new fixtures are intercepted and asserted GET
only; no real case, delivery, permission or background job was changed. Before
screenshots use main `5213ffcf` with controlled counts; after screenshots use this
implementation and the same healthy/count fixture. These are local browser
comparisons, not hosted operational or independent usability certification.

| State                 | Evidence                                                                                  |
| --------------------- | ----------------------------------------------------------------------------------------- |
| Before desktop/mobile | [Desktop](before-desktop.png), [mobile](before-mobile.png)                                |
| After desktop/mobile  | [Desktop](after-desktop.png), [mobile](after-mobile.png), [320px](after-small-mobile.png) |
| Partial response      | [Mobile](after-partial-mobile.png)                                                        |
| Failed refresh        | [Mobile](after-error-mobile.png)                                                          |

## Independent acceptance

Rohan must test the matching hosted revision when available, compare snapshot
scope with actual queues, check account/role changes during slow reads and verify
fluent translations, keyboard, zoom and screen-reader usability. Record build/API
revisions and PASS/FAIL/NOT RUN results on his card. Vercel previews remain subject
to the existing account gate. Local checks do not certify a 10/10 rating.
