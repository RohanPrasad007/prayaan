# Trade Chat messenger verification — 11 December 2026

Implementation: [messenger restoration](https://trello.com/c/txqzAoIH). [Layout and unchanged contract boundaries](../architecture/trade-chat-messenger-layout.md). Lakshay requested completing the implementation, merging it, creating separate Rohan QA, then moving his card to Done; independent QA is not implied complete by that closure. [Rohan’s QA card](https://trello.com/c/90fDm8b8) is assigned in Review.

## Local verification

Passed: **526 Vendor tests across 84 files**, including 20 messenger component checks; **12 production Chromium journeys** across messenger, negotiation and Vendor identity/focus; Vendor typecheck and lint; production Vendor/Fleet builds via the browser runner; documentation checks across **279 Markdown files**. Staged and commit secret scans are run before merge.

The existing negotiation tests cover seller draft/publish, participant/business isolation, server rejection, accepted checkout/gate and existing-order reopening, mixed-unit counteroffers, preserved counter draft and stale revision, withdrawal, and honest failed/simulated receipts. Added focused tests cover per-thread message drafts across switching/refresh, clearing on business change, owned/counterparty bubbles, message-send confirmation and non-jumping history, plus read-only messaging for rejected/withdrawn/expired/unknown states.

Production Chromium coverage uses controlled, shared Buyer/Seller API replies. It checks desktop independent scrolling and visible composer, a long history with incoming messages while reading older content, optional details/keyboard accessibility, mobile list/detail/back navigation and draft retention, reduced keyboard viewport and no horizontal overflow. A maximum-size 20-product confirmation is viewport-bounded and scrolls to its final action. The controlled Buyer→Seller flow sends messages both ways, counters a mixed KG/LITRE deal, checks stale consent after a newer revision, accepts exact authoritative terms, and reopens an existing order instead of offering a duplicate conversion. The existing negotiation rejection/retry and Vendor identity/focus suites are also run. Final counts and PR revision are recorded with the Trello handoff.

Initial revision-change browser simulation used a non-bubbling document visibility event, which did not reach Query's window visibility listener. The corrected test models the actual event propagation; no stale-revision guard was removed to make it pass. A client/server mismatch found during review was fixed: ended offers no longer present an enabled message submission that the server refuses.

Screenshots are generated locally by `tests/e2e/web/trade-chat-messenger.spec.ts` under the ignored `tests/e2e/web/test-results` folder. They contain controlled fixtures only and are not committed as product records.

## Independent Rohan repeat

1. With real authorized Buyer/Seller accounts, search/filter/select discussions and check participant/product/status accuracy, loading/error/empty/retry states and current selection.
2. At desktop/laptop/mobile widths, inspect long names/messages, many products/revisions and keyboard navigation. Confirm independent scroll regions, visible composer/actions, mobile Back navigation, no horizontal overflow and actual software-keyboard behaviour.
3. Send/receive messages both ways. Read older history during an incoming reply; it must not jump unexpectedly. Switch threads and return; unsent text must survive. Refresh/focus must preserve drafts, while account/business/permission changes clear private scope and reject late results.
4. Exercise permitted draft/publish, counter, accept, reject and withdraw actions. A new terms revision invalidates old confirmation. Check all mixed units, precision, line totals, goods total and pinned accepted snapshot.
5. Check accepted delivery-gate/receiver/freight prerequisites and existing-order reopening. Repeat/reload must not create another order or charge. Do not use real bank transfers just for UI evidence.
6. Open optional revision/Mandi/technical panels. Mandi cannot alter terms; simulated receipts cannot imply bank credit or escrow. Expired/rejected/withdrawn/unknown states must explain their disabled actions.
7. Disconnect/reconnect real private Realtime and check polling/reconciliation without duplicates; test interrupted writes and reconcile uncertain results from the server.

Post revision, environment, browser/device and redacted results on the separate QA card. Hosted access remains blocked by Vercel and release is deferred to **13 December 2026**. Controlled local replies and a resized desktop browser do not establish real-cookie, authorized bank, private provider reconnect or Android software-keyboard acceptance.
