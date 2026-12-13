# 0017: Retire the Vendor Fleet-picker and freight counter-offer proposal

Status: Accepted. Date: 12 December 2026.

## Context

The [Intake card](https://trello.com/c/cTpWCmZC) originally proposed replacing a raw Fleet UUID field with corridor-based Fleet selection, quote broadcast and Buyer freight counter-offers. Its 10 December handoff already said this must be reconciled with the approved platform tariff before implementation. The current Vendor `CarrierQuotePanel` reads VT platform prices, calculates/reapproves them explicitly and retains historical accepted quotes; it has no raw Fleet UUID input or negotiation control. Fleet `/quotes` explains the tariff and links to jobs.

The user explicitly chose: **keep fixed pricing; retire the outdated picker/counter-offer proposal**. This resolves the Intake proposal, not a missing implementation of a newly approved negotiation feature.

## Decision

Keep [ADR 0015](0015-two-order-platform-priced-pooling.md) and the [upfront checkout contract](../architecture/upfront-checkout-freight.md): VT calculates freight using the published configurable tariff and authoritative road/packing inputs; Buyer explicitly approves the current amount; Fleet claims the displayed fixed-price job. Accepted prices do not silently change when another pickup joins.

Retire the proposed Vendor Fleet picker, corridor quote broadcast, target-rate and freight counter-offer UI. Neither a raw UUID nor a new bid is a booking prerequisite. A future change would require a new explicit product decision, not revival of the historical card text.

Preserve existing authorized legacy carrier-quote APIs and accepted commercial history. This decision does not delete those APIs, rewrite prices or payment records, add a default Fleet, or bypass readiness/assignment/physical-fit checks. Goods offers and RFQ negotiation are a separate product feature and remain unchanged. General Fleet matching, capacity holds and pooling extensions keep their own scope.

## Consequences and verification

The source card is closed as **retired by approved decision**, not marked as an implemented picker/counter-offer feature. Correct the stale technical instructions that said buyers could enter a Fleet ID on the current order page. No runtime, API, schema, migration, environment or dependency change is needed.

Nine existing Vendor carrier-panel regressions and the Fleet pricing-page test passed on 12 December, covering platform calculation/acceptance without Fleet bidding, historical accepted quotes, prerequisite failure, refresh recovery, stale completion retirement, sign-out, unrelated-business guards and the Fleet job-list handoff. The documentation link check passed for 325 Markdown files. Tests use controlled request mocks and do not establish hosted/real-account acceptance. [Rohan QA](https://trello.com/c/kKm97dht) remains Review/incomplete; hosted activation remains deferred to 13 December under the existing Vercel account restriction.

## Alternatives

An optional legacy-quote picker and new negotiation flow were offered as an alternative; the user selected retirement instead. Deleting legacy quote endpoints was not requested and could damage retained commercial history. No replacement negotiation task is created.
