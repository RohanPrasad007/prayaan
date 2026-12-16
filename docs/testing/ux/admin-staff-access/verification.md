# Admin Staff Access — 15 December 2026

Implementation: Lakshay. [Implementation card](https://trello.com/c/2PEsdbHD).
[Rohan QA](https://trello.com/c/YljEcq1T) remains Review; actual member assignment
awaits browser-profile access. Connector labels do not assign a member.

## Delivered behavior

Verified account email and its fixed role precede current recorded and proposed
access. Reason and precise confirmation come last. Original account IDs remain
selectable in a disclosure. Four-account eligibility, super-admin-only access,
fixed roles and protected active Super admin remain server enforced; this changes
Admin access, not business membership. The screen links to immutable staff audit.

Directory loading, failed reads and unverified roster entries are distinct.
Current access must match the selected account ID/email/fixed role before a new
save is available; unavailable/mismatched context never becomes assumed access.
Directory refresh clears confirmation, preserves the proposed change and rereads
only the directory. Lookup verifies returned identity against the exact email.
Reason/proposed-state changes clear confirmation. Blank/too-short reasons cannot
confirm or save; native input bounds remain5–500 characters.

An unknown write outcome locks email, Find, proposed access, reason, confirmation
and directory refresh; exact retry retains the same original body and key. A
confirmed change with failed directory readback retains its success message and
blocks another grant; explicit directory refresh never repeats the write. Existing
safe-write/idempotency and session retirement remain. EN/HI/KN preserve drafts and
raw records without locale-triggered reads or mutations.

No API, migration, env, dependency or permission-policy change. No real privileged
access was changed for tests or captures.

## Verification

- Baseline: main `e9347c3c`, production browser fixture at1440×1000/390×844.
  Final captures also320×740; no page overflow or serious/critical axe findings.
- Initial59/63 selected browser cases passed. Tests exposed a textarea's nested
  label absorbing its current value and a narrow-grid minimum-width overflow.
  An explicit external label/ID and zero-minimum grid/panels fixed both; all63
  selected cases then passed. No assertion, permission or axe rule was weakened.
- Five dedicated cases cover responsive identity/comparison/confirmation,
  reason-edit reconfirmation, exact lost-response retry, revoke/activate,
  confirmed-write/failed-readback recovery without duplicate writes, outsiders,
  missing/mismatched identity, unavailable directory, Super admin protection,
  Hindi no-refetch and role retirement. Existing multilingual replay/session
  tests and Audit consumers also passed in that63-case run.
- Admin types/lint,30 shared/Admin i18n tests and source guard passed (55files,
  same24 reviewed occurrences). Docs, normal commit hooks and secret checks run
  before PR creation; linked cards record exact PR and merged revision.
- Incoming PRs#659/#661 were separately reviewed and merged. Their combined
  main Vendor suite passed122files/934tests; their source changes are separate
  from this Admin redesign.

## Controlled captures and limits

[Before desktop](before-desktop.png) · [Before mobile](before-mobile.png) ·
[After desktop](after-desktop.png) · [After mobile](after-mobile.png) ·
[After320px](after-small-mobile.png).

Real roster emails are the approved fixed roster; account IDs, directory/access
state and write responses here are controlled browser fixtures. They are not
evidence of actual current staff activation. Independent privileged sign-in,
fluent wording and usability remain Rohan QA. Vercel's account block prevents a
hosted acceptance claim.10/10 is a design ambition, not a certified score.
