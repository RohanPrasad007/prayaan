# Admin exact lookup — 15 December 2026

Implementation: Lakshay. [Implementation card](https://trello.com/c/ofU9ivLy).
[Rohan QA](https://trello.com/c/xY90UR7f) remains Review with his owner label.
Actual membership remains pending unavailable browser-profile access; the connector
cannot add card members. A label is not assignment or independent acceptance.

## Delivered behavior

Lookup explicitly finds one Business, Order or Trip by complete public reference
or UUID. Examples and length bounds sit beside the input; a separate Records
link supports names/partial discovery without claiming cross-type fuzzy lookup
or unsupported Consignment lookup. Unsupported type/oversized reference cannot
send a search; short/empty input remains disabled. Existing server validation and
authorized lookup auditing remain unchanged.

Not found identifies the requested type/reference and suggests recovery without
clearing input. Search is an explicit retry. The summary emphasizes the matched
public reference and type-specific lifecycle fields, with one Open linked workspace
action. Unknown fields and technical IDs remain in a disclosure. Recorded events
retain original code/time and source order.

Before displaying a result, the reply must match the requested type and exact
reference or canonical UUID, contain a valid record identity and a bounded
well-formed event list. Uppercase UUID input correctly matches the canonical
identity. A mismatch exposes no workspace action. Existing request-version guards
still retire old replies on edits/unmount; locale changes preserve inputs/results
without initiating another lookup.

The workspace link carries the supported lookup context. Back to exact lookup
restores type/reference; only a local `/lookup` target with supported type and
3–100-character reference is accepted. Extra parameters are removed, foreign or
malformed targets fall back to Records. No arbitrary return URL is followed.

No mutation control, API/migration/env/dependency/access or financial policy was
added. Existing GET lookup audit recording is retained; no customer/financial
outcome or privileged staff permission was changed for evidence.

## Verification

All 66 selected production-build browser scenarios passed. Six new journeys cover
responsive summary/disclosures, exact workspace/back context and foreign-return
rejection, not-found retry, unsupported type/short input, wrong-type reply, and
uppercase UUID. Existing tests retain source values, in-flight language switching,
late-reply retirement, no duplicate searches, record bounds, role/logout retirement
and queue contexts. Initial checks exposed the matched reference being hidden
with metadata; it is now prominent. Alert tests are scoped to application main
content to exclude Next's independent route-announcer alert.

Shared/Admin i18n, Admin types/zero-warning lint, unchanged localization guard
exceptions and docs links are checked. The locale regression opens the new
technical disclosure before asserting original extra fields, and checks the exact
workspace return parameter. No assertion about original data/read counts was removed.

Before uses main `87a4bceb`; after uses this implementation and the same controlled
reference. Screenshots are synthetic read-only fixtures, not authenticated hosted
acceptance or evidence of a 10/10 score.

| View                   | Before                       | After                           |
| ---------------------- | ---------------------------- | ------------------------------- |
| Desktop 1440 × 1000    | [Before](before-desktop.png) | [After](after-desktop.png)      |
| Mobile 390 × 844       | [Before](before-mobile.png)  | [After](after-mobile.png)       |
| Small mobile 320 × 740 | Not captured                 | [After](after-small-mobile.png) |

Horizontal overflow and serious/critical main-content axe checks pass. Independent
QA still needs actual staff/record permissions, matching hosted revision,
screen-reader/zoom and fluent EN/HI/KN. Vercel account restrictions still block
preview deployment; no hosted result is claimed.
