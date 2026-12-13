# Experience and accessibility standards

## Required states

Every data-driven screen considers loading, empty, success, validation error,
authorization failure, conflict/stale version, rate limit, server failure,
offline/pending sync, and partial/degraded integration where applicable.

## Accessibility

- Target WCAG 2.2 AA for web experiences.
- Use semantic landmarks, headings, labels, tables, buttons, and links.
- Preserve full keyboard operation and visible focus.
- Do not communicate status through color alone.
- Meet contrast and target-size requirements.
- Associate errors with fields and announce meaningful async changes.
- Respect reduced motion and avoid motion that obscures critical state.
- Test at zoom and narrow/large responsive widths.

React Native screens require accessible names/roles, logical focus order,
screen-reader testing, sufficiently large touch targets, and nonvisual status
feedback. Driver-critical actions must remain legible in outdoor conditions.

## Content rules

- Use user language: order, consignment, assignment, trip, vehicle, driver.
- State what happened, what did not happen, and the next safe action.
- Never label demo payments or documents as paid, verified, official, or valid.
- Show server references and request IDs where they help support, not internal IDs
  everywhere.
- Format money from integer paise and always show currency.
- Show timestamps with explicit locale/time-zone behavior when operationally relevant.

## Destructive and consequential actions

Cancellation, rejection, reassignment, document review, and final confirmation
must explain impact and require deliberate confirmation. Do not hide a failed
mutation behind optimistic success. When retry may duplicate an effect, retain
and reuse the same idempotency key.

## Design-system practice

Tokens define color, typography, spacing, radius, shadow, and motion. Components
encode semantics and accessibility, not just appearance. New one-off values
require justification and should not fork equivalent patterns across apps without
a deliberate cross-platform decision.

## Operational action clarity

Show why a primary action is unavailable and the specific next action/role.
Keep initial assignment distinct from adding to a travelling truck; the latter
uses automatic calculations and an existing Driver. Show public business/order
references and correct booked gates, not placeholder names or sample routes.

Seller pickup code precedes loading. Buyer receipt code follows saved quantities
and both photos. Mark verified receipts as waiting for buyer sign-off or delivered,
with summary access, not another code/upload prompt. Editing a saved measurement
uses an explicit reasoned correction with old/new review; a real shortage must
remain visible. Missing/restoring identity is loading/error, not pending KYC.
See [the implemented pilot](../domain/pooled-freight.md).
