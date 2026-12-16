# Admin Operations — 15 December 2026

Implementation: Lakshay. [Implementation card](https://trello.com/c/Bqr8U6Fu).
[Rohan QA](https://trello.com/c/NFUBG4dK) remains Review with his owner label;
actual membership awaits unavailable browser-profile access. The connector cannot
add card members. Labels are not assignment or independent acceptance.

## Delivered behavior

Failure-focused cards distinguish Integration jobs and Outbox events, recorded
state, attempts, safe diagnostic code and source lifecycle timestamps. Related
record links require a supported explicit type and valid UUID; an outbox aggregate
ID alone does not invent a relationship. Missing links remain explicit.

The generic queue hook now retains the existing response's optional `checkedAt`
only for the current loaded scope. The screen displays that source observation
and current page count, never total backlog or an independent health guarantee.
Missing/malformed time is unavailable, not the local clock. Loading, filter change
and failure hide previous work/observation until an explicit successful response.

Pending/retry-wait/running are distinguished from failure/unavailability, processed
work and an outbox event with recorded dead-letter time. Ordinary job failure is
not labeled proven permanent failure. Processing does not prove provider delivery.
Only Refresh and a valid affected-record link are offered: no bulk retry, requeue
or external-delivery action is invented.

Primary metadata and technical reference disclosures use explicit projected-field
allowlists. Unexpected provider/body fields are dropped even from disclosures.
Diagnostic prose outside the supported code shape is unavailable, not raw provider
output. The existing server projection remains authoritative. The controlled
baseline deliberately included harmless extra text to exercise this boundary;
no actual provider secret/body was captured or changed.

JOBS/OUTBOX and status values remain unchanged on the wire. EN/HI/KN use typed
catalogs and whole plural count phrases. Shared queue controls have comfortable
touch heights. No API/migration/env/dependency/access, worker policy or business
mutation was added. This is a bounded read-only observation screen.

## Verification

All 72 selected production-build browser scenarios passed. The final 17 focused
Operations/Records/Review Desk scenarios passed after shared control sizing and
the added retired-request regression. A final Operations capture/check rerun
verifies explicit status-badge contrast; visual review caught the theme-dependent
destructive badge being unreadable, so it now uses explicit contrasting colors.
No accessibility rule or localization guard was excluded.

New cases cover jobs and outbox pending/dead-letter states; missing link/time;
unexpected provider field absence even in expanded Details; failure hiding old
rows/observation; explicit refresh, pagination/empty recovery; nonstaff denial;
and an aborted old job reply unable to replace a newer outbox observation.
All fixture requests remain reads. Existing shared-consumer and locale/source
read-count/permission safeguards remain covered. Shared/Admin i18n, types/lint,
source guards and docs links are checked.

Before uses main `acf30f44`; after uses this implementation with the same controlled
job metadata. Observed time is a fixed source timestamp, not evidence of live
processing or delivery. No real job, outbox, provider, shipment or permission changed.

| View                   | Before                       | After                           |
| ---------------------- | ---------------------------- | ------------------------------- |
| Desktop 1440 × 1000    | [Before](before-desktop.png) | [After](after-desktop.png)      |
| Mobile 390 × 844       | [Before](before-mobile.png)  | [After](after-mobile.png)       |
| Small mobile 320 × 740 | Not captured                 | [After](after-small-mobile.png) |

Horizontal overflow and serious/critical main-content axe checks pass. Independent
QA still requires actual staff and matching hosted versions, worker-state evidence,
fluent EN/HI/KN and screen-reader/zoom acceptance. Vercel account preview blocking
remains separate; fixtures do not certify hosted delivery/health or a 10/10 rating.
