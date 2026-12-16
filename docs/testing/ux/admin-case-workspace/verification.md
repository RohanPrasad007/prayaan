# Admin case queue/workspace — 14 December 2026

Implementation: Lakshay. [Implementation](https://trello.com/c/rNM5Zn9M).
[Independent Rohan QA](https://trello.com/c/onNrK7e2) remains Review with his owner
label. Actual membership awaits unavailable browser-profile access; the connector
cannot add card members. Labels are not assignment or independent acceptance.

## Delivered behavior

Case status is a select of the existing customer-source states: OPEN, IN_REVIEW,
UNDER_REVIEW, RESPONDED, RESOLVED and REJECTED, drawn from the Support, Dispute and
Incident schemas. Internal ACKNOWLEDGED/ESCALATED/CLOSED_INTERNAL are not customer
status filters. An unsupported URL status/kind, invalid business UUID or out-of-range
age blocks case reads with an explicit recovery link; it does not silently run
an unfiltered query or report an empty successful result.

Business name/reference search reuses the authenticated Records search, with an
explicit submit and selection. It filters cases by the selected canonical UUID;
it does not reassign the case or business. Draft edits hide old lookup results.
The exact UUID filter remains available. Lookup failure does not change the
existing case scope. No API/query schema or search endpoint was added.

Responsive case cards replace the horizontally scrolling fixed-width table. Each
shows type/title, business reference, customer state, recorded owner/unassigned,
created time, separate internal work state and the next operator step. Missing
internal state is unrecorded, not inferred from the customer status. The source
API supplies owner IDs, not names; the UI preserves that exact identity.

Detail separates original customer report and related business/trip/order links,
chronological internal-note cards, and internal triage controls. The internal
closure boundary stays beside actions. Existing contracts expose the report,
notes and links but no case attachment gallery: no attachment count, fabricated
preview or unsupported private-media URL is invented. Related records remain
the route to evidence they actually expose.

A failed detail readback now removes the old report/action form rather than
showing stale data as current. Existing reasoned NOTE/ASSIGN/STATE payloads,
idempotency/retry, role/retirement rules and customer-facing outcome separation
remain. No migration, API, env, dependency, permission or customer-policy change.

## Verification

The selected production-build browser gate passed all 55 scenarios. New cases
exercise original long report/note separation, business-name selection to UUID,
unsupported status without a case read, and exact internal-note-only actions for
all three case kinds. Existing scenarios retain business-filter failure recovery,
source-locale/protocol/draft preservation, nonstaff restrictions, focus/logout
retirement and lost-write exact retries without storing private note text.

Final layout rerun passed six scenarios after select sizing refinements. A further
focused regression checks successful note write followed by failed readback:
the stale report and action controls disappear, and only one write was sent.
Shared/Admin i18n, typecheck, zero-warning lint, source guards and docs links are
checked. Updated localization coverage asserts actual supported raw option values
and absence of internal closure instead of the retired free-text placeholder.

Before uses main `4353cf09`, after uses this implementation and the same controlled
record. No real case, bank outcome, shipment, staff permission or customer message
was modified. Screenshots do not establish hosted/fluent usability or a 10/10 score.

| Surface | Desktop before                      | Desktop after                     | Mobile before                      | Mobile after                     |
| ------- | ----------------------------------- | --------------------------------- | ---------------------------------- | -------------------------------- |
| Queue   | [Before](before-queue-desktop.png)  | [After](after-queue-desktop.png)  | [Before](before-queue-mobile.png)  | [After](after-queue-mobile.png)  |
| Detail  | [Before](before-detail-desktop.png) | [After](after-detail-desktop.png) | [Before](before-detail-mobile.png) | [After](after-detail-mobile.png) |

Desktop 1440 × 1000, mobile 390 × 844. 320px after:
[queue](after-queue-small-mobile.png), [detail](after-detail-small-mobile.png).
No 320px baseline captured. Main-content serious/critical axe and horizontal
overflow checks pass in the controlled responsive journey.

Independent QA still needs actual staff sessions, matching hosted/API revision,
authorized source evidence, fluent EN/HI/KN, zoom/screen-reader and actual operator
usability. Vercel account restrictions still block preview deployments.
