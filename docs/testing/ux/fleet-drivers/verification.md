# Fleet Drivers list and detail — 14 December 2026

Implementation: [Lakshay’s Drivers card](https://trello.com/c/YOTJ1mfY).
[PR #626](https://github.com/LaKsHaY5280/vt/pull/626) delivers this complete card.
Base: `8bd2f600746db3763f351a2bfc91c35b3d6fb851`.

## Delivered behavior

The roster uses readable desktop/mobile profiles, search by name/reference/email/
standing vehicle, duty filters and bounded six-record client pages. Counts describe
returned records, not a global staffing or dispatch-readiness guarantee. Clearing
filters resets the page; shrinking results clamp it. The page keeps original names,
registrations, references and email facts. Operational phones remain masked; absent
contacts, licence numbers, references and creation dates are no longer invented.

Each Driver separates account activation, recorded KYC, duty and current assignments.
The original backend account status survives the mapper independently from duty.
ACTIVE is not evidence of being on duty or of a current bound device/session. Unknown
source facts remain unconfirmed. Recorded KYC approval is distinct from authoritative
current-document/final approval in the existing DriverApprovalSummary.

Exact non-terminal assignments provide the active blocking assignment link and the
primary next action. Completed/cancelled/reassigned history does not create an active
assignment. Otherwise the next action opens activation, KYC or the profile, as
appropriate. Existing assignment reads are capped at100records; unmatched Drivers
at that boundary or after a failed check are not declared free. Stored on-trip duty
without a matching assignment reports incomplete assignment evidence. Activation,
duty and recorded approval alone never authorize dispatch or certify cargo/route fit.

Profiles remain readable when independent vehicle/assignment reads fail. Standing
vehicle changes are disabled when their source cannot be loaded; a standing vehicle
preference is not a trip assignment. Primary profile failure or foreign identity/business
withholds private details. Explicit roster401/403 denial does not retain cached private
rows. Registration drafts, code panels, email drafts and filters are keyed to actor/
business; pending callbacks retire on replacement. UUID detail reads require exact
identity and business; legacy public references resolve only through the scoped roster,
not a potentially ambiguous full-name match. Roster responses validate explicit owner
facts and reject late business changes; missing owner metadata in this authorized list
projection is bound to the business used by its existing request.

Registration retains existing required name/Indian phone/login email validation and
single-submit behavior. A confirmed new Driver is followed by the existing activation
request; failure does not replay registration and links the new profile for recovery.
No automatic retry or invented code success is introduced. Code generation is guarded
against duplicate/concurrent actions. Regeneration clears the previous displayed code;
conflicts never locally promote the account to activated. Refresh the profile to reconcile.

The shared code panel displays the returned code and issued lifetime, without a guessed
24-hour fallback when metadata is absent. It explains issuance versus activation and
replacement of previous unused codes. Clipboard success is shown only after writeText
resolves; failure/unavailability provides manual-copy guidance. Codes stay in component
memory and out of URLs/persistent storage. Login email editing remains pending-account
only; the actual ID/email-only response updates email without erasing the rest of the
profile. Recoverable errors keep drafts and never produce local activation/approval.

Registration and activation reuse the already installed shared shadcn/Radix Dialog,
with accessible titles, focus containment/return, Escape handling and viewport-bounded
scrolling. Pending registration cannot be dismissed. Existing RHF/Field primitives and
English/Hindi/Kannada resource registration are retained. A DriverApprovalSummary heading
now places live-status semantics on a valid wrapper; the activated badge and page title
have readable contrast. No package, migration, API, environment or approval-policy change.

## Verification

- PASS: complete Fleet suite, 683 tests across106files; final focused follow-up,
  35 tests across6files, includes the shared Driver approval component.
- PASS: eight production-build browser scenarios: matching desktop/mobile captures,
  independent roster states/filters/next action/missing contact, actual expiry/copy denial/
  generation conflict, partial email response, activated/off-duty/completed history,
  optional source failure and scope denial/retry, single registration/code request,
  mobile dialog focus containment/Escape/return.
- PASS: changed-surface axe including contrast, narrow overflow and keyboard checks.
  Initial browser findings corrected invalid heading/status semantics and activated
  badge contrast; final scenarios pass without excluding those checks.
- PASS: Fleet/Vendor production builds, Fleet typecheck/lint with no warnings,
  workflow/Fleet localization guards and13shared i18n tests.
- PASS: documentation links across381Markdown files and Gitleaks on the PR commit range.

Independent [Rohan QA](https://trello.com/c/NMxamUCL) is assigned in Review,
incomplete. Production-browser requests use controlled actor/business API fixtures,
not live private writes. This does not certify hosted identity, actual device binding,
native Driver behavior or fluent copy.

## Controlled screenshots

| View           | Before desktop                      | After desktop                     | Before mobile                      | After mobile                     |
| -------------- | ----------------------------------- | --------------------------------- | ---------------------------------- | -------------------------------- |
| Drivers        | [Before](before-list-desktop.png)   | [After](after-list-desktop.png)   | [Before](before-list-mobile.png)   | [After](after-list-mobile.png)   |
| Driver profile | [Before](before-detail-desktop.png) | [After](after-detail-desktop.png) | [Before](before-detail-mobile.png) | [After](after-detail-mobile.png) |

Matching source record fixtures are used on the base and implementation builds. The
pending/rejected Driver plus active assignment is deliberately independent source state;
this does not assert that those facts satisfy dispatch policy. No live dispatch, code
issuance, account approval, payment or Driver mutation was made to obtain screenshots.

## Independent acceptance

Rohan must verify actual permitted accounts/business switching, new invitation/activation,
email change, active/unapproved/rejected/approved profiles, off-duty/on-trip/completed
assignment states, copy denial/success, missing contacts, source retry, current-document
approval feedback, standing preferences and keyboard/phone/tablet/desktop presentation.
Record deployed build, account/business context, evidence and PASS/FAIL/NOT RUN. Fluent
Hindi/Kannada review and physical Driver-app activation/binding remain independent QA.
A10/10 score is a design target, not a measured acceptance result.

Component reference: [installed shared Dialog composition](https://ui.shadcn.com/docs/components/radix/dialog).
