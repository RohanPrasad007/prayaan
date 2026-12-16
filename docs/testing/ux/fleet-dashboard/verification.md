# Fleet Dashboard — 14 December 2026

Implementation card: [Fleet Dashboard](https://trello.com/c/RDoUN2ks). Independent
[Rohan QA](https://trello.com/c/m2j35IqQ) is assigned and remains Review/incomplete.
Base revision: `833cbb5518791da586aad328d3abc6a5eebe4fa1`. Consolidated [PR #620](https://github.com/LaKsHaY5280/vt/pull/620) covers
this page, its scoped reads, evidence handling, tests and documentation.

## Delivered behavior

The overview leads with Needs your decision, one primary request-review action,
and nearby links to assignment exceptions and document review. Original names,
references, routes and supplied prices remain unchanged. Returned-record counts
are explicitly bounded to the selected Fleet business and existing capped APIs;
they are not lifetime totals or proof that all records were returned. Four active
assignments at most are shown, exceptions first; cancelled/reassigned/completed
assignments are excluded. Subscription details are a secondary disclosure.

One assignment read now supplies summary buckets, acknowledgement attention and
vehicle conflict reconciliation. Status, rather than the mapper's default ACTIVE
category, defines disjoint summary buckets. Reassigned assignments no longer keep
a vehicle reserved indefinitely. No default-argument behavior is removed from the
shared services; other consumers may still request their own read.

Availability is an operational status, not dispatch eligibility. The separate RC
count says only how many returned vehicles lack VERIFIED status. Actual insurance,
fitness, approval, driver and schedule checks remain in the existing workflows.
New Fleet setup links to vehicle registration and Driver management, without
inventing a completed Driver setup or inferring approval from an empty list.

Operational sections settle independently. On a first failure, the section shows
unknown, not zero or an all-clear state. Failed refreshes retain only the same
actor/business cached section, with an explicit stale/unknown notice and bounded
technical code. Business-identity failure remains a full-page recovery boundary;
subscription failure/expiry and invalid context still gate private data. A late
business-A refresh cannot populate business B. Locale-only changes and focus do
not reload these reads or replay writes. Explicit refresh retries the overview;
a trip's retry reloads only its failed route/GPS read. Offline guidance explains
that existing results may be old; no offline dispatch is invented here.

## Trip evidence and limits

The watchlist uses the existing authorized trip-detail and location endpoints,
with actor/business/trip Query keys and response identity checks. At most four
cards make two independent reads each; there is no automatic network polling.
GPS age advances locally every30seconds and recomputes when a new response arrives.
No ping, invalid/future time or failure means unknown; an API-stale flag or age of
at least5minutes is visibly stale. No coordinates or location are fabricated.

Next-stop presentation is conservative and read-only. A coherent two-stop,
one-consignment trip shows pickup before departure; a recorded TRIP_STARTED plus
in-transit cargo permits showing its drop. A pooled plan requires an explicit,
contiguous POOL_STOP_COMPLETED prefix and coherent sequence. Ambiguous, malformed,
legacy or unsupported progress remains unknown and links to the actual assignment.
This display does not authorize execution, replace canonical stop-level checks,
or add a new routing/completion policy. Original address labels stay verbatim.

All page copy, including recovery/trip/setup guidance, is bundled in EN/HI/KN.
The layout's existing language-coverage notice now has a named complementary
landmark. Existing source guards still reject new unregistered prose. Removed
reference-shortening exceptions are removed from the exact baseline rather than
silencing the guard. Indic wording remains subject to fluent review.

## Visual evidence

Synthetic, controlled read-only fixtures only; no real business, dispatch, payment,
PIN, approval or membership mutation was used for screenshots. Before captures
render the base revision's empty Fleet. Compare the matched empty-state pair;
the additional operational screenshots demonstrate a separate active-trip fixture.
Desktop1280x800, mobile390x844; narrow320px navigation is also in the browser suite.

- Empty baseline: [desktop](before-desktop.png), [mobile](before-mobile.png).
- Empty after: [desktop](after-empty-desktop.png), [mobile](after-empty-mobile.png).
- Active trip after: [desktop](after-desktop.png), [mobile](after-mobile.png).
- Regional after: [Kannada mobile](after-kannada-mobile.png).

The mobile header stacks naturally; links/actions aim for44px touch targets, long
source content wraps, headings/statuses use words, and subscription is keyboard
operable. A 10/10 target is a design ambition, not a claimed usability rating.

## Validation

- Production-build Fleet identity/browser suite:27cases PASS, including operational
  GPS failure/recovery, exact assignment link, one assignment read, active vehicle
  conflict, unchanged locale reads, empty setup, keyboard focus, no horizontal
  overflow, identity/account/choice/focus/OTP regressions and prior review flows.
- Axe on the Dashboard surface includes contrast and passes in operational Kannada
  and empty English states. The whole-layout run passes with contrast excluded;
  this does not certify every existing global colour or a real screen reader.
- Full Fleet test gate:656tests /102files PASS after the final status/conflict
  corrections. The two production-build Dashboard journeys were rerun and pass
  after those changes; the earlier complete27-case identity gate also passes.
- Additional scoped tests verify a late A response after switching to B, partial
  first-read failure, retained stale data, no document all-clear on failure,
  offline recovery, disjoint status counts, reuse of assignments, reassignment
  release and conservative next-stop/GPS response validation.
- Fleet typecheck/lint, common/Admin catalogue checks, exact Dashboard guard and
  broader Fleet/workflow source guards pass on the final runtime types/tests. Both production web app builds pass through the browser
  runner; no API, dependency, env or database migration change is required.

Initial failed runs are retained in `project-VT/output/fleet-dashboard-*`.
The first GPS check exposed a mount-clock age bug, fixed by recomputing on response.
The next axe check exposed the pre-existing unlandmarked language notice, fixed in
MainLayout. The offline unit fixture originally left Query's global online manager
offline; it now restores an actual online event. No business/data assertion was
weakened to pass these checks. The new vehicle-summary test initially tried to
spy on a repository proxy; it now spies on the owning API repository, and the
complete656-test gate passes.

Independent hosted, real-account/device, fluent-language, screen-reader and usability
acceptance is NOT RUN here. Vercel's account deployment block remains separate.
The implementation can close after merge and handoff; Rohan records independent
PASS/FAIL/NOT RUN against the matching revision.
