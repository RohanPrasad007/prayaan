# Vendor Selling mode and pickup actions — 12 December 2026

Implementation card: [Selling mode and seller actions](https://trello.com/c/NqpW6KN8).
Independent [Rohan QA](https://trello.com/c/RrzMDly6) remains in Review/incomplete.
[Workspace authority](../architecture/vendor-workspace-identity.md) defines the contract.

## Reproduction and implementation

The pre-fix regression reproduced Selling on Dashboard while the shared context
was BUYER under a saved BUYER preference and direct seller URL. One shared
capability-validated selection now supplies Dashboard and navigation. Actor and
business preferences remain isolated. Direct order links use the actual supplier
or buyer relationship rather than a hidden prior Dashboard click.

The own-cargo preparation link opens the existing exact-consignment fulfilment
workflow. It does not stage cargo automatically. Current profile/packing/capacity
readiness, explicit consent, successful server readback, assignment/freight and
on-site handover requirements remain enforced. CarrierQuotePanel cannot mount
buyer-only freight/payment queries for a selected supplier. Expired codes,
permission errors, failed/stale reads and uncertain writes remain blocking.
No actual participant order/trip/cargo records were changed as a workaround.

## Local checks

Passed: all 639 Vendor tests across93files,16 API pickup/freight prerequisite
tests across3files, Vendor typecheck/lint and eight production-build Chromium fulfilment
scenarios. Docs link verification passes311Markdown files. The final PR and revision
are recorded on both linked cards.

Browser verification caught a duplicate sibling React key after removing the
presentation mode from fulfilment identity. Fulfilment now has its own key prefix,
separate from the document panel, retaining drafts during mode changes without
leaving stale pickup panels after a server refresh. The browser regression asserts
one current panel rather than choosing one of multiple controls.
The regression coverage includes explicit seller/buyer paths, query aliases,
permitted fallback, actor/business preference isolation and browser navigation;
actual buyer receipts under either presentation; direct seller actions under a
BUYER preference; capability denial; unrelated business and late pickup results;
retired fulfilment writes; current packing/ready/code prerequisites and buyer-only
request isolation. The production-build Chromium fixture also exercises measured
readiness, profile confirmation with a capacity blocker and safe retry, seller
self-dispatch, buyer receipt, bank-consent, contacts, onboarding and mobile/accessibility.
Mock HTTP responses exercise the real client, not real bank settlement or a live
Driver handover. API prerequisite unit checks preserve the existing freight and
assigned-pickup rules.

## Independent acceptance

Rohan must use controlled authorized Seller and Driver accounts, including a
business with both capabilities and saved Buying mode. Open seller Dashboard
paths and aliases, reload, switch mode and use back/forward, then navigate to its
own assigned/not-ready order. Verify preparation, explicit profile readiness,
confirmed readback and on-site issuance/Driver verification. Record exact
revision, selected business/cargo and prerequisites, and network counts showing
zero seller-origin buyer freight-estimate/payment-readiness reads. Check direct
order/fulfilment links under Buying, missing capability, another selected
business, multi-seller separation, buyer receipt and seller-managed delivery.
Switch scope during pending reads/writes and verify no private code or follow-up
write leaks to the new workspace. Keep codes/credentials out of evidence.

Hosted activation remains the separately deferred 13 December 2026 Vercel gate.
No new environment handoff, dependency, API contract or migration is required.
Local tests do not close real-account, native Driver or hosted acceptance.
