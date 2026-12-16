# Fleet Add/Edit Vehicle — 14 December 2026

Implementation: [Lakshay’s vehicle form card](https://trello.com/c/2v0qm3qp).
[PR #625](https://github.com/LaKsHaY5280/vt/pull/625) contains the complete card implementation and evidence.
Base revision: `43751573168d376b4c66561734b29894afe824cb`.

## Implemented contract

Add and idle Edit group vehicle identity/body separately from measured cargo
capacity. Optional manufacturer/model/category references never supply payload,
volume or length. Actual body description remains editable for custom/legacy
vehicles. Unknown model metadata does not create a hidden mandatory field.

Payload is entered in tonnes with its exact kilograms conversion alongside it;
usable volume is in m³ and internal cargo length in metres. Package count remains
the existing declaration, not a conversion from tonnage or model dimensions.
Positive decimal measurements reject non-finite/JavaScript numeric notation;
length retains the existing two-decimal/server bound, package count is a positive
safe integer. No newly required business fact or approval policy is introduced.
A blank optional idle length does not erase an existing declaration.

Authoritative detail flags select mutually exclusive modes. An idle vehicle may
use Save changes. Assigned vehicles cannot render the normal specification form
or Save: only an eligible, previously missing length can use the existing narrow
completion endpoint before departure. Unknown flags or a foreign business fail
closed with explicit retry. Reload is intentional, never focus-triggered here.

The completion action keeps the measurement, audit note, consent and server
refusal together. Changing length clears the previous measured consent. Length
and reload are locked during submission; duplicate clicks send one request.
Confirmed identity/business/value readback shows a saved/fit-recheck outcome,
then reloads authoritative details. This is not document approval or dispatch
permission. Failed/ambiguous results preserve the draft and instruct explicit
reconciliation; there is no automatic repeat or general-update fallback.
Registration requires the existing active-subscription gate, with its reason
associated with the disabled action. Recoverable failures retain the form.

All newly added guidance uses the existing English/Hindi/Kannada namespace and
language preference. Original registrations, model/source facts and canonical
values are unchanged. Readable fieldset legends, associated labels, proportional
sentence-case navigation/actions and the existing green theme support desktop
and narrow layouts without adding a dependency or framework.

## Verification

- PASS: six production-build Playwright cases: Add/Edit desktop/mobile captures,
  required declarations and correct physical write payload, failed draft retention,
  idle legacy metadata, keyboard focus, assigned fit refusal/consent invalidation,
  confirmed completion and unknown-permission recovery.
- PASS: changed-form axe checks including contrast and narrow viewport overflow
  assertions; these are scoped automated checks, not assistive-technology certification.
- PASS: Fleet typecheck/lint, workflow and Fleet localization source guards,
  and 13 shared i18n tests.
- PASS: complete Fleet suite — 673 tests across 104 files. The initial broad
  run caught lost duplicate-registration error focus caused by temporarily disabled
  fields; that approach was removed and the final complete suite passes.
- PASS: production Fleet/Vendor builds used by the web harness; the assigned
  recovery screenshots were recaptured from that same build after resetting scroll.
- PASS: documentation link validation across 380 Markdown files.

Independent [Rohan QA](https://trello.com/c/OP8mdF3l) is assigned in Review,
incomplete. Browser flows use a local production build and synthetic scoped API
fixtures; no real vehicle, assignment, dispatch, payment or approval is mutated.

## Controlled screenshots

| View      | Before desktop                    | After desktop                   | Before mobile                    | After mobile                   |
| --------- | --------------------------------- | ------------------------------- | -------------------------------- | ------------------------------ |
| Add       | [Before](before-add-desktop.png)  | [After](after-add-desktop.png)  | [Before](before-add-mobile.png)  | [After](after-add-mobile.png)  |
| Idle Edit | [Before](before-edit-desktop.png) | [After](after-edit-desktop.png) | [Before](before-edit-mobile.png) | [After](after-edit-mobile.png) |

Assigned failed-fit recovery: [desktop](after-assigned-desktop.png),
[mobile](after-assigned-mobile.png). Matching base and synthetic records are used
for before/after Add/Edit screenshots. The assigned recovery images document its
current blocked state, not a newly created live assignment.

## Independent acceptance

Rohan must verify actual business/account switching, real role permissions,
subscription refusal, model-reference selection without measurement changes,
new/idle/assigned vehicle flows, rejected fit recheck and reload reconciliation
on the deployed build. Include phone/tablet/desktop, keyboard/assistive technology
and fluent Hindi/Kannada review. Local fixtures and automated axe checks do not
establish hosted, independent usability or fluent-language acceptance. The
10/10 target is an ambition, not a measured score. No migration, environment,
dependency or API contract change is required.
