# Admin rating moderation — 14 December 2026

Implementation: Lakshay. [Implementation card](https://trello.com/c/vrRwg2ms).
[Rohan QA](https://trello.com/c/1y2p47Wq) remains Review with his owner label;
actual membership is pending unavailable browser-profile access. The connector
does not support adding members. Do not treat the label as assignment/acceptance.

## Behavior

The subject, recorded publication state and score precede the original review
text. A prominent, wrapping review block preserves the source comment verbatim;
missing text/score remains explicitly unrecorded. Author and version remain
visible, with the consignment and shipment link retained. Queue comments are
visually distinct from metadata and wrap on small screens.

Hide and Publish/restore options explain the public visibility result. The exact
subject, consignment and current revision sit beside the decision form. Existing
reason and explicit confirmation requirements, reset-on-input behavior,
expected-version requests, authoritative readback, conflict handling and exact
unknown-outcome replay remain unchanged. Moderation does not approve an entity,
settle a payment or change the shipment/trade outcome.

Readable revision entries show recorded publication state, version, time and
original change reason. Existing expanded history remains available rather than
being flattened into a generic serialized line. EN/HI/KN use the existing typed
catalogs. No API, migration, env, dependency, permission or policy change.

## Verification

All 64 selected production-build browser scenarios passed. Three new scenarios
cover long original text/history and responsive axe, reasoned hide then restore
with exact versions, and a revision conflict without optimistic visibility change.
Existing tests retain lost-response/reload exact body/key/version recovery,
locale/draft/protocol preservation, queue filter/page return, private role/logout
retirement and the separate e-way workflow. A final focused rerun checks rating
and e-way behavior after placing status/score before long review text.

Typecheck, zero-warning lint, Shared/Admin i18n, source guards and documentation
links are checked. Tests use controlled records only; local writes are intercepted
in the fixture and never change real ratings, payments, approvals or cases.

Before captures use main `eaa47179`; after uses this implementation with the same
controlled long-comment record. Desktop is 1440 × 1000; mobile is 390 × 844.

| Surface | Desktop before                      | Desktop after                     | Mobile before                      | Mobile after                     |
| ------- | ----------------------------------- | --------------------------------- | ---------------------------------- | -------------------------------- |
| Queue   | [Before](before-queue-desktop.png)  | [After](after-queue-desktop.png)  | [Before](before-queue-mobile.png)  | [After](after-queue-mobile.png)  |
| Detail  | [Before](before-detail-desktop.png) | [After](after-detail-desktop.png) | [Before](before-detail-mobile.png) | [After](after-detail-mobile.png) |

320px after: [queue](after-queue-small-mobile.png),
[detail](after-detail-small-mobile.png); no 320px baseline captured. Responsive
checks cover horizontal overflow and serious/critical main-content axe findings.

Independent QA must record matching hosted/API revision, real authorized staff
sessions, screen-reader/zoom, fluent text and public visibility readback. Vercel
account restrictions still block preview deployment. Fixture checks do not
establish hosted, fluent or independent usability acceptance, or a 10/10 rating.
