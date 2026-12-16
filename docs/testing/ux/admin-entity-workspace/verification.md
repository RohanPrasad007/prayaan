# Admin Driver/vehicle workspace — 14 December 2026

Implementation: Lakshay. [Implementation card](https://trello.com/c/bJoHgNjg).
Independent [Rohan QA](https://trello.com/c/VjleDLHf) is in Review with his owner
label. Actual member assignment remains pending because browser-profile access
is unavailable in this chat; the connector cannot assign card members.

## Delivered behavior

A navigable document checklist accompanies the existing single workspace. Each
available document opens/focuses its exact section, shows the current selection
with both appearance and `aria-current`, and retains other opened forms so their
draft checks/reasons/expiry are preserved. Missing uploads remain explicit. Exact
incoming document links still select only the requested current submission;
missing or replaced links do not silently open another document.

The subject summary now displays recorded source status separately from current
eligibility. Document sections show review state and expiry, and embedded saved
reviews show decision/reason, recorded time and expiry. Private image previews
use a larger contained frame, preserving the full image rather than cropping.
PDF fallback/sandbox and all signed-media/blob behavior remain unchanged. An
unloaded/failed/expired preview has nearby guidance explaining why document
decision controls are paused. Submission metadata and history remain secondary
disclosures.

The final subject decision is clearly separated from document reviews. Current
blockers remain beside the final form. Inline guidance explains paused freshness,
unresolved document activity, eligibility, already-recorded approval, required
5–1000-character reason and independent confirmation. The button now mirrors that
existing reason validation rather than appearing actionable before validation.
Unknown final outcomes retain their existing exact-retry alert and locked payload.
One independent Admin can still perform document reviews and the explicit final
decision under existing policy.

Existing submitter independence, forged/historical/replaced/expired evidence,
current loaded-preview, version/idempotency, private-media expiry and role/account
retirement checks remain authoritative. No API, migration, dependency,
environment variable, access permission or approval policy changed. EN/HI/KN use
the existing typed catalogs; fluent acceptance remains independent.

## Local verification and limits

All 79 selected production-build browser scenarios passed. The gate
covers unified Driver/vehicle approval, entity conflicts, complete standalone
document review and localization. Three new workspace scenarios cover checklist
focus/draft retention without writes, reason/confirmation guidance after saved
reviews, and desktop/mobile preview/checklist accessibility. Shared/Admin i18n,
typecheck, zero-warning lint, localization and docs-link checks passed alongside it.

The first broader run had 75 passes and one early Kannada preference-selection
failure while the page remained English. That self-review test now waits for the
loaded English restriction before switching; its exact Kannada restriction,
absence of save controls and zero-write assertions remain. A focused recheck
passed alongside all three new workspace journeys.

Existing controlled tests exercise preview download/signing failure and expiry,
forgery/self-review, stale revision, replaced documents and uncertain reply replay.
No real customer document, staff permission or approval was changed. New visual
fixtures use a synthetic one-pixel image: the images prove framing/layout and
private loading, not real document legibility or authenticity.

Before captures use main `84372ea4` and the controlled vehicle fixture. After
captures use this revision with the same first document open. Desktop is
1440 × 1000; mobile is 390 × 844 and 320 × 740. No horizontal overflow and
keyboard focus are checked; axe covers serious/critical main-content findings.

| View         | Before                       | After                                 |
| ------------ | ---------------------------- | ------------------------------------- |
| Desktop      | [Before](before-desktop.png) | [After](after-desktop.png)            |
| Mobile       | [Before](before-mobile.png)  | [After](after-mobile.png)             |
| Small mobile | —                            | [320px after](after-small-mobile.png) |

Rohan must check the matching hosted revision, actual staff sessions, real
authorized document legibility, zoom/screen-reader usability and fluent copy.
Record build/API revisions and PASS/FAIL/NOT RUN evidence on his card. Existing
Vercel account restrictions still block preview deployment. Local checks do not
establish hosted acceptance or a 10/10 usability rating.
