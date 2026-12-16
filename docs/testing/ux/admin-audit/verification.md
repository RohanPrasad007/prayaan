# Admin Audit — 15 December 2026

Implementation: Lakshay. [Implementation card](https://trello.com/c/NSY0ek1J).
[Rohan QA](https://trello.com/c/O7a1A8EE) is Review; actual membership awaits
browser-profile access. The connector cannot add members; labels are not assignment.

## Delivered behavior

Audit remains super-admin-only and read-only. Known actions and target kinds have
EN/HI/KN labels; unknown codes retain their exact original value. The existing
active `/assignees` projection supplies current display names, explicitly not
historical identity snapshots. Missing/inactive names fall back to Staff account;
directory failure does not hide audit events. Original actor IDs remain available.

Reasons remain verbatim and wrap without truncation. Keyboard-operable disclosures
retain selectable event/account/target/request identifiers, original action/kind
and timestamp. Desktop uses a native table; mobile stacks its rows with explicit
table/row/cell semantics. No historical record is editable or deleted here.

Source order is newest first, display time is India time (UTC+05:30), original
timestamp remains accessible. Existing 50-event offset pagination is explicit:
page counts are not totals and new events can shift pages. No unsupported filter
is invented. Loading/failure hide old rows; empty is shown only after a successful
empty response. Names and page scope survive locale changes without extra reads.
No API, migration, dependency, env or permission change.

## Verification

- Baseline: main `b69ec942`, controlled production browser build, desktop1440×1000
  and mobile390×844. After: same fixtures plus320×740, all three capture widths
  without page overflow and no serious/critical axe findings inside Admin main.
- 57/58 selected browser cases initially passed. The remaining new axe case
  sampled a disabled-to-enabled shared-button opacity transition; waiting for
  the enabled control's computed opacity1 fixed sampling without exclusions.
  All3 dedicated cases then passed, including keyboard details, long raw reason,
  exact references, UTC date rollover, unknown action, pagination, failed/empty
  recovery, locale no-refetch, unavailable names and ordinary-admin denial.
- Existing localization tests now open disclosures before checking request IDs;
  original reason/action values and failure-scope assertions remain.
- Admin typecheck/lint, shared/Admin30 i18n tests and static copy guard passed
  (55 files, same24 reviewed occurrences). Documentation links and secret scan
  run before PR creation; exact PR/revision are recorded in the linked cards.

## Controlled captures and independent limits

[Before desktop](before-desktop.png) · [Before mobile](before-mobile.png) ·
[After desktop](after-desktop.png) · [After mobile](after-mobile.png) ·
[After320px](after-small-mobile.png).

Synthetic staff, events, reasons and timestamps are browser fixtures, not real
privileged changes or historical identities. Hosted sign-in, fluent wording and
independent usability remain Rohan QA. Vercel's known account block prevents a
hosted claim. The card's10/10 is an ambition, not a certified score.
