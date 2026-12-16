# Project localization verification — 14 December 2026

## Consolidated implementation evidence

Implementation: consolidated [PR #618](https://github.com/LaKsHaY5280/vt/pull/618),
branch `feat/complete-project-localization`, based on `2417a94d`. The
[parent card](https://trello.com/c/l1Zb1zdT) tracks implementation closure, while
independent acceptance remains in Rohan’s Review card. Read the
[current architecture](../architecture/project-localization.md) for implementation
and unchanged source-data/identity boundaries.

| Check                               | Final observed result                                                                                                                                                                                                      |
| ----------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| API complete unit gate              | 764 tests / 131 files passed, including concurrent HTTP locale isolation and positioned-glyph regression.                                                                                                                  |
| Recipient preference/RLS and push   | Six isolated database tests / two files passed on loopback 55434, with mocked transport and unchanged original notification payloads.                                                                                      |
| Canonical migration                 | Project/organization verified through Supabase; only 201 was pending. Repository runner applied it; ledger through 201 is OK. Column is constrained/default-en/non-null and profile RLS remains enabled.                   |
| Driver complete native gate         | 461 tests / 68 suites passed. Metro web export passed, validating packaged imports; this is not a physical Android build/journey.                                                                                          |
| Fleet complete unit gate            | 646 tests / 100 files passed. Shared controls preserve approval drafts/payloads and selected calendar dates; recipient mismatch cannot report success.                                                                     |
| Vendor complete unit gate           | 828 tests / 114 files passed.                                                                                                                                                                                              |
| Production-build web browser gate   | All 125 cases passed, including pre-login locale/held OTP, 320px source records/search state, scoped reads/actions, actual Leaflet interaction and unchanged fulfilment/receipt/bank/dispatch gates.                       |
| Production-build Admin browser gate | All 95 cases passed.                                                                                                                                                                                                       |
| Source enforcement                  | Workflow guard passes 512 Vendor/Fleet/shared sources; Driver covers 103. Existing Admin and scoped Fleet guards pass. Combined policy suite: 30 cases pass.                                                               |
| Shared formatting/language          | Six formatter/session cases and common/Admin language/catalogue tests pass; INR precision, India date boundary, key/placeholder parity and plural rules are retained.                                                      |
| Types, lint and build               | Whole-workspace types/lint pass; API, production websites and Driver Metro export pass. API assets include both font files/licenses.                                                                                       |
| Contract, docs and dependencies     | OpenAPI/schema/generated-type checks, dependency policy across eight workspaces and documentation links pass. No new env key.                                                                                              |
| Controlled PDF output               | Six EN/HI/KN invoice/proof artifacts rendered with complete controlled snapshots. Visual inspection found and corrected broken Indic positioning; regression checks actual PDF glyph matrices. No fluent approval claimed. |

Independent QA: [Rohan's consolidated handoff](https://trello.com/c/4rlViJqK),
Review/incomplete. Existing focused QA cards remain separate. The implementation
checks do not establish fluent-language, hosted-provider delivery or physical-device
acceptance. Those remain explicit acceptance gates. Vercel’s four deployment
checks report an account deployment block; they are not passing hosted tests.
No branch protections, billing settings or Actions requirements were changed.

Logs and controlled artifacts are under `project-VT/output/localization-*`; they are
local verification output, not published operational data. Initial failed or stopped
runs are retained. Concurrent web runs hit worker termination timeouts; they were
stopped and rerun sequentially with two workers. Do not count those runs as passes.
The API unit configuration explicitly uses test mode so local development settings
do not trigger runtime database startup in unit HTTP fixtures.

## Independent acceptance and release

- Consolidated PR/revision is recorded in the parent implementation card and Rohan
  handoff. Use a matching API/client build, rather than an older hosted deployment.
- Rohan must obtain fluent Hindi/Kannada safety-copy review, physical Android/TalkBack
  and font-scaling evidence, and complete controlled operational journeys. No such
  acceptance is claimed by key parity, PDF rendering or local HTTP fixtures.
- Hosted release/sign-in and actual SMTP/push receipt are separate. No manual Vercel deploy,
  billing/protection change, real payment or official e-way bill was performed.
- Supabase security advisors returned one INFO/two WARN entries, none naming the new
  recipient-language column. Existing unrelated advisor findings were not changed.

## Issues resolved during final verification

- Added the Vendor selector outside account resolution so it is available on login,
  onboarding and blocked/loading states; a held OTP keeps the same draft/request.
- Removed Fleet's old forced-English workspace declaration; main content now carries
  the selected Indian locale without identity or draft replay.
- Added missed read-only helper/eligibility/packing and shared-control presentation,
  whole count phrases, regional references and imperative map labels.
- Tightened typed interpolation and supplied explicit missing-value presentation;
  original machine values and field/React identities remain unchanged.
- Positioned PDF glyphs individually using shaping advances/offsets after visual
  inspection exposed incorrect Indic output despite passing glyph coverage.
- Updated stale browser fixtures/selectors to the current dashboard, onboarding and
  saved-location-card flows. Location creation now has a distinct fixture ID and
  confirmation readback; no operational/readback gate was weakened.
- Unit HTTP fixtures explicitly select test mode. Concurrent web worker timeouts were
  followed by bounded sequential runs, without increasing test timeouts.

## Historical evidence from earlier merged slices

The remaining sections preserve dated incremental evidence. Their references to
then-unconverted surfaces and smaller catalogue/test counts describe that earlier
revision; they are superseded by the current architecture and table above.

## Local evidence

| Check                     | Result and scope                                                                                                                                                                                                                                                                            |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run test:i18n`       | Shared types/compile-only invalid-key/interpolation assertions and 16 shared plus thirteen app-namespace runtime cases pass. Includes exact keys/placeholders, plurals, per-tree locale/resource isolation, HTML versus React text handling and preference races/write order/failure retry. |
| `npm run test:e2e:admin`  | Production build succeeds; all 93 browser cases pass in 35.8s, including thirty-five language cases and existing staff/approval/private-evidence/session/idempotency gates.                                                                                                                 |
| Admin typecheck/lint      | Pass.                                                                                                                                                                                                                                                                                       |
| UI typecheck and tests    | Pass; five existing formatting/session-refresh cases.                                                                                                                                                                                                                                       |
| Managed dependencies      | Pass; i18next/react-i18next/tsx and workspace/type versions are centrally pinned.                                                                                                                                                                                                           |
| Earlier Driver regression | All 454 tests across 66 suites passed in 13.189s after the explicit-selection fix. Driver typecheck/lint and its 59-source localization guard/four guard tests passed. This Admin slice does not change Driver runtime files.                                                               |

Logs stay outside Git under `project-VT/output/night-admin-metadata-localization-20261214.log`
and `night-driver-language-full-20261214.log`. Browser tests use controlled OTP,
Turnstile and private API responses. They do not prove live staff inbox delivery,
CAPTCHA acceptance, physical Android, bank settlement or hosted deployment.

The first build caught source-import incompatibility: the shared source package
now uses bundler-compatible extensionless imports and the existing managed tsx
runner for Node tests. Initial two browser failures were ambiguous alert locators
matching Next's route announcer; assertions now target alerts inside the actual
main surface. No gate was skipped, excluded or relaxed.

## Sign-in browser checks

1. Switch English → Hindi → Kannada before sending a code: email draft is
   identical and OTP request count is zero. Explicit send happens once. Switching
   again preserves the entered OTP/email and current step. Reload retains the
   public preference/pending email without persisting OTP or resending.
2. A saved Kannada preference restores matching sign-in copy and `kn-IN` document
   language while the original pending email remains unchanged.
3. An actual local non-roster denial stays refused without entering OTP. Its
   localized explanation changes from Hindi to Kannada, preserving the original
   diagnostic code and email draft. The roster itself is unchanged.
4. A controlled locale-storage write failure retains selected Kannada and the
   email draft, shows a translated retry alert and makes zero auth requests.

No shared database mutation, migration or environment key is added. Original
business data and private drafts are not rewritten or persisted by localization.
The invalid-reference screen and client metadata now follow the selected language; root document language follows it on all Admin routes. Server metadata retains an English fallback. The overview region declares its selected language explicitly.

## Overview and namespace checks

The fifth browser case opens the overview at 320px, switches English/Hindi/Kannada
and verifies that identity and overview request counts do not increase. The same
original staff email, count and review link remain; the localized content region
declares `kn-IN`. One explicit Kannada Refresh sends exactly one overview request
without resolving identity again. Three app-namespace tests also prove actual
catalogue parity, missing/invalid/reserved bundle refusal and cross-app/resource
isolation. Compile-only checks reject unknown keys and omitted/wrong placeholders.

## Independent acceptance

Four additional shell cases cover: ordinary Admin cannot see/read super-admin
staff data after choosing Kannada; uncertain sign-out hides private identity and
never replays on a language change; staff-service recovery retries only after an
explicit button click; and an original case-note draft survives Hindi selection
without another identity/case read or mutation. The draft assertion uses the
textbox's accessible role/name; its initial label lookup failed despite the
correct value being visible in the accessibility snapshot. The value and request
assertions remain intact. The mobile overview case also checks page overflow.

[Rohan's Admin language QA](https://trello.com/c/G1a6w9a6) is in Review with matching
revision/setup/steps and real provider/font/keyboard/fluent-review boundaries.
[The focused Driver preference QA](https://trello.com/c/lS4uNk2T) remains separate.
Hindi/Kannada catalogue wording is draft pending actual fluent review; real
screenshots, 320px/large-zoom wrapping, keyboard/screen-reader and physical-device
evidence must be recorded honestly. Vercel's account block still prevents hosted
acceptance. Do not close the full parent after these Admin surfaces.

## Workspace queue checks

Four additional cases cover records, operations, party e-way evidence and rating
queues. Language switches preserve exact underscore-bearing names/references and
original comments with no identity/queue refetch or writes. Translated controls
send original `trip`, `OUTBOX`, `PENDING`, `HIDDEN` and `NEEDS_REVIEW` machine values;
record search/pagination remain intact. Controlled operations failure hides stale
rows and exposes translated recovery plus `PROVIDER_UNAVAILABLE`, without arbitrary
server text. The existing linked-record/bank-disclaimer test now expects the
original underscored error code; its navigation and no-settlement-claim assertions
remain intact. The complete 71-case gate passes after that correction.

The fifth app catalogue case checks queue locale/placeholder parity and known
field/status whitelists. Unknown codes retain original technical values. These
controlled records are not actual official bills, bank settlement or provider
acceptance. Other apps and cross-app source enforcement still require conversion.

## Cases and internal triage checks

Three additional browser cases cover original case titles/links/business refs,
raw `INCIDENT` and 48-hour filtering, canonical zero-offset reset, failure hiding
and no locale-triggered retry. Case detail checks keep original note/reason and
staff selection across languages; an intentionally lost note reply locks the
draft and an explicit Kannada retry repeats exactly one original body/key.
Session storage never contains the note text. A later language switch translates
the saved success message without another write/read. Explicit internal-state
and assignment actions send `CLOSED_INTERNAL` and original staff ID/reasons with
separate idempotency keys. The warning about unchanged customer outcomes, bank
credit and emergency help stays visible in translated copy.

The sixth app catalogue test checks case locale/placeholder parity and known
kind/state mappings. Initial test selectors used exact implicit labels that
included native option text; explicit translated select labels and a textbox
role locator retain all draft/disabled assertions. Another initial expectation
assumed the browser URL kept `offset=0`; the existing filter hook omits this
default, while the API request still carries zero. Tests now check both actual
contracts without changing the filter hook. The older queue-failure regression
checks localized recovery and rejection of arbitrary server English while
retaining all stale-row, pagination and explicit-retry assertions.

## Staff access and audit checks

Three browser cases preserve the original verified staff account, fixed raw role,
active flag, private reason and confirmation through language changes. An injected
lost access-change reply requires an explicit retry with the exact body/key;
reason text is absent from session storage. Actual local allowlist logic rejects
an outsider email without an account lookup or mutation, and the existing denial
updates language without retrying. Ordinary Admin denial tests remain in the full
gate; these controlled Super-admin responses do not grant real access.

Audit checks keep original action/actor/target/request identifiers and human
reasons, preserve offset on language selection and request the original next
offset only after an explicit click. A controlled failed page hides old rows;
localized recovery retains the original bounded code and rejects arbitrary
server English. A language switch does not retry; explicit Retry does. The seventh
app catalogue case verifies locale/placeholder parity and exact account/role/code
interpolation. The four-person roster and server authorization are unchanged.

The initial audit test used an exact standalone reason-text locator even though
the existing table cell also contains its request ID. The corrected accessible
cell assertion checks both original values together. The complete 77-case
production-build suite passes after this correction. Audit event counts now use
explicit singular/plural keys with the original numeric count and independently
formatted total; app catalogue tests check one versus multiple events.

## Exact-reference and linked-record checks

The lookup browser case keeps original reference/type values and a deliberately
held search through Hindi/Kannada switching, with exactly one explicit request.
It checks original source names/unknown fields/events, raw linked-workspace hrefs
and no locale-triggered refetch. A failed subsequent search hides old data and
shows localized recovery plus the original diagnostic code. A separate regression
holds an old lookup response, edits the reference, completes the new search and
then releases the old response: only the new result remains. Inspection found
that the previous unconditional result setter could overwrite the newer search;
results/errors now carry scope and a request version retires edits/unmounts.

The linked-context case preserves underscore-bearing names, references, event
codes and case-kind links. The bank disclaimer remains non-independent in Hindi;
zero paise and an exact large minor-unit string display with explicit paise units,
without conversion or arithmetic. Unknown status/field codes retain source text.
Refresh failure hides linked rows, keeps a bounded code and follows the next
selected language without retrying automatically. The eighth app catalogue case
checks record metadata/type parity and exact original code/paise interpolation.
These are controlled records, not bank settlement or official-document evidence.

## Party evidence/rating decisions and private previews

Four browser cases preserve original rating comments/history and reason plus
confirmation across language switches, keep the exact rating expectedVersion/body/
key after a lost reply and verify that private reasons are absent from session
storage. The loaded party evidence preview changes its accessible language without
another private fetch or record read. Original bill/invoice/plate references stay
exact; changing an explicit decision clears confirmation and sends the raw selected
decision only after re-confirmation. A submitting reviewer remains blocked in
Kannada. The original authority/current-applicability/status/version/evidence/
expiry blocking expression was compared directly and is unchanged.

A controlled failed renewed preview hides the old image, shows localized recovery,
retains the original reason and prevents manual acceptance of unseen evidence.
Switching languages does not retry private storage. The shared viewer additionally
binds blob snapshots to source URL/MIME/size and clears failed image/PDF renders.
Credential omission, size/type/PDF checks, no-store, abort/revoke and sandbox remain.
The ninth app catalogue test checks review/preview parity and original unknown
metadata interpolation. All official-authenticity and moderation-only disclosures
remain explicit. Controlled bills/images are not official-document acceptance.

## Verification and submitted-document queue checks

Two browser cases preserve an untouched search draft, original subject/business
names and exact subject/document links through language changes with no identity
or queue reads. An explicit search sends original text; type/status controls send
raw DRIVER/DRIVER_ASSET/REJECTED and retain existing zero-offset reset. Document
pagination sends the original next offset, preserving return/focused-document
context. Known document names, review states and progress are translated without
changing final-approval readiness rules. Failed filter/page hides old subjects
and displays original bounded code with localized recovery, not server English.

The tenth app catalogue case checks exact locale/placeholder parity, preserved
subject/unknown-document-code interpolation and progress values. Existing queue
browser tests now use the canonical English document label (Registration
certificate) instead of underscore-derived uppercase; another failure assertion
checks localized queue recovery. All stale-row, explicit-retry, page/search and
exact-link assertions remain. Fluent review and cross-app source enforcement are outstanding; these controlled queues do not prove issuer authenticity.

## Full independent document review form checks

Four browser cases retain original private checks, owner-visible reason, native
ISO expiry and confirmation through Hindi/Kannada switches with zero extra
identity/document/private-preview requests or writes. The lost-response case
retries exactly the original decision/checks/reason/expiry/key and records one
fixture decision; session storage excludes checks/reason. Existing reload/changed-
payload/forgery/expiry/private-evidence tests remain in the complete browser gate.
New cases also verify localized invalid-check guidance plus stable local code
without a preflight/write, changed-evidence preflight denial retaining the reason,
and self-review refusal in Kannada.

Two additional app catalogue/helper cases cover original reviewer/expiry values,
privacy/unknown-outcome copy, valid unchanged payloads and typed local validation
codes for check/reason/date/document-expiry limits. Source comparison confirms
helper code/messages unchanged after removing the additive error classification;
restriction predicates and submit guard are unchanged. No authorization or
idempotency gate is based on translated text. Original server diagnostic blockers
are preserved rather than rewritten; complete recipient/diagnostic localization
remains outstanding.

The initial full run passed 88 cases and found two old raw-server-message
expectations. Denied access now shows localized staff denial plus HTTP/original
code, and DOCUMENT_EVIDENCE_MISSING gets explicit unseen-evidence recovery and its
original code. The tests retain private-evidence removal, corrected-draft access,
retry-key clearing and write-count assertions, while rejecting arbitrary server
English. No behavior check was skipped or relaxed.

## Full subject approval workspace checks

Three additional browser cases preserve final reason/confirmation, selected raw
REJECT and original revision/body/key across Hindi/Kannada and a lost reply,
recording one fixture result with no reason text in session storage. Another
keeps the open embedded document plus both its private checks/owner reason and the
separate final reason through locale changes with zero identity/subject/document/
private-preview calls. The foreign-target case opens no other document, translates
only known blocker templates, preserves unknown original diagnostics and keeps
final approval disabled even after entering a valid reason/confirmation.

The thirteenth app catalogue case checks exact subject/brand/document/status
interpolation and known-only blocker mapping. Entity helpers retain original
messages and logic after additive error classification; direct source comparison
also confirms unchanged final-button and receipt guards. The initial new readiness
assertion used a heading role, but the existing h2 explicitly exposes status;
the corrected locator checks its actual live-status role and the same text.
Existing stale-revision/unknown-retry/reload/role/private-evidence gates remain.
Unused English-label and underscore-rewriting helpers were removed after their
last callers adopted typed presentation; repository import searches and type/lint
checks cover that cleanup. Controlled approval receipts are not issuer verification.

## Invalid references and document metadata

Two additional browser regressions exercise saved Kannada on an invalid document
reference without evidence/private preview reads, Hindi selection without another
identity read, real return-link navigation and reload, matching root language,
title/description and retained robots restrictions. The signed-out case verifies
invalid-preference English fallback and Kannada metadata selection. The complete
production-build browser gate passes all 95 checks (35.8 seconds), including
37 localization cases. These remain
controlled transport fixtures, not hosted acceptance or fluent translation review.

The first full run caught a real streamed-metadata race: Kannada page text/root language rendered while Next replaced the title with server English. A scoped head observer now reapplies only changed selected-locale presentation and disconnects on cleanup. The failing assertion is retained unchanged.

The next run exposed Next streamed duplicate description tags, now all updated consistently without deleting framework-owned nodes. A later test-fixture reset on every reload was corrected to seed only an absent language preference. Final complete build/browser run passes 95/95; no behavior assertion was skipped.

## Admin static source policy and loading/hint cleanup

`npm run admin:localization:check` passes across 53 source files with 23 exact
reviewed technical/fallback occurrences. `npm run test:admin:localization` passes
12 cases: five existing inventory regressions and seven guard regressions covering
new visible/aria/eyebrow/notice/helper/constant/state/mapped copy, original records,
lexical shadowing, exact resource declarations, new-file helper names and precise
exception occurrence/category/path/staleness validation. These fail on injected
untranslated copy; they do not merely assert zero findings on the existing tree.
The raw Suspense fallback and case status hint are now translated; the existing
Hindi queue test verifies the translated hint while OPEN remains the unchanged
filter value. The complete production-build browser gate passes 95/95 (36.8s).
Shared types/16 core and 13 app cases, Admin types/lint, dependency policy and docs
checks pass. Log: `project-VT/output/night-admin-localization-guard-20261214.log`.
No API/schema/env migration or shared database write is required. Static scope and
runtime/fluency limitations are explicit in architecture; the full parent remains
In Progress and Rohan acceptance remains Review.

## Fleet sign-in / OTP rollout

The desktop baseline was refreshed for the intentional public language selector and inspected at1280x800; the form/footer remain visible without adding a second viewport of height.
The focused browser command `npm run test:e2e:fleet-auth` builds Fleet only with
controlled API/CORS responses and runs 15 Chromium cases: three new locale cases,
the reviewed desktop snapshot, existing auth refusal/accessibility and nine identity/focus/private-boundary/
registration/document regressions. All 15 pass in26.3s. New coverage holds email
dispatch while changing language, preserves original draft/body and six digits,
checks zero locale-triggered auth work, maps actual Better Auth INVALID_OTP through
the repository/service, changes existing errors without replay, restores Kannada
and pending email through focus/reload without restoring OTP, and checks320px
layout plus localized WCAG A/AA scans.

Three additional component regressions prove resend countdown is not restarted,
translated resend notice retains its recipient and dispatches exactly once, pending
verification stays locked across locale, original return destination and1800ms
success-navigation deadline remain, and public locale choice works during hidden
initialization and explicit throttling recovery. Actual resource tests enforce
EN/HI/KN parity/interpolation, original email/brand values, bounded safe codes and
original service Error messages. The final complete Fleet suite passes593 tests across90 files in9.83s,
including those component cases. Compile-only Fleet assertions also reject unknown
keys and missing/wrong recipient/digit placeholders. Fleet types/lint and dependency policy pass.

Initial failures were test-fixture issues: spying on a repository proxy rather
than its concrete owner, ambiguous alerts matching Next's route announcer, and an
old assertion expecting arbitrary server English. Those were corrected; exact
email/code, repeated explicit retry, pending-email/focus and authorization checks
remain. No behavior assertion is skipped. The OTP error is now explicitly associated
with digit inputs. The local resend timer label is corrected without changing its
60-second gate or pretending to control backend expiry.

Logs: `project-VT/output/night-fleet-auth-unit-20261214.log`,
`night-fleet-auth-browser-20261214.log`, `night-fleet-auth-lint-20261214.log`.
The [separate Rohan QA](https://trello.com/c/AtH5QeSi) requires matching merged
revision and real authorized sessions, mobile/large-font/fluent review where
available. Other Fleet page content, Vendor, Driver Kannada, recipient
copy, cross-app guards and full journeys remain on the In Progress parent.

After reviewing the intentional1280x800 desktop baseline, a separate non-update screenshot comparison also passes (1/1,7.7s). The final viewport and screenshot path match the existing shared web gate; no tolerance was increased.

## Fleet access guards / private boundaries

Five added component tests cover composed access-catalogue parity/original names,
hidden retained drafts across Hindi/Kannada changes and confirmed recovery,
exact raw multi-business selection, localized cold initialization with a named
progressbar, and denied/malformed identity refusal. The full Fleet suite now
passes598 tests across91 files (66.76s on this run). A first run caught an old
assertion expecting raw revocation-error prose. The state now has specific localized
failed-sign-out recovery plus FLEET_SIGN_OUT_UNCONFIRMED, with ineffective identity
retry disabled; the private-hiding, no-focus-restore and exact explicit revocation
retry checks remain. No assertion is skipped.

The browser gate adds three actual-transport cases for translated multi-business
choice (no identity/context/private reads until explicit selection), denied access
with no private requests, and a held cold session restore with public locale
selection and no extra authentication. All18 production-build browser cases pass in52.8s, including the unchanged
desktop baseline. The new denied-state locator was scoped to its main region
after an initial ambiguity with Next's separate route-announcer alert; the same
code, no-read and private-hiding assertions are retained.
The existing logout/focus, pending email, registration, document scope, auth,
accessibility and desktop baseline cases remain in this gate. Those guard cases do not certify other normal portal content; subsequent
onboarding form evidence follows below.

Logs: `project-VT/output/night-fleet-access-unit-20261214.log` and
`night-fleet-access-browser-20261214.log`. No environment/schema/DB migration is
needed. Matching revision, real hosted/inbox/device and fluent review remain on
[Rohan's separate Review handoff](https://trello.com/c/AtH5QeSi).

## Fleet onboarding conversion and recovered correctness defects

The actual form namespace supports all three locales and current21 raw state
values. Seven added component/catalogue cases cover canonical state/brand parity,
held creation with original normalized payload, translated associated validation,
known-versus-unknown403 recovery, confirmed-create locking/identity-only retry and
caught sign-out failure. Three boundary cases verify that only the exact created
business and actor choose service areas; other business/account uses Dashboard.
Existing onboarding contract tests retain exact fields, normalization, rapid-submit,
backend UUID and explicit NOT_PROVISIONED assertions. Unknown server prose is now
asserted absent alongside localized recovery and a stable diagnostic.

Red-before-fix evidence: a repeated submit after confirmed save + failed identity
refresh called createFleetBusiness twice; the retained regression now expects one
and explicit identity-only retry. Another red test observed an invented Fleet
Operator contact sent for an empty optional field; it is now absent so existing
profile names are preserved. The first production-browser run also reproduced the
real service-areas/Dashboard redirect race. Its service-areas assertion was retained
and the actor/business-bound navigation intent fixes the conflict. Initial generic
server-message assertions and a baseline captured before the initial context read
were corrected without relaxing no-read/no-write/privacy checks.

Four added browser cases use controlled actual HTTP transport: held translated
creation with exact name/kind/capability and optional contact PATCH, already-ready
onboarding redirect with zero creation, post-create resolver outage + identity-only
recovery, and320px Kannada validation/associated errors/axe/no-write. They verify
that phone/city/state/GSTIN drafts are not silently persisted, and a blank optional
contact makes no profile PATCH. The final complete Fleet suite passes608 tests across93 files (70.11s),
and all22 production-build browser cases pass (1.7min), including the unchanged
reviewed desktop baseline. Fleet types/lint, docs375, dependency policy and Admin
source guard pass. The translated onboarding Suspense loader is reused from the
shared Fleet access presentation. No env/schema or shared database mutation is needed.

Logs: `project-VT/output/night-fleet-onboarding-unit-20261214.log`,
`night-fleet-onboarding-browser-20261214.log` and the targeted blank-contact red
regression log. These controlled fixtures do not prove live inbox, native-device,
fluent translation, hosted activation or exactly-once creation after a lost reply.
[Rohan's Review card](https://trello.com/c/AtH5QeSi) keeps independent acceptance
separate; full-project localization remains In Progress.

## Fleet navigation and persistent portal language control

Six added component/catalogue cases cover same-key EN/HI/KN catalogues, original
name/brand placeholders, all three previously missing operational breadcrumbs,
original page drafts and URLs, unchanged identity/subscription/poll reads on locale
switch and a genuinely new SOS poll using the latest title with the original
incident message. Existing Header identity and complete navigation/layout tests
run with the actual Fleet language provider; the unmeasured Live badge assertion
now expects the factual Workspace label.

The browser gate adds actual portal locale switching with retained vehicle-search
draft, exact route targets, original verified Fleet names, zero extra identity/
private reads or mutations, public language preference readback, region language
boundaries and a320px Kannada drawer/wrapping/axe check. Earlier onboarding/access
cases now expect translated Fleet prefixes after selecting a non-English locale;
they still assert exact original business names and authoritative context.

All614 Fleet tests across94 files pass (79.96s); a final production build and
all24 browser cases pass (1.1min), including the unchanged reviewed auth baseline.
Types/lint, documentation375, dependency policy and Admin source guard pass.
One initial cold-restore test still expected an English Fleet prefix after choosing
Kannada; its exact original-name/no-extra-auth assertions remain, with the prefix
updated to the actual translated label. Final results are recorded in the matching
PR and Trello handoff. Local production
transport fixtures do not certify hosted operation, live-inbox acceptance, native
rendering, fluent wording or full untranslated portal content.
Logs: `project-VT/output/night-fleet-navigation-unit-20261214.log` and
`night-fleet-navigation-browser-20261214.log`. No env/schema/dependency migration or
shared database mutation. [Rohan handoff](https://trello.com/c/AtH5QeSi).

## Fleet Dashboard workflow localization

The component gate exercises actual Query state with explicit actor/business keys:
original mixed-case business name, address/ref/plate/file/money/physical precision,
translated rejection versus pending claims, India-date boundary, same reads through
locale changes, private initial failure, held explicit retry, retained stale data
and bounded code, empty attention without certification, catalogue/status parity
and prototype-safe unknown-state fallback. Existing onboarding UUID guard still
asserts zero private reads before a valid Fleet business.

Transport browser cases cover actual empty summaries in all3 locales with exact
original Fleet name and link target, unchanged identity/private reads, no mutations,
and a503/private-prose failure with explicit retry. The controlled clock advances
the existing Query retry timer; no production retry policy is disabled for testing.
Results are recorded in the matching PR and Rohan handoff. Logs:
`project-VT/output/night-fleet-dashboard-unit-20261214.log` and
`night-fleet-dashboard-browser-20261214.log`. Controlled evidence is distinct from
hosted, fluent, physical-device and complete multilingual journey acceptance.

Dashboard validation: the complete Fleet suite passes620 tests/95files (66.87s).
Final production build and all26 auth/identity/Dashboard browser cases pass (1.2min),
with the unchanged auth baseline. A subsequent scoped copy inventory found the
background-refresh Retry label still English; it now uses the same translated
retry key. The final six Dashboard component cases additionally exercise this
explicit recovery, with typecheck rerun. Only canonical physical unit text t/m3
remains in this page's bounded static-copy inventory. This inventory is not full
runtime or fluent coverage. Shared UI default-loading behavior and the rest of
Fleet retain their existing full-suite coverage.
The initial stale-query test needed to await Query's asynchronous notification;
the browser response predicate needed to match pathname while retaining businessId
query scope and advancing the existing retry timer. No production retry policy or
privacy/no-extra-request assertion was weakened.
Final logs: `night-fleet-dashboard-unit-final-20261214.log`,
`night-fleet-dashboard-browser-verified-20261214.log` and
`night-fleet-dashboard-copy-final-20261214.log` under `project-VT/output`.

## Fleet Dashboard source regression gate

Run `npm run fleet:dashboard:localization:check` and
`npm run test:fleet:dashboard:localization`. The latter has five regression cases:
direct/indirect/accessibility/event copy (including stale Retry), unchanged original
records and registered presenters without escaping helper bodies, exact catalogue
scope, stale/duplicate/moved/new occurrence rejection, and real scoped source
coverage. All three current source files match seven exact technical occurrences.
Existing Admin/inventory regressions are run separately; this guard reuses their
strict inspector and matcher without changing Admin policy.

Root `npm test` now includes the broader converted-Fleet gate and focused
Dashboard regressions; Husky runs that broader gate after staged formatting and
the Admin guard. The Dashboard-only command remains available for diagnosis. These checks are local and do not enable paid CI.
No app runtime, env, dependency or schema change is required for this enforcement
slice. Existing620-Fleet-unit/26-browser and final six Dashboard recovery checks
remain the runtime evidence from the preceding conversion. Source checks alone
are not runtime/fluent/hosted or full-Fleet coverage.

## Shared document metadata and Fleet root language

Three DOM regressions cover root ownership through auth/portal switches, preserved
original editable records with no network call, late head/body metadata and robots/
framework-node preservation, repeated streamed metadata updates, and disconnect/
initial metadata restoration on unmount. Fleet's real transport browser case adds
Hindi Dashboard-to-Vehicles client navigation, Kannada switching without identity/
private refetch, correct mixed-language regions, late streamed fallback metadata
and preserved original data. The existing complete Fleet auth/identity/Dashboard
suite and Admin metadata/workflow gate verify both consumers after extraction.
Results are recorded in the matching PR and handoff; controlled DOM/browser
fixtures do not establish hosted or fluent acceptance.
Logs: `night-fleet-metadata-unit-20261214.log`,
`night-fleet-metadata-browser-20261214.log` and
`night-admin-shared-metadata-browser-20261214.log` under `project-VT/output`.

Final document-presentation verification: all623 Fleet tests/96files pass (69.21s),
production Fleet build +27 browser cases pass (1.5min) with unchanged auth visual
baseline; production Admin build +all95 browser cases pass (2.1min). Three new
DOM cases cover the shared helper and root lifetime, and one added actual Fleet
client-navigation/streaming case passes. Shared i18n/core/preference16 and Admin
catalogue13 cases, Admin/inventory12 and Dashboard source-policy5 cases, all three
package/app typechecks, both app lints, scoped source checks,375 documentation
links and dependency policy pass. No test was skipped, retry loosened or baseline
updated. Server metadata remains a pre-hydration English fallback; localized
metadata is app-owned text and does not translate original private/source records.

## Converted Fleet source regression gate

Run `npm run fleet:localization:check` (currently28scoped files/24technical
occurrences) and `npm run test:fleet:localization` (four regressions). Tests reject
new raw auth/onboarding/navigation/root-metadata copy, technical-key lookalikes in
visible contexts, extra helper literals and unregistered catalogue objects;
wrong-kind/duplicate/stale exceptions fail. Original record/email values and
registered translated controls remain untouched. New correctly translated source
modules do not require a fixed file-count update; known route entrypoints remain
asserted. The five existing Dashboard and12 Admin/inventory policy cases also pass.

The hook/root test chain promotes this broader scoped gate while retaining
`fleet:dashboard:localization:check` for focused diagnosis. No app runtime files
change in this tooling slice;623Fleet units/27Fleet browser/95Admin browser remain
the preceding runtime evidence. A source gate is not full-Fleet/cross-app or
runtime/fluent/hosted acceptance.

## Fleet Profile / read-only ratings localization

Five added component cases cover original account/business/contact/score precision
and immutable Query data across locales; a held read without duplication; bounded
stale-error recovery; pending/rapid/logout locale switches and rejected revocation
without raw console output or false navigation; missing actor/business and unknown
status never granting approval. Existing profile Query cases retain initial-failure,
stale-data and business-switch assertions with the actual language provider and
localized bounded-code recovery; arbitrary server prose is now asserted absent.
Existing Profile/ratings/form cases retain their exact trip/target/body/replay and
scope checks after the pure scope-hook extraction. An initially missed repository
import was caught by TSC/form tests and restored before final verification.

Two actual transport browser cases cover the complete read-only Profile/ratings
surface in EN/HI/KN, original owner/email/score values, exact billing route, no
locale-triggered reads/writes, independent ratings failure/explicit retry, truthful
zero history,320px wrapping and axe. Full results are recorded in the matching PR
and QA handoff. Logs: `night-fleet-profile-unit-final-20261214.log`,
`night-fleet-profile-browser-20261214.log` and targeted localization/query logs
under `project-VT/output`. Controlled fixtures are not live signed-in/hosted/fluent
acceptance. Source guard expands to28files/24exact technical occurrences.

Final Profile verification: all628 Fleet tests/97files pass (69.59s); production
Fleet build and all29 browser cases pass (1.4min), with unchanged reviewed auth
baseline. Existing nine focused Profile/ratings/form cases and five added locale/
recovery cases pass. Initial extraction caught a missing repository import in the
unchanged trip form; it was restored, not worked around. Existing three profile
Query cases were wrapped with the real provider and retain their privacy/scope/
stale assertions. One new browser locator initially included Next's route-announcer
alert; it was scoped to the actual ratings region without relaxing error, request,
independent-retry, wrapping or axe assertions. No test is skipped or baseline changed.
The expanded Fleet28files/24technical gate/four policy cases, Dashboard five,
Admin/inventory12, Fleet types/lint,375docs and dependency policy pass. Admin runtime
is unchanged by this Profile slice; its prior95-case proof remains separate.

The [focused Rohan Profile QA](https://trello.com/c/5O5vV78h) is actually assigned
to Rohan in Review, separate from the wider Fleet handoff. A follow-up extends
the existing320px ratings-recovery browser case with a long, unbroken original
business name and an explicit visibility assertion. The original record remains
visible, ratings retry still recovers and the existing overflow/axe checks pass:
one focused production-build case passed in25.1s, recorded in
`night-fleet-profile-long-record-final-20261214.log`. The suspected overflow did
not reproduce; no runtime wrapping change was needed. This fixture does not
replace independent200%zoom, font, screen-reader or fluent-language acceptance.

## Fleet notification controls and scoped recovery

The [focused Rohan notification QA](https://trello.com/c/b0upQuny) is actually
assigned to Rohan in Review, separate from Profile and the wider Fleet card.
Ten notification component cases retain the three original full-count/cursor/
late-business regressions and add all-locale preservation of original source
records, exact Query payload/cursor, held mark-all/account replacement, current
locale late feedback, unmounted inbox suppression, bounded initial/stale/read-one errors, explicit retry and
unknown count/page-empty truth. No private upstream prose is asserted as UI copy.

Two actual HTTP browser cases cover320px original unbroken records and all three
locales with unchanged request count/identity and cursor; explicit scoped read-all
and subsequent unread0; keyboard read-one failure, localized recovery without
automatic replay, explicit retry and exact internal navigation. Existing axe and
overflow checks remain enabled. They detected read-row opacity reducing source
message/date contrast to4.29:1 after marking read. Removed only that opacity;
the actual read state/styling remains and all31 production-build Fleet browser
cases pass (1.6min), with unchanged reviewed sign-in screenshot baseline.

An initial concurrent build/test run timed out at page navigation under local
contention; the subsequent full run exposed the reproducible contrast defect,
which was fixed before the final full gate. The initial stale unit assertion also
needed to await Query's actual rendered error notification; data/scope/error
assertions were retained. ESLint caught a render-time feedback-ref assignment;
it now updates in an effect without adding language to request/poll dependencies.

Logs in `project-VT/output`: `night-fleet-notifications-browser-verified-20261214.log`,
`night-fleet-notifications-focused-final-20261214.log` and unit/type/lint/policy
logs with the same date. No new dependency/env/schema or shared DB write. Original
server notification records and recipient-template localization remain separate;
fixtures do not establish hosted/account/device/fluent acceptance.

Final notification slice: all635 Fleet tests/97files pass (10.77s),31production
browser cases pass (1.6min), Fleet types/lint pass, scoped31files/26technical
occurrences and4Fleet/5Dashboard/12Admin policy cases pass,375docs and dependency
policy across8workspaces pass. The final added unmount test waits for the actual
mutation to start before releasing it; its initial fixture timing error was
corrected without weakening no-toast/scope assertions. The final effect cleanup
invalidates the old mounted scope on unmount; no private feedback survives into
the replacement screen. Existing Admin95browser evidence remains prior604 proof;
no Admin runtime changes occur in this slice.
