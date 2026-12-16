# Fleet Transport Requests queue — 14 December 2026

Implementation: [Lakshay’s queue card](https://trello.com/c/yUzYU6S2).
[PR #631](https://github.com/LaKsHaY5280/vt/pull/631) contains the complete implementation and evidence.
Base revision: `17050f07f2087992962ffe3faa8af81781d2385b`.

## Delivered behavior

The main request queue comes first. Pooling invitations and on-route planning
remain in a secondary disclosure, automatically open for existing pool request/trip
links. Their scoped drafts, preview/claim and refresh behavior remain unchanged.

Actionable requests come first, newest within each group, with deterministic ties.
Search covers original references, routes, gate names and commodity. Filters expose
accepted, declined and closed work. Six-record client pages clamp after changes.
Refresh, recoverable failure and locale rendering retain filters/page within the
same business. Actor/business replacement retires confirmations, drafts and late
callbacks. Counts/search cover the existing API’s up-to-100 returned records.

Cards distinguish kg, m³ and package count; India-time pickup/delivery fields;
approved fixed, indicative and unconfirmed freight; and pickup readiness. Cargo
tonnes retain the source kilograms precision rather than rounding to one decimal.
Explicit ready metadata takes precedence over status inference. Missing facts,
invalid dates, absent ownership and unknown source states never imply zero,
expiry or permission. Source names, prices and stored quantities are preserved.

Ownership distinguishes selected-Fleet and unclaimed pool requests. Foreign roster
rows and late business reads are rejected. Unclaimed requests cannot be declined.
Accepted/closed decisions cannot be replayed from this queue. Exact active
assignments provide recovery links; accepted work otherwise opens Request Details
to reconcile its plan. Failed or 100-record-limited assignment checks remain
explicitly incomplete. Refresh checks both the queue and assignment sources.

Real record-specific accept/decline confirmations replace inert showcase dialogs.
They reuse shared shadcn Dialog/ToggleGroup/Field, React Hook Form/Zod and Query
mutations. Acceptance requires current permitted ownership, open/reviewing state
and approved freight in this projection; server membership, subscription, freight,
claim and cargo checks remain authoritative. Decline keeps the existing owned-open
workflow and 3–500-character reason. Cancellation sends nothing. Busy guards prevent
duplicate/concurrent writes and dismissal during submission.

Confirmed feedback requires exact returned ID, business and decision status. Cache
updates only confirmed decision/ownership/audit fields, retaining separately fetched
cargo until readback. Failed or ambiguous results preserve drafts and require an
explicit refresh before retry. No automatic repeat or optimistic success is shown.
Ordinary same-business read errors retain stale rows but disable decision writes;
explicit 401/403 denial withholds cached private content. The repository rechecks
the captured business before follow-up writes.

Acceptance no longer creates a draft trip with invented fallback windows. Planning,
vehicle/Driver assignment, dispatch and pickup remain explicit existing flows.
Recordless showcase parameters no longer open fake acceptance, decline or
subscription-success dialogs. Request and pool deep links remain available.
The separate Request Details redesign is not completed by this queue card.

Dialogs keep errors/reasons beside the action, contain keyboard focus and support
idle Escape and viewport scrolling. Cancellation restores the initiating control;
if success removes it, focus moves to the stable page heading during refresh.
New copy uses the existing English/Hindi/Kannada resources. No API, migration,
environment or dependency change is required.

## Verification and evidence

- PASS: complete Fleet suite, 693 tests across 108 files. Earlier decision-adapter
  fixtures were updated to provide the actual selected-business/owner contract;
  failure-propagation assertions remain intact.
- PASS: six final queue browser scenarios and six desktop/mobile pooling
  ADD/REMOVE/REPLAN scenarios. Queue checks cover ordering/units/state/filtering,
  single acceptance with no trips POST, decline validation/cancel/failure/readback,
  stale recovery, foreign scope and retired recordless showcase parameters.
- PASS: production Fleet/Vendor builds, Fleet typecheck/lint, workflow/Fleet
  localization guards and 13 shared i18n tests. Changed-surface axe/contrast,
  mobile overflow and successful-action focus recovery are exercised.
- PASS: documentation link validation across 382 Markdown files and Gitleaks on
  the PR commit range.

Browser cases use local production builds and controlled scoped APIs; no live
request, approval, subscription, dispatch or business mutation is performed for
screenshots. The initial browser pass caught focus targeting a disabled refresh
button after acceptance; the final queue pass verifies its stable-heading fallback.

| Queue   | Before                       | After                      |
| ------- | ---------------------------- | -------------------------- |
| Desktop | [Before](before-desktop.png) | [After](after-desktop.png) |
| Mobile  | [Before](before-mobile.png)  | [After](after-mobile.png)  |

Matching source fixtures are used on base and implementation builds. A 10/10 rating
is a design target, not a measured score. Local checks do not establish hosted
identity/permissions, actual subscription behavior, physical Driver operation,
fluent language or independent usability acceptance.

## Independent QA

[Rohan’s QA card](https://trello.com/c/NHyxwHJ5) is actually assigned in Review,
incomplete. Implementation closure does not complete this independent acceptance.

Rohan must verify real permitted accounts, a dispatcher in two businesses, separate
account denial, targeted/open-pool requests, competing acceptance, approved/stale
freight, preparing/ready cargo, current/completed assignments and closed requests.
Exercise decline validation/cancel/failure/reconciliation, mobile/keyboard/screen
reader behavior and all pooling ADD/REMOVE/REPLAN journeys and deep links. Confirm
that acceptance alone creates no trip. Record build, context, evidence and
PASS/FAIL/NOT RUN; do not dispatch or perform paid actions for screenshots.
