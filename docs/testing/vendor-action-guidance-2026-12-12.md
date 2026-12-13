# Vendor action-guidance verification — 12 December 2026

[Implementation](https://trello.com/c/BiSb6yto) ·
[Rohan QA](https://trello.com/c/w4i4uh7k) ·
[Current workflow](../architecture/vendor-action-guidance.md)

## Automated evidence

The full Vendor suite passed **559 tests in 84 files**. Later focused checks passed
**56 tests in four files**, including two additional missing-business/optional-phone
cases. Coverage includes all checkout prerequisites, parent-disabled/freight states,
consent, real 401/403/422 response handling, saved-order retry, explicit/null pickup
blockers, pending/access-failed reads, cooldown, measurement errors without writes,
preserved drafts, read-only uncertain recovery, packing holds and existing tenant
and duplicate-write checks.

The production Chromium fulfilment suite passed **5/5**, one worker, zero retries:

- Seller measured staging → actual API-shaped code response, with one readiness
  write and one issuance request; refrigeration/body/hazard values retained.
- Seller-managed transport → proof → separate Buyer email-confirmed receipt.
- Payee bank-credit confirmation remains distinct from a payer claim.
- New Seller guidance journey: null-blocker denial, inline empty/fractional errors,
  preserved draft, no premature mutation, keyboard issuance and cooldown guidance;
  mobile Axe has no serious/critical violations and no horizontal overflow.
- New Buyer guidance journey: gate/address/receiver requirements, packing-related
  freight failure and recovery, exact pinned preview request, distinct Demo/bank
  availability and explicit consent. Two preview requests are recorded; no order
  or payment write occurs merely from fixing prerequisites or opening review.

The first browser build caught a test-fixture resolver type mismatch; it was fixed
without weakening production checks or increasing timeouts. Vendor typecheck/lint
pass. The production harness built Vendor and Fleet. API/schema/env are unchanged.

## Independent acceptance

Rohan's assigned Review card contains the real-account checklist. Repeat standard,
direct-bank and accepted-agreement checkout with authorized businesses, then packing,
staging, pickup and self-dispatch. Include failed reads, permission changes, lost
replies, current server packing/credit/assignment blockers and retry recovery.
Keep evidence redacted: no pickup/email codes, precise gates, credentials or cookies.

Browser APIs are controlled replies; they do not prove actual Better Auth sessions,
provider availability, installed-device behavior, real bank settlement, SMTP delivery
or hosted activation. No financial operation or real shipment mutation was performed.
Hosting remains the separate 13 December release gate. Existing code/role checks,
idempotency, receiver declarations, exact prices and independent receipt rules remain
required even when a local browser test is green.
