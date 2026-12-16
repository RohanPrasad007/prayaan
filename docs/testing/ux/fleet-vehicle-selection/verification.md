# Fleet Select Vehicle / Pooling — 14 December 2026

Implementation: [Lakshay’s card](https://trello.com/c/EjoKR0X5).
[PR #644](https://github.com/LaKsHaY5280/vt/pull/644) contains the complete change.
Integrated base: `854680f2580f9d8ba6c2b53a9202ce2ed95702e1`.

## Delivered behavior

The selected request, original route, physical kg/m³, fixed freight and pickup
readiness are presented before two explicit transport paths: Available truck and
Add to travelling truck. Shared ToggleGroup and Query state reuse the current
application stack. Roster eligibility is advisory; a fresh server fit result is
still required before Driver review, with actual static/window reasons beside the
action. Vehicle/model references never replace declared capacity. Blocked vehicles
and fit-window details remain accessible. Missing quantities, body facts and GPS
quality do not become zero, eligible or fresh.

Available-truck continuation passes the exact selected vehicle ID to the existing
Driver review route. It does not create a trip or bypass schedule, capacity hold,
physical fit, documents, current plan version or Driver checks. Existing default
first eligible selection remains visible. Owned/current requests with approved
freight are required; unclaimed, foreign, closed or unknown states cannot proceed.

Travelling trucks stay separate from idle availability conflicts. Their original
trip reference, Driver, declared capacity when returned, accepting-load status and
GPS quality remain visible. Failure of the idle roster does not prevent reviewing
a valid travelling trip. Discovery failure does prevent unsafe continuation.
The pickup radius and GPS uncertainty/age limits come from the actual server
projection: the current defaults are 200 km straight-line discovery, 200 m GPS
uncertainty and 600 seconds age. These limits have different purposes; neither
straight-line discovery nor GPS quality proves a road route or booking approval.

The existing preview supplies road geometry, stop order, extra travel, each load’s
delivery estimate, readiness qualifications, remaining capacity and exact freight.
The same road-map/provenance components render the returned remaining legs.
Missing/invalid geometry is explained and never replaced by a straight connector.
Zero approach/extra distance remains zero. Passenger-car routes still require
explicit truck-access and physical-fit review. Recalculate and Assign remain
adjacent to the preview and acknowledgement; accepted freight is not repriced.

The current version/cargo/freight-bound claim and idempotent retry behavior remain
authoritative. A current discovery/parent request failure or changed GPS/proximity/
availability invalidates or suspends the preview. A new calculation clears the
physical acknowledgement. Ambiguous claim retries retain the exact original body
and idempotency key; selection stays locked until reconciliation. A mismatched
claim trip ID is uncertain and cannot emit success or navigate to another trip.
Successful ADD leaves the existing trip/Driver/assignment in place.

Actor/business/request-keyed state retires selected trucks, reviews and late
callbacks after identity replacement. Ordinary same-business roster failures keep
the selected truck visible but disable continuation. Explicit permission denial
withholds private state. Tab focus does not reset the page draft. Fit disclosure
open state survives failure/retry so repaired results do not disappear on success.
English/Hindi/Kannada workflow resources preserve original names and records.

## Verification and scope

- PASS: complete Fleet suite, **756 tests across 109 files**. After the final narrow
  optional-road-leg validation, all **50 affected selection/pooling tests** passed,
  including malformed geometry envelopes and exact ambiguous-claim reconciliation.
- PASS: **15 final serial production-browser scenarios**: eight selection cases,
  one advisory-fit recovery and six shared ADD/REMOVE/REPLAN desktop/mobile cases.
  Both production web builds, exact vehicle-ID navigation, actual road map,
  zero extra distance, missing geometry, stale GPS/outside search, time/capacity
  conflict, preview invalidation, account replacement, keyboard/axe and overflow
  are covered. Early broad concurrent attempts had resource timeouts; they are
  superseded by the complete passing serial run. The identity fixture now waits
  for its first focus read to complete before advancing its clock for replacement.
- PASS: Fleet typecheck/lint, workflow/Fleet localization guards and all 13 shared
  i18n tests, links in **389 Markdown documents**, and Gitleaks on the PR range.

Local
controlled checks cover available/travelling paths, fit/discovery failure,
capacity/time rejection, GPS quality, within/outside pickup search, missing road
geometry, zero extra distance, exact preview/claim identity, stale assignment,
idempotent reconciliation, mobile/keyboard/axe and context replacement. Existing
ADD/REMOVE/REPLAN and repeated compatible-load server/adapter tests remain part of
the affected regression scope. No live dispatch/payment mutation is used for
screenshots. No API, schema, environment or dependency change is required.

| Path            | Desktop before               | Desktop after              | Mobile before               | Mobile after              |
| --------------- | ---------------------------- | -------------------------- | --------------------------- | ------------------------- |
| Available truck | [Before](before-desktop.png) | [After](after-desktop.png) | [Before](before-mobile.png) | [After](after-mobile.png) |

The current travelling review is also captured on [desktop](after-pool-desktop.png)
and [mobile](after-pool-mobile.png). These images show a controlled road-provider
geometry and actual preview fields; they do not certify public road/truck access.

[Rohan QA](https://trello.com/c/eWZF32QI) is in Review/incomplete with Owner: Rohan,
Fleet and Quality labels. **Actual member assignment remains pending:** the Trello
connector cannot assign a card member and browser access became unavailable. The
label is not represented as a completed member assignment.

The provisional 10/10 target is an ambition, not a measured usability score.
Hosted authentication, real device/screen-reader acceptance and fluent language
review remain independent and NOT RUN here. Vercel’s existing account deployment
block is not passing release evidence.

## Fleet PR stack integrated first

The user requested merging the newest open PR before continuing. Its dependencies
were #639–#643: Driver review, assignments, assignment details, freight/payments
and operating areas. All five were merged in order. Squash-merge conflicts in
shared translations/tests were resolved to the exact cumulative reviewed tree,
without force-pushing or changing branch protections. The cumulative base passed
746 Fleet tests/109 files, Fleet production build/typecheck/lint, nine API dispatch
recovery tests, localization guards, 388 document links and Gitleaks. An inherited
queue client-directive placement was fixed in #643. The isolated assignment HTTP
database suite correctly refused the shared database; its guard was not bypassed.
These merges do not certify independent QA or the unrelated Vendor/Driver stacks.
