# Fleet Request Details — 14 December 2026

Implementation: [Lakshay’s Request Details card](https://trello.com/c/2LedFu5v).
[PR #633](https://github.com/LaKsHaY5280/vt/pull/633) contains the complete page change.
[Rohan’s independent QA](https://trello.com/c/BwHSmqjA) is actually assigned in Review
and remains incomplete until matching-build acceptance is recorded.
Base revision: `6439d6b2af7782eee23ed8762035335382a18247`.

## Delivered behavior

The request reference, source stage, selected-Fleet/open-pool ownership and next
action come first. Cargo, original gates, exact approved freight, physical kg/m³/
package counts and India-time schedules remain visible. Missing body, packing and
handling facts no longer become invented “Closed container” or “Palletized”
defaults. Invalid dates and missing quantities stay unconfirmed. Handling notes,
packing measurement provenance and recorded rejection reasons retain source text.
The queue and details reuse the same facts component; the pickup range and explicit
delivery deadline are retained.

Transport planning and Seller pickup readiness are separate. An accepted,
approved-freight request can enter vehicle selection while the Seller prepares
cargo. This screen performs no pickup or dispatch and bypasses no document,
physical-fit, Driver, readiness, stop or server policy check. Unclaimed requests
must be accepted first; unclaimed declines and closed/unknown-state acceptance
are unavailable. Existing client decision permissions remain unchanged.

The existing business-scoped dispatch-state API supplies the action. `NEW` opens
vehicle selection; `RESUME` shows the existing trip reference, revision and recorded
window and continues through the existing vehicle selection/Driver flow, whose
versioned readback remains authoritative. `ASSIGNED` links only the returned
assignment ID. `CLOSED`/`BLOCKED`, failed recovery and unapproved freight cannot
offer a fresh plan. A newer trip or stale revision is reconciled downstream rather
than overwritten; Request Details never creates a trip or invents planning times.

Road/gate provenance, nonbinding vehicle-fit preview, bank/payment records and
freight line items remain available in secondary disclosures. Existing calculation,
fit-window, bank permissions and payment confirmation semantics are preserved.
Pooling remains a secondary link to the existing scoped workflow.

Actor/business/request-keyed Query state retires dialogs and late mutation
callbacks after context replacement. Foreign, mismatched or unknown-ownership
records are withheld; explicit 401/403 denial also withholds cached content.
Ordinary same-business failures retain stale facts with an explanation and disable
actions. Refresh checks the request and current plan. Window focus does not restart
the detail read or erase its local dialog draft.

Shared shadcn Dialog/Field and RHF/Zod provide scoped acceptance/decline
confirmation, reason validation, viewport scrolling and focus restoration. Pending
actions cannot repeat or dismiss. Confirmed feedback requires exact returned
request ID, selected business and decision status. Partial decision responses
update decision fields only, preserving previously fetched cargo/gates/freight
until readback. Failed or ambiguous results retain reasons and require explicit
refresh before another manual attempt; no automatic repeat or optimistic success.
New copy uses the existing English/Hindi/Kannada resources.

## Verification

Focused behavior and local production-browser checks cover early planning with an
unready Seller, accepted freight, exact units, existing-plan/assignment recovery,
closed and unknown source states, stale read/recovery, duplicate protection,
partial decision response retention, decline validation/cancel/failure/readback,
foreign scope, permission denial and account/business replacement. The existing
dispatch recovery tests continue to own stale-version reconciliation in the actual
planning/write adapter; this page makes no new dispatch write.

- PASS: complete Fleet suite, **712 tests across 108 files**, including the existing
  adapter stale-version and dispatch recovery checks.
- PASS: **15 production-browser scenarios** (nine Request Details and six request
  queue regressions), including all secondary disclosures, same-account focus,
  account/business replacement and Hindi/Kannada rendering.
- PASS: Fleet and Vendor production builds, Fleet typecheck/lint, workflow/Fleet
  localization guards, 13 shared i18n tests and links in 383 Markdown documents.
- PASS: before/after desktop/mobile capture, 1280/768/390-width axe/contrast and
  overflow, dialog validation/focus and confirmed-action focus restoration.
- Final browser run: all 15 passed. An intermediate scope-switch fixture dispatched
  two focus events inside the existing five-second identity cooldown; advancing
  that controlled clock exercises replacement after the intended cooldown. No
  application timing policy was changed to satisfy the test.

Two older integration fixtures now explicitly declare unclaimed ownership instead
of omitting scope metadata. Their no-local-rate-calculation, stale-data retention
and business-cache separation assertions remain covered. Source-adapter behavior
and server permissions are unchanged.

- PASS: Gitleaks on the PR commit range. No secrets or environment files are part
  of this change.

The four Vercel statuses report the existing account deployment block; they are
not passing hosted-build evidence. No Actions billing or protection bypass is used.
No API, schema, migration, environment or dependency change is required.

| Screen  | Before                       | After                      |
| ------- | ---------------------------- | -------------------------- |
| Desktop | [Before](before-desktop.png) | [After](after-desktop.png) |
| Mobile  | [Before](before-mobile.png)  | [After](after-mobile.png)  |

Screenshots use the same controlled accepted/unready request on local production
builds. No live private request, payment, approval, dispatch or pickup is mutated
to obtain evidence. Browser acceptance includes 1280/768/390 widths, changed-page
axe/contrast, mobile overflow, keyboard focus and dialog recovery. The provisional
10/10 target is not a measured usability score. Hosted authentication, independent
Rohan acceptance and fluent Hindi/Kannada review remain separate and NOT RUN here.
