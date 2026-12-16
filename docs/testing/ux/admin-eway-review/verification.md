# Admin party e-way queue/review — 14 December 2026

Implementation: Lakshay. [Implementation card](https://trello.com/c/dHZqzKxd).
[Independent Rohan QA](https://trello.com/c/HKQs9QFb) remains in Review with his
owner label. Actual member assignment remains pending: browser-profile access is
unavailable and the connector has no add-member operation. A label is not proof
of assignment or independent acceptance.

## Delivered behavior

The queue prioritizes consignment identity, submitting business, bill number,
validity and whether the applicability decision is current. Remaining original
metadata and the manual-review boundary remain accessible in a disclosure.
Supported status/page context still returns from the exact detail.

The review shows structured bill/invoice/vehicle/status/validity, submitting
business and applicability versions. Missing business/versions remain unrecorded;
unknown applicability codes remain original data. Desktop has a larger contained
private preview beside the decision panel; mobile flows sequentially without
horizontal overflow. Submission state is never presented as official verification.

Specific explanations now distinguish own submission, nonawaiting status,
nonrequired applicability, replaced decision, expired/unavailable validity and
unloaded/failed/expired private preview. Passing review fails closed on unavailable
or malformed validity. Existing rejection eligibility remains; the screen does
not require a passing review before rejection. Existing server authorization,
applicability/version locks, exact unknown-outcome retries and private-media
handling remain authoritative. No API, migration, dependency, env or access change.

History is secondary and shows event outcome, recorded time and original note
without flattening the primary presentation into serialized metadata. Exact
nested event details remain available in their own disclosure. Shared rating
reviews keep their expanded history and unchanged mutation semantics.

EN/HI/KN use existing typed resources. Manual inspection does not issue a bill,
authenticate its issuer, approve a vehicle or settle a commercial obligation.

## Verification

Production-build browser tests cover six new scenarios: responsive queue/detail
and history, own submission, nonrequired applicability, replaced version, expired
validity and missing preview. The expiry scenario also confirms rejection remains
available without sending a write. Desktop/390px/320px checks cover overflow,
accessible form controls and serious/critical main-content axe findings.

The selected existing gate covers review-desk filter/page returns, private preview
expiry/failure and renewal, explicit independent review, current version conflicts,
exact unknown-outcome retries, account/logout retirement, and locale-switch draft,
read-count and protocol preservation. The first run found two expectations tied
to old generic copy: duplicated manual-boundary prose was removed, and the Kannada
self-review assertion now checks the specific submitting-reviewer restriction
while retaining disabled-action/zero-write checks. The repeated selected gate
passed all 61 scenarios. The final focused layout/guard rerun is recorded on the
cards. Shared/Admin i18n, types, lint, source guards and docs links are checked.

Before captures use main `75871f6d`; after captures use this implementation.
The controlled record uses a synthetic one-pixel image, not a real bill. These
images establish layout and private loading, not legibility or official authenticity.

| Surface | Desktop before                      | Desktop after                     | Mobile before                      | Mobile after                     |
| ------- | ----------------------------------- | --------------------------------- | ---------------------------------- | -------------------------------- |
| Queue   | [Before](before-queue-desktop.png)  | [After](after-queue-desktop.png)  | [Before](before-queue-mobile.png)  | [After](after-queue-mobile.png)  |
| Review  | [Before](before-detail-desktop.png) | [After](after-detail-desktop.png) | [Before](before-detail-mobile.png) | [After](after-detail-mobile.png) |

320px after: [queue](after-queue-small-mobile.png),
[review](after-detail-small-mobile.png). No 320px baseline was captured.

Rohan must record matching hosted/API revisions, actual independent staff sessions,
authorized real document legibility, zoom/screen-reader and fluent-language results.
Existing Vercel account restrictions block preview deployment. Local fixtures do
not establish official-bill, hosted or independent usability acceptance, or a
10/10 score. No real bill, permission or review record was modified for evidence.
